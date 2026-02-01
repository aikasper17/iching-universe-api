import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const totalHexagrams = await prisma.hexagram.count()
  const totalTexts = await prisma.hexagramText.count()
  const totalYaos = await prisma.hexagramYao.count()

  console.log(`總卦數: ${totalHexagrams}`)
  console.log(`總文本數: ${totalTexts}`)
  console.log(`總爻辭數: ${totalYaos}`)

  const hexagrams = await prisma.hexagram.findMany({
    take: 5,
    orderBy: { number: 'asc' }
  })

  console.log('\n前 5 卦：')
  for (const h of hexagrams) {
    const texts = await prisma.hexagramText.count({
      where: { hexagramId: h.id }
    })
    const yaos = await prisma.hexagramYao.count({
      where: { hexagramId: h.id }
    })
    
    console.log(`${h.number}. ${h.nameZh} (${h.symbol}) - 文本:${texts} 爻辭:${yaos}`)
  }

  // 檢查第一卦的完整內容
  const firstHexagram = await prisma.hexagram.findFirst({
    orderBy: { number: 'asc' }
  })

  if (firstHexagram) {
    const texts = await prisma.hexagramText.findMany({
      where: { hexagramId: firstHexagram.id }
    })
    
    const yaos = await prisma.hexagramYao.findMany({
      where: { hexagramId: firstHexagram.id },
      orderBy: { lineNumber: 'asc' }
    })

    console.log(`\n\n=== ${firstHexagram.nameZh} 完整內容 ===`)
    console.log(`符號: ${firstHexagram.symbol}`)
    console.log(`上卦: ${firstHexagram.trigramUpper}`)
    console.log(`下卦: ${firstHexagram.trigramLower}`)
    
    texts.forEach(t => {
      console.log(`\n[${t.version}]`)
      console.log(`卦辭: ${t.judgment.substring(0, 100)}...`)
      console.log(`象辭: ${t.image.substring(0, 100)}...`)
    })

    console.log(`\n爻辭數: ${yaos.length}`)
    yaos.slice(0, 2).forEach(y => {
      console.log(`${y.lineNumber}爻: ${y.text.substring(0, 50)}...`)
    })
  }
}

main().finally(() => prisma.$disconnect())
