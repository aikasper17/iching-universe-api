import { FastifyPluginAsync } from 'fastify'
import { coinDivination, numberDivination, strokeDivination, yarrowDivination } from '../../utils/divination.js'
import { generateTraditionalInterpretation } from '../../utils/interpretation.js'

interface DivinationBody {
    methodId?: string
    question?: string
    method?: 'coin' | 'number' | 'stroke' | 'yarrow'
    num1?: number
    num2?: number
    text?: string
}

const divinationRoutes: FastifyPluginAsync = async (fastify) => {
    // 執行卜卦
    fastify.post<{ Body: DivinationBody }>('/', {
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
        const { question, method = 'coin', num1, num2, text } = request.body

        const user = await fastify.prisma.user.findUnique({ where: { id: userId } })
        if (!user) {
            return reply.status(404).send({
                success: false,
                error: { code: 'USER_NOT_FOUND', message: '使用者不存在' }
            })
        }

        // 檢查每日卜卦額度
        const now = new Date()
        const resetTime = new Date(user.dailyDivinationResetAt)
        
        if (now.getTime() - resetTime.getTime() > 24 * 60 * 60 * 1000) {
            await fastify.prisma.user.update({
                where: { id: userId },
                data: {
                    dailyDivinationCount: 0,
                    dailyDivinationResetAt: now
                }
            })
            user.dailyDivinationCount = 0
        }

        let unlockedBy: 'FREE' | 'AD' | 'SUBSCRIPTION' = 'FREE'
        
        if (user.subscriptionTier === 'TIER1' || user.subscriptionTier === 'TIER2') {
            unlockedBy = 'SUBSCRIPTION'
        } else if (user.dailyDivinationCount >= 1) {
            return reply.status(403).send({
                success: false,
                error: {
                    code: 'QUOTA_EXCEEDED',
                    message: '今日免費額度已用完，請觀看廣告或訂閱會員',
                    data: {
                        dailyCount: user.dailyDivinationCount,
                        maxFree: 1,
                        canWatchAd: true
                    }
                }
            })
        }

        // 根據方法執行起卦
        let result
        let algorithm = 'coin'
        let methodName = '金錢卦'

        if (method === 'number') {
            // 數字卦（梅花易數）
            if (!num1 || !num2) {
                return reply.status(400).send({
                    success: false,
                    error: { code: 'INVALID_PARAMS', message: '數字卦需要提供 num1 和 num2' }
                })
            }
            result = numberDivination(num1, num2)
            algorithm = 'number'
            methodName = '梅花易數'
        } else if (method === 'stroke') {
            // 字畫起卦（梅花易數）
            if (!text || text.trim().length === 0) {
                return reply.status(400).send({
                    success: false,
                    error: { code: 'INVALID_PARAMS', message: '字畫卦需要提供文字' }
                })
            }

            // 查詢每個字的筆畫數
            const characters = text.trim().split('')
            const strokesData = await Promise.all(
                characters.map(async (char) => {
                    const stroke = await fastify.prisma.kangxiStroke.findUnique({
                        where: { character: char }
                    })
                    if (!stroke) {
                        throw new Error(`找不到「${char}」的康熙筆畫資料`)
                    }
                    return stroke.strokes
                })
            )

            result = strokeDivination(strokesData)
            algorithm = 'stroke'
            methodName = '字畫起卦'
        } else if (method === 'yarrow') {
            // 大衍之法（蓍草法）
            result = yarrowDivination()
            algorithm = 'yarrow'
            methodName = '大衍之法'
        } else {
            // 金錢卦
            result = coinDivination()
            algorithm = 'coin'
            methodName = '金錢卦'
        }

        let divinationMethod = await fastify.prisma.divinationMethod.findFirst({
            where: { algorithm }
        })

        if (!divinationMethod) {
            divinationMethod = await fastify.prisma.divinationMethod.create({
                data: {
                    nameZh: methodName,
                    nameQuark: 
                        algorithm === 'yarrow' ? '古法蓍草演算' :
                        algorithm === 'number' ? '量子數字法' : 
                        algorithm === 'stroke' ? '字畫感應法' : 
                        '量子硬幣法',
                    description: 
                        algorithm === 'yarrow' ? '古法大衍之數，蓍草三變成一爻，符合《周易》傳統' :
                        algorithm === 'number' ? '使用兩個數字起卦，決定上下卦與變爻' :
                        algorithm === 'stroke' ? '根據字的康熙筆畫數起卦，融合梅花易數智慧' :
                        '使用三枚銅錢擲六次，決定六爻',
                    algorithm,
                    isActive: true,
                    sortOrder: 
                        algorithm === 'coin' ? 1 : 
                        algorithm === 'number' ? 2 : 
                        algorithm === 'stroke' ? 3 :
                        algorithm === 'yarrow' ? 4 : 99
                }
            })
        }

        const divination = await fastify.prisma.divination.create({
            data: {
                userId,
                methodId: divinationMethod.id,
                question: question || null,
                hexagramId: result.hexagramId,
                changingLines: result.changingLines,
                parameters: { 
                    lines: result.lines,
                    ...(method === 'number' && { num1, num2 }),
                    ...(method === 'stroke' && { text })
                },
                unlockedBy
            }
        })

        if (unlockedBy === 'FREE') {
            await fastify.prisma.user.update({
                where: { id: userId },
                data: {
                    dailyDivinationCount: user.dailyDivinationCount + 1
                }
            })
        }

        const hexagram = await fastify.prisma.hexagram.findUnique({
            where: { id: result.hexagramId }
        })

        const texts = await fastify.prisma.hexagramText.findMany({
            where: { hexagramId: result.hexagramId }
        })

        const yaos = await fastify.prisma.hexagramYao.findMany({
            where: { hexagramId: result.hexagramId },
            orderBy: { lineNumber: 'asc' }
        })

        // 生成解卦內容
        const traditionalText = texts.find(t => t.version === 'TRADITIONAL')
        const interpretation = traditionalText 
            ? generateTraditionalInterpretation(
                    traditionalText as any,
                    yaos as any,
                    divination.changingLines as number[]
                )
            : '無解卦內容'

        return {
            success: true,
            data: {
                divination: {
                    id: divination.id,
                    question: divination.question,
                    method: methodName,
                    hexagram: {
                        ...hexagram,
                        texts,
                        yaos
                    },
                    changingLines: divination.changingLines,
                    interpretation,
                    unlockedBy: divination.unlockedBy,
                    createdAt: divination.createdAt
                }
            }
        }
    })

    // 取得我的卜卦記錄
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

        const divinations = await fastify.prisma.divination.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            take: 20
        })

        const divinationsWithHexagrams = await Promise.all(
            divinations.map(async (div) => {
                const hexagram = await fastify.prisma.hexagram.findUnique({
                    where: { id: div.hexagramId }
                })
                return {
                    ...div,
                    hexagram
                }
            })
        )

        return {
            success: true,
            data: divinationsWithHexagrams
        }
    })

    // 取得單一卜卦詳細（含完整解卦）
    fastify.get<{ Params: { id: string } }>('/:id', {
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
        const divinationId = request.params.id
        const userId = (request.user as any).id

        const divination = await fastify.prisma.divination.findUnique({
            where: { id: divinationId }
        })

        if (!divination) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: '卜卦記錄不存在' }
            })
        }

        if (divination.userId !== userId && !divination.isPublic) {
            return reply.status(403).send({
                success: false,
                error: { code: 'FORBIDDEN', message: '無權限查看' }
            })
        }

        const hexagram = await fastify.prisma.hexagram.findUnique({
            where: { id: divination.hexagramId }
        })

        const texts = await fastify.prisma.hexagramText.findMany({
            where: { hexagramId: divination.hexagramId }
        })

        const yaos = await fastify.prisma.hexagramYao.findMany({
            where: { hexagramId: divination.hexagramId },
            orderBy: { lineNumber: 'asc' }
        })

        // 生成解卦內容
        const traditionalText = texts.find(t => t.version === 'TRADITIONAL')
        const interpretation = traditionalText 
            ? generateTraditionalInterpretation(
                    traditionalText as any,
                    yaos as any,
                    divination.changingLines as number[]
                )
            : '無解卦內容'

        return {
            success: true,
            data: {
                ...divination,
                hexagram: {
                    ...hexagram,
                    texts,
                    yaos
                },
                interpretation
            }
        }
    })
}

export default divinationRoutes
