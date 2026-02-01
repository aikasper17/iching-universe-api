import { PrismaClient, Prisma } from '@prisma/client'

const userRepository = (prisma: PrismaClient) => {
    const prismaUser: PrismaClient['user'] = prisma.user
    
    return Object.assign(prisma.user, {
        async me(where: Prisma.UserWhereInput) {
            const user = await prismaUser.findFirst({
                where,
                select: {
                    id: true,
                    email: true,
                    displayName: true,
                    avatarUrl: true,
                    role: true,
                    subscriptionTier: true,
                    subscriptionExpiresAt: true,
                    dailyDivinationCount: true,
                    dailyDivinationResetAt: true,
                    creditsBalance: true,
                    createdAt: true,
                    updatedAt: true,
                }
            })

            if (!user) {
                return undefined
            }

            return user
        }
    })
}

export default userRepository
