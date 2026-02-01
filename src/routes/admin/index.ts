import { FastifyPluginAsync } from 'fastify'

const adminRoutes: FastifyPluginAsync = async (fastify) => {
    // 子路由
    fastify.register(import('./teachers.js'), { prefix: '/teachers' })
    fastify.register(import('./users.js'), { prefix: '/users' })
    fastify.register(import('./plans.js'), { prefix: '/plans' })
    fastify.register(import('./packages.js'), { prefix: '/packages' })
    fastify.register(import('./stats.js'), { prefix: '/stats' })
    fastify.register(import('./audit.js'), { prefix: '/audit' })
    fastify.register(import('./hexagrams.js'), { prefix: '/hexagrams' })
    fastify.register(import('./ads.js'), { prefix: '/ads' })
}

export default adminRoutes
