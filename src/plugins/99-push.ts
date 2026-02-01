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

    fastify.decorate('sns', snsClient);
    fastify.decorate('sendPushNotification', async (title: string, content: string, delaySeconds: number = 0): Promise<any> => {
        const message = {
            default: `${content}`,
            APNS_SANDBOX: JSON.stringify({
                aps: {
                    alert: {
                        title: title,
                        body: content,
                    },
                },
            }),
            APNS: JSON.stringify({
                aps: {
                    alert: {
                        title: title,
                        body: content,
                    },
                },
            }),
            FCM: JSON.stringify({
                notification: {
                    title: title,
                    body: content,
                },
                data: {
                    custom_key: "Custom value for FCM",
                },
            }),
        };

        const snsPayload = new PublishCommand({
            TopicArn: fastify.config.AWS_SNS_TOPIC_PUSH,
            MessageStructure: 'json',
            Message: JSON.stringify(message),
        });

        return snsClient.send(snsPayload);
    });
});

declare module 'fastify' {
    export interface FastifyInstance {
        sns: SNSClient;
        sendPushNotification(title: string, content: string, delaySeconds?: number): Promise<PublishCommandOutput>
    }
}
