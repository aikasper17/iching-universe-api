import { FastifyPluginAsync } from 'fastify'

const subscriptionRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有訂閱方案
    fastify.get('/plans', async () => {
        const plans = await fastify.prisma.subscriptionPlan.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' }
        })

        return { success: true, data: plans }
    })

    // 訂閱方案
    fastify.post<{ Body: { planId: string } }>('/subscribe', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify()
            } catch (err) {
                reply.status(401).send({
                    success: false,
                    error: { code: 'UNAUTHORIZED', message: '請先登入' }
                })
            }
        }
    }, async (request, reply) => {
        const userId = (request.user as any).id
        const { planId } = request.body

        const plan = await fastify.prisma.subscriptionPlan.findUnique({
            where: { id: planId }
        })

        if (!plan || !plan.isActive) {
            return reply.status(404).send({
                success: false,
                error: { code: 'PLAN_NOT_FOUND', message: '方案不存在或已停用' }
            })
        }

        // 檢查是否已有有效訂閱
        const existingSubscription = await fastify.prisma.userSubscription.findFirst({
            where: {
                userId,
                status: 'ACTIVE',
                expiresAt: { gte: new Date() }
            }
        })

        if (existingSubscription) {
            return reply.status(400).send({
                success: false,
                error: { code: 'ALREADY_SUBSCRIBED', message: '已有有效訂閱' }
            })
        }

        const now = new Date()
        const expiresAt = new Date(now.getTime() + plan.duration * 24 * 60 * 60 * 1000)

        // 建立訂閱
        const subscription = await fastify.prisma.userSubscription.create({
            data: {
                userId,
                planId,
                status: 'ACTIVE',
                startedAt: now,
                expiresAt,
                autoRenew: false
            }
        })

        // 更新使用者訂閱層級
        await fastify.prisma.user.update({
            where: { id: userId },
            data: {
                subscriptionTier: plan.tier,
                subscriptionExpiresAt: expiresAt
            }
        })

        return { success: true, data: subscription }
    })

    // 我的訂閱
    fastify.get('/my', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify()
            } catch (err) {
                reply.status(401).send({
                    success: false,
                    error: { code: 'UNAUTHORIZED', message: '請先登入' }
                })
            }
        }
    }, async (request) => {
        const userId = (request.user as any).id

        const subscriptions = await fastify.prisma.userSubscription.findMany({
            where: { userId },
            include: { plan: true },
            orderBy: { createdAt: 'desc' }
        })

        return { success: true, data: subscriptions }
    })

    // 取消訂閱
    fastify.post<{ Body: { subscriptionId: string } }>('/cancel', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify()
            } catch (err) {
                reply.status(401).send({
                    success: false,
                    error: { code: 'UNAUTHORIZED', message: '請先登入' }
                })
            }
        }
    }, async (request, reply) => {
        const userId = (request.user as any).id
        const { subscriptionId } = request.body

        const subscription = await fastify.prisma.userSubscription.findUnique({
            where: { id: subscriptionId }
        })

        if (!subscription || subscription.userId !== userId) {
            return reply.status(404).send({
                success: false,
                error: { code: 'SUBSCRIPTION_NOT_FOUND', message: '訂閱不存在' }
            })
        }

        await fastify.prisma.userSubscription.update({
            where: { id: subscriptionId },
            data: {
                status: 'CANCELLED',
                cancelledAt: new Date(),
                autoRenew: false
            }
        })

        return { success: true, message: '已取消訂閱' }
    })
}

export default subscriptionRoutes
