import { PrismaClient } from '@prisma/client'
import { pbkdf2Sync, randomBytes } from 'crypto';
import { readFile } from 'fs/promises';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const prisma = new PrismaClient();

const name = 'admin';
const email = 'admin@demo.com';
const randomPsw = randomBytes(6).toString('hex');

async function main() {
  const privateKey = await readFile(`${join(__dirname, '../.cert')}/private-key.pem`, 'utf-8');

  await prisma.role.createMany({
    data: [
      {
        name: 'super-admin',
        displayName: '超級管理員'
      },
      {
        name: 'admin',
        displayName: '管理員',
      },
    ]
  });

  await prisma.user.create({
    data: {
      name,
      email,
      account: name,
      password: pbkdf2Sync(randomPsw, Buffer.from(privateKey, 'utf-8'), 2048, 64, 'sha512').toString('hex'),
      isEmailVerified: true,

      birthday: new Date(),
      roles: {
        connect: [
          {
            name: 'super-admin'
          },
          {
            name: 'admin'
          }
        ]
      }
    }
  })
};

main()
.then(async () => {
  console.dir({
    name,
    email,
    password: randomPsw,
  });

  console.log('seed finished');
})
.catch(async (e) => {
  console.error(e);
})
.finally(async () => {
  await prisma.$disconnect();
});
