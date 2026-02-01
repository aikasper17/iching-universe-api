import { FastifyRequest, FastifyReply } from 'fastify'

/**
 * Admin 權限驗證中間件
 */
export async function requireAdmin(request: FastifyRequest, reply: FastifyReply) {
    try {
        await request.jwtVerify()
        
        const user = request.user as any
        
        if (user.role !== 'ADMIN') {
            return reply.status(403).send({
                success: false,
                error: {
                    code: 'FORBIDDEN',
                    message: '需要管理員權限'
                }
            })
        }
    } catch (err) {
        return reply.status(401).send({
            success: false,
            error: {
                code: 'UNAUTHORIZED',
                message: '請先登入'
            }
        })
    }
}
