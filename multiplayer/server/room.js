import { Room } from 'colyseus';
import { schema, t } from '@colyseus/schema';
import { MAX_PLAYERS, READY_MESSAGE } from '../shared/protocol.js';

export const Player = schema({
  name: t.string().default('Piloto'),
  ready: t.boolean().default(false),
});
export const LobbyState = schema({ players: t.map(Player) });

export class LobbyRoom extends Room {
  maxClients = MAX_PLAYERS;
  state = new LobbyState();
  messages = {
    [READY_MESSAGE]: (client, value) => {
      if (typeof value !== 'boolean') return;
      const player = this.state.players.get(client.sessionId);
      if (player) player.ready = value;
    },
  };
  onJoin(client, options = {}) {
    const player = new Player();
    player.name = typeof options.name === 'string'
      ? options.name.trim().slice(0, 24) || 'Piloto' : 'Piloto';
    this.state.players.set(client.sessionId, player);
  }
  onLeave(client) { this.state.players.delete(client.sessionId); }
}
