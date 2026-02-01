import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const existing = await prisma.adConfig.findFirst({
    where: { key: 'default' }
  });
  
  if (existing) {
    console.log('✅ AdConfig already exists');
    console.log(existing);
    return;
  }
  
  const config = await prisma.adConfig.create({
    data: {
      key: 'default',
      dailyFreeDivinations: 1,
      dailyAdLimit: 5,
      adRewardDivinations: 1,
      adSystemEnabled: true,
    }
  });
  
  console.log('✅ Created default AdConfig:');
  console.log(config);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
