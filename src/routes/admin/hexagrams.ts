import { FastifyPluginAsync } from 'fastify'
import { requireAdmin } from '../../middlewares/admin.js'
import { TextVersion } from '@prisma/client'


interface UpdateTextsBody {
    version: TextVersion
    judgment: string
    image: string
    commentary: string
    lines: any
}

interface UpdateYaoBody {
    version: TextVersion
    text: string
    commentary: string
}

const adminHexagramRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有卦象列表
    fastify.get('/', { preHandler: requireAdmin }, async () => {
        const hexagrams = await fastify.prisma.hexagram.findMany({
            orderBy: { number: 'asc' }
        })

        // 統計每卦的文本和爻辭數
        const hexagramsWithCounts = await Promise.all(
            hexagrams.map(async (h) => {
                const textsCount = await fastify.prisma.hexagramText.count({
                    where: { hexagramId: h.id }
                })
                const yaosCount = await fastify.prisma.hexagramYao.count({
                    where: { hexagramId: h.id }
                })
                return {
                    ...h,
                    _count: {
                        texts: textsCount,
                        yaos: yaosCount
                    }
                }
            })
        )

        return { success: true, data: hexagramsWithCounts }
    })

    // 取得單一卦象完整內容
    fastify.get<{ Params: { id: string } }>('/:id', {
        preHandler: requireAdmin
    }, async (request, reply) => {
        const { id } = request.params

        const hexagram = await fastify.prisma.hexagram.findUnique({
            where: { id: parseInt(id) }
        })

        if (!hexagram) {
            return reply.status(404).send({
                success: false,
                error: { code: 'HEXAGRAM_NOT_FOUND', message: '卦象不存在' }
            })
        }

        const texts = await fastify.prisma.hexagramText.findMany({
            where: { hexagramId: hexagram.id }
        })

        const yaos = await fastify.prisma.hexagramYao.findMany({
            where: { hexagramId: hexagram.id },
            orderBy: { lineNumber: 'asc' }
        })

        return {
            success: true,
            data: {
                hexagram,
                texts,
                yaos
            }
        }
    })

    // 更新卦象文本
    fastify.put<{ Params: { id: string }; Body: UpdateTextsBody }>(
        '/:id/texts',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { id } = request.params
            const { version, judgment, image, commentary, lines } = request.body

            const hexagram = await fastify.prisma.hexagram.findUnique({
                where: { id: parseInt(id) }
            })

            if (!hexagram) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'HEXAGRAM_NOT_FOUND', message: '卦象不存在' }
                })
            }

            // 更新或建立文本
            const text = await fastify.prisma.hexagramText.upsert({
                where: {
                    hexagramId_version: {
                        hexagramId: hexagram.id,
                        version
                    }
                },
                update: {
                    judgment,
                    image,
                    commentary,
                    lines
                },
                create: {
                    hexagramId: hexagram.id,
                    version,
                    judgment,
                    image,
                    commentary,
                    lines
                }
            })

            return { success: true, data: text }
        }
    )

    // 更新爻辭
    fastify.put<{ Params: { id: string; lineNumber: string }; Body: UpdateYaoBody }>(
        '/:id/yaos/:lineNumber',
        { preHandler: requireAdmin },
        async (request, reply) => {
            const { id, lineNumber } = request.params
            const { version, text, commentary } = request.body

            const hexagram = await fastify.prisma.hexagram.findUnique({
                where: { id: parseInt(id) }
            })

            if (!hexagram) {
                return reply.status(404).send({
                    success: false,
                    error: { code: 'HEXAGRAM_NOT_FOUND', message: '卦象不存在' }
                })
            }

            const yao = await fastify.prisma.hexagramYao.upsert({
                where: {
                    hexagramId_lineNumber_version: {
                        hexagramId: hexagram.id,
                        lineNumber: parseInt(lineNumber),
                        version
                    }
                },
                update: { text, commentary },
                create: {
                    hexagramId: hexagram.id,
                    lineNumber: parseInt(lineNumber),
                    version,
                    text,
                    commentary
                }
            })

            return { success: true, data: yao }
        }
    )
}

export default adminHexagramRoutes
