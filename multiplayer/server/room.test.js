import test from 'node:test';
import assert from 'node:assert/strict';
import { LobbyRoom } from './room.js';
import { READY_MESSAGE } from '../shared/protocol.js';

test('sala valida mensagens e remove pilotos desconectados', () => {
  const room = new LobbyRoom();
  const client = { sessionId: 'piloto-1' };
  room.onJoin(client, { name: ' A '.repeat(30) });
  const player = room.state.players.get(client.sessionId);
  assert.equal(player.name.length, 24);
  room.messages[READY_MESSAGE](client, 'true');
  assert.equal(player.ready, false);
  room.messages[READY_MESSAGE](client, true);
  assert.equal(player.ready, true);
  room.onLeave(client);
  assert.equal(room.state.players.size, 0);
});
