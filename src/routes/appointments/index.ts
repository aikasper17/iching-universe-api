import { FastifyPluginAsync } from 'fastify'

interface CreateAppointmentBody {
    teacherId: string
    divinationId?: string
    scheduledAt: string
    duration?: number
    notes?: string
}

interface ReviewBody {
    appointmentId: string
    rating: number
    comment?: string
    isPublic?: boolean
}

const appointmentRoutes: FastifyPluginAsync = async (fastify) => {
    // 建立預約
    fastify.post<{ Body: CreateAppointmentBody }>('/', {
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
        const { teacherId, divinationId, scheduledAt, duration = 60, notes } = request.body

        const teacher = await fastify.prisma.teacher.findUnique({
            where: { id: teacherId }
        })

        if (!teacher || teacher.status !== 'ACTIVE') {
            return reply.status(404).send({
                success: false,
                error: { code: 'TEACHER_NOT_AVAILABLE', message: '老師不存在或不可預約' }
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

        const creditsCost = Math.ceil((teacher.hourlyRate || 100) * (duration / 60))

        if (user.creditsBalance < creditsCost) {
            return reply.status(400).send({
                success: false,
                error: {
                    code: 'INSUFFICIENT_CREDITS',
                    message: '點數不足',
                    data: {
                        required: creditsCost,
                        balance: user.creditsBalance
                    }
                }
            })
        }

        // Transaction: 扣點數 + 建立預約 + 記錄交易
        const newBalance = user.creditsBalance - creditsCost

        const [appointment, , transaction] = await fastify.prisma.$transaction([
            fastify.prisma.appointment.create({
                data: {
                    userId,
                    teacherId,
                    divinationId,
                    scheduledAt: new Date(scheduledAt),
                    duration,
                    creditsCost,
                    status: 'PENDING',
                    notes
                }
            }),
            fastify.prisma.user.update({
                where: { id: userId },
                data: { creditsBalance: newBalance }
            }),
            fastify.prisma.creditTransaction.create({
                data: {
                    userId,
                    type: 'CONSUMPTION',
                    amount: -creditsCost,
                    balance: newBalance,
                    description: `預約老師諮詢（${teacher.displayName}）`
                }
            })
        ])

        return { success: true, data: { appointment, transaction } }
    })

    // 我的預約（使用者視角）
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

        const appointments = await fastify.prisma.appointment.findMany({
            where: { userId },
            include: {
                teacher: {
                    select: {
                        id: true,
                        displayName: true,
                        title: true,
                        averageRating: true
                    }
                }
            },
            orderBy: { scheduledAt: 'desc' }
        })

        return { success: true, data: appointments }
    })

    // 老師的預約列表（老師視角）
    fastify.get('/teacher/my', {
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

        const teacher = await fastify.prisma.teacher.findUnique({
            where: { userId }
        })

        if (!teacher) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_A_TEACHER', message: '您不是老師' }
            })
        }

        const appointments = await fastify.prisma.appointment.findMany({
            where: { teacherId: teacher.id },
            include: {
                user: {
                    select: {
                        id: true,
                        displayName: true,
                        email: true
                    }
                }
            },
            orderBy: { scheduledAt: 'desc' }
        })

        return { success: true, data: appointments }
    })

    // 取消預約
    fastify.post<{ Body: { appointmentId: string; reason?: string } }>('/cancel', {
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
        const { appointmentId, reason } = request.body

        const appointment = await fastify.prisma.appointment.findUnique({
            where: { id: appointmentId }
        })

        if (!appointment) {
            return reply.status(404).send({
                success: false,
                error: { code: 'APPOINTMENT_NOT_FOUND', message: '預約不存在' }
            })
        }

        if (appointment.userId !== userId) {
            return reply.status(403).send({
                success: false,
                error: { code: 'FORBIDDEN', message: '無權限取消此預約' }
            })
        }

        // 退點數 + 更新狀態
        const user = await fastify.prisma.user.findUnique({
            where: { id: userId }
        })

        if (!user) {
            return reply.status(404).send({
                success: false,
                error: { code: 'USER_NOT_FOUND', message: '使用者不存在' }
            })
        }

        const newBalance = user.creditsBalance + appointment.creditsCost

        await fastify.prisma.$transaction([
            fastify.prisma.appointment.update({
                where: { id: appointmentId },
                data: {
                    status: 'CANCELLED',
                    cancelReason: reason
                }
            }),
            fastify.prisma.user.update({
                where: { id: userId },
                data: { creditsBalance: newBalance }
            }),
            fastify.prisma.creditTransaction.create({
                data: {
                    userId,
                    type: 'REFUND',
                    amount: appointment.creditsCost,
                    balance: newBalance,
                    relatedId: appointmentId,
                    description: '取消預約退款'
                }
            })
        ])

        return { success: true, message: '已取消預約並退回點數' }
    })

    // 提交評價
    fastify.post<{ Body: ReviewBody }>('/review', {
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
        const { appointmentId, rating, comment, isPublic = true } = request.body

        if (rating < 1 || rating > 5) {
            return reply.status(400).send({
                success: false,
                error: { code: 'INVALID_RATING', message: '評分必須在 1-5 之間' }
            })
        }

        const appointment = await fastify.prisma.appointment.findUnique({
            where: { id: appointmentId }
        })

        if (!appointment) {
            return reply.status(404).send({
                success: false,
                error: { code: 'APPOINTMENT_NOT_FOUND', message: '預約不存在' }
            })
        }

        if (appointment.userId !== userId) {
            return reply.status(403).send({
                success: false,
                error: { code: 'FORBIDDEN', message: '無權限評價此預約' }
            })
        }

        if (appointment.status !== 'COMPLETED') {
            return reply.status(400).send({
                success: false,
                error: { code: 'APPOINTMENT_NOT_COMPLETED', message: '預約尚未完成' }
            })
        }

        // 檢查是否已評價
        const existingReview = await fastify.prisma.review.findUnique({
            where: { appointmentId }
        })

        if (existingReview) {
            return reply.status(400).send({
                success: false,
                error: { code: 'ALREADY_REVIEWED', message: '已評價過此預約' }
            })
        }

        const review = await fastify.prisma.review.create({
            data: {
                appointmentId,
                userId,
                teacherId: appointment.teacherId,
                rating,
                comment,
                isPublic
            }
        })

        // 更新老師平均評分
        const allReviews = await fastify.prisma.review.findMany({
            where: { teacherId: appointment.teacherId }
        })

        const averageRating =
            allReviews.reduce((sum, r) => sum + r.rating, 0) / allReviews.length

        await fastify.prisma.teacher.update({
            where: { id: appointment.teacherId },
            data: { averageRating }
        })

        return { success: true, data: review }
    })
}

export default appointmentRoutes
