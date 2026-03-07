import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';

// Schema validation
const unlockByAdSchema = z.object({
    adToken: z.string().optional(),
    adUnitId: z.string().optional(),
    platform: z.enum(['web', 'ios', 'android']),
    metadata: z.any().optional(),
});

const adsRoutes: FastifyPluginAsync = async (fastify) => {

    // 1. 檢查廣告可用性
    fastify.get('/availability', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify();
            } catch (err) {
                reply.status(401).send({
                    success: false,
                    error: { code: 'UNAUTHORIZED', message: '請先登入' }
                });
            }
        },
        schema: {
            tags: ['ads'],
            description: '檢查用戶是否可以觀看廣告解鎖卜卦',
        },
        handler: async (request, reply) => {
            const userId = (request.user as any).id;

            // 取得廣告配置
            const adConfig = await fastify.prisma.adConfig.findFirst({
                where: { key: 'default' },
            });

            if (!adConfig || !adConfig.adSystemEnabled) {
                return reply.code(503).send({
                    success: false,
                    error: 'AD_SYSTEM_DISABLED',
                    message: '廣告系統暫時關閉',
                });
            }

            // 取得用戶資料
            const user = await fastify.prisma.user.findUnique({
                where: { id: userId },
                select: {
                    dailyAdViewCount: true,
                    dailyAdViewResetAt: true,
                },
            });

            if (!user) {
                return reply.code(404).send({ 
                    success: false,
                    error: 'USER_NOT_FOUND' 
                });
            }

            // 檢查是否需要重置計數
            const now = new Date();
            const needReset = user.dailyAdViewResetAt < now;

            let dailyAdCount = user.dailyAdViewCount;
            let resetAt = user.dailyAdViewResetAt;

            if (needReset) {
                const tomorrow = new Date(now);
                tomorrow.setHours(24, 0, 0, 0);

                await fastify.prisma.user.update({
                    where: { id: userId },
                    data: {
                        dailyAdViewCount: 0,
                        dailyAdViewResetAt: tomorrow,
                    },
                });

                dailyAdCount = 0;
                resetAt = tomorrow;
            }

            const dailyAdLimit = adConfig.dailyAdLimit;
            const remainingAdViews = Math.max(0, dailyAdLimit - dailyAdCount);
            const canWatchAd = remainingAdViews > 0;

            return {
                success: true,
                canWatchAd,
                dailyAdCount,
                dailyAdLimit,
                remainingAdViews,
                resetAt: resetAt.toISOString(),
            };
        },
    });

    // 2. 觀看廣告並解鎖卜卦
    fastify.post('/unlock', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify();
            } catch (err) {
                reply.status(401).send({
                    success: false,
                    error: { code: 'UNAUTHORIZED', message: '請先登入' }
                });
            }
        },
        schema: {
            tags: ['ads'],
            description: '觀看廣告後解鎖卜卦次數',
        },
        handler: async (request, reply) => {
            const userId = (request.user as any).id;
            
            let body;
            try {
                body = unlockByAdSchema.parse(request.body);
            } catch (err) {
                return reply.code(400).send({
                    success: false,
                    error: 'INVALID_BODY',
                    message: 'Invalid request body',
                });
            }

            // 取得廣告配置
            const adConfig = await fastify.prisma.adConfig.findFirst({
                where: { key: 'default' },
            });

            if (!adConfig || !adConfig.adSystemEnabled) {
                return reply.code(503).send({
                    success: false,
                    error: 'AD_SYSTEM_DISABLED',
                    message: '廣告系統暫時關閉',
                });
            }

            // 取得用戶資料
            const user = await fastify.prisma.user.findUnique({
                where: { id: userId },
            });

            if (!user) {
                return reply.code(404).send({
                    success: false,
                    error: 'USER_NOT_FOUND',
                });
            }

            // 檢查是否需要重置計數
            const now = new Date();
            const needReset = user.dailyAdViewResetAt < now;

            let currentAdCount = user.dailyAdViewCount;

            if (needReset) {
                const tomorrow = new Date(now);
                tomorrow.setHours(24, 0, 0, 0);

                await fastify.prisma.user.update({
                    where: { id: userId },
                    data: {
                        dailyAdViewCount: 0,
                        dailyAdViewResetAt: tomorrow,
                    },
                });

                currentAdCount = 0;
            }

            // 檢查每日廣告次數限制
            if (currentAdCount >= adConfig.dailyAdLimit) {
                return reply.code(429).send({
                    success: false,
                    error: 'AD_LIMIT_REACHED',
                    message: `今日廣告次數已達上限（${adConfig.dailyAdLimit}/${adConfig.dailyAdLimit}）`,
                    resetAt: user.dailyAdViewResetAt.toISOString(),
                });
            }

            // TODO: 未來加入 AdMob SSV 驗證

            // 記錄廣告觀看
            await fastify.prisma.adView.create({
                data: {
                    userId,
                    adProvider: 'ADMOB',
                    adUnitId: body.adUnitId || null,
                    rewardType: 'DIVINATION_UNLOCK',
                    rewardGranted: true,
                    serverVerified: false,
                    platform: body.platform,
                    userAgent: request.headers['user-agent'] || null,
                    ipAddress: request.ip || null,
                    metadata: body.metadata ? body.metadata : undefined,
                },
            });

            // 更新用戶計數
            const updatedUser = await fastify.prisma.user.update({
                where: { id: userId },
                data: {
                    dailyAdViewCount: { increment: 1 },
                    totalAdViews: { increment: 1 },
                    // 重置卜卦計數（給予新的免費次數）
                    dailyDivinationCount: Math.max(
                        0,
                        user.dailyDivinationCount - adConfig.adRewardDivinations
                    ),
                },
                select: {
                    dailyAdViewCount: true,
                    dailyDivinationCount: true,
                },
            });

            const remainingAdViews = Math.max(
                0,
                adConfig.dailyAdLimit - updatedUser.dailyAdViewCount
            );

            // 計算可用卜卦次數
            const availableDivinations = Math.max(
                0,
                adConfig.dailyFreeDivinations - updatedUser.dailyDivinationCount
            );

            return {
                success: true,
                message: `廣告觀看成功，已解鎖 ${adConfig.adRewardDivinations} 次卜卦機會`,
                reward: {
                    type: 'DIVINATION_UNLOCK',
                    amount: adConfig.adRewardDivinations,
                },
                dailyAdCount: updatedUser.dailyAdViewCount,
                remainingAdViews,
                availableDivinations,
            };
        },
    });
};

export default adsRoutes;
