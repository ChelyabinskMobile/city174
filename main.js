import { interior, transit } from './places.js';
let trains, active, particles, roomId, lastStop;
const rooms = new Map();
function locationScene(id) {
  if (roomId === id) return;
  roomId = id;
  if (id && !rooms.has(id)) rooms.set(id, interior(id, scene.environment, assets));
  active = id ? rooms.get(id) : scene;
  if (active.userData?.coffeeCup) active.userData.coffeeCup.visible = coffeeReady.has(id);
  active.add(particles);
  cloud.reset(id?.startsWith('shop-'));
}
import { firstPerson } from './eyes.js';
import * as T from 'three';
import { inhale, exhale, silence, bell } from './sound.js';
import { loadAssets } from './art.js';
import { makeCity } from './city.js';
import { actor } from './people.js';
import { mist } from './vape.js';
import { environment } from './environment.js';
import { $, toast, interfaceFor } from './ui.js';

const W = window.cityPlan;
const coffeeReady = new Set();
const state = {
  players: new Map(),
  shops: [],
  npcs: [],
  chat: [],
  ready: false,
  me: null,
  coffeeReady,
  takeCoffee() {
    if (!state.me?.room) return;
    coffeeReady.delete(state.me.room);
    const cup = rooms.get(state.me.room)?.userData?.coffeeCup;
    if (cup) cup.visible = false;
    coffeeSips = 12;
    heldMode = 'coffee';
    lastHeld = 'coffee';
    toast('Кофе в руке (12 глотков)! Зажми ЛКМ чтобы пить.');
  },
  holdEnergy(code) {
    heldEnergyCode = String(code);
    energySips = 16;
    heldMode = 'energy';
    lastHeld = 'energy';
    toast('Энергетик #' + heldEnergyCode + ' в руке (16 глотков)! Зажми ЛКМ чтобы пить.');
  },
  holdVape() {
    heldMode = 'vape';
    lastHeld = 'vape';
    ui?.tick?.();
  },
  heldHud() {
    if (heldMode === 'energy' && heldEnergyCode) {
      return {
        name: '#' + heldEnergyCode + ' ' + (W.energies?.[heldEnergyCode]?.[0] || 'Энергетик'),
        right: energySips + '/16 гл.',
        pct: Math.round((energySips / 16) * 100),
      };
    }
    if (heldMode === 'coffee') {
      return {
        name: 'Кофе',
        right: coffeeSips + '/12 гл.',
        pct: Math.round((coffeeSips / 12) * 100),
      };
    }
    if (heldMode === 'none') {
      return { name: 'В кармане (B)', right: 'Скрыто', pct: 0 };
    }
    return null;
  },
};
const people = new Map(),
  residents = [],
  keys = new Set();
let socket,
  joined = false,
  denied = false,
  assets,
  scene,
  renderer,
  env,
  camera,
  hero,
  cloud,
  ui;
let yaw = 0,
  facing = 0,
  pitch = 0.045,
  orbit = 0,
  orbiting = false,
  heldAt = null,
  drawHand,
  owner = null,
  drawId = 0,
  wattage = 50,
  heldMode = 'vape',
  lastHeld = 'vape',
  heldEnergyCode = '',
  energySips = 16,
  coffeeSips = 12,
  drinking = false,
  sipLastTick = 0,
  sipDidDrink = false,
  lastMouseX = 0,
  lastMouseY = 0,
  pace = 0,
  jump = false,
  freeDrag = false;
let lastScene = -2000,
  last = 0,
  lastUi = 0,
  hidden = false;
const intro = { x: -3.67, z: 15.28, yaw: -0.98, y: 0 };
const settings = ['quality', 'scale', 'sound', 'rainy', 'shadows', 'post', 'distance'];
const nick = $('nick');
$('pinRow').hidden = true;
fetch('/config').then((r) => r.json()).then((cfg) => { $('pinRow').hidden = !cfg.requirePin; }).catch(() => {});
const clamp = T.MathUtils.clamp;
function send(data) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(data));
}
function input() {
  if (!state.ready || !state.me) return;
  const axis = (a, b) => Number(keys.has(a)) - Number(keys.has(b));
  send({
    type: 'input',
    yaw,
    forward: axis('KeyW', 'KeyS'),
    strafe: axis('KeyD', 'KeyA'),
    run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    jump,
  });
  jump = false;
}
function takeSip() {
  if (heldMode === 'energy') {
    if (energySips > 1) {
      energySips--;
      ui.tick();
      return;
    }
    energySips = 0;
    drinking = false;
    owner = null;
    $('drawMeter').hidden = true;
    if (heldEnergyCode && state.me?.inventory?.['e' + heldEnergyCode] > 0) {
      send({ type: 'eat', item: 'e' + heldEnergyCode });
      if ((state.me.inventory['e' + heldEnergyCode] || 0) > 1) {
        energySips = 16;
        toast('Банка допита! Остались ещё — в руке новая.');
      } else {
        heldMode = 'vape';
        lastHeld = 'vape';
      }
    } else {
      heldMode = 'vape';
      lastHeld = 'vape';
    }
    ui.tick();
  } else if (heldMode === 'coffee') {
    if (coffeeSips > 1) {
      coffeeSips--;
      ui.tick();
      return;
    }
    coffeeSips = 0;
    drinking = false;
    owner = null;
    $('drawMeter').hidden = true;
    if (state.me?.inventory?.coffee > 0) send({ type: 'eat', item: 'coffee' });
    heldMode = 'vape';
    lastHeld = 'vape';
    ui.tick();
  }
}
function beginDraw(source) {
  if (heldAt !== null || drinking || !state.ready) return;
  if (heldMode === 'none') return toast('В кармане. Нажми B или 1, чтобы достать.');
  if (heldMode === 'coffee' || heldMode === 'energy') {
    if (heldMode === 'energy' && energySips <= 0) energySips = 16;
    if (heldMode === 'coffee' && coffeeSips <= 0) coffeeSips = 12;
    drinking = true;
    sipDidDrink = false;
    sipLastTick = performance.now();
    owner = source;
    $('drawMeter').hidden = false;
    return;
  }
  const v = state.me.vapeState;
  if (!v.model) return toast('Выбери предмет в инвентаре.');
  if (ui.seconds() > 0) return toast('Пропитка ещё ' + ui.seconds() + ' сек.');
  if (!v.assembled) return toast('Собери вейп в меню F.');
  if (!v.liquid) return toast('Нажми F для заправки.');
  heldAt = performance.now();
  owner = source;
  drawId++;
  $('drawMeter').hidden = false;
  ui.action('beginDraw', { drawId });
  inhale(v.model);
}
function endDraw(cancel = false) {
  if (drinking) {
    const took = sipDidDrink;
    drinking = false;
    owner = null;
    sipDidDrink = false;
    $('drawMeter').hidden = true;
    if (!cancel && !took) takeSip();
    return;
  }
  if (heldAt === null) return;
  const duration = Math.max(0, performance.now() - heldAt);
  heldAt = null;
  owner = null;
  $('drawMeter').hidden = true;
  silence();
  const tap = duration < 220;
  ui.action(cancel || tap ? 'cancelDraw' : 'releaseDraw', { drawId, duration });
  if (tap && !cancel) toast('Удерживай ЛКМ или Q. Отпусти для выдоха.');
}
function reset() {
  endDraw(true);
  keys.clear();
  jump = false;
  orbiting = false;
  freeDrag = false;
  orbit = 0;
  input();
}
function join() {
  if (socket && socket.readyState < 2) return;
  denied = false;
  $('join').disabled = true;
  $('joinLabel').textContent = 'ПОДКЛЮЧЕНИЕ';
  $('error').textContent = '';
  const ws = (socket = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host));
  ws.onopen = () => {
    let backup;
    try {
      backup = localStorage.getItem('city74:checkpoint');
    } catch {}
    send({ type: 'join', nick: nick.value.trim(), pin: $('pin').value.trim(), backup });
  };
  ws.onmessage = (e) => {
    if (socket === ws) receive(JSON.parse(e.data));
  };
  ws.onclose = () => {
    if (socket !== ws) return;
    silence();
    state.ready = false;
    reset();
    if (!joined || denied) {
      $('join').disabled = false;
      $('joinLabel').textContent = 'ВОЙТИ В ГОРОД';
      if (!denied) $('error').textContent = 'Сервер просыпается или недоступен. Повтори вход через минуту.';
    } else {
      ui.update();
      setTimeout(join, 1700);
    }
  };
}
function player(p) {
  state.players.set(p.id, p);
  if (p.id === state.me.id) {
    state.me = p;
    hero.sync(p.vapeState, p.look);
    return;
  }
  if (!people.has(p.id)) {
    const obj = actor(scene, assets.citizen, { name: p.nick, index: p.nick.charCodeAt(0) % 5, mist: cloud });
    people.set(p.id, obj);
  }
  people.get(p.id).sync(p.vapeState, p.look);
}
function receive(m) {
  switch (m.type) {
    case 'checkpoint':
      try {
        localStorage.setItem('city74:checkpoint', m.value);
      } catch {
        if (!state.backupError) toast('Браузер блокирует сохранение мира.', 'warn');
        state.backupError = true;
      }
      return;
    case 'error':
      denied = true;
      joined = false;
      $('boot').hidden = false;
      $('hud').hidden = true;
      $('error').textContent = m.message;
      ui.show(null);
      socket.close();
      return;
    case 'welcome':
      state.me = m.player;
      yaw = facing = m.player.yaw;
      orbit = 0;
      pitch = 0.045;
      nick.value = m.player.nick;
      try {
        localStorage.setItem('vapeNick', nick.value);
      } catch {}
      return;
    case 'world':
      state.offset = m.serverTime - Date.now();
      state.players.clear();
      for (const a of people.values()) a.dispose();
      people.clear();
      for (const k of ['shops', 'npcs', 'chat', 'vapes', 'liquids', 'board']) state[k] = m[k];
      for (const p of m.players) player(p);
      if (!residents.length)
        state.npcs.forEach((p, index) => {
          const type = ['citizen', 'hiker', 'citizen', 'road-worker', 'hiker', 'citizen'][index % 6];
          residents.push(actor(scene, assets[type], { index, npc: true, name: p.name }));
        });
      joined = state.ready = true;
      locationScene(state.me.room);
      camera.fov = 74;
      camera.updateProjectionMatrix();
      hero.root.position.set(state.me.x, W.level(state.me.x, state.me.z), state.me.z);
      hero.root.rotation.y = Math.PI + yaw;
      $('boot').hidden = true;
      $('hud').hidden = hidden;
      document.activeElement?.blur();
      ui.chat();
      ui.update();
      return;
    case 'boardState':
      state.board = m.board;
      ui.update();
      return;
    case 'relocate':
      player(m.player);
      if (m.player.id === state.me.id) {
        yaw = facing = m.player.yaw;
        pitch = 0.045;
        ui.show(null);
        lastScene = -2000;
        locationScene(m.player.room);
        lastStop = null;
      }
      ui.update();
      return;
    case 'arrival':
      player(m.player);
      ui.update();
      return;
    case 'tick':
      for (const p of m.players) {
        const old = state.players.get(p.id);
        if (old) Object.assign(old, p);
      }
      return;
    case 'playerLeft':
      people.get(m.playerId)?.dispose();
      people.delete(m.playerId);
      state.players.delete(m.playerId);
      ui.update();
      return;
    case 'shopUpdate':
      state.shops = state.shops.map((s) => (s.id === m.shop.id ? m.shop : s));
      ui.update();
      return;
    case 'chat':
      state.chat.push(m.item);
      if (state.chat.length > 80) state.chat.shift();
      ui.chat();
      return;
    case 'system':
    case 'notice':
      toast(m.message, m.tone);
      return;
    case 'inventoryUpdate': {
      const prevModel = state.me?.vapeState?.model;
      m.players.forEach(player);
      if (state.me?.vapeState?.model && state.me.vapeState.model !== prevModel) {
        heldMode = 'vape';
        lastHeld = 'vape';
      }
      ui.update();
      ui.tick();
      return;
    }
    case 'vapeState':
      state.offset = m.serverTime - Date.now();
      Object.assign(state.me, { vapeState: m.vapeState, inventory: m.inventory });
      hero.sync(m.vapeState);
      ui.update();
      return;
    case 'equipment': {
      const p = state.players.get(m.playerId);
      if (p) p.vapeState = m.vapeState;
      people.get(m.playerId)?.sync(m.vapeState);
      return;
    }
    case 'drawStart':
      people.get(m.playerId)?.hold(true);
      return;
    case 'drawStop':
      if (m.playerId === state.me.id) {
        if (m.drawId !== undefined && m.drawId !== drawId) return;
        owner = null;
        heldAt = null;
        $('drawMeter').hidden = true;
        hero.hold(false);
        silence();
      } else people.get(m.playerId)?.hold(false);
      return;
    case 'vapeFX':
      if (m.playerId === state.me.id) {
        if (heldAt !== null || m.drawId !== drawId) return;
        const direction = camera.getWorldDirection(new T.Vector3());
        const mouth = camera.position.clone().addScaledVector(direction, 0.22);
        mouth.y -= 0.075;
        const scaledPower = m.power * (wattage / 50);
        cloud.emit(mouth, direction, scaledPower);
        exhale(scaledPower);
      } else if (state.players.get(m.playerId)?.room === state.me.room) people.get(m.playerId)?.puff(m.power);
      return;
    case 'tradeRequest':
    case 'coopRequest':
      ui.offer(m);
      return;
    case 'coffeeReady':
      if (m.room) {
        coffeeReady.add(m.room);
        const cup = rooms.get(m.room)?.userData?.coffeeCup;
        if (cup) cup.visible = true;
      }
      return;
    case 'energyBought':
      if (m.code) {
        heldEnergyCode = String(m.code);
        energySips = 16;
        heldMode = 'energy';
        lastHeld = 'energy';
        ui.tick();
      }
      return;
  }
}
function setWattage(w) {
  wattage = Math.max(10, Math.min(100, Math.round(w / 5) * 5));
  if ($('wattLabel')) $('wattLabel').textContent = wattage + ' W';
  if ($('wattRange')) $('wattRange').value = String(wattage);
}
$('wattDown')?.addEventListener('click', () => setWattage(wattage - 5));
$('wattUp')?.addEventListener('click', () => setWattage(wattage + 5));
$('wattRange')?.addEventListener('input', (e) => setWattage(Number(e.target.value)));
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.code === 'BracketLeft' || e.code === 'Minus') setWattage(wattage - 5);
  if (e.code === 'BracketRight' || e.code === 'Equal') setWattage(wattage + 5);
});
function controls() {
  const panels = {
    KeyC: 'outfit',
    KeyT: 'chatPanel',
    KeyF: 'assembly',
    KeyM: 'mapPanel',
    Tab: 'players',
    KeyI: 'inventory',
  };
  document.addEventListener('keydown', (e) => {
    if (!joined || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.code === 'Escape') {
      if (!e.repeat) ui.show(ui.panel ? null : 'settings');
      return;
    }
    if (e.target.matches?.('input,select,textarea')) return;
    if (panels[e.code]) {
      e.preventDefault();
      if (!e.repeat) ui.toggle(panels[e.code]);
      return;
    }
    if (ui.panel || e.repeat) return;
    keys.add(e.code);
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) input();
    switch (e.code) {
      case 'KeyX':
        send({ type: state.me.ride != null ? 'leave' : 'exit' });
        break;
      case 'KeyR':
        send({ type: state.me.ride != null ? 'leave' : 'board' });
        break;
      case 'KeyL':
        if (/^(floor|class)-/.test(state.me.room)) ui.show('lift');
        break;
      case 'KeyH':
        hidden = !hidden;
        $('hud').hidden = hidden;
        break;
      case 'KeyB':
        endDraw(true);
        if (heldMode === 'none') {
          heldMode = lastHeld || 'vape';
          toast(
            heldMode === 'coffee'
              ? 'Достал кофе из кармана.'
              : heldMode === 'energy'
                ? 'Достал энергетик из кармана.'
                : 'Достал подик из кармана.',
          );
        } else {
          lastHeld = heldMode;
          heldMode = 'none';
          toast('Убрал в карман. Нажми B, чтобы достать.');
        }
        break;
      case 'Digit1':
        endDraw(true);
        heldMode = 'vape';
        lastHeld = 'vape';
        toast('Подик в руке.');
        break;
      case 'Digit2':
        endDraw(true);
        if ((state.me?.inventory?.coffee || 0) > 0) {
          if (coffeeSips <= 0) coffeeSips = 12;
          heldMode = 'coffee';
          lastHeld = 'coffee';
          ui.tick();
          toast('Кофе в руке (' + coffeeSips + ' гл.).');
        } else {
          toast('Купи кофе на кассе и возьми у кофемашины.');
        }
        break;
      case 'Digit3': {
        endDraw(true);
        const code =
          heldEnergyCode && state.me?.inventory?.['e' + heldEnergyCode] > 0
            ? heldEnergyCode
            : Object.keys(W.energies || {}).find((c) => (state.me?.inventory?.['e' + c] || 0) > 0);
        if (code) {
          if (code !== heldEnergyCode || energySips <= 0) energySips = 16;
          heldEnergyCode = code;
          heldMode = 'energy';
          lastHeld = 'energy';
          ui.tick();
          toast('Энергетик #' + code + ' в руке (' + energySips + ' гл.)!');
        } else {
          toast('Купи энергетик в холодильнике (101–141).');
        }
        break;
      }
      case 'KeyQ':
        beginDraw('key');
        break;
      case 'KeyE': {
        const a = ui.nearby();
        if (a) a.run();
        else toast('Подойди к магазину или прохожему.');
        break;
      }
      case 'Space':
        e.preventDefault();
        jump = true;
        input();
        break;
    }
  });
  document.addEventListener('keyup', (e) => {
    if (e.code === 'KeyQ' && owner === 'key') endDraw();
    if (keys.delete(e.code) && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) input();
  });
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset();
  });
  const view = $('view');
  view.oncontextmenu = (e) => e.preventDefault();
  function lock() {
    try {
      view.requestPointerLock?.()?.catch?.(() => {});
    } catch {}
  }
  state.lockPointer = lock;
  view.addEventListener('mousedown', (e) => {
    if (!joined || ui.panel) return;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (e.button === 2) {
      orbiting = true;
      return;
    }
    if (e.button !== 0) return;
    e.preventDefault();
    freeDrag = true;
    if (!document.pointerLockElement) lock();
    beginDraw('mouse');
  });
  window.addEventListener(
    'mouseup',
    (e) => {
      if (e.button === 2) {
        orbiting = false;
        orbit = 0;
      }
      if (e.button !== 0 || e.buttons & 1) return;
      freeDrag = false;
      if (owner === 'mouse') endDraw();
    },
    true,
  );
  document.addEventListener('mousemove', (e) => {
    const mx = e.movementX || e.clientX - lastMouseX;
    const my = e.movementY || e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (!joined || ui.panel || (!document.pointerLockElement && !freeDrag && !orbiting)) return;
    if (orbiting) orbit -= mx * 0.004;
    else yaw -= mx * 0.00255;
    pitch = clamp(pitch + my * 0.002, -1.42, 1.42);
  });
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) endDraw(true);
    if (!document.pointerLockElement && joined && !ui.panel && document.hasFocus()) ui.show('settings');
  });
  $('resume').onclick = () => {
    ui.show(null);
    lock();
  };
  $('enter').onsubmit = (e) => {
    e.preventDefault();
    if (nick.value.trim()) join();
    else nick.focus();
  };
  for (const id of settings) $(id).onchange = configure;
  window.addEventListener('resize', configure);
}
function configure() {
  if (!$('sound').checked) silence();
  const values = {};
  for (const k of settings) values[k] = $(k).type === 'checkbox' ? $(k).checked : $(k).value;
  try {
    localStorage.setItem('vc-graphics', JSON.stringify(values));
  } catch {}
  const pixel = Math.min(
    Math.min(devicePixelRatio, 1.5) *
      Number(values.scale) *
      { Low: 0.68, Medium: 1, High: 1.12, Ultra: 1.27 }[values.quality],
    2.2,
    Math.sqrt(7700000 / (innerWidth * innerHeight)),
  );
  renderer.setPixelRatio(pixel);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.fov = joined ? 74 : 54;
  camera.aspect = innerWidth / innerHeight;
  env.configure({ ...values, distance: +values.distance });
}
function cameraView() {
  if (!joined) {
    const f = Math.min(1, camera.aspect / 1.53);
    camera.position.set(intro.x - 1.11 * f, 1.41, intro.z + 1.93);
    camera.rotation.set(0.012, -0.103 * f, 0, 'YXZ');
    return;
  }
  const p = hero.root.position;
  camera.position.set(p.x, p.y + 1.655 + Math.sin(performance.now() * 0.012) * pace * 0.014, p.z);
  camera.rotation.set(-pitch, yaw + orbit, 0, 'YXZ');
  hero.root.visible = false;
}
function frame(time) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  if (!joined && last && time - last < 160) return;
  const dt = clamp((time - last) / 1000, 0.001, 0.1);
  last = time;
  if (joined) {
    const moving = ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((key) => keys.has(key));
    pace = T.MathUtils.damp(pace, moving ? 1 : 0, 10, dt);
    facing = yaw;
    if (drinking) {
      const nowMs = performance.now();
      const sipElapsed = nowMs - sipLastTick;
      const total = heldMode === 'coffee' ? 12 : 16;
      const left = heldMode === 'coffee' ? coffeeSips : energySips;
      $('drawMeter').hidden = false;
      $('drawValue').style.width = Math.min(100, (sipElapsed / 520) * 100) + '%';
      $('drawTime').textContent = 'Глоток ' + (total - left + 1) + '/' + total;
      if (sipElapsed >= 520) {
        sipLastTick = nowMs;
        sipDidDrink = true;
        takeSip();
      }
    } else if (heldAt !== null) {
      const elapsed = Math.max(0, performance.now() - heldAt);
      $('drawMeter').hidden = false;
      $('drawValue').style.width = Math.min(100, elapsed / 40, (state.me.vapeState.liquid * 100) / 6) + '%';
      $('drawTime').textContent = (elapsed / 1000).toFixed(1) + ' с';
    }
    const clock = Date.now() + state.offset;
    if (!state.me.room) trains(clock);
    for (const p of state.players.values()) {
      if (p.ride != null) {
        const t = W.train(p.ride, clock);
        p.x = t.x;
        p.z = t.z + p.slot;
        p.y = 0.4;
      }
    }
    if (state.me.ride != null) {
      const car = W.train(state.me.ride, clock);
      if (car.open && lastStop !== car.from.id) {
        lastStop = car.from.id;
        bell();
      }
    }
    hero.step({ ...state.me, yaw: facing }, dt, state.me);
    for (const [id, g] of people) {
      const p = state.players.get(id);
      if (p.room === roomId && g.root.parent !== active) active.add(g.root, g.shadow);
      g.step(p, dt, state.me);
    }
    residents.forEach((g, i) => g.step(state.npcs[i], dt, state.me));
    if (time - lastUi > 94) {
      lastUi = time;
      ui.tick();
    }
  } else hero.step(intro, dt, intro);
  cameraView();
  cloud.update(dt, camera.position);
  if (!ui.panel || ui.panel === 'settings' || time - lastScene > 1200 || cloud.active) {
    if (joined && state.me.room) renderer.render(active, camera);
    else env.draw(dt, hero.root.position);
    if (joined)
      drawHand(
        state.me.vapeState,
        heldMode === 'coffee' || heldMode === 'energy' ? drinking : heldAt !== null,
        dt,
        time,
        pace,
        state.me.look,
        keys.has('KeyV'),
        heldMode,
        heldEnergyCode,
      );
    lastScene = time;
  }
  ui.draw(dt);
}
async function start() {
  try {
    nick.value = localStorage.getItem('vapeNick') || '';
    const cfg = JSON.parse(localStorage.getItem('vc-graphics') || '{}');
    for (const k of settings)
      if (k in cfg) {
        if ($(k).type === 'checkbox') $(k).checked = !!cfg[k];
        else $(k).value = cfg[k];
      }
  } catch {}
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(54, innerWidth / innerHeight, 0.043, 112);
  renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  assets = await loadAssets(
    renderer,
    (i, n) => ($('joinLabel').textContent = 'ЗАГРУЗКА ГОРОДА   ' + Math.round((100 * i) / n) + '%'),
  );
  const sources = makeCity(
    scene,
    assets,
    W.outlets.map((s) => s[0]),
  );
  env = environment(renderer, scene, camera, assets, sources);
  drawHand = firstPerson(renderer, scene.environment);
  trains = transit(scene);
  trains(0);
  particles = new T.Group();
  scene.add(particles);
  cloud = mist(particles);
  hero = actor(scene, assets.hero, { local: true, mist: cloud });
  ui = interfaceFor(state, send, scene.environment, reset);
  configure();
  controls();
  setInterval(input, 50);
  $('joinLabel').textContent = 'ВОЙТИ В ГОРОД';
  $('join').disabled = false;
  frame(performance.now());
}
start().catch((e) => {
  console.error(e);
  $('joinLabel').textContent = 'ОШИБКА ЗАГРУЗКИ';
  $('error').textContent = 'Открой игру в Chrome или Edge с включённым WebGL. ' + e.message;
});
