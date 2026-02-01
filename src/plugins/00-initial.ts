/* eslint-disable no-unused-vars */
import fp from 'fastify-plugin';
import {fastifyPlugin} from 'cls-rtracer';
import fastifyFormbody from '@fastify/formbody';
import path, {join} from 'path';
import {BinaryLike, createCipheriv, createDecipheriv, pbkdf2Sync, privateDecrypt, publicEncrypt, randomBytes} from 'crypto';
import {StatusCodes} from 'http-status-codes';
import {readFile} from 'fs/promises';
import fastifyCompress from '@fastify/compress';
import fastifyCookie from '@fastify/cookie';
import fastifyHelmet from '@fastify/helmet';
import fastifyMultiPart from '@fastify/multipart';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default fp(async fastify => {
    const cipherAlg = 'aes-256-gcm';
    const pubKey = await readFile(`${join(__dirname, '../../.cert')}/public-key.pem`, 'utf-8');
    const priKey = await readFile(`${join(__dirname, '../../.cert')}/private-key.pem`, 'utf-8');
    const priKeyBuf = Buffer.from(priKey);
    const sharedKeyBuf = priKeyBuf.subarray(0, 32);

    await fastify.register(fastifyMultiPart, {
        attachFieldsToBody: true,
    });

    await fastify.register(fastifyPlugin, {
        useHeader: true,
        echoHeader: true,
        useFastifyRequestId: true,
    });

    await fastify.register(fastifyFormbody);
    await fastify.register(fastifyCompress);
    await fastify.register(fastifyHelmet, {
        contentSecurityPolicy: {
            useDefaults: false,
            directives: {
                'default-src': ['http:', 'https:', 'data:', 'blob:', '\'unsafe-inline\''],
                'script-src': ['\'unsafe-inline\'', 'nonce-2726c7f26c', 'http:', 'https:', 'data:', 'blob:'],
            },
        },
        crossOriginResourcePolicy: {
            policy: 'cross-origin',
        },
    });
    await fastify.register(fastifyCookie, {
        secret: priKey,
    });

    fastify.decorate('publicKey', pubKey);
    fastify.decorate('privateKey', priKey);
    fastify.decorate('passwordHash', (password: string) => pbkdf2Sync(password, Buffer.from(fastify.privateKey, 'utf-8'), 2048, 64, 'sha512').toString('hex'));
    fastify.decorate('httpStatusCodes', StatusCodes);
    // eslint-disable-next-line no-bitwise
    fastify.decorate('randomDigits', (l: number) => [...Array(l)].map(_ => Math.random() * 10 | 0).join(''));
    fastify.decorate('uriGenerator', (uri: string, baseURL?: string) => new URL(uri, baseURL || fastify.config.APP_URL).toString());
    fastify.decorate('publicEncrypt', (data: Buffer): Buffer => publicEncrypt(fastify.publicKey, data));
    fastify.decorate('privateDecrypt', (data: Buffer): Buffer => privateDecrypt(fastify.privateKey, data));
    fastify.decorate('encrypt', (data: BinaryLike): Buffer => {
        const iv = randomBytes(16);
        const cipher = createCipheriv(cipherAlg, sharedKeyBuf, iv);
        const encrypted = Buffer.concat([cipher.update(data), cipher.final()]);
        return Buffer.concat([iv, cipher.getAuthTag(), encrypted]);
    });
    fastify.decorate('decrypt', (secret: Buffer): BinaryLike => {
        const decipher = createDecipheriv(cipherAlg, sharedKeyBuf, secret.subarray(0, 16));
        decipher.setAuthTag(secret.subarray(16, 32));
        return Buffer.concat([decipher.update(secret.subarray(32)), decipher.final()]);
    });
    fastify.decorate('awsCredential', () => ({
        region: fastify.config.AWS_REGION,
        credentials: {
            accessKeyId: fastify.config.AWS_ACCESS_KEY_ID,
            secretAccessKey: fastify.config.AWS_SECRET_ACCESS_KEY,
        },
    }));

    fastify.addHook('onRequest', async request => {
        request.contextBag = {};
    });
});

declare module 'fastify' {
    export interface FastifyInstance {
        publicKey: string;
        privateKey: string;
        passwordHash(
            password: string
        ): string;
        randomDigits(
            length: number
        ): string;
        uriGenerator(
            uri: string,
            baseURL?: string
        ): string;
        publicEncrypt(
            data: Buffer
        ): Buffer;
        privateDecrypt(
            data: Buffer
        ): Buffer;
        encrypt(data: BinaryLike): Buffer;
        decrypt(secret: Buffer): BinaryLike;
        awsCredential(): {
            region: string;
            credentials: {
                accessKeyId: string,
                secretAccessKey: string,
            },
        };
        httpStatusCodes: typeof StatusCodes;
    }
}
