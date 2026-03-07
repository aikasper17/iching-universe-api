import { FastifyPluginAsync } from 'fastify'
import teachersRoutes from './teachers.js'
import usersRoutes from './users.js'
import plansRoutes from './plans.js'
import packagesRoutes from './packages.js'
import statsRoutes from './stats.js'
import auditRoutes from './audit.js'
import hexagramsRoutes from './hexagrams.js'
import adsRoutes from './ads.js'
import adminsRoutes from './admins.js'

const adminRoutes: FastifyPluginAsync = async (fastify) => {
    fastify.register(teachersRoutes, { prefix: '/teachers' })
    fastify.register(usersRoutes, { prefix: '/users' })
    fastify.register(plansRoutes, { prefix: '/plans' })
    fastify.register(packagesRoutes, { prefix: '/packages' })
    fastify.register(statsRoutes, { prefix: '/stats' })
    fastify.register(auditRoutes, { prefix: '/audit' })
    fastify.register(hexagramsRoutes, { prefix: '/hexagrams' })
    fastify.register(adsRoutes, { prefix: '/ads' })
    fastify.register(adminsRoutes, { prefix: '/admins' })
}

export default adminRoutes
