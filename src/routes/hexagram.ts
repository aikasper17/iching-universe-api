import { FastifyPluginAsync } from 'fastify'
import { prisma } from '../app.js'

const hexagramRoutes: FastifyPluginAsync = async (fastify) => {
    // 取得所有卦象列表
    fastify.get('/', async () => {
        const hexagrams = await prisma.hexagram.findMany({
            orderBy: { number: 'asc' }
        })

        return {
            success: true,
            data: hexagrams
        }
    })

    // 取得單一卦象詳細資料
    fastify.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
        const hexagramId = parseInt(request.params.id)

        const hexagram = await prisma.hexagram.findUnique({
            where: { id: hexagramId }
        })

        if (!hexagram) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: '卦象不存在' }
            })
        }

        // 取得卦詞
        const texts = await prisma.hexagramText.findMany({
            where: { hexagramId }
        })

        // 取得爻辭
        const yaos = await prisma.hexagramYao.findMany({
            where: { hexagramId },
            orderBy: { lineNumber: 'asc' }
        })

        return {
            success: true,
            data: {
                ...hexagram,
                texts,
                yaos
            }
        }
    })

    // 隨機取得一卦
    fastify.get('/random', async () => {
        const randomNumber = Math.floor(Math.random() * 64) + 1
        const hexagram = await prisma.hexagram.findFirst({
            where: { number: randomNumber }
        })

        if (!hexagram) {
            return {
                success: false,
                error: { code: 'NOT_FOUND', message: '卦象不存在' }
            }
        }

        const texts = await prisma.hexagramText.findMany({
            where: { hexagramId: hexagram.id }
        })

        const yaos = await prisma.hexagramYao.findMany({
            where: { hexagramId: hexagram.id },
            orderBy: { lineNumber: 'asc' }
        })

        return {
            success: true,
            data: {
                ...hexagram,
                texts,
                yaos
            }
        }
    })
}

export default hexagramRoutes
