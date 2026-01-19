import {
    WebSocketGateway,
    WebSocketServer,
    SubscribeMessage,
    OnGatewayConnection,
    OnGatewayDisconnect,
    MessageBody,
    ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { OrchestratorService } from '../../conversation/orchestrator/orchestrator.service';

@WebSocketGateway({
    cors: {
        origin: '*', // For development, update in production
    },
    namespace: 'webchat',
})
export class WebChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
    private readonly logger = new Logger(WebChatGateway.name);

    @WebSocketServer()
    server: Server;

    constructor(private orchestrator: OrchestratorService) { }

    handleConnection(client: Socket) {
        const clientId = client.id;
        const externalId = client.handshake.query.userId as string || clientId;
        this.logger.log(`Client connected: ${clientId} (User: ${externalId})`);
        client.join(externalId); // Join a room for this user to deliver messages back
    }

    handleDisconnect(client: Socket) {
        this.logger.log(`Client disconnected: ${client.id}`);
    }

    @SubscribeMessage('message')
    async handleMessage(
        @MessageBody() data: { content: string },
        @ConnectedSocket() client: Socket,
    ) {
        const externalId = client.handshake.query.userId as string || client.id;
        this.logger.log(`Received WebChat message from ${externalId}: ${data.content}`);

        // Process message through Orchestrator
        const responseText = await this.orchestrator.processInboundMessage({
            channelId: 'webchat',
            externalId,
            content: data.content,
            contentType: 'TEXT',
        });

        // Send response back via Socket.io
        client.emit('response', {
            content: responseText,
            timestamp: new Date(),
        });
    }
}
