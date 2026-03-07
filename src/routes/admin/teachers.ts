import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'
import { createAuditLog, extractRequestInfo } from '../../utils/audit.js'

interface ApproveTeacherBody {
    teacherId: string
    status: 'ACTIVE' | 'REJECTED'
    notes?: string
}

const adminTeacherRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有老師申請（含待審核）
    fastify.get('/', { preHandler: requireAdmin }, async (request) => {
        const { status } = request.query as { status?: string }

        const teachers = await fastify.prisma.teacher.findMany({
            where: status ? { status: status as any } : undefined,
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                        displayName: true,
                        createdAt: true
                    }
                },
                certifications: true,
                _count: {
                    select: {
                        appointments: true,
                        reviews: true
                    }
                }
            },
            orderBy: { createdAt: 'desc' }
        })

        return { success: true, data: teachers }
    })

    // 審核老師申請
    fastify.post<{ Body: ApproveTeacherBody }>('/approve', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { teacherId, status, notes } = request.body
        const adminId = (request.user as any).id

        const teacher = await fastify.prisma.teacher.findUnique({
            where: { id: teacherId }
        })

        if (!teacher) {
            return reply.status(404).send({
                success: false,
                error: { code: 'TEACHER_NOT_FOUND', message: '老師不存在' }
            })
        }

        const updated = await fastify.prisma.teacher.update({
            where: { id: teacherId },
            data: {
                status,
                verifiedAt: status === 'ACTIVE' ? new Date() : null
            }
        })

        // 更新 User role
        if (status === 'ACTIVE') {
            await fastify.prisma.user.update({
                where: { id: teacher.userId },
                data: { role: 'TEACHER' }
            })
        }

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId,
            action: status === 'ACTIVE' ? 'APPROVE' : 'REJECT',
            resource: 'teacher',
            resourceId: teacherId,
            changes: {
                status: { old: teacher.status, new: status }
            },
            metadata: { notes },
            ipAddress,
            userAgent
        })

        return {
            success: true,
            data: updated,
            message: status === 'ACTIVE' ? '已核准' : '已拒絕'
        }
    })

    // 停權/恢復老師
    fastify.post<{ Body: { teacherId: string; action: 'SUSPEND' | 'ACTIVATE' } }>(
        '/status',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { teacherId, action } = request.body
            const adminId = (request.user as any).id

            const teacher = await fastify.prisma.teacher.findUnique({
                where: { id: teacherId }
            })

            if (!teacher) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'TEACHER_NOT_FOUND', message: '老師不存在' }
                })
            }

            const newStatus = action === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE'

            const updated = await fastify.prisma.teacher.update({
                where: { id: teacherId },
                data: { status: newStatus }
            })

            // 記錄操作日誌
            const { ipAddress, userAgent } = extractRequestInfo(request)
            await createAuditLog(fastify, {
                adminId,
                action: action === 'SUSPEND' ? 'SUSPEND' : 'ACTIVATE',
                resource: 'teacher',
                resourceId: teacherId,
                changes: {
                    status: { old: teacher.status, new: newStatus }
                },
                ipAddress,
                userAgent
            })

            return {
                success: true,
                data: updated,
                message: action === 'SUSPEND' ? '已停權' : '已恢復'
            }
        }
    )

    // 驗證老師證照
    fastify.post<{ Body: { certificationId: string; verified: boolean } }>(
        '/certifications/verify',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { certificationId, verified } = request.body
            const adminId = (request.user as any).id

            const oldCert = await fastify.prisma.teacherCertification.findUnique({
                where: { id: certificationId }
            })

            if (!oldCert) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'CERTIFICATION_NOT_FOUND', message: '證照不存在' }
                })
            }

            const cert = await fastify.prisma.teacherCertification.update({
                where: { id: certificationId },
                data: {
                    verified,
                    verifiedAt: verified ? new Date() : null
                }
            })

            // 記錄操作日誌
            const { ipAddress, userAgent } = extractRequestInfo(request)
            await createAuditLog(fastify, {
                adminId,
                action: 'VERIFY',
                resource: 'certification',
                resourceId: certificationId,
                changes: {
                    verified: { old: oldCert.verified, new: verified }
                },
                metadata: {
                    teacherId: oldCert.teacherId,
                    title: cert.title
                },
                ipAddress,
                userAgent
            })

            return { success: true, data: cert }
        }
    )
}

export default adminTeacherRoutes
