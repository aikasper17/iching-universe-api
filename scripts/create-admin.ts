import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  const email = 'admin@iching.com'
  const password = 'admin123456'

  // 檢查是否已存在
  const existing = await prisma.user.findUnique({
    where: { email }
  })

  if (existing) {
    console.log('⚠️  Admin already exists')
    
    // 更新為 ADMIN role
    await prisma.user.update({
      where: { email },
      data: { role: 'ADMIN' }
    })
    
    console.log('✅ Updated existing user to ADMIN')
    return
  }

  // 建立新管理員
  const passwordHash = await bcrypt.hash(password, 10)

  const admin = await prisma.user.create({
    data: {
      email,
      passwordHash,
      displayName: '系統管理員',
      role: 'ADMIN'
    }
  })

  console.log('✅ Admin created:', admin.email)
  console.log('📧 Email:', email)
  console.log('🔑 Password:', password)
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
