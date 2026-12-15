'use strict';
const W = require('./public/world');
const doors = new Map(W.doors.map((o) => [o.id, o]));
const destinations = new Map(W.destinations.map((o) => [o.id, o]));
const range = (p, b) => Math.hypot(p.x - b.x, p.z - b.z);
const freshBoard = () => ({ cells: Array(9).fill(''), users: {}, turn: 'X', winner: '' });
const rows = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

module.exports = function extensions({
  players,
  broadcast,
  send,
  saveGame,
  publicPlayer,
  notify,
  defaultVapeState,
  VAPES,
}) {
  let board = freshBoard();
  function sync(p) {
    broadcast({ type: 'inventoryUpdate', players: [publicPlayer(p)] });
    saveGame();
  }
  function interrupt(p) {
    if (p.holdSince) {
      p.holdSince = 0;
      broadcast({ type: 'drawStop', playerId: p.id, drawId: p.drawId });
    }
  }
  function equip(p, item) {
    interrupt(p);
    if (p.vapeState.model) p.devices[p.vapeState.model] = p.vapeState;
    p.vapeState = item
      ? (p.devices[item] ??= { ...defaultVapeState(), model: item })
      : { ...defaultVapeState(), model: null, assembled: false };
  }
  function repair(p) {
    if (!p.inventory[p.vapeState.model])
      equip(
        p,
        Object.keys(VAPES).find((k) => p.inventory[k] > 0),
      );
  }
  function prepare(p) {
    p.room = '';
    p.ride = null;
    p.slot = 0;
    p.leave = false;
    p.look ??= { top: 0, jeans: 0, hat: true };
    p.devices ??= {};
    if (!p.cityBonus) {
      p.money += 24000;
      p.cityBonus = true;
    }
    for (const k of [...Object.keys(VAPES), ...Object.keys(W.meals)]) p.inventory[k] ??= 0;
    for (const k of Object.keys(W.energies)) p.inventory['e' + k] ??= 0;
    repair(p);
  }
  function place(p, x, z, yaw, room = '', ride = null) {
    interrupt(p);
    Object.assign(p, {
      x,
      z,
      yaw,
      room,
      ride,
      y: 0,
      vy: 0,
      leave: false,
      lastInput: { forward: 0, strafe: 0 },
    });
    p.revision = (p.revision || 0) + 1;
    broadcast({ type: 'relocate', player: publicPlayer(p) });
  }
  function outside(p, d, entering = false) {
    const k = entering ? 0.45 : 0.76;
    let x = d.x + Math.sin(d.yaw) * k,
      z = d.z + Math.cos(d.yaw) * k;
    if (d.type === 'stop') {
      x = d.x;
      z = d.z;
    }
    if (!W.valid(x, z)) {
      x = d.x;
      z = d.z;
    }
    if (!W.valid(x, z)) {
      x = -5.35;
      z = d.z + 1;
    }
    place(p, x, z, d.yaw + (entering ? Math.PI : 0));
  }
  function indoors(p, id) {
    const slot = [...players.values()].some(
      (t) => t !== p && t.room === id && Math.abs(t.x) < 0.7 && t.z > 2.6,
    );
    place(p, slot ? 0.86 : 0, 3.32, 0, id);
  }
  function handle(p, d) {
    const warn = (msg) => notify(p, msg, 'warn');
    switch (d.type) {
      case 'outfit': {
        const good = (k) => Number.isInteger(d[k]) && !!W.outfits[d[k]];
        if (!good('top') || !good('jeans')) return;
        p.look = { top: d.top, jeans: d.jeans, hat: !!d.hat };
        return sync(p);
      }
      case 'equip':
        if (!Object.hasOwn(VAPES, d.item) || !p.inventory[d.item])
          return warn('Этого предмета нет в инвентаре.');
        equip(p, d.item);
        sync(p);
        return notify(p, 'В руке · ' + VAPES[d.item].name, 'good');
      case 'travel': {
        const dest = destinations.get(d.id);
        if (!dest) return;
        outside(p, dest, true);
        return;
      }
      case 'enter': {
        const door = doors.get(d.id);
        if (!door || p.room || p.ride !== null || range(p, door) > 3.35) return warn('Подойди к входу.');
        return indoors(p, door.type === 'school' ? 'class-1' : door.type === 'home' ? 'floor-1' : door.id);
      }
      case 'exit': {
        const door = W.doorFor(p.room);
        if (door) outside(p, door);
        return;
      }
      case 'classroom':
        if (
          p.room.startsWith('class-') &&
          Number.isInteger(d.floor) &&
          d.floor >= 1 &&
          d.floor <= W.classes.length
        )
          indoors(p, 'class-' + d.floor);
        return;
      case 'lift':
        if (p.room.startsWith('floor-') && Number.isInteger(d.floor) && d.floor >= 1 && d.floor <= 20)
          indoors(p, 'floor-' + d.floor);
        return;
      case 'board': {
        if (p.room || p.ride !== null) return;
        const platform = W.platform(p);
        if (!platform) return warn('Подойди к остановке.');
        const car = W.train(platform.index, Date.now());
        if (!car.open || car.from !== platform.stop) return warn('Дождись трамвая на своей стороне.');
        const others = [...players.values()].filter((q) => q.ride === car.index);
        const slot = [-1.1, 1.1, -2.2, 2.2].find((s) => !others.some((q) => q.slot === s));
        if (!slot) return warn('Нет свободных мест.');
        p.slot = slot;
        place(p, car.x, car.z + slot, car.dir > 0 ? Math.PI : 0, '', car.index);
        return;
      }
      case 'leave':
        if (p.ride === null) return;
        if (W.train(p.ride, Date.now()).open) disembark(p);
        else {
          p.leave = !p.leave;
          notify(p, p.leave ? 'Выход на следующей остановке' : 'Выход отменён.');
        }
        return;
      case 'buyFood': {
        if (doors.get(p.room)?.type !== 'food' || !Object.hasOwn(W.meals, d.item)) return;
        const [label, cost] = W.meals[d.item];
        if (p.money < cost) return warn('Не хватает денег.');
        p.money -= cost;
        p.inventory[d.item]++;
        sync(p);
        if (d.item === 'coffee') send(p, { type: 'coffeeReady', room: p.room });
        return notify(
          p,
          d.item === 'coffee' ? 'Кофе готов у кофемашины! Подойди и нажми E.' : label + ' · в рюкзаке',
          'good',
        );
      }
      case 'buyEnergy': {
        const code = String(d.code || '').trim();
        if (!p.room || p.room.startsWith('floor-') || p.room.startsWith('class-'))
          return warn('Подойди к холодильнику в магазине.');
        if (!Object.hasOwn(W.energies, code)) return warn('Неверный 3-значный код (' + code + ').');
        const [label, cost] = W.energies[code];
        if (p.money < cost) return warn('Не хватает денег.');
        p.money -= cost;
        p.inventory['e' + code] = (p.inventory['e' + code] || 0) + 1;
        sync(p);
        send(p, { type: 'energyBought', code });
        return notify(p, label + ' (#' + code + ') · в руке!', 'good');
      }
      case 'eat': {
        const isEnergy = typeof d.item === 'string' && /^e\d{3}$/.test(d.item) && Object.hasOwn(W.energies, d.item.slice(1));
        if ((!Object.hasOwn(W.meals, d.item) && !isEnergy) || !p.inventory[d.item]) return;
        p.inventory[d.item]--;
        p.boost = Date.now() + (isEnergy ? 60000 : 45000);
        sync(p);
        return notify(p, isEnergy ? 'Энергетик зарядил на 60 сек!' : 'Быстрый бег на 45 секунд', 'good');
      }
      case 'pc': {
        if (p.room !== 'floor-20' || Math.hypot(p.x + 1.6, p.z + 3.65) > 3.1)
          return warn('Подойди к компьютерам у окна.');
        if (d.reset) {
          board = freshBoard();
          return broadcast({ type: 'boardState', board });
        }
        if (!Number.isInteger(d.cell) || d.cell < 0 || d.cell > 8 || board.winner || board.cells[d.cell])
          return;
        const letter = board.turn,
          other = letter === 'X' ? 'O' : 'X';
        if (board.users[other] === p.id || (board.users[letter] && board.users[letter] !== p.id))
          return warn('Сейчас ход друга.');
        board.users[letter] = p.id;
        board.cells[d.cell] = letter;
        if (rows.some((row) => row.every((i) => board.cells[i] === letter))) board.winner = letter;
        else if (board.cells.every(Boolean)) board.winner = 'draw';
        board.turn = other;
        broadcast({ type: 'boardState', board });
        return;
      }
    }
  }
  function disembark(p) {
    const t = W.train(p.ride, Date.now());
    const x = p.ride ? 5.26 : -5.26;
    place(p, x, t.from.z, p.ride ? -Math.PI / 2 : Math.PI / 2);
  }
  function ride(p, now) {
    const t = W.train(p.ride, now);
    if (p.leave && t.open) {
      disembark(p);
      return;
    }
    p.x = t.x;
    p.z = t.z + p.slot;
    p.y = 0.4;
    p.vy = 0;
  }
  function safePosition(p) {
    if (p.room) {
      const dest = W.doorFor(p.room) || W.home;
      return { x: dest.x, z: dest.z, yaw: dest.yaw };
    }
    if (p.ride !== null) return { ...W.spawn };
    return { x: p.x, z: p.z, yaw: p.yaw };
  }
  return {
    handle,
    ride,
    repair,
    prepare,
    safePosition,
    get board() {
      return board;
    },
  };
};
