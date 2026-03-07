import { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdmin } from '../../middlewares/admin.js'
import { createAuditLog, extractRequestInfo } from '../../utils/audit.js'

// Schema validation
const adConfigSchema = z.object({
    dailyFreeDivinations: z.number().int().min(0).max(100),
    dailyAdLimit: z.number().int().min(0).max(50),
    adRewardDivinations: z.number().int().min(1).max(10),
    admobAppId: z.string().optional(),
    admobRewardedAdUnitId: z.string().optional(),
    adSystemEnabled: z.boolean(),
})

const adminAdsRoutes: FastifyPluginAsync = async (fastify) => {
    // 1. 取得廣告配置
    fastify.get('/config', { preHandler: requireAdmin }, async (request, reply) => {
        let config = await fastify.prisma.adConfig.findFirst({
            where: { key: 'default' },
        })

        if (!config) {
            config = await fastify.prisma.adConfig.create({
                data: {
                    key: 'default',
                    dailyFreeDivinations: 1,
                    dailyAdLimit: 5,
                    adRewardDivinations: 1,
                    adSystemEnabled: true,
                },
            })
        }

        return {
            success: true,
            data: {
                dailyFreeDivinations: config.dailyFreeDivinations,
                dailyAdLimit: config.dailyAdLimit,
                adRewardDivinations: config.adRewardDivinations,
                admobAppId: config.admobAppId || '',
                admobRewardedAdUnitId: config.admobRewardedAdUnitId || '',
                adSystemEnabled: config.adSystemEnabled,
                updatedAt: config.updatedAt.toISOString(),
            }
        }
    })

    // 2. 更新廣告配置
    fastify.put('/config', { preHandler: requireAdmin }, async (request, reply) => {
        const userId = (request.user as any).id

        let body
        try {
            body = adConfigSchema.parse(request.body)
        } catch (err) {
            return reply.code(400).send({
                success: false,
                error: { code: 'INVALID_BODY', message: 'Invalid request body' }
            })
        }

        // 更新或建立配置
        await fastify.prisma.adConfig.upsert({
            where: { key: 'default' },
            create: {
                key: 'default',
                ...body,
            },
            update: body,
        })

        // 記錄審計日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId: userId,
            action: 'UPDATE',
            resource: 'ad_config',
            resourceId: 'default',
            changes: body as any,
            ipAddress,
            userAgent,
        })

        return {
            success: true,
            message: '廣告配置已更新',
        }
    })

    // 3. 廣告統計
    fastify.get('/stats', { preHandler: requireAdmin }, async (request, reply) => {
        const query = request.query as any
        const startDate = query.startDate ? new Date(query.startDate) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
        const endDate = query.endDate ? new Date(query.endDate) : new Date()

        // 總觀看數
        const totalViews = await fastify.prisma.adView.count({
            where: {
                createdAt: {
                    gte: startDate,
                    lte: endDate,
                },
            },
        })

        // 總獎勵數
        const totalRewards = await fastify.prisma.adView.count({
            where: {
                createdAt: {
                    gte: startDate,
                    lte: endDate,
                },
                rewardGranted: true,
            },
        })

        // 已驗證數
        const verifiedViews = await fastify.prisma.adView.count({
            where: {
                createdAt: {
                    gte: startDate,
                    lte: endDate,
                },
                serverVerified: true,
            },
        })

        const failedViews = totalViews - totalRewards

        // Top 用戶
        const topUsersData = await fastify.prisma.adView.groupBy({
            by: ['userId'],
            where: {
                createdAt: {
                    gte: startDate,
                    lte: endDate,
                },
            },
            _count: {
                id: true,
            },
            orderBy: {
                _count: {
                    id: 'desc',
                },
            },
            take: 10,
        })

        const topUsers = await Promise.all(
            topUsersData.map(async (item) => {
                const user = await fastify.prisma.user.findUnique({
                    where: { id: item.userId },
                    select: {
                        id: true,
                        displayName: true,
                        email: true,
                    },
                })

                const rewardCount = await fastify.prisma.adView.count({
                    where: {
                        userId: item.userId,
                        createdAt: {
                            gte: startDate,
                            lte: endDate,
                        },
                        rewardGranted: true,
                    },
                })

                return {
                    userId: item.userId,
                    displayName: user?.displayName || 'Unknown',
                    email: user?.email || '',
                    viewCount: item._count.id,
                    rewardCount,
                }
            })
        )

        // 每日統計
        const dailyViews = await fastify.prisma.adView.findMany({
            where: {
                createdAt: {
                    gte: startDate,
                    lte: endDate,
                },
            },
            select: {
                createdAt: true,
                rewardGranted: true,
            },
        })

        const dailyStatsMap = new Map<string, { views: number; rewards: number }>()

        dailyViews.forEach((view) => {
            const dateKey = view.createdAt.toISOString().split('T')[0]
            if (!dailyStatsMap.has(dateKey)) {
                dailyStatsMap.set(dateKey, { views: 0, rewards: 0 })
            }
            const stats = dailyStatsMap.get(dateKey)!
            stats.views += 1
            if (view.rewardGranted) {
                stats.rewards += 1
            }
        })

        const dailyStats = Array.from(dailyStatsMap.entries())
            .map(([date, stats]) => ({
                date,
                views: stats.views,
                rewards: stats.rewards,
            }))
            .sort((a, b) => a.date.localeCompare(b.date))

        return {
            success: true,
            data: {
                totalViews,
                totalRewards,
                verifiedViews,
                failedViews,
                topUsers,
                dailyStats,
            }
        }
    })
}

export default adminAdsRoutes
