import { FastifyPluginAsync } from 'fastify'

interface ApplyTeacherBody {
    displayName: string
    title?: string
    bio?: string
    specialties?: string[]
    experience?: number
    hourlyRate?: number
}

const teacherRoutes: FastifyPluginAsync = async (fastify) => {
    // 申請成為老師
    fastify.post<{ Body: ApplyTeacherBody }>('/apply', {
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
        const { displayName, title, bio, specialties, experience, hourlyRate } = request.body

        // 檢查是否已申請
        const existing = await fastify.prisma.teacher.findUnique({
            where: { userId }
        })

        if (existing) {
            return reply.status(400).send({
                success: false,
                error: { code: 'ALREADY_APPLIED', message: '已提交申請' }
            })
        }

        const teacher = await fastify.prisma.teacher.create({
            data: {
                userId,
                displayName,
                title,
                bio,
                specialties: specialties || [],
                experience,
                hourlyRate,
                status: 'PENDING'
            }
        })

        return { success: true, data: teacher }
    })

    // 取得老師列表
    fastify.get('/', async (request) => {
        const { status = 'ACTIVE' } = request.query as { status?: string }

        const teachers = await fastify.prisma.teacher.findMany({
            where: { status: status as any },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        avatarUrl: true
                    }
                }
            },
            orderBy: { averageRating: 'desc' }
        })

        return { success: true, data: teachers }
    })

    // 取得老師詳情
    fastify.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
        const { id } = request.params

        const teacher = await fastify.prisma.teacher.findUnique({
            where: { id },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        displayName: true,
                        avatarUrl: true
                    }
                },
                certifications: {
                    where: { verified: true }
                },
                reviews: {
                    where: { isPublic: true },
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    include: {
                        user: {
                            select: {
                                displayName: true,
                                avatarUrl: true
                            }
                        }
                    }
                }
            }
        })

        if (!teacher) {
            return reply.status(404).send({
                success: false,
                error: { code: 'TEACHER_NOT_FOUND', message: '老師不存在' }
            })
        }

        return { success: true, data: teacher }
    })

    // 我的老師資料（老師本人）
    fastify.get('/my/profile', {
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
            where: { userId },
            include: {
                certifications: true
            }
        })

        if (!teacher) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_A_TEACHER', message: '尚未申請成為老師' }
            })
        }

        return { success: true, data: teacher }
    })
}

export default teacherRoutes
