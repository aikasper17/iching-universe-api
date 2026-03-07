import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'

const adminAuditRoutes: FastifyPluginAsync = async (fastify) => {
    // 查詢操作日誌（分頁）
    fastify.get('/', { preHandler: requireAdmin }, async (request) => {
        const {
            page = '1',
            limit = '50',
            adminId,
            action,
            resource,
            startDate,
            endDate
        } = request.query as {
            page?: string
            limit?: string
            adminId?: string
            action?: string
            resource?: string
            startDate?: string
            endDate?: string
        }

        const skip = (parseInt(page) - 1) * parseInt(limit)
        const take = parseInt(limit)

        const where: any = {}

        if (adminId) where.adminId = adminId
        if (action) where.action = action
        if (resource) where.resource = resource

        if (startDate || endDate) {
            where.createdAt = {}
            if (startDate) where.createdAt.gte = new Date(startDate)
            if (endDate) where.createdAt.lte = new Date(endDate)
        }

        const [logs, total] = await Promise.all([
            fastify.prisma.auditLog.findMany({
                where,
                skip,
                take,
                include: {
                    admin: {
                        select: {
                            id: true,
                            email: true,
                            displayName: true
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            }),
            fastify.prisma.auditLog.count({ where })
        ])

        return {
            success: true,
            data: {
                logs,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        }
    })

    // 查詢特定管理員的操作記錄
    fastify.get<{ Params: { adminId: string } }>('/admin/:adminId', {
        preHandler: requireAdmin
    }, async (request) => {
        const { adminId } = request.params
        const { days = '30' } = request.query as { days?: string }

        const daysAgo = new Date()
        daysAgo.setDate(daysAgo.getDate() - parseInt(days))

        const logs = await fastify.prisma.auditLog.findMany({
            where: {
                adminId,
                createdAt: { gte: daysAgo }
            },
            orderBy: { createdAt: 'desc' },
            take: 100
        })

        // 統計
        const stats = {
            total: logs.length,
            byAction: {} as Record<string, number>,
            byResource: {} as Record<string, number>
        }

        logs.forEach(log => {
            stats.byAction[log.action] = (stats.byAction[log.action] || 0) + 1
            stats.byResource[log.resource] = (stats.byResource[log.resource] || 0) + 1
        })

        return {
            success: true,
            data: {
                logs,
                stats
            }
        }
    })

    // 查詢特定資源的操作記錄
    fastify.get<{ Params: { resource: string; resourceId: string } }>(
        '/resource/:resource/:resourceId',
        { preHandler: requireAdmin },
        async (request) => {
            const { resource, resourceId } = request.params

            const logs = await fastify.prisma.auditLog.findMany({
                where: {
                    resource,
                    resourceId
                },
                include: {
                    admin: {
                        select: {
                            id: true,
                            email: true,
                            displayName: true
                        }
                    }
                },
                orderBy: { createdAt: 'desc' },
                take: 50
            })

            return { success: true, data: logs }
        }
    )

    // 操作統計
    fastify.get('/stats', { preHandler: requireAdmin }, async (request) => {
        const { days = '30' } = request.query as { days?: string }

        const daysAgo = new Date()
        daysAgo.setDate(daysAgo.getDate() - parseInt(days))

        const logs = await fastify.prisma.auditLog.findMany({
            where: {
                createdAt: { gte: daysAgo }
            },
            select: {
                action: true,
                resource: true,
                adminId: true,
                createdAt: true
            }
        })

        // 統計
        const stats = {
            total: logs.length,
            byAction: {} as Record<string, number>,
            byResource: {} as Record<string, number>,
            byAdmin: {} as Record<string, number>,
            byDay: {} as Record<string, number>
        }

        logs.forEach(log => {
            stats.byAction[log.action] = (stats.byAction[log.action] || 0) + 1
            stats.byResource[log.resource] = (stats.byResource[log.resource] || 0) + 1
            stats.byAdmin[log.adminId] = (stats.byAdmin[log.adminId] || 0) + 1

            const day = log.createdAt.toISOString().split('T')[0]
            stats.byDay[day] = (stats.byDay[day] || 0) + 1
        })

        // 取得管理員資訊
        const adminIds = Object.keys(stats.byAdmin)
        const admins = await fastify.prisma.user.findMany({
            where: { id: { in: adminIds } },
            select: { id: true, email: true, displayName: true }
        })

        const adminMap = Object.fromEntries(
            admins.map(a => [a.id, a])
        )

        const byAdminWithInfo = Object.entries(stats.byAdmin).map(([id, count]) => ({
            admin: adminMap[id],
            count
        }))

        return {
            success: true,
            data: {
                ...stats,
                byAdmin: byAdminWithInfo
            }
        }
    })
}

export default adminAuditRoutes
