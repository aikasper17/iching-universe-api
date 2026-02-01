import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function testDatabase() {
  console.log('🔍 測試資料庫連線...\n')

  const hexagrams = await prisma.hexagram.findMany({ take: 5 })

  console.log(`✅ 連線成功！\n`)
  console.log(`📚 前 5 卦：`)
  hexagrams.forEach(h => {
    console.log(`   ${h.number}. ${h.nameZh}卦 (${h.nameEn}) ${h.symbol}`)
  })

  const randomNum = Math.floor(Math.random() * 64) + 1
  const randomHex = await prisma.hexagram.findFirst({
    where: { number: randomNum }
  })

  console.log(`\n🎲 隨機卦象：${randomHex?.nameZh}卦`)

  const hexText = await prisma.hexagramText.findFirst({
    where: {
      hexagramId: randomHex?.id,
      version: 'TRADITIONAL'
    }
  })

  if (hexText) {
    console.log(`   卦辭：${hexText.judgment.substring(0, 50)}...`)
    console.log(`   象辭：${hexText.image}`)
  }

  console.log('\n📊 資料庫統計：')
  console.log(`   - 卦象：${await prisma.hexagram.count()} 個`)
  console.log(`   - 卦詞：${await prisma.hexagramText.count()} 組`)
  console.log(`   - 爻辭：${await prisma.hexagramYao.count()} 條`)
}

testDatabase()
  .catch(e => { console.error('❌ 錯誤:', e); process.exit(1) })
  .finally(async () => { await prisma.$disconnect() })
