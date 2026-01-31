import S from 'fluent-json-schema';
import {FastifyPluginAsync} from 'fastify';
import {PublishCommand} from '@aws-sdk/client-sns';
import {phone as phoneValidator} from 'phone';

const verificationPhone: FastifyPluginAsync = async (fastify): Promise<void> => {
  fastify.post<{
    Body: {
      payload: {
        phone: string,
        countryCode: string,
      }
    }
  }>('', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ], {run: 'all', relation: 'and'}),
    schema: {
      security: [{apiKey: [], token: []}],
      tags: ['auth'],
      summary: '發送手機驗證碼',
      body: S.object()
        .prop('payload', S.object()
          .prop('phone', S.string())
          .prop('countryCode', S.string()),
        ),
      response: {
        default: S.object()
          .prop('send', S.boolean())
          .description('Send phone verify code'),
      },
    },
  }, async (request, reply) => {
    const {user: {id}, body: {payload: {phone, countryCode}}} = request;

    const validator = phoneValidator(`${countryCode}${phone}`);

    if (validator.isValid === false) {
      throw new Error('CHECK_FAILED_FIELD_FORMAT_NOT_VALID');
    }

    const code = fastify.randomDigits(6);

    const command = new PublishCommand({
      Message: `Your OTP code is: ${code}\nsend by SourceKode.`,
      PhoneNumber: validator.phoneNumber,
    });

    const hashedKey = `phoneVerify:${id}:${code}`;

    const [, rst] = await Promise.all([
      fastify.redis.set(hashedKey, JSON.stringify({
        code,
        phone,
        countryCode,
      }), 'EX', 180),
      fastify.sns.send(command),
    ]);

    console.dir(rst, {depth: Infinity});
    console.dir({countryCode, phone, code});

    return reply.send({
      send: true,
    });
  });

  fastify.get<{
    Params: {
      code: string,
    }
  }>('/verify/:code', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{apiKey: [], token: []}],
      summary: '驗證手機驗證碼',
      tags: ['auth'],
      params: S.object()
        .prop('code', S.string()),
      response: {
        default: S.object()
          .prop('isVerified', S.boolean()),
      },
    },
  }, async request => {
    const {user: {id}, params: {code}} = request;

    const hashedKey = `phoneVerify:${id}:${code}`;

    const data = await fastify.redis.get(hashedKey);

    let isVerified = false;

    if (data) {
      const {phone, countryCode} = JSON.parse(data) as {
        code: string,
        phone: string,
        countryCode: string,
      };

      await fastify.prisma.user.update({
        where: {id},
        data: {
          phone,
          countryCode,
          isPhoneVerified: true,
        },
      });

      isVerified = true;

      await fastify.redis.del(hashedKey);
    }

    return {
      isVerified,
    };
  });
};

export default verificationPhone;
