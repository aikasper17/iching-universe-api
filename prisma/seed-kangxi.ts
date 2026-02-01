import { PrismaClient } from '@prisma/client'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const prisma = new PrismaClient()

async function main() {
    console.log('🌱 Seeding Kangxi stroke data...')

    const csvPath = path.join(__dirname, 'data', 'kangxi-strokecount.csv')
    const csvContent = fs.readFileSync(csvPath, 'utf-8')
    const lines = csvContent.split('\n')

    // Skip header and license lines (first 4 lines)
    const dataLines = lines.slice(4).filter(line => line.trim())

    console.log(`📝 Found ${dataLines.length} characters to import`)

    // Batch insert for better performance
    const batchSize = 1000
    let processed = 0

    for (let i = 0; i < dataLines.length; i += batchSize) {
        const batch = dataLines.slice(i, i + batchSize)
        const records = batch.map(line => {
            const [codePoint, , character, strokes] = line.split(',')
            return {
                character: character.trim(),
                codePoint: codePoint.trim(),
                strokes: parseInt(strokes.trim())
            }
        }).filter(r => r.character && r.strokes) // Filter out invalid entries

        await prisma.kangxiStroke.createMany({
            data: records,
            skipDuplicates: true
        })

        processed += records.length
        console.log(`✓ Processed ${processed}/${dataLines.length} characters...`)
    }

    console.log('✅ Kangxi stroke data seeded successfully!')

    // Verify
    const count = await prisma.kangxiStroke.count()
    console.log(`📊 Total characters in database: ${count}`)

    // Test queries
    const testChars = ['平', '安', '吉', '凶', '福']
    console.log('\n🧪 Test queries:')
    for (const char of testChars) {
        const result = await prisma.kangxiStroke.findUnique({
            where: { character: char }
        })
        if (result) {
            console.log(`  ${char} = ${result.strokes} strokes`)
        }
    }
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
