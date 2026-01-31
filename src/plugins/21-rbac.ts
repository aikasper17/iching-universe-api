import {AccessControl} from 'accesscontrol';
import fastifyPlugin from 'fastify-plugin';

type GrantList = Array<{
  role: string,
  resource: string,
  action: string,
  attributes: string,
}>

export default fastifyPlugin(async fastify => {
  const [roles] = await Promise.all([
    fastify.prisma.role.findMany({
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
    }),
  ]);

  const grants = roles.reduce<GrantList>((bag, role) => {
    role.permissions.forEach(permission => {
      bag.push({
        role: role.name,
        resource: permission.name,
        action: `${permission.action}:${permission.target}`,
        attributes: '*',
      });
    });
    return bag;
  }, []);

  // console.dir({roles, grants}, {depth: Infinity});

  const accessControl = new AccessControl(grants);

  if (grants.length > 0) {
    accessControl.lock();
  }
  
  fastify.decorate('rbac', accessControl);
});

declare module 'fastify' {
  export interface FastifyInstance {
    rbac: AccessControl;
  }
}
