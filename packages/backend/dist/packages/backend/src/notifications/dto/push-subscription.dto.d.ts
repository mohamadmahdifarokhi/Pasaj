export declare class PushSubscriptionKeysDto {
    p256dh: string;
    auth: string;
}
export declare class PushSubscriptionDto {
    endpoint: string;
    keys: PushSubscriptionKeysDto;
}
export declare class SendPushNotificationDto {
    title: string;
    body: string;
    icon?: string;
    badge?: string;
    data?: Record<string, any>;
    actions?: Array<{
        action: string;
        title: string;
        icon?: string;
    }>;
}
//# sourceMappingURL=push-subscription.dto.d.ts.map