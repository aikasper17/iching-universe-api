import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'

const adminStatsRoutes: FastifyPluginAsync = async (fastify) => {
    // Dashboard 總覽
    fastify.get('/dashboard', { preHandler: requireAdmin }, async () => {
        const [
            totalUsers,
            totalTeachers,
            totalDivinations,
            totalAppointments,
            activeSubscriptions,
            totalRevenue
        ] = await Promise.all([
            // 總用戶數
            fastify.prisma.user.count(),
            
            // 總老師數（已認證）
            fastify.prisma.teacher.count({ where: { status: 'ACTIVE' } }),
            
            // 總起卦次數
            fastify.prisma.divination.count(),
            
            // 總預約數
            fastify.prisma.appointment.count(),
            
            // 有效訂閱數
            fastify.prisma.userSubscription.count({
                where: {
                    status: 'ACTIVE',
                    expiresAt: { gte: new Date() }
                }
            }),
            
            // 總收入（已完成付款）
            fastify.prisma.payment.aggregate({
                where: { status: 'COMPLETED' },
                _sum: { amount: true }
            })
        ])

        // 近 7 天新增用戶
        const sevenDaysAgo = new Date()
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

        const newUsers = await fastify.prisma.user.count({
            where: {
                createdAt: { gte: sevenDaysAgo }
            }
        })

        // 近 30 天起卦數
        const thirtyDaysAgo = new Date()
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

        const recentDivinations = await fastify.prisma.divination.count({
            where: {
                createdAt: { gte: thirtyDaysAgo }
            }
        })

        return {
            success: true,
            data: {
                overview: {
                    totalUsers,
                    totalTeachers,
                    totalDivinations,
                    totalAppointments,
                    activeSubscriptions,
                    totalRevenue: totalRevenue._sum.amount || 0
                },
                recent: {
                    newUsers7d: newUsers,
                    divinations30d: recentDivinations
                }
            }
        }
    })

    // 用戶增長趨勢（按日）
    fastify.get('/users/growth', { preHandler: requireAdmin }, async (request) => {
        const { days = '30' } = request.query as { days?: string }
        
        const daysAgo = new Date()
        daysAgo.setDate(daysAgo.getDate() - parseInt(days))

        const users = await fastify.prisma.user.findMany({
            where: {
                createdAt: { gte: daysAgo }
            },
            select: {
                createdAt: true
            }
        })

        // 按日期分組統計
        const growth: Record<string, number> = {}
        users.forEach(user => {
            const date = user.createdAt.toISOString().split('T')[0]
            growth[date] = (growth[date] || 0) + 1
        })

        return { success: true, data: growth }
    })

    // 起卦方法統計
    fastify.get('/divinations/methods', { preHandler: requireAdmin }, async () => {
        const methods = await fastify.prisma.divination.groupBy({
            by: ['methodId'],
            _count: true
        })

        const methodsWithNames = await Promise.all(
            methods.map(async (m) => {
                const method = await fastify.prisma.divinationMethod.findUnique({
                    where: { id: m.methodId }
                })
                return {
                    method: method?.nameZh || 'Unknown',
                    count: m._count
                }
            })
        )

        return { success: true, data: methodsWithNames }
    })

    // 收入統計（按月）
    fastify.get('/revenue/monthly', { preHandler: requireAdmin }, async (request) => {
        const { months = '12' } = request.query as { months?: string }

        const monthsAgo = new Date()
        monthsAgo.setMonth(monthsAgo.getMonth() - parseInt(months))

        const payments = await fastify.prisma.payment.findMany({
            where: {
                status: 'COMPLETED',
                completedAt: { gte: monthsAgo }
            },
            select: {
                amount: true,
                completedAt: true
            }
        })

        // 按月份分組
        const revenue: Record<string, number> = {}
        payments.forEach(p => {
            if (p.completedAt) {
                const month = p.completedAt.toISOString().substring(0, 7) // YYYY-MM
                revenue[month] = (revenue[month] || 0) + p.amount
            }
        })

        return { success: true, data: revenue }
    })

    // 老師排行榜（按評分）
    fastify.get('/teachers/ranking', { preHandler: requireAdmin }, async () => {
        const teachers = await fastify.prisma.teacher.findMany({
            where: { status: 'ACTIVE' },
            select: {
                id: true,
                displayName: true,
                averageRating: true,
                totalSessions: true,
                _count: {
                    select: { reviews: true }
                }
            },
            orderBy: { averageRating: 'desc' },
            take: 10
        })

        return { success: true, data: teachers }
    })
}

export default adminStatsRoutes
