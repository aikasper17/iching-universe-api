import S from 'fluent-json-schema';
import { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { compileFile } from 'pug';
import { dirname, join } from 'path';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { fileURLToPath } from 'url';

const verificationEmail: FastifyPluginAsync = async (fastify): Promise<void> => {
  const __filename = fileURLToPath(import.meta.url);
  const __dirname = dirname(__filename);

  fastify.post<{
    Body: {
      payload: {
        redirectTo?: string,
      }
    }
  }>('', {
    preHandler: fastify.auth([
      fastify.authenticate,
    ]),
    schema: {
      security: [{apiKey: [], token: []}],
      tags: ['auth'],
      summary: '發送信箱驗證信',
      body: S.object()
        .prop('payload', S.object()
          .prop('redirectTo', S.string()),
        ),
      response: {
        201: {
          type: 'null',
          description: 'send verification mail',
        },
        default: S.object()
          .prop('user', S.object().additionalProperties(true))
          .prop('token', S.string()),
      },
    },
  }, async (request, reply) => {
    const { user, body: {payload: {redirectTo}} } = request;

    const u = await fastify.prisma.user.findFirstOrThrow({
      where: {
        id: user.id,
      },
      select: {
        email: true,
        isEmailVerified: true,
      }
    });

    if (u.isEmailVerified === true) {
      return reply.badRequest();
    };

    const code = fastify.encrypt(fastify.jwt.sign({
      email: u.email,
      redirectTo,
    })).toString('base64url');

    const emailTemplate = compileFile(join(__dirname, '../../../../../templates/emails/verification/email.pug'));

    if (typeof emailTemplate === 'undefined') {
      throw new Error("Template file not found");
    }

    const content = emailTemplate({
      targetHost: fastify.config.APP_URL,
      code,
    });

    const snsPayload = new PublishCommand({
      TopicArn: fastify.config.AWS_SNS_TOPIC_EMAIL,
      Message: JSON.stringify({
        to: [u.email],
        from: fastify.config.APP_EMAIL_FROM || 'kasperlee@sourcekode.com.tw',
        content,
        subject: `[${fastify.config.APP_NAME}] Email verification`,
      }),
    });

    const snsClient = new SNSClient({
      region: fastify.config.AWS_REGION,
      credentials: {
        accessKeyId: fastify.config.AWS_ACCESS_KEY_ID,
        secretAccessKey: fastify.config.AWS_SECRET_ACCESS_KEY,
      },
    });

    await snsClient.send(snsPayload);

    return reply.code(201).send();
  })
  
  fastify.get('/verify/:code', {
    schema: {
      tags: ['auth'],
      summary: '驗證信箱驗證碼',
      params: S.object().prop('code', S.string().required()),
      response: {
        302: {
          type: 'null',
          description: 'redirect to target URL',
        },
        default: S.object().additionalProperties(true),
      },
    },
  }, async (request: FastifyRequest<{
    Params: {
      code: string,
    }
  }>, reply: FastifyReply) => {
    const {params: {code}} = request;
    const passwordBuf = Buffer.from(code, 'base64url');
    const rawData = fastify.decrypt(passwordBuf).toString();
    const {email, redirectTo} = fastify.jwt.verify<{
      email: string,
      redirectTo?: string,
    }>(rawData);

    const user = await fastify.prisma.user.update({
      where: {
        email,
      },
      data: {
        isEmailVerified: true,
      }
    });

    if (redirectTo) {
      return reply.redirect(302, redirectTo);
    }

    return reply.send({
      user,
      code,
      email,
      redirectTo
    })
  });
}

export default verificationEmail;