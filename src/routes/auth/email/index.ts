
import S from 'fluent-json-schema';
import {FastifyPluginAsync} from 'fastify';
import userRepository from '../../../models/User.js';

const auth: FastifyPluginAsync = async (fastify, _opts): Promise<void> => {
  const userRepo = userRepository(fastify.prisma);

  fastify.post<{
    Body: {
      payload: {
        uuid: string,
        name: string,
        email: string,
        phone: string,
        joinAt: string,
        account: string,
        birthday: string,
        password: string,
        englishName: string,
        positionId: number,
      } & Partial<{
        roleIds: number[],
        goodAtIds: number[],
        quotation: string,
        predecessorId: number,
        emergencyContactName: string,
        emergencyContactNumber: string,
        emergencyContactRelation: string,
      }>
    }
  }>('/', {
    schema: {
      security: [{token: []}],
      summary: '新增帳號',
      tags: ['auth'],
      body: S.object()
        .prop('payload', S.object()
          .prop('uuid', S.string().required())
          .prop('name', S.string().required())
          .prop('email', S.string().format('email').required())
          .prop('phone', S.string().required())
          .prop('account', S.string().required())
          .prop('birthday', S.string().format('date').required())
          
          .prop('password', S.string())
          .prop('roleIds', S.array().items(S.number())).default([]),
        ),
      response: {
        default: S.object().additionalProperties(true),
      },
    },
  }, async(request, reply) => {
    // Disabled for normally system
    // const isAdmin = request.isAdmin;

    // if (isAdmin === false) {
    //   return reply.forbidden('No permission to create user');
    // }

    const { 
      body: {
        payload: {
          uuid,
          name,
          email,
          phone,
          account,
          birthday,
          password,

          roleIds,
        },
      },
    } = request;

    const userId = await fastify.prisma.user.create({
      select: {
        id: true,
      },
      data: {
        uuid,
        name,
        email,
        phone,
        account,
        password: fastify.passwordHash(password),
        birthday: new Date(birthday),

        roles: {
          connect: roleIds?.flatMap(id => ({id}))
        },
      }
    })

    const user = await userRepo.me({id: userId.id});

    return reply.send({user});
  })

  fastify.post<{
    Body: {
      payload: {
        email: string,
        password: string,
        redirectTo?: string,
      }
    }
  }>('/login', {
    schema: {
      tags: ['auth'],
      summary: '登入帳號',
      body: S.object().prop('payload', S.object()
        .prop('email', S.string().format('email').required())
        .prop('password', S.string().required())
        .prop('redirectTo', S.string()),
      ),
    },
  }, async (request, reply) => {
    const {body: {payload: {email, password, redirectTo}}} = request;

    const user = await userRepo.me({
      email,
      password: fastify.passwordHash(password),
    });

    if (typeof user === 'undefined') {
      throw new Error("User Not Found");
    }

    const {
      id, uuid, account, isEmailVerified, isPhoneVerified,
    } = user;

    const token = fastify.jwt.sign({id, uuid, email, account, isEmailVerified, isPhoneVerified});

    if (redirectTo) {
      const url = new URL(redirectTo);
      
      url.searchParams.set('token', token);

      return reply.redirect(301, `${url.toString()}`)
    }

    return reply.send({
      user,
      token,
    })
  });
};

export default auth;
