'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const WebSocket = require('./ws');
const world = require('./public/world');
const PUBLIC = path.resolve(__dirname, 'public');

const os = require('os');
const PORT = Number(process.env.PORT || 3074);
const backup = require('./backup');
const hosted = !!(process.env.GAME_PIN || process.env.RENDER || process.env.RAILWAY_ENVIRONMENT || process.env.KOYEB_SERVICE_NAME || process.env.FLY_APP_NAME);
const PIN = hosted ? String(process.env.GAME_PIN || '').trim() : '';
const local = (ws) => ['::1', '127.0.0.1', '::ffff:127.0.0.1'].includes(ws._socket.remoteAddress);
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const SAVE_FILE = process.env.SAVE_FILE || path.join(ROOT, 'savegame.json');

const SHOP_SEED = world.outlets.map(([name, district, price, income], i) => ({
  id: `shop-${i + 1}`,
  name,
  district,
  ...world.shops[i],
  price,
  income,
  ownerId: null,
  coOwners: [],
  lastPayout: Date.now(),
}));

const NPC_SEED = world.people.map(([x, z], i) => ({
  id: 'npc-' + (i + 1),
  name: [
    'Антон',
    'Марина',
    'Илья',
    'Саша',
    'Кира',
    'Данил',
    'Роман',
    'Алексей',
    'Денис',
    'Олег',
    'Юля',
    'Влад',
  ][i % 12],
  x,
  z,
  kind: i % 4 === 0 ? 'vendor' : 'citizen',
  adult: true,
}));

const VAPES = {
  knight: { name: 'Smoant Knight 80', price: 2700, rarity: 'Бирюза · граффити', photo: true },
  black: { name: 'Smoant 100', price: 3400, rarity: 'Чёрный графит', photo: true },
  brusko: { name: 'Brusko Aspire', price: 850, rarity: 'Лайм', photo: true },
  pasito: { name: 'Smoant Pasito', photo: true, price: 1500, rarity: 'Розовый мрамор', liquid: 80 },
  ixor: { name: 'XROS', photo: true, price: 2000, rarity: 'Розовый', liquid: 90 },
  drag: { name: 'Voopoo Drag X3', photo: true, price: 3000, rarity: 'Spray Black', liquid: 100 },
  aegis: { name: 'Geekvape H', photo: true, price: 3500, rarity: 'Лазурь', liquid: 110 },
  nord: { name: 'Smok Nord', price: 2500, rarity: 'Необычный', liquid: 95 },
  elf: { name: 'Elf Bar', price: 800, rarity: 'Обычный', liquid: 60 },
  hqd: { name: 'HQD', price: 700, rarity: 'Обычный', liquid: 55 },
  mary: { name: 'Lost Mary', price: 900, rarity: 'Обычный', liquid: 65 },
  vaporesso: { name: 'Vaporesso', price: 2800, rarity: 'Редкий', liquid: 100 },
  cali: { name: 'Uwell Caliburn', price: 2200, rarity: 'Необычный', liquid: 90 },
};

const LIQUIDS = {
  apple: { name: 'Яблоко', price: 180, color: '#8dff72' },
  strawberry: { name: 'Клубника', price: 220, color: '#ff5370' },
  ice: { name: 'Лёд', price: 200, color: '#65e8ff' },
  cola: { name: 'Кола', price: 190, color: '#b98058' },
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
function now() {
  return Date.now();
}
function id(prefix) {
  return `${prefix}-${crypto.randomUUID()}`;
}
function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function safeNick(value) {
  return (
    String(value || 'Игрок')
      .replace(/[^\p{L}\p{N}_\- ]/gu, '')
      .trim()
      .slice(0, 18) || 'Игрок'
  );
}
function send(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
}
function broadcast(payload, exceptId = null) {
  const raw = JSON.stringify(payload);
  for (const p of players.values()) {
    if (p.id !== exceptId && p.ws.readyState === WebSocket.OPEN) p.ws.send(raw);
  }
}

let persisted = { profiles: {}, shops: clone(SHOP_SEED), chat: [] };
try {
  if (fs.existsSync(SAVE_FILE)) persisted = { ...persisted, ...JSON.parse(fs.readFileSync(SAVE_FILE, 'utf8')) };
} catch (error) {
  throw new Error('Проверьте savegame.json. Чтобы не потерять данные, сервер остановлен. ' + error.message);
}

const players = new Map();
const sessions = new Map();
const tradeOffers = new Map();
const coopOffers = new Map();
const shops = new Map(
  SHOP_SEED.map((seed) => {
    const saved = persisted.shops?.find((s) => s.id === seed.id);
    return [
      seed.id,
      {
        ...seed,
        ownerId: saved?.ownerId || null,
        coOwners: saved?.coOwners || [],
        lastPayout: saved?.lastPayout || now(),
      },
    ];
  }),
);
const chatHistory = Array.isArray(persisted.chat) ? persisted.chat.slice(-80) : [];
const npcs = clone(NPC_SEED);
const city = require('./city-server')({
  players,
  broadcast,
  send,
  saveGame,
  publicPlayer,
  notify,
  defaultVapeState,
  VAPES,
});

function profileFor(nick) {
  const key = nick.toLowerCase();
  const profile = Object.hasOwn(persisted.profiles, key) && persisted.profiles[key];
  if (profile) {
    return {
      id: profile.id || id('profile'),
      nick,
      cityBonus: profile.cityBonus,
      look: profile.look,
      devices: profile.devices,
      x: finite(profile.x, 0),
      z: finite(profile.z, 2),
      yaw: finite(profile.yaw, 0),
      color: profile.color || '#00e5ff',
      money: finite(profile.money, 1000),
      inventory: { ...defaultInventory(), ...(profile.inventory || {}) },
      ownedShops: Array.isArray(profile.ownedShops) ? profile.ownedShops : [],
      vapeState: { ...defaultVapeState(), ...(profile.vapeState || {}) },
      stats: { sold: 0, refills: 0, shops: 0, ...(profile.stats || {}) },
    };
  }
  return {
    id: id('player'),
    nick,
    ...world.spawn,
    color: colorFor(nick),
    money: 1000,
    inventory: defaultInventory(),
    ownedShops: [],
    vapeState: defaultVapeState(),
    stats: { sold: 0, refills: 0, shops: 0 },
  };
}
function defaultInventory() {
  return {
    pasito: 0,
    ixor: 1,
    drag: 0,
    aegis: 0,
    nord: 0,
    elf: 0,
    hqd: 0,
    mary: 0,
    vaporesso: 0,
    cali: 0,
    apple: 0,
    strawberry: 0,
    ice: 1,
    cola: 0,
  };
}
function defaultVapeState() {
  return {
    model: 'ixor',
    liquid: 60,
    assembled: true,
    cartridge: true,
    dripTip: true,
    coil: true,
    base: true,
    puffCount: 0,
    readyAt: 0,
  };
}
function colorFor(text) {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue} 85% 62%)`;
}
function publicPlayer(p) {
  return {
    id: p.id,
    room: p.room,
    ride: p.ride,
    slot: p.slot,
    revision: p.revision || 0,
    look: p.look,
    boost: p.boost || 0,
    nick: p.nick,
    x: p.x,
    y: p.y,
    z: p.z,
    yaw: p.yaw,
    color: p.color,
    money: p.money,
    inventory: p.inventory,
    ownedShops: p.ownedShops,
    vapeState: p.vapeState,
    stats: p.stats,
  };
}
function worldSnapshot() {
  return {
    type: 'world',
    board: city.board,
    serverTime: now(),
    players: [...players.values()].map(publicPlayer),
    shops: [...shops.values()].map((shop) => ({ ...shop })),
    npcs,
    vapes: VAPES,
    liquids: LIQUIDS,
    chat: chatHistory.slice(-50),
    offers: [...coopOffers.values()]
      .filter((o) => !o.done)
      .map((o) => ({ id: o.id, shopId: o.shopId, from: o.from, amount: o.amount, expiresAt: o.expiresAt })),
  };
}
function saveGame() {
  const profiles = Object.assign(Object.create(null), persisted.profiles);
  for (const p of players.values()) {
    profiles[p.nick.toLowerCase()] = {
      id: p.id,
      money: p.money,
      ...city.safePosition(p),
      look: p.look,
      cityBonus: p.cityBonus,
      devices: p.devices,
      color: p.color,
      inventory: p.inventory,
      ownedShops: p.ownedShops,
      vapeState: p.vapeState,
      stats: p.stats,
    };
  }
  persisted.profiles = profiles;
  const data = {
    version: 3,
    savedAt: new Date().toISOString(),
    profiles,
    shops: [...shops.values()],
    chat: chatHistory.slice(-80),
  };
  if(hosted){
    const value=backup.seal({version:3,profiles,shops:data.shops,savedAt:data.savedAt});
    if(value.length<=96000)broadcast({type:'checkpoint',value});
    else broadcast({type:'notice',message:'Слишком много профилей для копии мира. Используйте постоянные ники.'});
  }
  try {
    fs.writeFileSync(SAVE_FILE + '.tmp', JSON.stringify(data, null, 2));
    fs.renameSync(SAVE_FILE + '.tmp', SAVE_FILE);
  } catch (error) {
    console.warn('savegame.json:', error.message);
  }
}

function notify(p, message, tone = 'info') {
  send(p.ws, { type: 'notice', message, tone });
}
function findPlayer(playerId) {
  return players.get(playerId);
}
function distance(a, b) {
  if ((a.room || '') !== (b.room || '')) return Infinity;
  return Math.hypot(a.x - b.x, a.z - b.z);
}
function nearestShop(p) {
  if (p.room) return shops.get(p.room);
  let result = null;
  let best = Infinity;
  for (const shop of shops.values()) {
    const d = Math.hypot(p.x - shop.x, p.z - shop.z);
    if (d < best) {
      best = d;
      result = shop;
    }
  }
  return best <= 4.7 ? result : null;
}
function payout(shop) {
  if (!shop.ownerId && !shop.coOwners?.length) return;
  const elapsed = now() - (shop.lastPayout || now());
  if (elapsed < 30000) return;
  const cycles = Math.floor(elapsed / 30000);
  const total = shop.income * cycles;
  const recipients = [shop.ownerId, ...(shop.coOwners || [])].filter(Boolean);
  if (!recipients.length) return;
  const each = Math.floor(total / recipients.length);
  for (const ownerId of recipients) {
    const p = players.get(ownerId);
    if (p) {
      p.money += each;
      notify(p, `${shop.name}: +${each}₽ пассивного дохода`, 'money');
    }
  }
  shop.lastPayout = now();
}
function payoutAll() {
  for (const shop of shops.values()) payout(shop);
}

function handleJoin(ws, data) {
  if (PIN && (hosted || !local(ws)) && data.pin !== PIN) {
    send(ws, { type: 'error', message: 'Неверный код комнаты. Уточни его у создателя игры.' });
    return;
  }
  if (hosted && players.size >= 12) return send(ws, { type: 'error', message: 'На сервере максимум игроков.' });
  const nick = safeNick(data.nick);
  let restored = false;
  if (hosted && !players.size && !Object.keys(persisted.profiles).length && data.backup) {
    const saved=backup.open(data.backup);
    if (!saved) return send(ws,{type:'error',message:'Сохранение не читается. Проверь SAVE_SECRET на Render или войди в другом браузере.'});
    persisted.profiles=saved.profiles;
    for(const shop of saved.shops){
      const target=shops.get(shop.id);
      if(target)Object.assign(target,{ownerId:shop.ownerId,coOwners:shop.coOwners,lastPayout:now()});
    }
    restored=true;
  }
  for (const p of players.values()) {
    if (p.nick.toLowerCase() === nick.toLowerCase()) {
      send(ws, { type: 'error', message: 'Этот ник уже занят в игре.' });
      return;
    }
  }
  const profile = profileFor(nick);
  if (!world.valid(profile.x, profile.z)) Object.assign(profile, world.spawn);
  if ([...players.values()].some((p) => distance(p, profile) < 0.65)) {
    for (let i = 1; i <= 16; i++) {
      const n = { x: world.spawn.x, z: world.spawn.z - i * 0.82 };
      if (world.valid(n.x, n.z) && ![...players.values()].some((p) => distance(p, n) < 0.65)) {
        Object.assign(profile, n);
        break;
      }
    }
  }
  city.prepare(profile);
  profile.y = 0;
  profile.vy = 0;
  profile.ws = ws;
  const state = profile.vapeState;
  state.assembled = !!(state.cartridge && state.coil && state.dripTip && state.base);
  profile.lastInput = { forward: 0, strafe: 0, run: false, jump: false };
  profile.lastSeen = now();
  profile.session = id('session');
  players.set(profile.id, profile);
  sessions.set(profile.session, profile.id);
  ws.playerId = profile.id;
  send(ws, {
    type: 'welcome',
    playerId: profile.id,
    session: profile.session,
    player: publicPlayer(profile),
  });
  send(ws, worldSnapshot());
  if(hosted)saveGame();
  if(restored)notify(profile,'Мир восстановлен из браузера.','good');
  broadcast({ type: 'arrival', player: publicPlayer(profile) }, profile.id);
  broadcast({ type: 'system', message: `${nick} вошёл в Челябинск.` }, profile.id);
}

function handleInput(p, data) {
  const forward = clamp(finite(data.forward), -1, 1);
  const strafe = clamp(finite(data.strafe), -1, 1);
  const run = Boolean(data.run);
  if (data.jump && p.y === 0 && !p.lastInput.jump) p.vy = 5.1;
  p.lastInput = { forward, strafe, run, jump: Boolean(data.jump) };
  p.yaw = finite(data.yaw, p.yaw) % (Math.PI * 2);
  p.lastSeen = now();
}
function handleChat(p, data) {
  const message = String(data.message || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, 240);
  if (!message) return;
  const item = { id: id('msg'), nick: p.nick, color: p.color, message, at: now() };
  chatHistory.push(item);
  while (chatHistory.length > 80) chatHistory.shift();
  broadcast({ type: 'chat', item });
}
function handleBuyShop(p, data) {
  const shop = shops.get(String(data.shopId));
  if (!shop || (p.room ? p.room !== shop.id : Math.hypot(p.x - shop.x, p.z - shop.z) > 3.2))
    return notify(p, 'Подойди ближе к вывеске магазина.', 'warn');
  if (shop.ownerId || (shop.coOwners || []).length)
    return notify(p, 'Этот магазин уже куплен. Можно предложить кооп.', 'warn');
  if (p.money < shop.price) return notify(p, `Нужно ещё ${shop.price - p.money}₽.`, 'warn');
  p.money -= shop.price;
  shop.ownerId = p.id;
  p.ownedShops.push(shop.id);
  p.stats.shops += 1;
  shop.lastPayout = now();
  notify(p, `${shop.name} теперь твой. Доход ${shop.income}₽ каждые 30 секунд.`, 'good');
  broadcast({ type: 'shopUpdate', shop });
  saveGame();
}
function handleCoopRequest(p, data) {
  const target = findPlayer(String(data.targetId));
  const shop = shops.get(String(data.shopId));
  if (!target || !shop) return notify(p, 'Игрок или магазин не найден.', 'warn');
  if (target.id === p.id) return notify(p, 'Нужен второй игрок для кооп-покупки.', 'warn');
  if (shop.ownerId || (shop.coOwners || []).length) return notify(p, 'Магазин уже занят.', 'warn');
  if (p.room ? p.room !== shop.id : Math.hypot(p.x - shop.x, p.z - shop.z) > 3.2)
    return notify(p, 'Подойди к магазину перед запросом.', 'warn');
  const amount = Math.ceil(shop.price / 2);
  const offer = {
    id: id('coop'),
    shopId: shop.id,
    from: p.id,
    to: target.id,
    amount,
    expiresAt: now() + 60000,
    done: false,
  };
  coopOffers.set(offer.id, offer);
  send(target.ws, { type: 'coopRequest', offer, fromNick: p.nick, shop });
  notify(p, `Запрос на кооп-покупку отправлен игроку ${target.nick}.`, 'info');
}
function handleCoopAccept(p, data) {
  const offer = coopOffers.get(String(data.offerId));
  if (!offer || offer.done || offer.to !== p.id || offer.expiresAt < now())
    return notify(p, 'Запрос устарел.', 'warn');
  const from = findPlayer(offer.from);
  const shop = shops.get(offer.shopId);
  if (!from || !shop || shop.ownerId || shop.coOwners?.length)
    return notify(p, 'Магазин уже недоступен.', 'warn');
  if (from.money < offer.amount || p.money < offer.amount)
    return notify(p, 'У одного из игроков не хватает денег.', 'warn');
  from.money -= offer.amount;
  p.money -= offer.amount;
  shop.ownerId = from.id;
  shop.coOwners = [p.id];
  from.ownedShops.push(shop.id);
  p.ownedShops.push(shop.id);
  from.stats.shops += 1;
  p.stats.shops += 1;
  shop.lastPayout = now();
  offer.done = true;
  notify(from, `${shop.name} куплен вместе с ${p.nick}. Доход делится 50/50.`, 'good');
  notify(p, `${shop.name} куплен вместе с ${from.nick}.`, 'good');
  broadcast({ type: 'shopUpdate', shop });
  saveGame();
}
function handleTradeOffer(p, data) {
  const target = findPlayer(String(data.targetId));
  const item = Object.hasOwn(VAPES, data.item) && VAPES[String(data.item)];
  const count = clamp(Math.floor(finite(data.count, 1)), 1, 99);
  const price = clamp(Math.floor(finite(data.price, item?.price || 0)), 0, 999999);
  if (!target || !item || target.id === p.id) return notify(p, 'Проверь игрока и предмет.', 'warn');
  if ((p.inventory[data.item] || 0) < count) return notify(p, 'У тебя нет такого количества.', 'warn');
  if (distance(p, target) > 8) return notify(p, 'Игрок слишком далеко для обмена.', 'warn');
  const offer = {
    id: id('trade'),
    from: p.id,
    to: target.id,
    item: String(data.item),
    count,
    price,
    expiresAt: now() + 60000,
    done: false,
  };
  tradeOffers.set(offer.id, offer);
  send(target.ws, { type: 'tradeRequest', offer, fromNick: p.nick, item: item.name });
  notify(p, `Предложение обмена отправлено игроку ${target.nick}.`, 'info');
}
function handleTradeAccept(p, data) {
  const offer = tradeOffers.get(String(data.offerId));
  if (!offer || offer.done || offer.to !== p.id || offer.expiresAt < now())
    return notify(p, 'Предложение устарело.', 'warn');
  const from = findPlayer(offer.from);
  const item = VAPES[offer.item];
  if (!from || !item || distance(from, p) > 10) return notify(p, 'Игрок слишком далеко.', 'warn');
  if ((from.inventory[offer.item] || 0) < offer.count || p.money < offer.price)
    return notify(p, 'Обмен больше недоступен.', 'warn');
  from.inventory[offer.item] -= offer.count;
  p.inventory[offer.item] = (p.inventory[offer.item] || 0) + offer.count;
  city.repair(from);
  city.repair(p);
  from.money += offer.price;
  p.money -= offer.price;
  offer.done = true;
  notify(from, `Обмен завершён: ${offer.count}×${item.name} за ${offer.price}₽.`, 'good');
  notify(p, `Ты получил ${offer.count}×${item.name}.`, 'good');
  broadcast({ type: 'inventoryUpdate', players: [publicPlayer(from), publicPlayer(p)] });
  saveGame();
}
function handleVape(p, data) {
  const state = p.vapeState;
  if (!state.model) return notify(p, 'Сначала возьми предмет из инвентаря.', 'warn');
  const parts = {
    toggleDrip: 'dripTip',
    toggleDripTip: 'dripTip',
    toggleCoil: 'coil',
    toggleBase: 'base',
    toggleCartridge: 'cartridge',
  };
  const action = String(data.action);
  const time = now();
  const remaining = Math.max(0, Math.ceil(((state.readyAt || 0) - time) / 1000));
  const stop = () => {
    if (!p.holdSince) return;
    p.holdSince = 0;
    broadcast({ type: 'drawStop', playerId: p.id, drawId: p.drawId });
  };
  if (action === 'cancelDraw') return stop();
  if (action === 'beginDraw' || action === 'releaseDraw') {
    const reject = (message) => {
      stop();
      send(p.ws, { type: 'drawStop', playerId: p.id, drawId: data.drawId });
      notify(p, message, 'warn');
    };
    if (remaining) return reject('Пропитка ещё ' + remaining + ' сек.');
    if (!state.assembled) return reject('Собери вейп в меню F.');
    if (state.liquid <= 0) return reject('Жидкость закончилась. Нажми F для заправки.');
    if (action === 'beginDraw') {
      if (!p.holdSince) {
        p.holdSince = time;
        p.drawId = data.drawId;
        broadcast({ type: 'drawStart', playerId: p.id }, p.id);
      }
      return;
    }
    if (!p.holdSince || p.drawId !== data.drawId) return;
    const duration = Math.min(time - p.holdSince + 170, finite(data.duration, 0));
    if (duration < 220) return stop();
    const power = Math.min(1, duration / 4000, state.liquid / 6);
    p.holdSince = 0;
    state.liquid = Math.max(0, state.liquid - Math.max(1, Math.ceil(power * 6)));
    state.puffCount++;
    broadcast({ type: 'vapeFX', playerId: p.id, power, drawId: p.drawId });
  } else if (action === 'refill') {
    stop();
    if (remaining) return notify(p, 'Идёт пропитка. Осталось ' + remaining + ' сек.');
    if (state.cartridge) return notify(p, 'Сначала сними картридж.', 'warn');
    if (!Object.hasOwn(LIQUIDS, data.liquid) || !(p.inventory[data.liquid] > 0))
      return notify(p, 'Выбери жидкость из инвентаря.', 'warn');
    if (state.liquid >= 100) return notify(p, 'Картридж уже полный.');
    p.inventory[data.liquid]--;
    state.liquid = 100;
    state.flavor = data.liquid;
    state.readyAt = time + 60000;
    p.stats.refills++;
  } else if (action === 'assemble') {
    state.dripTip = state.cartridge = state.coil = state.base = true;
  } else if (Object.hasOwn(parts, action)) {
    const k = parts[action];
    state[k] = !state[k];
  } else return;
  if (action !== 'releaseDraw') stop();
  state.assembled = state.dripTip && state.cartridge && state.coil && state.base;
  send(p.ws, { type: 'vapeState', vapeState: state, inventory: p.inventory, serverTime: now() });
  broadcast({ type: 'equipment', playerId: p.id, vapeState: state }, p.id);
  if (action !== 'releaseDraw') saveGame();
}
function handleBuyItem(p, data) {
  const item = Object.hasOwn(VAPES, data.item) && VAPES[data.item];
  if (!item || !shops.has(p.room)) return notify(p, 'Для покупки подойди к магазину.', 'warn');
  if (p.money < item.price) return notify(p, 'Недостаточно денег.', 'warn');
  p.money -= item.price;
  p.inventory[data.item]++;
  notify(p, item.name + ' · куплено. В инвентаре нажми «В руку».', 'good');
  broadcast({ type: 'inventoryUpdate', players: [publicPlayer(p)] });
  saveGame();
}
function handleSellNpc(p, data) {
  const npc = npcs.find((n) => n.id === data.npcId && n.adult);
  if (!npc || distance(p, npc) > 2.7) return notify(p, 'Подойди к покупателю.', 'warn');
  const item = Object.hasOwn(VAPES, data.item) && VAPES[String(data.item)];
  if (!item || (p.inventory[data.item] || 0) < 1)
    return notify(p, 'В инвентаре нет подходящего товара.', 'warn');
  const amount = Math.floor(item.price * 1.12);
  p.inventory[data.item] -= 1;
  p.money += amount;
  p.stats.sold += 1;
  city.repair(p);
  notify(p, `Продажа ${item.name}: +${amount}₽.`, 'money');
  broadcast({ type: 'inventoryUpdate', players: [publicPlayer(p)] });
  saveGame();
}
function handleBuyLiquid(p, data) {
  const liquid = Object.hasOwn(LIQUIDS, data.liquid) && LIQUIDS[String(data.liquid)];
  if (!liquid) return;
  const quantity = clamp(Math.floor(finite(data.quantity, 1)), 1, 20);
  const total = liquid.price * quantity;
  if (p.money < total) return notify(p, `Не хватает ${total - p.money}₽.`, 'warn');
  p.money -= total;
  p.inventory[data.liquid] = (p.inventory[data.liquid] || 0) + quantity;
  broadcast({ type: 'inventoryUpdate', players: [publicPlayer(p)] });
  saveGame();
}

function onMessage(ws, raw) {
  let data;
  try {
    data = JSON.parse(raw.toString());
  } catch {
    return;
  }
  if (!data || typeof data !== 'object') return;
  const p = ws.playerId ? players.get(ws.playerId) : null;
  if (data.type === 'join' && !p) return handleJoin(ws, data);
  if (!p) return;
  switch (data.type) {
    case 'input':
      return handleInput(p, data);
    case 'chat':
      return handleChat(p, data);
    case 'buyShop':
      return handleBuyShop(p, data);
    case 'coopRequest':
      return handleCoopRequest(p, data);
    case 'coopAccept':
      return handleCoopAccept(p, data);
    case 'tradeOffer':
      return handleTradeOffer(p, data);
    case 'tradeAccept':
      return handleTradeAccept(p, data);
    case 'vapeAction':
      return handleVape(p, data);
    case 'buyItem':
      return handleBuyItem(p, data);
    case 'buyLiquid':
      return handleBuyLiquid(p, data);
    case 'sellNpc':
      return handleSellNpc(p, data);
    default:
      return city.handle(p, data);
    case 'ping':
      return send(ws, { type: 'pong', t: data.t });
  }
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.hdr': 'application/octet-stream',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};
const memoryAssets = new Map();
try {
  const bundle = path.join(__dirname, 'energy-assets.gz');
  if (fs.existsSync(bundle)) {
    const raw = JSON.parse(zlib.gunzipSync(fs.readFileSync(bundle)).toString('utf8'));
    for (const [k, v] of Object.entries(raw)) memoryAssets.set(k, Buffer.from(v, 'base64'));
  }
} catch {}

const server = http.createServer((req, res) => {
  let uri;
  try {
    uri = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    res.writeHead(400);
    return res.end();
  }
  if (uri === '/health') {res.writeHead(200,{'Content-Type':'text/plain'});return res.end('ok')}
  if (uri === '/config') {res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({requirePin:!!PIN}))}
  if (uri === '/') uri = '/index.html';
  if (memoryAssets.has(uri)) {
    const buf = memoryAssets.get(uri);
    res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': buf.length, 'Cache-Control': 'public, max-age=86400' });
    return req.method === 'HEAD' ? res.end() : res.end(buf);
  }
  const file = path.resolve(PUBLIC, '.' + uri);
  const type = types[path.extname(file)];
  if (!type || !file.startsWith(PUBLIC + path.sep) || file.includes('\0')) {
    res.writeHead(404);
    return res.end();
  }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) {
      res.writeHead(404);
      return res.end();
    }
    const etag = '"' + stat.size + '-' + Math.floor(stat.mtimeMs) + '"';
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304);
      return res.end();
    }
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
      ETag: etag,
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  });
});
const wss = new WebSocket.Server({ server, maxPayload: 100000 });
wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  const deadline=setTimeout(()=>{if(!ws.playerId)ws.terminate()},15000);
  let count=0,since=Date.now();
  ws.on('message', (raw) => {
    if(Date.now()-since>1000){count=0;since=Date.now()}
    if(++count>100 || (ws.playerId && raw.length>8192))return ws.close(1008);
    onMessage(ws,raw);
  });
  ws.on('close', () => {
    clearTimeout(deadline);
    if (!ws.playerId) return;
    const p = players.get(ws.playerId);
    if (!p) return;
    saveGame();
    players.delete(p.id);
    sessions.delete(p.session);
    broadcast({ type: 'playerLeft', playerId: p.id, nick: p.nick });
  });
  ws.on('error', () => {});
});

setInterval(() => {
  const dt = 1 / 20;
  for (const p of players.values()) {
    if (p.ride !== null) {
      city.ride(p, now());
      continue;
    }
    const input = now() - p.lastSeen < 650 ? p.lastInput : { forward: 0, strafe: 0 };
    const len = Math.max(1, Math.hypot(input.forward, input.strafe));
    const step = ((input.run ? (p.boost > now() ? 8.7 : 6.25) : 2.65) * dt) / len;
    const sin = Math.sin(p.yaw),
      cos = Math.cos(p.yaw);
    (p.room ? world.moveRoom : world.move)(
      p,
      (input.strafe * cos - input.forward * sin) * step,
      (-input.forward * cos - input.strafe * sin) * step,
    );
    p.vy -= 13.5 * dt;
    p.y = Math.max(0, p.y + p.vy * dt);
    if (!p.y) p.vy = 0;
  }
  payoutAll();
  if (players.size)
    broadcast({
      type: 'tick',
      at: now(),
      players: [...players.values()].map(({ id, x, y, z, yaw, money, room, ride, slot, leave, revision }) => ({
        id,
        x,
        y,
        z,
        yaw,
        money,
        room,
        ride,
        slot,
        leave,
        revision: revision || 0,
      })),
    });
}, 50);
setInterval(() => {
  for (const offers of [tradeOffers, coopOffers]) {
    for (const [id, o] of offers) if (o.done || now() > o.expiresAt) offers.delete(id);
  }
}, 30000);
setInterval(() => {
  if (players.size) saveGame();
}, hosted ? 5000 : 15000);
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      try {
        ws.terminate();
      } catch {}
      continue;
    }
    ws.isAlive = false;
    try {
      ws.ping();
    } catch {}
  }
}, 10000);
process.on('SIGINT', () => {
  saveGame();
  process.exit(0);
});
process.on('SIGTERM', () => {
  saveGame();
  process.exit(0);
});
server.listen(PORT, HOST, () => {
  if(hosted){console.log('City 74 online. Two-player room ready.');return}
  console.log('CHELYABINSK ONLINE 3.2     http://localhost:' + PORT);
  console.log('FRIEND PIN: ' + PIN);
  for (const list of Object.values(
    (() => {
      try {
        return os.networkInterfaces();
      } catch {
        return {};
      }
    })(),
  ))
    for (const ip of list || []) {
      if (ip.internal || ip.family !== 'IPv4') continue;
      const [a, b] = ip.address.split('.').map(Number);
      const ts = a === 100 && b >= 64 && b <= 127;
      if (ts || a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168))
        console.log((ts ? 'TAILSCALE' : 'LAN') + '   http://' + ip.address + ':' + PORT);
    }
  console.log('Keep this window open. Ctrl+C to save and stop.');
});
