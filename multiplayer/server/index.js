import { defineServer, defineRoom } from 'colyseus';
import { LobbyRoom } from './room.js';
import { ROOM_NAME } from '../shared/protocol.js';

export function createServer() {
  return defineServer({
    rooms: { [ROOM_NAME]: defineRoom(LobbyRoom) },
    express: (app) => {
      app.get('/health', (_req, res) => res.json({ ok: true }));
    },
  });
}
const server = createServer();
await server.listen(Number(process.env.PORT || 2567), process.env.HOST || '127.0.0.1');
console.log('Servidor multiplayer iniciado.');
