import { PrismaClient } from '@prisma/client'
import * as fs from 'fs'
import * as path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const prisma = new PrismaClient()

async function seedHexagrams() {
  console.log('🌱 開始匯入 64 卦資料...\n')

  const dataPath = path.join(__dirname, '../../data/hexagrams/complete-64-hexagrams.json')
  const hexagramsData = JSON.parse(fs.readFileSync(dataPath, 'utf-8'))

  console.log(`📚 讀取到 ${hexagramsData.length} 個卦象\n`)

  for (const data of hexagramsData) {
    console.log(`📦 處理 ${data.number}. ${data.nameZh}卦...`)

    const hexagram = await prisma.hexagram.upsert({
      where: { number: data.number },
      update: {},
      create: {
        number: data.number,
        nameZh: data.nameZh,
        nameEn: data.nameEn,
        symbol: data.symbol,
        trigramUpper: data.trigramUpper,
        trigramLower: data.trigramLower
      }
    })

    await prisma.hexagramText.upsert({
      where: {
        hexagramId_version: {
          hexagramId: hexagram.id,
          version: 'TRADITIONAL'
        }
      },
      update: {},
      create: {
        hexagramId: hexagram.id,
        version: 'TRADITIONAL',
        judgment: `${data.judgment} ${data.judgmentExplain}`,
        image: data.image,
        commentary: data.commentary,
        lines: data.lines
      }
    })

    for (const line of data.lines) {
      await prisma.hexagramYao.upsert({
        where: {
          hexagramId_lineNumber_version: {
            hexagramId: hexagram.id,
            lineNumber: line.number,
            version: 'TRADITIONAL'
          }
        },
        update: {},
        create: {
          hexagramId: hexagram.id,
          lineNumber: line.number,
          version: 'TRADITIONAL',
          text: line.text,
          commentary: line.miniImage
        }
      })
    }
  }

  console.log('\n🎉 64 卦資料匯入完成！')

  const count = await prisma.hexagram.count()
  const textCount = await prisma.hexagramText.count()
  const yaoCount = await prisma.hexagramYao.count()

  console.log(`\n📊 統計：`)
  console.log(`   - 卦象：${count} 個`)
  console.log(`   - 卦詞：${textCount} 組`)
  console.log(`   - 爻辭：${yaoCount} 條`)
}

seedHexagrams()
  .catch(e => {
    console.error('❌ 錯誤:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
