import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const teacher = await prisma.teacher.update({
    where: { userId: 'a0f9ac68-9f14-4660-a2f0-3b28e410d6de' },
    data: {
      status: 'ACTIVE',
      verifiedAt: new Date()
    }
  })
  
  console.log('✅ Teacher approved:', teacher.displayName)
  console.log('ID:', teacher.id)
}

main()
  .finally(() => prisma.$disconnect())
