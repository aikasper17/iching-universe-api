import {DeleteObjectsCommand, PutObjectCommand, S3Client} from '@aws-sdk/client-s3';
import async from 'async';
import { createHash } from 'crypto';
import S from 'fluent-json-schema';
import {FastifyPluginAsync} from 'fastify';

const root: FastifyPluginAsync = async (fastify, opts): Promise<void> => {
    fastify.get('/', async function (request, reply) {
        return { root: true }
    })

    fastify.get('/routes', {}, async (request, reply) => {
        return reply.send(fastify.printRoutes());
    })

    fastify.post<{
        Body: {
            file: any
            files: any[],
        }
    }>('/files', {
        preHandler: fastify.auth([
            fastify.authenticate,
        ]),
        schema: {
            tags: ['system'],
            summary: '上傳檔案',
            consumes: ["multipart/form-data"],
            description: '',
            body: {
                type: 'object',
                properties: {
                    file: {
                        isFileType: true,
                        type: 'object',
                        properties: {
                            limit: { type: 'boolean' },
                            encoding: { type: 'string' },
                            filename: { type: 'string' },
                            mimetype: { type: 'string' },
                        },
                    },
                    files: {
                        type: 'array',
                        items: {
                            isFileType: true,
                            type: 'object',
                            properties: {
                                limit: { type: 'boolean' },
                                encoding: { type: 'string' },
                                mimetype: { type: 'string' },
                                filename: { type: 'string' },
                            },
                        }
                    }
                },
            },
            response: {
                default: S.object().prop('files', S.array().items(
                    S.object()
                        .prop('name', S.string())
                        .prop('type', S.string())
                        .prop('path', S.string())
                        .prop('mime', S.string())
                ))
            }
        }
    }, async (request, reply) => {
        const {body: {file, files}} = request;

        if (file && files) {
            return reply.badRequest('only one field can be used');
        };

        const toBeUploads: any[] = [];

        if (file) {
            toBeUploads.push(file);
        }

        if (files) {
            toBeUploads.push(...files);
        }

        const s3 = new S3Client({
            region: fastify.config.AWS_BUCKET_REGION || fastify.config.AWS_REGION,
            credentials: {
                accessKeyId: fastify.config.AWS_ACCESS_KEY_ID,
                secretAccessKey: fastify.config.AWS_SECRET_ACCESS_KEY,
            },
            forcePathStyle: true,
        });

        const reps: {
            name: string,
            type: string,
            path: string,
            mime: string,
        }[] = [];

        await async.eachLimit(toBeUploads, 5, async (file) => {
            const hash = createHash('sha256');
            const fileType = ((file.filename as string).split('.').pop() || 'bin').toLowerCase();
            const fileName = hash.update([
                file.filename,
                file.encoding,
                file.mimetype
            ].join()).digest('hex');
            const filePath = `uploads/${fileName}.${fileType}`;
            const command = new PutObjectCommand({
                Bucket: fastify.config.AWS_BUCKET,
                Body: await file.toBuffer(),
                Key: filePath,
                ContentType: file.mimetype,
            });
    
            await s3.send(command);

            reps.push({
                name: file.filename,
                type: fileType,
                path: filePath,
                mime: file.mimetype,
            });
        })

        return reply.send({
            files: reps,
        });
    });

    fastify.delete<{
        Querystring: {
            path: string | string[]
        }
    }>('/files', {
        preHandler: fastify.auth([
            fastify.authenticate,
        ]),
        schema: {
            tags: ['system'],
            summary: '刪除檔案',
            querystring: S.object().prop('path', S.anyOf([
                S.string(),
                S.array().items(S.string())
            ]))
        }
    }, async (request, reply) => {
        const {
            query: {
                path
            },
            isAdmin,
        } = request;

        if (isAdmin === false) {
            return reply.unauthorized();
        }

        const q: string[] = [];

        if (typeof path === 'string') {
            q.push(path)
        };

        if (Array.isArray(path)) {
            q.push(...path)
        }

        const s3 = new S3Client({
            region: fastify.config.AWS_BUCKET_REGION || fastify.config.AWS_REGION,
            credentials: {
                accessKeyId: fastify.config.AWS_ACCESS_KEY_ID,
                secretAccessKey: fastify.config.AWS_SECRET_ACCESS_KEY,
            },
            forcePathStyle: true,
        });

        const loopTimes = Math.ceil(q.length / (1000 * .9));

        await async.times(loopTimes, async () => {
            const command = new DeleteObjectsCommand({
                Bucket: fastify.config.AWS_BUCKET,
                Delete: {
                    Objects: q.splice(1000).flatMap(path => ({Key: path})),
                    Quiet: true,
                }
            });
    
            await s3.send(command);
        });

        return reply.code(201).send();
    })
}

export default root;
