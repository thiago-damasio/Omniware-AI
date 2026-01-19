// WhatsApp Meta Cloud API Types

export interface MetaWebhookPayload {
    object: string;
    entry: Array<{
        id: string;
        changes: Array<{
            value: {
                messaging_product: string;
                metadata: {
                    display_phone_number: string;
                    phone_number_id: string;
                };
                contacts?: Array<{
                    profile: { name: string };
                    wa_id: string;
                }>;
                messages?: Array<{
                    from: string;
                    id: string;
                    timestamp: string;
                    type: string;
                    text?: { body: string };
                    image?: { id: string; mime_type: string; sha256: string };
                    audio?: { id: string; mime_type: string; sha256: string };
                    document?: { id: string; filename: string; mime_type: string; sha256: string };
                    location?: { latitude: number; longitude: number; name?: string; address?: string };
                }>;
                statuses?: Array<{
                    id: string;
                    status: string;
                    timestamp: string;
                    recipient_id: string;
                }>;
            };
            field: string;
        }>;
    }>;
}

export interface MetaSendMessageRequest {
    messaging_product: 'whatsapp';
    recipient_type?: 'individual';
    to: string;
    type: 'text' | 'image' | 'audio' | 'document' | 'template';
    text?: {
        preview_url?: boolean;
        body: string;
    };
    image?: {
        id?: string;
        link?: string;
        caption?: string;
    };
    audio?: {
        id?: string;
        link?: string;
    };
    document?: {
        id?: string;
        link?: string;
        caption?: string;
        filename?: string;
    };
}

export interface MetaSendMessageResponse {
    messaging_product: string;
    contacts: Array<{
        input: string;
        wa_id: string;
    }>;
    messages: Array<{
        id: string;
    }>;
}
