// 測試大衍之法
const { yarrowDivination } = require('./src/utils/divination')

console.log('🌿 大衍之法測試：\n')

for (let i = 1; i <= 3; i++) {
  const result = yarrowDivination()
  console.log(`第 ${i} 次起卦：`)
  console.log(`  卦象 ID: ${result.hexagramId}`)
  console.log(`  爻象: ${result.lines.join('')}`)
  console.log(`  變爻: ${result.changingLines.length > 0 ? result.changingLines.join(', ') : '無變爻'}`)
  console.log('')
}
