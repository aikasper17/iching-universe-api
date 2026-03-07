import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'
import { createAuditLog, extractRequestInfo, getChanges } from '../../utils/audit.js'

interface UpdateUserBody {
    userId: string
    role?: 'USER' | 'TEACHER' | 'ADMIN'
    subscriptionTier?: 'FREE' | 'TIER1' | 'TIER2'
    creditsBalance?: number
}

const adminUserRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有用戶（分頁）
    fastify.get('/', { preHandler: requireAdmin }, async (request) => {
        const { page = '1', limit = '20', search, role } = request.query as {
            page?: string
            limit?: string
            search?: string
            role?: string
        }

        const skip = (parseInt(page) - 1) * parseInt(limit)
        const take = parseInt(limit)

        const where: any = {}
        if (search) {
            where.OR = [
                { email: { contains: search } },
                { displayName: { contains: search } }
            ]
        }
        if (role) {
            where.role = role
        }

        const [users, total] = await Promise.all([
            fastify.prisma.user.findMany({
                where,
                skip,
                take,
                select: {
                    id: true,
                    email: true,
                    displayName: true,
                    role: true,
                    subscriptionTier: true,
                    creditsBalance: true,
                    createdAt: true,
                    _count: {
                        select: {
                            divinations: true,
                            appointments: true
                        }
                    }
                },
                orderBy: { createdAt: 'desc' }
            }),
            fastify.prisma.user.count({ where })
        ])

        return {
            success: true,
            data: {
                users,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        }
    })

    // 取得單一用戶詳情
    fastify.get<{ Params: { id: string } }>('/:id', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { id } = request.params

        const user = await fastify.prisma.user.findUnique({
            where: { id },
            include: {
                divinations: {
                    take: 10,
                    orderBy: { createdAt: 'desc' }
                },
                subscriptions: {
                    include: { plan: true },
                    orderBy: { createdAt: 'desc' }
                },
                creditTransactions: {
                    take: 20,
                    orderBy: { createdAt: 'desc' }
                },
                teacher: true,
                appointments: {
                    take: 10,
                    orderBy: { createdAt: 'desc' }
                }
            }
        })

        if (!user) {
            return reply.status(404).send({
                success: false,
                error: { code: 'USER_NOT_FOUND', message: '用戶不存在' }
            })
        }

        return { success: true, data: user }
    })

    // 更新用戶資料（管理員）
    fastify.put<{ Body: UpdateUserBody }>('/', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { userId, role, subscriptionTier, creditsBalance } = request.body
        const adminId = (request.user as any).id

        const oldUser = await fastify.prisma.user.findUnique({
            where: { id: userId }
        })

        if (!oldUser) {
            return reply.status(404).send({
                success: false,
                error: { code: 'USER_NOT_FOUND', message: '用戶不存在' }
            })
        }

        const updateData: any = {}
        if (role) updateData.role = role
        if (subscriptionTier) updateData.subscriptionTier = subscriptionTier
        if (creditsBalance !== undefined) updateData.creditsBalance = creditsBalance

        const updated = await fastify.prisma.user.update({
            where: { id: userId },
            data: updateData
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        const changes = getChanges(oldUser, updated)

        await createAuditLog(fastify, {
            adminId,
            action: 'UPDATE',
            resource: 'user',
            resourceId: userId,
            changes,
            ipAddress,
            userAgent
        })

        return { success: true, data: updated }
    })

    // 調整用戶點數（管理員）
    fastify.post<{ Body: { userId: string; amount: number; description?: string } }>(
        '/credits/adjust',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { userId, amount, description } = request.body
            const adminId = (request.user as any).id

            const user = await fastify.prisma.user.findUnique({
                where: { id: userId }
            })

            if (!user) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'USER_NOT_FOUND', message: '用戶不存在' }
                })
            }

            const newBalance = user.creditsBalance + amount

            if (newBalance < 0) {
                return reply.status(400).send({
                    success: false,
                    error: { code: 'INVALID_AMOUNT', message: '調整後餘額不能為負' }
                })
            }

            const [updatedUser, transaction] = await fastify.prisma.$transaction([
                fastify.prisma.user.update({
                    where: { id: userId },
                    data: { creditsBalance: newBalance }
                }),
                fastify.prisma.creditTransaction.create({
                    data: {
                        userId,
                        type: 'ADMIN',
                        amount,
                        balance: newBalance,
                        description: description || `管理員調整 ${amount > 0 ? '+' : ''}${amount} 點`
                    }
                })
            ])

            // 記錄操作日誌
            const { ipAddress, userAgent } = extractRequestInfo(request)
            await createAuditLog(fastify, {
                adminId,
                action: 'ADJUST_CREDITS',
                resource: 'user',
                resourceId: userId,
                changes: {
                    creditsBalance: { old: user.creditsBalance, new: newBalance }
                },
                metadata: {
                    amount,
                    description,
                    transactionId: transaction.id
                },
                ipAddress,
                userAgent
            })

            return {
                success: true,
                data: { user: updatedUser, transaction }
            }
        }
    )
}

export default adminUserRoutes
