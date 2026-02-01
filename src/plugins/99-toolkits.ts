/* eslint-disable no-unused-vars */
import {PublishCommand, PublishCommandOutput, SNSClient} from '@aws-sdk/client-sns';
import fp from 'fastify-plugin';

export default fp(async fastify => {
    const snsClient = new SNSClient({
        region: fastify.config.AWS_REGION,
        credentials: {
            accessKeyId: fastify.config.AWS_ACCESS_KEY_ID,
            secretAccessKey: fastify.config.AWS_SECRET_ACCESS_KEY,
        },
    });

    //fastify.decorate('sns', snsClient);
    fastify.decorate('sendEmail', async (to: string[], subject: string, content: string, config?: {
        from: string,
    }): Promise<any> => {
        if (to.length === 0) {
            throw new Error('Must have at least one email address');
        }

        if (subject.length === 0) {
            throw new Error('subject can not be empty');
        }

        if (content.length === 0) {
            throw new Error('content can not be empty');
        }

        const {from} = {
            from: fastify.config.APP_EMAIL_FROM || 'kasperlee@sourcekode.com.tw',
            ...config,
        };

        if (from.length === 0) {
            throw new Error('config.from error!');
        }

        const snsPayload = new PublishCommand({
            TopicArn: fastify.config.AWS_SNS_TOPIC_EMAIL,
            Message: JSON.stringify({
                to,
                from,
                content,
                subject,
            }),
        });

        return snsClient.send(snsPayload);
    });
});

declare module 'fastify' {
    export interface FastifyInstance {
        sns: SNSClient;
        sendEmail(to: string[], subject: string, content: string, config?: {
            from: string,
        }): Promise<PublishCommandOutput>
    }
}
