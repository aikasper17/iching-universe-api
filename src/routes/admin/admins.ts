import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'
import { createAuditLog, extractRequestInfo } from '../../utils/audit.js'
import bcrypt from 'bcrypt'

interface CreateAdminBody {
    email: string
    password: string
    displayName: string
}

interface UpdateAdminBody {
    adminId: string
    displayName?: string
    password?: string
}

const adminManagementRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有管理員
    fastify.get('/', { preHandler: requireAdmin }, async (request) => {
        const admins = await fastify.prisma.user.findMany({
            where: {
                role: 'ADMIN'
            },
            select: {
                id: true,
                email: true,
                displayName: true,
                createdAt: true,
                updatedAt: true
            },
            orderBy: { createdAt: 'desc' }
        })

        return {
            success: true,
            data: admins
        }
    })

    // 新增管理員
    fastify.post<{ Body: CreateAdminBody }>('/', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { email, password, displayName } = request.body
        const operatorId = (request.user as any).id

        // 檢查 email 是否已存在
        const existing = await fastify.prisma.user.findUnique({
            where: { email }
        })

        if (existing) {
            return reply.status(400).send({
                success: false,
                error: { code: 'EMAIL_EXISTS', message: '此 Email 已被使用' }
            })
        }

        // 密碼加密
        const passwordHash = await bcrypt.hash(password, 10)

        // 建立管理員
        const admin = await fastify.prisma.user.create({
            data: {
                email,
                passwordHash,
                displayName,
                role: 'ADMIN'
            },
            select: {
                id: true,
                email: true,
                displayName: true,
                role: true,
                createdAt: true
            }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId: operatorId,
            action: 'CREATE',
            resource: 'admin',
            resourceId: admin.id,
            changes: {
                email: { old: null, new: email },
                displayName: { old: null, new: displayName },
                role: { old: null, new: 'ADMIN' }
            },
            ipAddress,
            userAgent
        })

        return { success: true, data: admin }
    })

    // 更新管理員
    fastify.put<{ Body: UpdateAdminBody }>('/', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { adminId, displayName, password } = request.body
        const operatorId = (request.user as any).id

        const oldAdmin = await fastify.prisma.user.findUnique({
            where: { id: adminId }
        })

        if (!oldAdmin) {
            return reply.status(404).send({
                success: false,
                error: { code: 'ADMIN_NOT_FOUND', message: '管理員不存在' }
            })
        }

        if (oldAdmin.role !== 'ADMIN') {
            return reply.status(400).send({
                success: false,
                error: { code: 'NOT_ADMIN', message: '該用戶不是管理員' }
            })
        }

        const updateData: any = {}
        if (displayName) updateData.displayName = displayName
        if (password) {
            updateData.passwordHash = await bcrypt.hash(password, 10)
        }

        const updated = await fastify.prisma.user.update({
            where: { id: adminId },
            data: updateData,
            select: {
                id: true,
                email: true,
                displayName: true,
                role: true,
                updatedAt: true
            }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        const changes: any = {}
        if (displayName) changes.displayName = { old: oldAdmin.displayName, new: displayName }
        if (password) changes.password = { old: '***', new: '***' }

        await createAuditLog(fastify, {
            adminId: operatorId,
            action: 'UPDATE',
            resource: 'admin',
            resourceId: adminId,
            changes,
            ipAddress,
            userAgent
        })

        return { success: true, data: updated }
    })

    // 刪除管理員
    fastify.delete<{ Params: { id: string } }>('/:id', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { id } = request.params
        const operatorId = (request.user as any).id

        // 不能刪除自己
        if (id === operatorId) {
            return reply.status(400).send({
                success: false,
                error: { code: 'CANNOT_DELETE_SELF', message: '不能刪除自己的帳號' }
            })
        }

        const admin = await fastify.prisma.user.findUnique({
            where: { id }
        })

        if (!admin) {
            return reply.status(404).send({
                success: false,
                error: { code: 'ADMIN_NOT_FOUND', message: '管理員不存在' }
            })
        }

        if (admin.role !== 'ADMIN') {
            return reply.status(400).send({
                success: false,
                error: { code: 'NOT_ADMIN', message: '該用戶不是管理員' }
            })
        }

        await fastify.prisma.user.delete({
            where: { id }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId: operatorId,
            action: 'DELETE',
            resource: 'admin',
            resourceId: id,
            changes: {
                email: { old: admin.email, new: null },
                displayName: { old: admin.displayName, new: null },
                role: { old: 'ADMIN', new: null }
            },
            ipAddress,
            userAgent
        })

        return { success: true }
    })
}

export default adminManagementRoutes
