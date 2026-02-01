/* eslint-disable no-unused-vars */
import fp from 'fastify-plugin';
import fastifyEnv from '@fastify/env';

declare module 'fastify' {
    interface FastifyInstance {
        config: {
            APP_ENV: 'local' | 'dev' | 'stage' | 'prod',
            APP_URL: string;
            APP_KEY: string;
            APP_NAME: string;
            APP_PROXY_URL: string;
            APP_ADMIN_URL: string;
            APP_EMAIL_FROM: string;

            DATABASE_URL: string;

            REDIS_HOST: string;
            REDIS_PASS: string;
            REDIS_PORT: number;
            REDIS_PREFIX: string;

            AWS_REGION: string;
            AWS_BUCKET: string;
            AWS_BUCKET_REGION: string;
            AWS_ACCESS_KEY_ID: string;
            AWS_SECRET_ACCESS_KEY: string;

            AWS_SNS_TOPIC_EMAIL: string;
            AWS_SNS_TOPIC_PUSH: string;
        };
    }
}

export default fp(async fastify => {
    const c = {
        dotenv: true,
        schema: {
            type: 'object',
            required: [
                'APP_ENV',
                'APP_URL',
                'APP_NAME',
                'APP_ADMIN_URL',
                'APP_EMAIL_FROM',

                'DATABASE_URL',

                'AWS_REGION',
                'AWS_ACCESS_KEY_ID',
                'AWS_SECRET_ACCESS_KEY',

                'AWS_SNS_TOPIC_EMAIL',
                'AWS_SNS_TOPIC_PUSH',
            ],
            properties: {
                APP_ENV: {
                    type: 'string',
                    default: 'prod',
                },
                APP_URL: {
                    type: 'string',
                    default: 'http://localhost',
                },
                APP_NAME: {
                    type: 'string',
                    default: 'Fastify-Api-Base',
                },
                APP_PROXY_URL: {
                    type: 'string',
                    default: 'http://localhost',
                },
                APP_ADMIN_URL: {
                    type: 'string',
                    default: 'http://localhost',
                },
                APP_EMAIL_FROM: {
                    type: 'string',
                    default: 'service@westarx.com',
                },
                APP_KEY: {
                    type: 'string',
                },
                DATABASE_URL: {
                    type: 'string',
                    default: 'mysql://localhost:3306/westartx',
                },
                REDIS_HOST: {
                    type: 'string',
                    default: '127.0.0.1',
                },
                REDIS_PASS: {
                    type: 'string',
                    default: null,
                },
                REDIS_PREFIX: {
                    type: 'string',
                    default: 'develop',
                },
                REDIS_PORT: {
                    type: 'integer',
                    default: 6379,
                },
                AWS_REGION: {
                    type: 'string',
                },
                AWS_BUCKET_REGION: {
                    type: 'string',
                },
                AWS_BUCKET: {
                    type: 'string',
                },
                AWS_ACCESS_KEY_ID: {
                    type: 'string',
                },
                AWS_SECRET_ACCESS_KEY: {
                    type: 'string',
                },
                AWS_SNS_TOPIC_EMAIL: {
                    type: 'string',
                },
                AWS_SNS_TOPIC_PUSH: {
                    type: 'string',
                },
            },
        },
    };

    fastify.register(fastifyEnv, c);
});
