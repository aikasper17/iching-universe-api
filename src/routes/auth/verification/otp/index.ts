import S from 'fluent-json-schema';
import * as qrcode from 'qrcode';
import {authenticator} from 'otplib';
import {FastifyPluginAsync} from 'fastify';

const verificationOTP: FastifyPluginAsync = async (fastify): Promise<void> => {
  fastify.post<{
    Body: {
      payload: {
        displayQRCode?: boolean,
      }
    }
  }>('', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ], {run: 'all', relation: 'and'}),
    schema: {
      security: [{apiKey: [], token: []}],
      tags: ['auth',],
      summary: '取得 OTP 驗證碼',
      body: S.object()
        .prop('payload', S.object()
          .prop('displayQRCode', S.boolean().default(false)),
        ),
      response: {
        default: S.anyOf([
          S.object()
            .prop('qrCode', S.string())
            .prop('secret', S.string()),
          S.string(),
        ])
          .description('OTP generation'),
      },
    },
  }, async (request, reply) => {
    const {user: {id, email}} = request;
    let {body: {payload: {displayQRCode}}} = request;

    displayQRCode = displayQRCode || false;

    const user = await fastify.prisma.user.findUnique({where: {id}});

    const secret = user?.otpSecret || authenticator.generateSecret();

    console.log({secret});

    const qrCode = await qrcode.toBuffer(authenticator.keyuri(email, 'WeStartX', secret), {
      color: {
        light: '#00000000',
      },
    });

    await fastify.redis.set(`otp:${id}`, secret, 'EX', 1800);

    if (displayQRCode) {
      return reply.header('content-type', 'text/html; charset=utf-8').send(`<div>
				<img src="data:image/png;base64,${qrCode.toString('base64')}">
				<br>
				<code>${secret}</code>
			</div>`);
    }

    return reply.send({
      qrCode,
      secret,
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
      summary: '驗證 OTP 密碼',
      tags: ['auth',],
      params: S.object()
        .prop('code', S.string(),
        ),
      response: {
        default: {
          type: 'null',
          description: 'OTP linked successfully.',
        },
      },
    },
  }, async (request, reply) => {
    const {user: {id}, params: {code}} = request;

    const secret = await fastify.redis.get(`otp:${id}`);

    if (!secret) {
      throw new Error('OTP secret expired, re-try the binding process');
    }

    const verified = authenticator.verify({
      token: code,
      secret,
    });

    if (verified === false) {
      throw new Error('OTP code not valid');
    }

    await fastify.prisma.user.update({
      where: {id},
      data: {
        otpSecret: secret,
      },
    });

    reply.code(fastify.httpStatusCodes.ACCEPTED).send();
  });

  fastify.get('/unlink', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ], {run: 'all', relation: 'and'}),
    schema: {
      security: [{apiKey: [], token: []}],
      summary: '刪除 OTP 驗證',
      tags: ['auth',],
      response: {
        default: {
          type: 'null',
          description: 'Unlink OTP verification',
        },
      },
    },
  }, async (request, reply) => {
    const {user: {id}} = request;

    try {
      await fastify.prisma.user.update({
        where: {id},
        data: {
          otpSecret: null,
        },
      });
    } catch (_) {
      throw new Error('TOP unlink failed');
    }

    reply.code(fastify.httpStatusCodes.ACCEPTED).send();
  });
};

export default verificationOTP;
