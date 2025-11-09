import { create } from "axios"
import { app, InvocationContext } from "@azure/functions";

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

const axios = create({
    baseURL: process.env.NOTIFICATION_SERVICE_URL
})

export async function NotificationConsumer(queueItem: Notification, context: InvocationContext): Promise<void> {
    context.log('ENDPOINT: ', axios.defaults.baseURL + '/notifications');
    context.log('Envs: ', process.env.NOTIFICATION_SERVICE_URL);
    context.log('📨 Queue message received:', queueItem);

    try {
        // Llamar al Notification Service
        const response = await axios.post<NotificationResponseDto>('/notifications', queueItem);

        context.log('✅ Notification created:', response.data.id);

    } catch (error) {
        context.error('❌ Error processing message:', error);
        throw error; // Azure reintentará automáticamente
    }
}

app.storageQueue('NotificationConsumer', {
    queueName: 'notifications-queue',
    connection: 'AzureWebJobsStorage',
    handler: NotificationConsumer
});
