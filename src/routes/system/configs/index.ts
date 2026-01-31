import S from 'fluent-json-schema';
import {FastifyPluginAsync} from 'fastify';
import {Prisma} from '@prisma/client';
import {readFileSync} from 'fs';

export enum CacheKeys {
  keyReversion = 'key-reversion',
  keyPubKey = 'key-pubkey',
}

const systemConfigIndex: FastifyPluginAsync = async (fastify): Promise<void> => {
  const cacheKey = 'public-configs';

  fastify.get('', {
    preHandler: fastify.auth([
      fastify.authenticate,
      fastify.allowSkipAuth,
    ]),
    schema: {
      security: [{apiKey: [], token: []}],
      tags: ['system'],
      response: {
        default: S.object().additionalProperties(true),
      },
    },
  }, async (request, reply) => {
    const {isAdmin} = request;

    if(isAdmin === false){
      const [cachedReversion, cachedPubKey] = await Promise.all([
        fastify.redis.get(CacheKeys.keyReversion),
        fastify.redis.get(CacheKeys.keyPubKey),
      ]);

      if( (cachedReversion !== null) && (cachedPubKey !== null)){
        return reply.headers({
          'x-cached': '1',
        }).send({
          reversion: JSON.parse(cachedReversion),
          pubKey: JSON.parse(cachedPubKey),
        });
      }

    }

    const configs = await fastify.prisma.systemConfig.findMany({
      where: isAdmin ? undefined : {
          flag: true,
          isVisible: true,
      },
      select: {
          id: isAdmin,
          key: true,
          flag: true,
          value: true,
      },
    });



    let reversion = readFileSync('.git/HEAD').toString().trim();
    if (reversion.indexOf(':') !== -1) {
      reversion = readFileSync('.git/' + reversion.substring(5)).toString().trim();
    }

    const pubKey = fastify.publicKey;

    if (isAdmin === false) {
      await fastify.redis.set(CacheKeys.keyReversion, JSON.stringify(reversion), 'EX', 10 * 60);
      await fastify.redis.set(CacheKeys.keyPubKey, JSON.stringify(pubKey), 'EX', 10 * 60);
    }

    return reply.headers({
        'x-cached': isAdmin ? '0' : '1',
    }).send({
        reversion,
        pubKey,
        configs,
    });
  });

  fastify.post<{
    Body: {
      payload: {
        keys: string[],
      }
    }
  }>('/getBatch', {
    preHandler: fastify.auth([
        fastify.authenticate,
        fastify.allowSkipAuth,
    ]),
    schema: {
        security: [{apiKey: [], token: []}],
        tags: ['system'],
        body: S.object().prop('payload', S.object().prop('keys', S.array().items(S.string()))),
        response: {
          default: S.object().additionalProperties(true),
        },
    },
  }, async (request, reply) => {
    const {isAdmin, body: {payload: {keys}}} = request;
    const cacheExists = await fastify.redis.get(cacheKey);

    if ((cacheExists !== null) && (isAdmin === false)) {
      const configs = JSON.parse(cacheExists) as {
          flag: boolean;
          id: number;
          key: string;
          value: Prisma.JsonValue;
      }[];

      return reply.headers({
          'x-cached': '1',
      }).send({configs: configs.filter(c => keys.includes(c.key))});
    }

    const configs = await fastify.prisma.systemConfig.findMany({
        where: isAdmin ? {
          key: {
            in: keys,
          },
        } : {
          key: {
            in: keys,
          },
            flag: true,
            isVisible: true,
        },
        select: {
            id: isAdmin,
            key: true,
            flag: true,
            value: true,
        },
    });

    return reply.headers({
      'x-cached': isAdmin ? '0' : '1',
    }).send({
      configs,
    });
  });

  fastify.post<{
    Body: {
      payload: {
        key: string,
        value: any,
        flag: boolean,
        isVisible: boolean,
      }
    }
  }>('', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{apiKey: []}],
      tags: ['system'],
      response: {
        default: S.object().additionalProperties(true),
      },
      body: S.object().prop('payload', S.object()
        .prop('key', S.string())
        .prop('value', S.anyOf([
          S.string(),
          S.number(),
          S.array().items(S.anyOf([
            S.string(),
            S.number(),
            S.object().additionalProperties(true),
          ])),
          S.object().additionalProperties(true),
        ]))
        .prop('flag', S.boolean().default(false))
        .prop('isVisible', S.boolean().default(false)),
      ),
    },
  }, async (request, reply) => {
    const {isAdmin, body: {payload}} = request;

    if (isAdmin === false) {
      return reply.unauthorized();
    }

    await fastify.prisma.systemConfig.create({
      data: {
        key: payload.key,
        flag: payload.flag,
        value: payload.value,
        isVisible: payload.isVisible,
      },
    });

    await fastify.redis.del(cacheKey);

    return reply.code(201);
  });

};

export default systemConfigIndex;
