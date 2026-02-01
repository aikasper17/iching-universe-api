import fastifyPlugin from 'fastify-plugin'
import fastifyAuth from '@fastify/auth'
import { FastifyRequest } from 'fastify'
import { UserRole } from '@prisma/client'

export default fastifyPlugin(async fastify => {
    fastify.decorateRequest('userRole', null)
    fastify.decorateRequest('isAdmin', false)

    fastify.register(fastifyAuth)

    fastify.decorate('authenticate', async (request: FastifyRequest) => {
        const {
            headers: { authorization },
            cookies: { token },
        } = request

        const tokenInQuery = (request.query as {token?: string}).token

        if (
            typeof authorization === 'undefined'
            && typeof token === 'undefined'
            && typeof tokenInQuery === 'undefined'
        ) {
            throw new Error('AUTHORIZATION_TOKEN_NOT_SHOWN')
        }

        let jwtToken: string = token || ''

        if (authorization) {
            jwtToken = authorization.replace(/^Bearer ((?:\.?(?:[A-Za-z0-9-_]+)){3})$/, '$1')
        }

        if (tokenInQuery && !jwtToken) {
            jwtToken = tokenInQuery
        }

        try {
            request.user = fastify.jwt.verify(jwtToken)
            const user = await fastify.prisma.user.findFirstOrThrow({
                where: {
                    id: String(request.user.id),
                },
                select: {
                    id: true,
                    role: true,
                },
            })

            request.userRole = user.role
            request.isAdmin = user.role === UserRole.ADMIN
        } catch (error: any) {
            throw new Error('EXPIRED_RESOURCES: ' + error.message)
        }
    })

    fastify.decorate('allowSkipAuth', async (request: FastifyRequest) => {
        request.log.debug('none authenticate request')
    })
})

declare module 'fastify' {
    export interface FastifyInstance {
        authenticate: any
        allowSkipAuth: any
    }

    export interface FastifyRequest {
        userRole: UserRole | null
        isAdmin: boolean
    }
}
