/**
 * 卜卦演算法
 */

// 64 卦二進制對應表（京房易學序號）
const HEXAGRAM_BINARY_MAP: Record<string, number> = {
    '111111': 1,   // 乾
    '000000': 2,   // 坤
    '010001': 3,   // 屯
    '100010': 4,   // 蒙
    '010111': 5,   // 需
    '111010': 6,   // 訟
    '000010': 7,   // 師
    '010000': 8,   // 比
    '110111': 9,   // 小畜
    '111011': 10,  // 履
    '000111': 11,  // 泰
    '111000': 12,  // 否
    '111101': 13,  // 同人
    '101111': 14,  // 大有
    '000100': 15,  // 謙
    '001000': 16,  // 豫
    '011001': 17,  // 隨
    '100110': 18,  // 蠱
    '000011': 19,  // 臨
    '110000': 20,  // 觀
    '101001': 21,  // 噬嗑
    '100101': 22,  // 賁
    '100000': 23,  // 剝
    '000001': 24,  // 復
    '111001': 25,  // 無妄
    '100111': 26,  // 大畜
    '100001': 27,  // 頤
    '011110': 28,  // 大過
    '010010': 29,  // 坎
    '101101': 30,  // 離
    '011100': 31,  // 咸
    '001110': 32,  // 恆
    '111100': 33,  // 遯
    '001111': 34,  // 大壯
    '101000': 35,  // 晉
    '000101': 36,  // 明夷
    '110101': 37,  // 家人
    '101011': 38,  // 睽
    '010100': 39,  // 蹇
    '001010': 40,  // 解
    '100011': 41,  // 損
    '110001': 42,  // 益
    '011111': 43,  // 夬
    '111110': 44,  // 姤
    '011000': 45,  // 萃
    '000110': 46,  // 升
    '011010': 47,  // 困
    '010110': 48,  // 井
    '011101': 49,  // 革
    '101110': 50,  // 鼎
    '001001': 51,  // 震
    '100100': 52,  // 艮
    '110100': 53,  // 漸
    '001011': 54,  // 歸妹
    '001101': 55,  // 豐
    '101100': 56,  // 旅
    '110110': 57,  // 巽
    '011011': 58,  // 兌
    '110010': 59,  // 渙
    '010011': 60,  // 節
    '110011': 61,  // 中孚
    '001100': 62,  // 小過
    '010101': 63,  // 既濟
    '101010': 64   // 未濟
}

export interface CoinDivinationResult {
    hexagramId: number
    changingLines: number[]
    lines: number[]
}

/**
 * 金錢卦法（三枚銅錢法）
 * 擲六次，每次三枚銅錢
 */
export function coinDivination(): CoinDivinationResult {
    const lines: number[] = []
    const changingLines: number[] = []
    
    for (let i = 1; i <= 6; i++) {
        // 擲三枚銅錢（正面 = 3，反面 = 2）
        const coin1 = Math.random() > 0.5 ? 3 : 2
        const coin2 = Math.random() > 0.5 ? 3 : 2
        const coin3 = Math.random() > 0.5 ? 3 : 2
        const sum = coin1 + coin2 + coin3
        
        /*
     * 6 = 老陰（-- --）變爻 → 陽
     * 7 = 少陽（————）
     * 8 = 少陰（-- --）
     * 9 = 老陽（————）變爻 → 陰
     */
        if (sum === 6) {
            lines.push(0) // 陰爻
            changingLines.push(i)
        } else if (sum === 7) {
            lines.push(1) // 陽爻
        } else if (sum === 8) {
            lines.push(0) // 陰爻
        } else if (sum === 9) {
            lines.push(1) // 陽爻
            changingLines.push(i)
        }
    }
    
    // 二進制轉卦號
    const binary = lines.join('')
    const hexagramId = HEXAGRAM_BINARY_MAP[binary] || 1
    
    return { hexagramId, changingLines, lines }
}

/**
 * 數字卦法（梅花易數簡化版）
 * 使用兩個數字產生卦象
 */
export function numberDivination(num1: number, num2: number): CoinDivinationResult {
    const upperTrigram = (num1 % 8) || 8
    const lowerTrigram = (num2 % 8) || 8
    const changingLine = ((num1 + num2) % 6) || 6
    
    // 八卦對應（1-8）
    const trigramToBinary: Record<number, string> = {
        1: '111', // 乾
        2: '011', // 兌
        3: '101', // 離
        4: '001', // 震
        5: '110', // 巽
        6: '010', // 坎
        7: '100', // 艮
        8: '000'  // 坤
    }
    
    const binary = trigramToBinary[upperTrigram] + trigramToBinary[lowerTrigram]
    const hexagramId = HEXAGRAM_BINARY_MAP[binary] || 1
    const changingLines = [changingLine]
    
    const lines = binary.split('').map(b => parseInt(b))
    
    return { hexagramId, changingLines, lines }
}

/**
 * 字畫起卦法（梅花易數）
 * 使用字的康熙筆畫數起卦
 * @param strokes - 字的筆畫數陣列 [第一字筆畫, 第二字筆畫, ...]
 */
export function strokeDivination(strokes: number[]): CoinDivinationResult {
    if (strokes.length < 1) {
        throw new Error('至少需要一個字的筆畫數')
    }

    let upperTrigram: number
    let lowerTrigram: number
    let changingLine: number

    if (strokes.length === 1) {
        // 單字起卦
        upperTrigram = (strokes[0] % 8) || 8
        lowerTrigram = upperTrigram
        changingLine = (strokes[0] % 6) || 6
    } else if (strokes.length === 2) {
        // 雙字起卦（最常見）
        upperTrigram = (strokes[0] % 8) || 8
        lowerTrigram = (strokes[1] % 8) || 8
        const totalStrokes = strokes[0] + strokes[1]
        changingLine = (totalStrokes % 6) || 6
    } else {
        // 多字起卦
        const totalStrokes = strokes.reduce((sum, s) => sum + s, 0)
        upperTrigram = (strokes[0] % 8) || 8
        lowerTrigram = (strokes[1] % 8) || 8
        changingLine = (totalStrokes % 6) || 6
    }

    // 八卦對應（1-8）
    const trigramToBinary: Record<number, string> = {
        1: '111', // 乾
        2: '011', // 兌
        3: '101', // 離
        4: '001', // 震
        5: '110', // 巽
        6: '010', // 坎
        7: '100', // 艮
        8: '000'  // 坤
    }

    const binary = trigramToBinary[upperTrigram] + trigramToBinary[lowerTrigram]
    const hexagramId = HEXAGRAM_BINARY_MAP[binary] || 1
    const changingLines = [changingLine]

    const lines = binary.split('').map(b => parseInt(b))

    return { hexagramId, changingLines, lines }
}

/**
 * 大衍之法（蓍草法）
 * 古法起卦，符合《周易》傳統
 */
export function yarrowDivination(): CoinDivinationResult {
    const lines: number[] = []
    const changingLines: number[] = []
    
    for (let lineIndex = 1; lineIndex <= 6; lineIndex++) {
        let stalks = 49  // 大衍之數五十，其用四十有九
        let sum = 0
        
        // 三變得一爻
        for (let change = 0; change < 3; change++) {
            // 分二（象兩儀）
            const divide = Math.floor(Math.random() * (stalks - 1)) + 1
            let left = divide
            let right = stalks - divide
            
            // 掛一（象三才）- 從右手取一根
            right -= 1
            const hang = 1
            
            // 揲四歸奇（象四時）
            const leftRemainder = left % 4 || 4
            const rightRemainder = right % 4 || 4
            
            // 本輪移除的蓍草數
            const removed = hang + leftRemainder + rightRemainder
            sum += removed
            
            // 剩餘蓍草數供下一變使用
            stalks = stalks - removed
        }
        
        /*
     * 三變之和決定爻性：
     * 13 → 老陽（9）變爻 → 陰
     * 17 → 少陰（8）
     * 21 → 少陽（7）
     * 25 → 老陰（6）變爻 → 陽
     * 
     * 機率分佈：
     * 老陽 1/16, 少陰 5/16, 少陽 7/16, 老陰 3/16
     */
        if (sum === 13) {
            // 老陽
            lines.push(1)
            changingLines.push(lineIndex)
        } else if (sum === 17) {
            // 少陰
            lines.push(0)
        } else if (sum === 21) {
            // 少陽
            lines.push(1)
        } else if (sum === 25) {
            // 老陰
            lines.push(0)
            changingLines.push(lineIndex)
        } else {
            // 理論上不應該到這裡，容錯處理
            lines.push(sum % 2)
        }
    }
    
    // 二進制轉卦號
    const binary = lines.join('')
    const hexagramId = HEXAGRAM_BINARY_MAP[binary] || 1
    
    return { hexagramId, changingLines, lines }
}
