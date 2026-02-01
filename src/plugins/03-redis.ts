import fp from 'fastify-plugin';
import fastifyRedis, {FastifyRedisPluginOptions} from '@fastify/redis';

export default fp<FastifyRedisPluginOptions>(async fastify => {
    fastify.register(fastifyRedis, {
        host: fastify.config.REDIS_HOST,
        port: fastify.config.REDIS_PORT,
        password: fastify.config.REDIS_PASS,
        keyPrefix: fastify.config.REDIS_PREFIX,
    });
});
