import { FastifyPluginAsync } from 'fastify'
import bcrypt from 'bcrypt'
import S from 'fluent-json-schema'

interface RegisterPayload {
    email: string
    password: string
    displayName?: string
}

interface LoginPayload {
    email: string
    password: string
}

const authRoutes: FastifyPluginAsync = async (fastify) => {
    // 註冊
    fastify.post<{ 
        Body: {
            payload: RegisterPayload
        }
    }>('/register', {
        schema: {
            body: S.object()
                .prop('payload', S.object()
                    .prop('email', S.string().format('email').required())
                    .prop('password', S.string().minLength(6).required())
                    .prop('displayName', S.string())
                )
        }
    }, async (request, reply) => {
        const { email, password, displayName } = request.body.payload

        // 檢查 email 是否已存在
        const existing = await fastify.prisma.user.findUnique({ where: { email } })
        if (existing) {
            return reply.status(400).send({
                success: false,
                error: { code: 'EMAIL_EXISTS', message: 'Email 已被使用' }
            })
        }

        // 密碼雜湊
        const passwordHash = await bcrypt.hash(password, 12)

        // 建立使用者
        const user = await fastify.prisma.user.create({
            data: {
                email,
                passwordHash,
                displayName: displayName || email.split('@')[0]
            }
        })

        // 生成 JWT
        const token = fastify.jwt.sign({
            id: user.id,
            email: user.email,
            role: user.role
        })

        return {
            success: true,
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    role: user.role,
                    subscriptionTier: user.subscriptionTier
                },
                token
            }
        }
    })

    // 登入
    fastify.post<{ 
        Body: {
            payload: LoginPayload
        }
    }>('/login', {
        schema: {
            body: S.object()
                .prop('payload', S.object()
                    .prop('email', S.string().format('email').required())
                    .prop('password', S.string().required())
                )
        }
    }, async (request, reply) => {
        const { email, password } = request.body.payload

        const user = await fastify.prisma.user.findUnique({ where: { email } })
        if (!user) {
            return reply.status(401).send({
                success: false,
                error: { code: 'INVALID_CREDENTIALS', message: 'Email 或密碼錯誤' }
            })
        }

        const valid = await bcrypt.compare(password, user.passwordHash)
        if (!valid) {
            return reply.status(401).send({
                success: false,
                error: { code: 'INVALID_CREDENTIALS', message: 'Email 或密碼錯誤' }
            })
        }

        const token = fastify.jwt.sign({
            id: user.id,
            email: user.email,
            role: user.role
        })

        return {
            success: true,
            data: {
                user: {
                    id: user.id,
                    email: user.email,
                    displayName: user.displayName,
                    role: user.role,
                    subscriptionTier: user.subscriptionTier
                },
                token
            }
        }
    })

    // 取得目前使用者資訊
    fastify.get('/me', {
        preHandler: async (request, reply) => {
            try {
                await request.jwtVerify()
            } catch (err) {
                reply.status(401).send({
                    success: false,
                    error: { code: 'UNAUTHORIZED', message: '未授權' }
                })
            }
        }
    }, async (request) => {
        const user = await fastify.prisma.user.findUnique({
            where: { id: (request.user as any).id }
        })

        if (!user) {
            return {
                success: false,
                error: { code: 'USER_NOT_FOUND', message: '使用者不存在' }
            }
        }

        return {
            success: true,
            data: {
                id: user.id,
                email: user.email,
                displayName: user.displayName,
                avatarUrl: user.avatarUrl,
                role: user.role,
                subscriptionTier: user.subscriptionTier,
                subscriptionExpiresAt: user.subscriptionExpiresAt,
                creditsBalance: user.creditsBalance,
                dailyDivinationCount: user.dailyDivinationCount
            }
        }
    })
}

export default authRoutes
