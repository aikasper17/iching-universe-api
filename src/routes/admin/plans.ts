import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'
import { createAuditLog, extractRequestInfo, getChanges } from '../../utils/audit.js'

interface PlanBody {
    tier: 'TIER1' | 'TIER2'
    nameZh: string
    nameEn: string
    description: string
    price: number
    duration: number
    features: string[]
    dailyDivinations: number
    aiInterpretations: boolean
    teacherConsult: boolean
    isActive?: boolean
    sortOrder?: number
}

const adminPlanRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有方案（含停用）
    fastify.get('/', { preHandler: requireAdmin }, async () => {
        const plans = await fastify.prisma.subscriptionPlan.findMany({
            include: {
                _count: {
                    select: { subscriptions: true }
                }
            },
            orderBy: { sortOrder: 'asc' }
        })

        return { success: true, data: plans }
    })

    // 建立訂閱方案
    fastify.post<{ Body: PlanBody }>('/', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const body = request.body
        const adminId = (request.user as any).id

        const existing = await fastify.prisma.subscriptionPlan.findUnique({
            where: { tier: body.tier }
        })

        if (existing) {
            return reply.status(400).send({
                success: false,
                error: { code: 'TIER_EXISTS', message: '該層級方案已存在' }
            })
        }

        const plan = await fastify.prisma.subscriptionPlan.create({
            data: {
                ...body,
                isActive: body.isActive ?? true,
                sortOrder: body.sortOrder ?? 0
            }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId,
            action: 'CREATE',
            resource: 'subscription_plan',
            resourceId: plan.id,
            metadata: { tier: plan.tier, nameZh: plan.nameZh },
            ipAddress,
            userAgent
        })

        return { success: true, data: plan }
    })

    // 更新訂閱方案
    fastify.put<{ Params: { id: string }; Body: Partial<PlanBody> }>(
        '/:id',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { id } = request.params
            const body = request.body
            const adminId = (request.user as any).id

            const oldPlan = await fastify.prisma.subscriptionPlan.findUnique({
                where: { id }
            })

            if (!oldPlan) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'PLAN_NOT_FOUND', message: '方案不存在' }
                })
            }

            const updated = await fastify.prisma.subscriptionPlan.update({
                where: { id },
                data: body
            })

            // 記錄操作日誌
            const { ipAddress, userAgent } = extractRequestInfo(request)
            const changes = getChanges(oldPlan, updated)

            await createAuditLog(fastify, {
                adminId,
                action: 'UPDATE',
                resource: 'subscription_plan',
                resourceId: id,
                changes,
                ipAddress,
                userAgent
            })

            return { success: true, data: updated }
        }
    )

    // 刪除訂閱方案（軟刪除）
    fastify.delete<{ Params: { id: string } }>('/:id', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { id } = request.params
        const adminId = (request.user as any).id

        const plan = await fastify.prisma.subscriptionPlan.findUnique({
            where: { id }
        })

        if (!plan) {
            return reply.status(404).send({
                success: false,
                error: { code: 'PLAN_NOT_FOUND', message: '方案不存在' }
            })
        }

        const updated = await fastify.prisma.subscriptionPlan.update({
            where: { id },
            data: { isActive: false }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId,
            action: 'DELETE',
            resource: 'subscription_plan',
            resourceId: id,
            changes: {
                isActive: { old: true, new: false }
            },
            metadata: { tier: plan.tier, nameZh: plan.nameZh },
            ipAddress,
            userAgent
        })

        return { success: true, data: updated, message: '方案已停用' }
    })
}

export default adminPlanRoutes
