'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const { join } = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const WS = require('./ws');
const W = require('./public/world');
const dir = fs.mkdtempSync(join(os.tmpdir(), 'chelyabinsk-'));
const port = String(23000 + Math.floor(Math.random() * 8000));
const root = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, [join(__dirname, 'server.js')], {
  env: { ...process.env, PORT: port, HOST: '127.0.0.1', SAVE_FILE: join(dir, 'save.json') },
  stdio: ['ignore', 'pipe', 'inherit'],
});
function connect(nick) {
  const socket = new WS(root.replace('http', 'ws'));
  const queue = [];
  socket.on('message', (raw) => queue.push(JSON.parse(raw)));
  const send = (m) => socket.send(JSON.stringify(m));
  socket.on('open', () => send({ type: 'join', nick }));
  async function receive(type, check = () => true) {
    const limit = Date.now() + 3200;
    while (Date.now() < limit) {
      const i = queue.findIndex((m) => m.type === type && check(m));
      if (i >= 0) return queue.splice(i, 1)[0];
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw Error('Timed out waiting for ' + type);
  }
  return { socket, send, receive };
}
async function run() {
  await once(server.stdout, 'data');
  assert(W.valid(W.spawn.x, W.spawn.z));
  for (const [x, z] of W.people) assert(W.valid(x, z));
  for (const { x, z } of W.shops) assert(W.valid(x, z));
  const test = { x: 0, z: 13 };
  for (let i = 0; i < 80; i++) W.move(test, -0.2, 0);
  assert(test.x >= -6.93 && test.x <= -6.7);
  for (const uri of ['/', '/js/main.js', '/assets/hero.glb', '/vendor/basis_transcoder.wasm']) {
    const r = await fetch(root + uri);
    assert.equal(r.status, 200);
    await r.arrayBuffer();
  }
  assert.equal((await fetch(root + '/server.js')).status, 404);
  const a = connect('Тест_1'),
    one = await a.receive('welcome'),
    world = await a.receive('world');
  assert.equal(world.shops.length, 10);
  const b = connect('Тест_2');
  await b.receive('world');
  await a.receive('arrival');
  a.send({ type: 'input', forward: 1, jump: true, yaw: 0 });
  await b.receive('tick', (m) => m.players.some((p) => p.id === one.playerId && p.z < one.player.z && p.y > 0));
  a.send({ type: 'input', forward: 0, yaw: 0 });
  a.send({ type: 'chat', message: 'Привет' });
  assert.equal((await b.receive('chat')).item.message, 'Привет');
  const vape = async (action, options = {}) => {
    a.send({ type: 'vapeAction', action, ...options });
    return (await a.receive('vapeState')).vapeState;
  };
  assert.equal((await vape('toggleDripTip')).assembled, false);
  a.send({ type: 'vapeAction', action: 'releaseDraw' });
  assert.equal((await a.receive('notice')).tone, 'warn');
  assert.equal((await vape('assemble')).assembled, true);
  a.send({ type: 'vapeAction', action: 'beginDraw', drawId: 1 });
  await new Promise((resolve) => setTimeout(resolve, 350));
  assert.ok((await vape('releaseDraw', { drawId: 1, duration: 350 })).liquid < 60);
  assert.equal((await b.receive('vapeFX')).playerId, one.playerId);
  a.send({ type: 'buyLiquid', liquid: 'apple' });
  await a.receive('inventoryUpdate');
  await vape('toggleCartridge');
  assert.equal((await vape('refill', { liquid: 'apple' })).liquid, 100);
  const move = async (client, type, data, test) => {
    client.send({ type, ...data });
    return (await client.receive('relocate', (m) => test(m.player))).player;
  };
  const self = one.playerId;
  const go = async (client, id, user, room = id) => {
    await move(client, 'travel', { id }, (p) => p.id === user && !p.room);
    return move(client, 'enter', { id }, (p) => p.id === user && p.room === room);
  };
  const second = (await b.receive('welcome')).playerId;
  for (const d of W.doors.filter((d) => d.type === 'vape')) await go(a, d.id, self);
  a.send({ type: 'buyItem', item: 'knight' });
  const bought = await b.receive('inventoryUpdate', (m) =>
    m.players.some((p) => p.id === self && p.inventory.knight === 1),
  );
  assert.equal(bought.players[0].money, 22120);
  a.send({ type: 'equip', item: 'knight' });
  await b.receive('inventoryUpdate', (m) => m.players[0].vapeState.model === 'knight');
  a.send({ type: 'outfit', top: 3, jeans: 4, hat: false });
  await b.receive('inventoryUpdate', (m) => m.players[0].look.top === 3 && !m.players[0].look.hat);
  for (const [client, user] of [
    [a, self],
    [b, second],
  ]) {
    await go(client, 'school', user, 'class-1');
    await move(client, 'classroom', { floor: 6 }, (p) => p.id === user && p.room === 'class-6');
    await move(client, 'exit', {}, (p) => p.id === user && !p.room && Math.abs(p.z - W.campus.z) < 1);
    await go(client, 'home', user, 'floor-1');
    await move(client, 'lift', { floor: 20 }, (p) => p.id === user && p.room === 'floor-20');
    client.send({ type: 'input', forward: 1, run: true, yaw: 0 });
  }
  await new Promise((resolve) => setTimeout(resolve, 510));
  for (const client of [a, b]) client.send({ type: 'input', forward: 1, run: true, yaw: 0 });
  await new Promise((resolve) => setTimeout(resolve, 360));
  for (const client of [a, b]) client.send({ type: 'input', forward: 0, yaw: 0 });
  a.send({ type: 'pc', cell: 1 });
  await b.receive('boardState', (m) => m.board.cells[1] === 'X');
  b.send({ type: 'pc', cell: 3 });
  await a.receive('boardState', (m) => m.board.cells[3] === 'O');
  let train = W.train(0, Date.now());
  if (!train.open || train.doors < 0.85 || Date.now() % 14500 > 6050) {
    await new Promise((resolve) => setTimeout(resolve, 14500 - (Date.now() % 14500) + 550));
    train = W.train(0, Date.now());
  }
  await move(a, 'travel', { id: train.from.id }, (p) => p.id === self && !p.room);
  await move(a, 'board', {}, (p) => p.id === self && p.ride === 0);
  await b.receive('tick', (m) => m.players.some((p) => p.id === self && p.ride === 0));
  await move(a, 'leave', {}, (p) => p.id === self && p.ride === null && !p.room);
  a.socket.close();
  await b.receive('playerLeft');
  b.socket.close();
  const back = connect('Тест_1');
  const p = (await back.receive('welcome')).player;
  assert.equal(p.id, one.playerId);
  assert.equal(p.vapeState.model, 'knight');
  assert.equal(p.look.top, 3);
  assert.equal(p.money, 22120);
  back.socket.close();
  console.log(
    'OK: city, HTTP, two players, movement, chat, ten shops, equipped item, outfit, shared PCs, tram, reconnect',
  );
}
run()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (server.exitCode === null) {
      server.kill();
      await once(server, 'exit');
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
