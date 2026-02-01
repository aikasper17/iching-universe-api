import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: {
      admin: {
        select: { email: true, displayName: true }
      }
    }
  })

  console.log(`Total logs: ${logs.length}`)
  logs.forEach(log => {
    console.log(`\n${log.createdAt.toISOString()} - ${log.admin.email}`)
    console.log(`  Action: ${log.action}`)
    console.log(`  Resource: ${log.resource} (${log.resourceId})`)
    console.log(`  Changes:`, JSON.stringify(log.changes, null, 2))
  })
}

main().finally(() => prisma.$disconnect())
