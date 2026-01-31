import S from 'fluent-json-schema';
import {FastifyPluginAsync} from 'fastify';

const systemConfigIndex: FastifyPluginAsync = async (fastify): Promise<void> => {
  const cacheKey = 'public-configs';

  fastify.get<{
    Params: {
      key: string,
    }
  }>('', {
    preHandler: fastify.auth([
      fastify.authenticate,
      fastify.allowSkipAuth,
    ]),
    schema: {
      security: [{apiKey: []}],
      tags: ['system'],
      response: {
        default: S.object()
          .prop('config', S.object()
            .additionalProperties(true),
          ),
      },
      params: S.object()
        .prop('key', S.string().required()),
    },
  }, async (request, reply) => {
    const {isAdmin, params: {key}} = request;

    const cacheExists = await fastify.redis.get(cacheKey);

    if ((cacheExists !== null) && (isAdmin === false)) {
      const configs = JSON.parse(cacheExists);
      return reply.headers({
        'x-cached': '1',
      }).send({config: configs[key]});
    }

    const config = await fastify.prisma.systemConfig.findFirstOrThrow({
      where: {
        key,
        flag: isAdmin ? undefined : true,
        isVisible: isAdmin ? undefined : true,
      },
      select: {
        id: isAdmin,
        key: true,
        flag: true,
        value: true,
      },
    });

    return reply.send({
      config,
    });
  });

  fastify.put<{
    Params: {
      key: string,
    },
    Body: {
      payload: {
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
      params: S.object()
        .prop('key', S.string().required()),
      body: S.object().prop('payload', S.object()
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
    const {isAdmin, body: {payload}, params: {key}} = request;

    if (isAdmin === false) {
      return reply.unauthorized();
    }

    await fastify.prisma.systemConfig.upsert({
      where: {
        key,
      },
      create: {
        key,
        flag: payload.flag,
        value: payload.value,
        isVisible: payload.isVisible,
      },
      update: {
        flag: payload.flag,
        value: payload.value,
        isVisible: payload.isVisible,
      },
    });

    await fastify.redis.del(cacheKey);

    return reply.code(201).send();
  });

  fastify.delete<{
    Params: {
      key: string,
    },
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
      params: S.object()
        .prop('key', S.string().required()),
    },
  }, async (request, reply) => {
    const {isAdmin, params: {key}} = request;

    if (isAdmin === false) {
      return reply.unauthorized();
    }

    await fastify.prisma.systemConfig.delete({
      where: {
        key,
      },
    });

    await fastify.redis.del(cacheKey);

    return reply.code(201);
  });
};

export default systemConfigIndex;
