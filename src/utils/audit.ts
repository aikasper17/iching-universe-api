import { FastifyInstance } from 'fastify'

interface AuditLogData {
    adminId: string
    action: 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'SUSPEND' | 'ACTIVATE' | 'ADJUST_CREDITS' | 'VERIFY'
    resource: string
    resourceId?: string
    changes?: any
    metadata?: any
    ipAddress?: string
    userAgent?: string
}

/**
 * 建立操作日誌
 */
export async function createAuditLog(fastify: FastifyInstance, data: AuditLogData) {
    try {
        const log = await fastify.prisma.auditLog.create({
            data: {
                adminId: data.adminId,
                action: data.action,
                resource: data.resource,
                resourceId: data.resourceId,
                changes: data.changes || undefined,
                metadata: data.metadata || undefined,
                ipAddress: data.ipAddress,
                userAgent: data.userAgent
            }
        })
        console.log(`[Audit] Created log: ${data.action} on ${data.resource} (${data.resourceId || 'N/A'})`)
        return log
    } catch (err) {
        console.error('[Audit] Failed to create audit log:', err)
    }
}

/**
 * 從 request 提取 IP 和 User-Agent
 */
export function extractRequestInfo(request: any) {
    const ipAddress = 
        request.headers['x-forwarded-for'] || 
        request.headers['x-real-ip'] || 
        request.ip || 
        request.socket?.remoteAddress

    const userAgent = request.headers['user-agent']

    return {
        ipAddress: typeof ipAddress === 'string' ? ipAddress : ipAddress?.[0],
        userAgent
    }
}

/**
 * 比較物件變更（只比較 updateData 中有的欄位）
 */
export function getChanges(oldData: any, updateData: any) {
    const changes: any = {}

    for (const key in updateData) {
        if (updateData[key] === undefined) continue

        if (JSON.stringify(oldData[key]) !== JSON.stringify(updateData[key])) {
            changes[key] = {
                old: oldData[key],
                new: updateData[key]
            }
        }
    }

    return Object.keys(changes).length > 0 ? changes : undefined
}
