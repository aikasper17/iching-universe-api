import Fastify from 'fastify'
import { PrismaClient } from '@prisma/client'

const fastify = Fastify({
    logger: {
        level: process.env.LOG_LEVEL || 'info'
    }
})

// Prisma instance
export const prisma = new PrismaClient()

// Plugins
fastify.register(import('@fastify/cors'), {
    origin: true
})

fastify.register(import('@fastify/jwt'), {
    secret: process.env.JWT_SECRET || 'change-me-in-production'
})

// Health check
fastify.get('/health', async () => {
    return { status: 'ok', timestamp: new Date().toISOString() }
})

// Routes
fastify.register(import('./routes/auth.js'), { prefix: '/api/auth' })
fastify.register(import('./routes/hexagram.js'), { prefix: '/api/hexagram' })
fastify.register(import('./routes/divination.js'), { prefix: '/api/divination' })
fastify.register(import('./routes/stroke.js'), { prefix: '/api/stroke' })
fastify.register(import('./routes/subscriptions.js'), { prefix: '/api/subscriptions' })
fastify.register(import('./routes/credits.js'), { prefix: '/api/credits' })
fastify.register(import('./routes/teachers.js'), { prefix: '/api/teachers' })
fastify.register(import('./routes/appointments.js'), { prefix: '/api/appointments' })
fastify.register(import('./routes/ads.js'), { prefix: '/api/ads' })

// Admin Routes
fastify.register(import('./routes/admin/index.js'), { prefix: '/api/admin' })

// Start server
const start = async () => {
    try {
        const port = Number(process.env.PORT) || 3000
        await fastify.listen({ port, host: '0.0.0.0' })
        console.log(`🚀 Server running on http://localhost:${port}`)
    } catch (err) {
        fastify.log.error(err)
        process.exit(1)
    }
}

start()
