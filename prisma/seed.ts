import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
    console.log('🌱 Seeding database...')

    // 建立訂閱方案
    const plans = [
        {
            tier: 'TIER1' as any,
            nameZh: '基礎會員',
            nameEn: 'Basic',
            description: '每日 5 次起卦 + AI 解卦',
            price: 19900, // NT$ 199
            duration: 30,
            features: ['每日 5 次起卦', 'AI 解卦', '保存記錄'],
            dailyDivinations: 5,
            aiInterpretations: true,
            teacherConsult: false,
            sortOrder: 1
        },
        {
            tier: 'TIER2' as any,
            nameZh: '進階會員',
            nameEn: 'Premium',
            description: '無限起卦 + AI 解卦 + 老師諮詢',
            price: 49900, // NT$ 499
            duration: 30,
            features: ['無限起卦', 'AI 解卦', '老師諮詢', '專屬教學'],
            dailyDivinations: 999,
            aiInterpretations: true,
            teacherConsult: true,
            sortOrder: 2
        }
    ]

    for (const plan of plans) {
        await prisma.subscriptionPlan.upsert({
            where: { tier: plan.tier },
            update: plan,
            create: plan
        })
    }

    console.log('✅ Subscription plans created')

    // 建立點數包
    const packages = [
        {
            nameZh: '入門包',
            nameEn: 'Starter',
            credits: 100,
            price: 9900, // NT$ 99
            bonus: 10,
            description: '適合初次嘗試',
            sortOrder: 1
        },
        {
            nameZh: '標準包',
            nameEn: 'Standard',
            credits: 500,
            price: 39900, // NT$ 399
            bonus: 100,
            description: '最受歡迎',
            sortOrder: 2
        },
        {
            nameZh: '超值包',
            nameEn: 'Premium',
            credits: 1000,
            price: 69900, // NT$ 699
            bonus: 300,
            description: '超值優惠',
            sortOrder: 3
        }
    ]

    for (const pkg of packages) {
        await prisma.creditPackage.create({
            data: pkg
        })
    }

    console.log('✅ Credit packages created')
}

main()
    .catch((e) => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
