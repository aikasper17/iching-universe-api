import { FastifyPluginAsync } from 'fastify'
import { prisma } from '../app.js'

interface StrokeParams {
    character: string
}

interface StrokeQueryBody {
    text: string
}

const strokeRoutes: FastifyPluginAsync = async (fastify) => {
    // 查詢單字筆畫數
    fastify.get<{ Params: StrokeParams }>('/:character', async (request, reply) => {
        const { character } = request.params

        if (!character || character.length !== 1) {
            return reply.status(400).send({
                success: false,
                error: { code: 'INVALID_CHARACTER', message: '請提供單一字元' }
            })
        }

        const stroke = await prisma.kangxiStroke.findUnique({
            where: { character }
        })

        if (!stroke) {
            return reply.status(404).send({
                success: false,
                error: { code: 'NOT_FOUND', message: '找不到此字的康熙筆畫資料' }
            })
        }

        return {
            success: true,
            data: stroke
        }
    })

    // 查詢多字筆畫數
    fastify.post<{ Body: StrokeQueryBody }>('/query', async (request, reply) => {
        const { text } = request.body

        if (!text || text.length === 0) {
            return reply.status(400).send({
                success: false,
                error: { code: 'INVALID_TEXT', message: '請提供文字' }
            })
        }

        const characters = text.split('')
        const results = await Promise.all(
            characters.map(async (char) => {
                const stroke = await prisma.kangxiStroke.findUnique({
                    where: { character: char }
                })
                return {
                    character: char,
                    strokes: stroke?.strokes || null,
                    found: !!stroke
                }
            })
        )

        const allFound = results.every(r => r.found)
        const totalStrokes = results.reduce((sum, r) => sum + (r.strokes || 0), 0)

        return {
            success: true,
            data: {
                text,
                characters: results,
                totalStrokes,
                allFound
            }
        }
    })

    // 統計資訊
    fastify.get('/stats', async () => {
        const total = await prisma.kangxiStroke.count()
        const strokeDistribution = await prisma.$queryRaw<Array<{ strokes: number; count: number }>>`
            SELECT strokes, COUNT(*) as count 
            FROM kangxi_strokes 
            GROUP BY strokes 
            ORDER BY strokes ASC
        `

        return {
            success: true,
            data: {
                totalCharacters: total,
                strokeDistribution: strokeDistribution.map(d => ({
                    strokes: d.strokes,
                    count: Number(d.count)
                }))
            }
        }
    })
}

export default strokeRoutes
