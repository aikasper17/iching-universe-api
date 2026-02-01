/**
 * 解卦邏輯
 */

interface HexagramText {
    judgment: string
    image: string
    commentary: string
    lines: any
}

interface Yao {
    lineNumber: number
    text: string
    commentary: string
}

/**
 * 生成傳統解卦內容
 */
export function generateTraditionalInterpretation(
    hexagramText: HexagramText,
    yaos: Yao[],
    changingLines: number[]
): string {
    let interpretation = ''

    // 1. 卦辭
    interpretation += '【卦辭】\n'
    interpretation += hexagramText.judgment + '\n\n'

    // 2. 象辭
    interpretation += '【象辭】\n'
    interpretation += hexagramText.image + '\n\n'

    // 3. 彖辭
    interpretation += '【彖辭】\n'
    interpretation += hexagramText.commentary + '\n\n'

    // 4. 變爻解讀（如果有）
    if (changingLines.length > 0) {
        interpretation += '【變爻】\n'
        changingLines.forEach(lineNum => {
            const yao = yaos.find(y => y.lineNumber === lineNum)
            if (yao) {
                interpretation += `${lineNum}爻：${yao.text}\n`
                interpretation += `小象：${yao.commentary}\n\n`
            }
        })
    } else {
        interpretation += '【六爻】\n'
        yaos.forEach(yao => {
            interpretation += `${yao.lineNumber}爻：${yao.text}\n`
        })
    }

    return interpretation.trim()
}

/**
 * 生成簡要解卦（用於列表顯示）
 */
export function generateBriefInterpretation(
    hexagramText: HexagramText,
    changingLines: number[]
): string {
    let brief = hexagramText.judgment

    if (changingLines.length > 0) {
        brief += `\n（${changingLines.join('、')}爻變）`
    }

    return brief
}
