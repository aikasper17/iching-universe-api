import fp from 'fastify-plugin';
import fastifySwagger from '@fastify/swagger';
// eslint-disable-next-line max-len
import fastifySwaggerUi, {FastifySwaggerUiConfigOptions, FastifySwaggerUiOptions} from '@fastify/swagger-ui';

export default fp(async fastify => {
    if (['dev', 'stage', 'local'].includes(fastify.config.APP_ENV) === false) {
        return;
    }

    const servers = [
        {
            description: '[STAGE] AWS LoadBalancing Server',
            url: 'https://api.sourcekode-dev.com/',
        },
        {
            description: '[PRODUCTION] AWS LoadBalancing Server',
            url: 'https://api.sourcekode-prod.com/',
        },
    ];

    if (['local'].includes(fastify.config.APP_ENV)) {
        servers.unshift({
            description: '[DEVELOPMENT] Localhost',
            url: 'http://127.0.0.1:3000',
        });
    }

    await fastify.register(fastifySwagger, {
        mode: 'dynamic',
        hideUntagged: true,
        openapi: {
            info: {
                title: 'SourceKode API',
                version: 'insider-alpha',
            },
            servers,
            components: {
                securitySchemes: {
                    apiKey: {
                        type: 'apiKey',
                        name: 'apiKey',
                        in: 'header',
                    },
                    token: {
                        type: 'http',
                        scheme: 'bearer',
                        bearerFormat: 'JWT',
                    },
                },
            },
            tags: [
                {
                    name: 'auth', description: 'User authentication APIs',
                },
            ],
        },
    });

    await fastify.register(fastifySwaggerUi, {
        routePrefix: '/api-doc',
        uiConfig: {
            filter: true,
            deepLinking: true,
            useUnsafeMarkdown: true,
            syntaxHighlight: {
                activate: true,
            },
            displayRequestDuration: true,
            operationsSorter: 'method',
        },
    } as FastifySwaggerUiOptions & {
        uiConfig: FastifySwaggerUiConfigOptions | {
            operationsSorter: string,
        }
    });
});
