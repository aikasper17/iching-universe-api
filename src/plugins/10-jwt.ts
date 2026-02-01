import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';

export type JwtUser = {
    id: number,
    roles?: string[],
    permissions?: string[],
    uuid: string,
    email: string,
    level: number,
    identity: number,
    isEmailVerified: boolean,
    isPhoneVerified: boolean,
    iss: string,
    iat: number,
    exp: number,
}

export default fp(async fastify => {
    const {privateKey, publicKey} = fastify;

    fastify.register(fastifyJwt, {
        secret: {
            private: privateKey,
            public: publicKey,
        },
        sign: {
            iss: `${fastify.config.APP_ENV}.hnl.backend`,
            expiresIn: '30d',
        },
    });
});

declare module '@fastify/jwt' {
    // eslint-disable-next-line no-unused-vars
    interface FastifyJWT {
        user: JwtUser
    }
}
