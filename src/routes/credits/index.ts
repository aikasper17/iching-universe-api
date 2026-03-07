import { FastifyPluginAsync } from 'fastify'

const creditRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得點數包列表
    fastify.get('/packages', async () => {
        const packages = await fastify.prisma.creditPackage.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' }
        })

        return { success: true, data: packages }
    })

    // 購買點數（模擬，實際需串金流）
    fastify.post<{ Body: { packageId: string } }>('/purchase', {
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
        const { packageId } = request.body

        const pkg = await fastify.prisma.creditPackage.findUnique({
            where: { id: packageId }
        })

        if (!pkg || !pkg.isActive) {
            return reply.status(404).send({
                success: false,
                error: { code: 'PACKAGE_NOT_FOUND', message: '點數包不存在' }
            })
        }

        const user = await fastify.prisma.user.findUnique({
            where: { id: userId }
        })

        if (!user) {
            return reply.status(404).send({
                success: false,
                error: { code: 'USER_NOT_FOUND', message: '使用者不存在' }
            })
        }

        const totalCredits = pkg.credits + pkg.bonus
        const newBalance = user.creditsBalance + totalCredits

        // Transaction: 更新餘額 + 記錄交易
        const [updatedUser, transaction] = await fastify.prisma.$transaction([
            fastify.prisma.user.update({
                where: { id: userId },
                data: {
                    creditsBalance: newBalance,
                    totalCreditsPurchased: user.totalCreditsPurchased + pkg.credits
                }
            }),
            fastify.prisma.creditTransaction.create({
                data: {
                    userId,
                    type: 'PURCHASE',
                    amount: totalCredits,
                    balance: newBalance,
                    description: `購買 ${pkg.nameZh}（${pkg.credits}+${pkg.bonus}）`
                }
            })
        ])

        return {
            success: true,
            data: {
                transaction,
                balance: updatedUser.creditsBalance
            }
        }
    })

    // 查詢點數餘額
    fastify.get('/balance', {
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

        const user = await fastify.prisma.user.findUnique({
            where: { id: userId },
            select: {
                creditsBalance: true,
                totalCreditsPurchased: true
            }
        })

        return { success: true, data: user }
    })

    // 交易記錄
    fastify.get('/transactions', {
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

        const transactions = await fastify.prisma.creditTransaction.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 50
        })

        return { success: true, data: transactions }
    })
}

export default creditRoutes
