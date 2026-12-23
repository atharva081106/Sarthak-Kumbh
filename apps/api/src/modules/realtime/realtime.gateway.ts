import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';

@WebSocketGateway({
  cors: { origin: '*' },
  namespace: '/realtime',
})
export class RealtimeGateway {
  @WebSocketServer()
  server!: Server;

  broadcastAnnouncement(announcement: unknown) {
    this.server?.emit('announcement:new', announcement);
  }

  broadcastRoadEvent(event: unknown) {
    this.server?.emit('road-event:update', event);
  }
}
