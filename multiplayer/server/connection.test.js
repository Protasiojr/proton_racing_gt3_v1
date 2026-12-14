import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { Client } from '@colyseus/sdk';
import { ROOM_NAME, READY_MESSAGE } from '../shared/protocol.js';

const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(check) {
  for (let n = 0; n < 100; n++) {
    if (await check()) return;
    await delay(50);
  }
  throw new Error('Tempo esgotado aguardando sincronização');
}
test('dois clientes compartilham sala, prontidão e saída', { timeout: 15000 }, async () => {
  const endpoint = 'http://127.0.0.1:2568';
  const child = spawn(process.execPath, ['server/index.js'], {
    env: { ...process.env, PORT: '2568' }, stdio: 'pipe',
  });
  const rooms = [];
  try {
    await until(async () => {
      try { return (await fetch(endpoint + '/health')).ok; } catch { return false; }
    });
    const a = await new Client(endpoint).joinOrCreate(ROOM_NAME, { name: 'Ana' });
    rooms.push(a);
    const b = await new Client(endpoint).joinOrCreate(ROOM_NAME, { name: 'Bruno' });
    rooms.push(b);
    assert.equal(a.roomId, b.roomId);
    await until(() => a.state?.players.size === 2 && b.state?.players.size === 2);
    a.send(READY_MESSAGE, true);
    await until(() => b.state.players.get(a.sessionId)?.ready === true);
    await a.leave();
    await until(() => b.state.players.size === 1);
  } finally {
    await Promise.allSettled(rooms.map(room => room.leave()));
    child.kill();
  }
});
