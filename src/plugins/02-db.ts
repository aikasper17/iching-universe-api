import fp from 'fastify-plugin';
import fastifyPrismaClient from 'fastify-prisma-client';

export default fp(async fastify => {
    await fastify.register(fastifyPrismaClient, {
        log: ['local', 'dev', 'stage'].includes(fastify.config.APP_ENV) ? [
            {
                emit: 'event',
                level: 'query',
            },
        ] : undefined,
    });

    if (['local', 'dev', 'stage'].includes(fastify.config.APP_ENV)) {
        fastify.prisma.$on('query', e => {
            fastify.log.debug({...e});
        });
    }
});
