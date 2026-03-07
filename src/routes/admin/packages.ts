import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'
import { createAuditLog, extractRequestInfo, getChanges } from '../../utils/audit.js'

interface PackageBody {
    nameZh: string
    nameEn: string
    credits: number
    price: number
    bonus?: number
    description?: string
    isActive?: boolean
    sortOrder?: number
}

const adminPackageRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有點數包（含停用）
    fastify.get('/', { preHandler: requireAdmin }, async () => {
        const packages = await fastify.prisma.creditPackage.findMany({
            orderBy: { sortOrder: 'asc' }
        })

        return { success: true, data: packages }
    })

    // 建立點數包
    fastify.post<{ Body: PackageBody }>('/', {
        preHandler: requireAdmin
    }, async (request) => {
        const body = request.body
        const adminId = (request.user as any).id

        const pkg = await fastify.prisma.creditPackage.create({
            data: {
                ...body,
                bonus: body.bonus ?? 0,
                isActive: body.isActive ?? true,
                sortOrder: body.sortOrder ?? 0
            }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId,
            action: 'CREATE',
            resource: 'credit_package',
            resourceId: pkg.id,
            metadata: { nameZh: pkg.nameZh, credits: pkg.credits, price: pkg.price },
            ipAddress,
            userAgent
        })

        return { success: true, data: pkg }
    })

    // 更新點數包
    fastify.put<{ Params: { id: string }; Body: Partial<PackageBody> }>(
        '/:id',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { id } = request.params
            const body = request.body
            const adminId = (request.user as any).id

            const oldPkg = await fastify.prisma.creditPackage.findUnique({
                where: { id }
            })

            if (!oldPkg) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'PACKAGE_NOT_FOUND', message: '點數包不存在' }
                })
            }

            const updated = await fastify.prisma.creditPackage.update({
                where: { id },
                data: body
            })

            // 記錄操作日誌
            const { ipAddress, userAgent } = extractRequestInfo(request)
            const changes = getChanges(oldPkg, updated)

            await createAuditLog(fastify, {
                adminId,
                action: 'UPDATE',
                resource: 'credit_package',
                resourceId: id,
                changes,
                ipAddress,
                userAgent
            })

            return { success: true, data: updated }
        }
    )

    // 停用點數包
    fastify.delete<{ Params: { id: string } }>('/:id', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { id } = request.params
        const adminId = (request.user as any).id

        const pkg = await fastify.prisma.creditPackage.findUnique({
            where: { id }
        })

        if (!pkg) {
            return reply.status(404).send({
                success: false,
                error: { code: 'PACKAGE_NOT_FOUND', message: '點數包不存在' }
            })
        }

        const updated = await fastify.prisma.creditPackage.update({
            where: { id },
            data: { isActive: false }
        })

        // 記錄操作日誌
        const { ipAddress, userAgent } = extractRequestInfo(request)
        await createAuditLog(fastify, {
            adminId,
            action: 'DELETE',
            resource: 'credit_package',
            resourceId: id,
            changes: {
                isActive: { old: true, new: false }
            },
            metadata: { nameZh: pkg.nameZh },
            ipAddress,
            userAgent
        })

        return { success: true, data: updated, message: '點數包已停用' }
    })
}

export default adminPackageRoutes
