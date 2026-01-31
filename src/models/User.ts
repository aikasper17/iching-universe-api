import {PrismaClient, Prisma, Permission} from '@prisma/client';

const userRepository = (prisma: PrismaClient) => {
  const prismaUser: PrismaClient['user'] = prisma.user;
  return Object.assign(prisma.user, {
    async me(where: Prisma.UserWhereInput) {
      const user = await prismaUser.findFirst({
        where,
        include: {
          roles: {
            select: {
              name: true,
              permissions: {
                select: {
                  name: true,
                  action: true,
                  target: true,
                },
              },
            },
          },
        },
      });

      if (!user) {
        return undefined;
      }

      const roles = user.roles.reduce((bag, role) => {
        const {name, permissions} = role;
        bag.push({
          name,
          permissions,
        });
        return bag;
      }, [] as Array<{
        name: string,
        permissions: Partial<Permission>[]
      }>);


      return {
        ...user,
        roles,
        password: undefined,
      };
    },
  });
};

export default userRepository;
