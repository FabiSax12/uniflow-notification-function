import { create } from "axios"
import { app, InvocationContext } from "@azure/functions";
import * as https from 'https';
import { SecretClient } from "@azure/keyvault-secrets";
import { DefaultAzureCredential } from "@azure/identity";

export interface Notification {
    userId: string;
    userEmail: string;
    userName: string;
    title: string;
    message: string;
    type: string;
    priority: string;
    taskId: string;
    subjectId: string;
}

export interface NotificationResponseDto {
    id: string;
    userId: string;
    title: string;
    message: string;
    type: string;
    priority: string;
    isRead: boolean;
    createdAt: Date;
    readAt?: Date;
    taskId?: string;
    subjectId?: string;
    actionUrl?: string;
    scheduledFor?: Date;
}

let axiosInstance: ReturnType<typeof create> | null = null;

async function getAxiosInstance() {
    if (axiosInstance) return axiosInstance;

    const keyVaultUrl = process.env.KEY_VAULT_URL;
    const certName = process.env.CERT_NAME;
    const certPassword = process.env.CERT_PASSWORD;

    if (!keyVaultUrl || !certName) {
        throw new Error('KEY_VAULT_URL o CERT_NAME no configurados');
    }

    const credential = new DefaultAzureCredential();
    const client = new SecretClient(keyVaultUrl, credential);

    const secret = await client.getSecret(certName);
    const pfxBuffer = Buffer.from(secret.value!, 'base64');

    const httpsAgent = new https.Agent({
        pfx: pfxBuffer,
        passphrase: certPassword,
        rejectUnauthorized: process.env.REJECT_UNAUTHORIZED !== 'false'
    });

    axiosInstance = create({
        baseURL: process.env.NOTIFICATION_SERVICE_URL,
        httpsAgent: httpsAgent,
        httpAgent: httpsAgent
    } as any);

    return axiosInstance;
}

export async function NotificationConsumer(queueItem: unknown, context: InvocationContext): Promise<void> {
    context.log('📨 Queue message received:', queueItem);

    try {
        const axios = await getAxiosInstance();
        const response = await axios.post<NotificationResponseDto>('/notifications', queueItem);
        context.log('✅ Notification created:', response.data.id);

    } catch (error) {
        context.error('❌ Error processing message:', error);
        throw error;
    }
}

app.storageQueue('NotificationConsumer', {
    queueName: 'notifications-queue',
    connection: 'AzureWebJobsStorage',
    handler: NotificationConsumer
});