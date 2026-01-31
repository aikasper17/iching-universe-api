import S from 'fluent-json-schema';
import {FastifyPluginAsync} from 'fastify';
import userRepository from '../../models/User.js';
import {contentType, lookup} from 'mime-types';
import sharp from 'sharp';
import {addSeconds, getUnixTime} from 'date-fns';
import {PutObjectCommand, S3Client} from '@aws-sdk/client-s3';
import { Prisma } from '@prisma/client';

const auth: FastifyPluginAsync = async (fastify): Promise<void> => {
  const userRepo = userRepository(fastify.prisma);

  fastify.get<{
    Params: {
      account: string,
    }
  }>('/available/account/:account', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{token: []}],
      summary: '檢查帳號是否可用',
      tags: ['auth'],
      params: S.object().prop('account', S.string().required()),
      response: {
        201: {
          type: 'null',
          description: 'good to use',
        },
        406: S.object().additionalProperties(true).description('not available'),
      },
    },
  }, async (request, reply) => {
    const {
      isAdmin,
      params: {
        account,
      }
    } = request;

    if (isAdmin === false) {
      return reply.forbidden('No permission for this action');
    }

    const exists = await fastify.prisma.user.count({
      where: {
        account,
      }
    })

    if (exists > 0) {
      return reply.notAcceptable();
    }

    return reply.code(201).send();
  });

  fastify.get<{
    Params: {
      userId: string,
    }
  }>('/:userId(^me$|^\\d{1,})', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{token: []}],
      summary: '取得帳號資料',
      description: `
      userId: me | number
      `,
      tags: ['auth'],
      params: S.object().prop('userId', S.anyOf([
        S.string().enum(['me']),
        S.number().minimum(1),
      ])),
      response: {
        default: S.object().additionalProperties(true),
      },
    },
  }, async (request, reply) => {
    const {user: {id}, isAdmin, params} = request;

    if (params.userId !== 'me' && (isAdmin === false)) {
      return reply.forbidden('No permission for this action');
    }

    let userId = id;

    if ((params.userId !== 'me') && isAdmin) {
      userId = Number(params.userId);
    }

    const user = await userRepo.me({id: userId});

    return reply.send({userId, user});
  });

  fastify.put<{
    Params: {
      userId: string,
    },
    Body: {
      payload: Partial<{
        name: string,
        email: string,
        phone: string,
        account: string,
        birthday: string,
        roleIds: number[],
      }>
    }
  }>('/:userId(^me$|^\\d{1,})', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{token: []}],
      summary: '更新帳號資料',
      description: `
      userId: me | number
      `,
      tags: ['auth'],
      params: S.object().prop('userId', S.anyOf([
        S.string().enum(['me']),
        S.number().minimum(1),
      ])),
      body: S.object()
        .prop('payload', S.object()
          .prop('name', S.string())
          .prop('email', S.string().format('email'))
          .prop('phone', S.string())
          .prop('account', S.string())
          .prop('birthday', S.string().format('date'))
          
          .prop('roleIds', S.array().items(S.number())),
        ),
      response: {
        default: {
          type: 'null',
        },
      },
    },
  }, async (request, reply) => {
    const {user, isAdmin, params} = request;

    if (params.userId !== 'me' && (isAdmin === false)) {
      return reply.forbidden('No permission for this action');
    }

    let id: number = user.id;

    if ((params.userId !== 'me') && isAdmin) {
      id = Number(params.userId);
    }

    const {
      body: {
        payload: {
          name,
          email,
          phone,
          account,
          roleIds,
        }
      }
    } = request;

    const data: Prisma.UserUpdateInput = {
      name,
      email,
      phone,
      account,
    };

    if (request.body.payload.birthday) {
      data.birthday = new Date(request.body.payload.birthday);
    }

    if (roleIds && roleIds.length > 0) {
      data.roles = {
        set: roleIds.flatMap(r => ({id: r})),
      }
    }

    if (roleIds && roleIds.length === 0) {
      data.roles = {
        set: [],
      }
    }

    await fastify.prisma.user.update({
      where: {id},
      data,
    });

    return reply.status(fastify.httpStatusCodes.ACCEPTED).send();
  });

  fastify.put<{
    Params: {
      userId: string,
    },
    Body: {
      payload: {
        picture: string,
      }
    }
  }>('/:userId(^me$|^\\d{1,})/avatar', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{token: []}],
      summary: '更新帳號圖片',
      response: {
        200: S.object()
          .prop('avatar', S.string().format('url'))
          .description('account avatar'),
      },
      body: S.object()
        .prop('payload', S.object()
          .prop('picture', S.string().required().description('BASE64 encoded image')),
        ),
      tags: ['user', 'auth'],
    },
  }, async (request, reply) => {
    const {body: {payload}} = request;
    const {user, isAdmin, params} = request;

    if (params.userId !== 'me' && (isAdmin === false)) {
      return reply.forbidden('No permission for this action');
    }

    let id: number = user.id;

    if ((params.userId !== 'me') && isAdmin) {
      id = Number(params.userId);
    }

    const fileType = lookup('webp') || lookup('bin');
    const picture = sharp(Buffer.from(payload.picture, 'base64'));

    const u = await fastify.prisma.user.findUniqueOrThrow({
      where: {id},
    });

    const updatedAt = addSeconds(u.updatedAt, 1);

    const avatar = await picture
      .resize({
        width: 500,
      })
      .webp()
      .toBuffer();

    const avatarUri = `avatar/${request.id}-${user.id}.webp`;
    const outputUri = `${avatarUri}?t=${getUnixTime(updatedAt)}`;

    const s3 = new S3Client({
      region: fastify.config.AWS_BUCKET_REGION || fastify.config.AWS_REGION,
      credentials: {
        accessKeyId: fastify.config.AWS_ACCESS_KEY_ID,
        secretAccessKey: fastify.config.AWS_SECRET_ACCESS_KEY,
      },
      forcePathStyle: true,
    });

    const command = new PutObjectCommand({
      Bucket: fastify.config.AWS_BUCKET,
      Body: avatar,
      Key: avatarUri,
      ContentType: contentType(fileType as string) || undefined,
    });

    await s3.send(command);
    await fastify.prisma.user.update({
      where: {id},
      data: {
        avatar: outputUri,
      },
    });

    return reply.send({
      avatar: outputUri,
    });
  });
};

export default auth;
