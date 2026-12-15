import { preview } from './vape.js';
const W = window.cityPlan;
export const $ = (id) => document.getElementById(id);
const rub = (n) => n.toLocaleString('ru-RU') + ' руб.';

export function toast(message, tone = '') {
  const e = document.createElement('div');
  e.className = 'toast ' + tone;
  e.textContent = message;
  $('notices').append(e);
  if ($('notices').children.length > 4) $('notices').firstElementChild.remove();
  setTimeout(() => e.remove(), 3350);
}
function button(label, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  b.onclick = fn;
  return b;
}
function row(parent, ...items) {
  const div = document.createElement('div');
  div.className = 'row';
  for (const item of items) {
    if (item instanceof Node) div.append(item);
    else {
      const span = document.createElement('span');
      span.textContent = item;
      div.append(span);
    }
  }
  $(parent).append(div);
}
export function interfaceFor(state, send, env, resetInput) {
  let panel = null,
    bench = null,
    target = null;
  const action = (act, details = {}) => send({ type: 'vapeAction', action: act, ...details });
  let choice = '',
    soaking = false;
  const seconds = () =>
    Math.max(0, Math.ceil(((state.me?.vapeState?.readyAt || 0) - Date.now() - (state.offset || 0)) / 1000));
  function pour() {
    const v = state.me.vapeState;
    if (v.cartridge || seconds()) return;
    if (!state.me.inventory[choice]) return toast('Выбери или купи жидкость.');
    action('refill', { liquid: choice });
  }
  $('juice').onchange = () => {
    choice = $('juice').value;
  };
  function show(id) {
    if (id === 'assembly' && !state.me?.vapeState?.model) id = 'inventory';
    if (panel) $(panel).hidden = true;
    panel = id;
    $('shade').hidden = !panel;
    resetInput();
    if (!id) {
      document.activeElement?.blur();
      if (state.ready) state.lockPointer?.();
      return;
    }
    if (document.pointerLockElement) document.exitPointerLock();
    $(id).hidden = false;
    extra();
    if (id === 'chatPanel') {
      chat();
      $('msg').focus();
    } else if (id === 'assembly') {
      if (!bench) bench = preview($('stage'), env, action, pour);
      equipment();
    } else if (id === 'players') players();
    else if (id === 'inventory') inventory();
    else if (id === 'mapPanel') drawMap(state, true);
  }
  const toggle = (id) => show(panel === id ? null : id);
  for (const e of document.querySelectorAll('.panel')) {
    const close = button('×', () => show(null));
    close.className = 'close';
    close.setAttribute('aria-label', 'Закрыть');
    e.append(close);
  }
  $('shade').onclick = $('no').onclick = $('resume').onclick = () => show(null);
  $('assemble').onclick = () => action('assemble');
  $('refill').onclick = () => show('inventory');
  $('chat').onsubmit = (e) => {
    e.preventDefault();
    const message = $('msg').value.trim();
    if (message) {
      send({ type: 'chat', message });
      $('msg').value = '';
    }
    $('msg').focus();
  };
  function chat() {
    if (panel !== 'chatPanel') return;
    const log = $('chatLog');
    log.replaceChildren();
    for (const item of state.chat.slice(-50)) {
      const line = document.createElement('div'),
        nick = document.createElement('b');
      nick.textContent = item.nick + '  ';
      nick.style.color = item.color;
      line.append(nick, document.createTextNode(item.message));
      log.append(line);
    }
    log.scrollTop = log.scrollHeight;
  }
  function offer(m) {
    const co = m.type === 'coopRequest';
    $('offerTitle').textContent = co ? 'Совместная покупка' : 'Обмен';
    $('offerText').textContent = co
      ? m.fromNick +
        ' предлагает купить вместе «' +
        m.shop.name +
        '». С каждого по ' +
        rub(m.offer.amount) +
        '. Доход делится поровну.'
      : m.fromNick + ' предлагает ' + m.offer.count + ' × ' + m.item + ' за ' + rub(m.offer.price) + '.';
    $('yes').onclick = () => {
      send({ type: co ? 'coopAccept' : 'tradeAccept', offerId: m.offer.id });
      show(null);
    };
    show('offer');
  }
  function players() {
    if (panel !== 'players') return;
    $('list').replaceChildren();
    for (const p of state.players.values()) {
      if (p.id === state.me.id) row('list', p.nick + ' (ты)', rub(p.money));
      else
        row(
          'list',
          p.nick +
            ' · ' +
            (W.roomName(p.room) || (p.ride != null ? 'Трамвай' : 'Город')) +
            ' · ' +
            (state.vapes[p.vapeState.model]?.name || '—'),
          button('Обмен', () => {
            target = p.id;
            $('item').replaceChildren();
            for (const [k, v] of Object.entries(state.vapes)) {
              if (state.me.inventory[k]) $('item').add(new Option(v.name + ' × ' + state.me.inventory[k], k));
            }
            if (!$('item').length) return toast('Нет предметов для обмена.', 'warn');
            show('deal');
          }),
          button('Кооп', () => {
            const s = state.me.room
              ? state.shops.find((s) => s.id === state.me.room)
              : nearest(state.shops, 3.2);
            if (!s) return toast('Сначала подойди к магазину.', 'warn');
            send({ type: 'coopRequest', targetId: p.id, shopId: s.id });
          }),
        );
    }
  }
  $('trade').onsubmit = (e) => {
    e.preventDefault();
    send({
      type: 'tradeOffer',
      targetId: target,
      item: $('item').value,
      count: +$('count').value,
      price: +$('price').value,
    });
    show(null);
  };
  function cards(el, shop) {
    const p = state.me;
    el.replaceChildren();
    for (const [item, v] of Object.entries(state.vapes)) {
      const n = p.inventory[item];
      if (!shop && !n) continue;
      const b = button('', () => {
        if (shop) send({ type: 'buyItem', item });
        else {
          send({ type: 'equip', item });
          state.holdVape?.();
          show(null);
        }
      });
      b.dataset.item = item;
      if (v.photo) {
        const img = new Image();
        img.src = 'assets/' + item + '.webp';
        img.alt = v.name;
        b.append(img);
      }
      const title = document.createElement('strong'),
        caption = document.createElement('small'),
        price = document.createElement('b');
      title.textContent = v.name;
      caption.textContent = v.rarity + ' · ' + n + ' шт.';
      price.textContent = shop ? 'Купить · ' + rub(v.price) : p.vapeState.model === item ? 'В руке' : 'В руку';
      b.append(title, caption, price);
      el.append(b);
      if (!shop && p.vapeState.model === item) b.className = 'chosen';
    }
    if (!el.children.length) el.textContent = 'Здесь появятся покупки. Магазины отмечены на карте M.';
  }
  function inventory() {
    if (panel !== 'inventory') return;
    const p = state.me;
    cards($('items'), false);
    $('snacks').replaceChildren();
    $('liquids').replaceChildren();
    for (const [item, [label]] of Object.entries(W.meals)) {
      if (p.inventory[item])
        row(
          'snacks',
          label + ' × ' + p.inventory[item],
          button('Использовать', () => send({ type: 'eat', item })),
        );
    }
    for (const [code, [label]] of Object.entries(W.energies || {})) {
      const cnt = p.inventory['e' + code] || 0;
      if (cnt > 0)
        row(
          'snacks',
          '#' + code + ' ' + label + ' × ' + cnt,
          button('В руку', () => {
            state.holdEnergy?.(code);
            show(null);
          }),
        );
    }
    for (const [liquid, v] of Object.entries(state.liquids)) {
      const fill = button('Выбрать', () => {
        choice = liquid;
        show('assembly');
      });
      fill.disabled = !p.inventory[liquid];
      row(
        'liquids',
        v.name + ' × ' + p.inventory[liquid],
        fill,
        button('Купить ' + rub(v.price), () => send({ type: 'buyLiquid', liquid, quantity: 1 })),
      );
    }
  }
  for (const [type, title] of [
    ['home', 'Дом'],
    ['school', 'Учёба'],
    ['vape', 'Вейп-шопы'],
    ['food', 'Продукты'],
    ['stop', 'Трамвай № 15'],
  ]) {
    const group = document.createElement('optgroup');
    group.label = title;
    W.destinations
      .filter((d) => d.type === type)
      .forEach((d, i) => group.append(new Option(i + 1 + ' · ' + d.name, d.id)));
    $('where').append(group);
  }
  $('express').onclick = () => {
    const now = Date.now() + state.offset,
      t = W.train(0, now),
      soon = W.train(0, now + 3100);
    const stop = t.open && t.from === soon.from && soon.open ? t.from : t.to;
    send({ type: 'travel', id: stop.id });
    toast('Трамвай № 15 · ' + stop.name + '. Когда двери откроются, нажми R.');
  };
  $('go').onclick = () => send({ type: 'travel', id: $('where').value });
  $('toBag').onclick = () => show('inventory');
  $('out').onclick = $('outside').onclick = () => send({ type: 'exit' });
  $('newGame').onclick = () => send({ type: 'pc', reset: true });
  function extra() {
    const p = state.me;
    if (!p) return;
    if (panel === 'shopPanel') {
      const s = state.shops.find((o) => o.id === p.room);
      $('shopPanel').classList.toggle('violet', !!s);
      $('shopName').textContent = W.roomName(p.room) + '    /    ' + rub(p.money);
      $('goods').replaceChildren();
      $('owner').replaceChildren();
      if (s) {
        cards($('goods'), true);
        if (!s.ownerId)
          row(
            'owner',
            'Бизнес',
            button('Купить магазин · ' + rub(s.price), () => send({ type: 'buyShop', shopId: s.id })),
          );
        else row('owner', 'Владелец', state.players.get(s.ownerId)?.nick || 'Частная собственность');
      } else
        for (const [item, [name, cost]] of Object.entries(W.meals)) {
          const b = button(name + '  ·  ' + rub(cost), () => {
            send({ type: 'buyFood', item });
            if (item === 'coffee') show(null);
          });
          $('goods').append(b);
        }
    } else if (panel === 'outfit') {
      const list = $('outfitList');
      list.replaceChildren();
      for (const [k, n] of [
        ['top', 'Худи'],
        ['jeans', 'Брюки'],
      ]) {
        const title = document.createElement('h3');
        title.textContent = n;
        list.append(title);
        const div = document.createElement('div');
        div.className = 'swatches';
        list.append(div);
        W.outfits.forEach((v, i) => {
          const b = button(v[0], () => send({ type: 'outfit', ...p.look, [k]: i }));
          b.style.borderTop = '18px solid ' + v[k === 'top' ? 1 : 2];
          if (p.look[k] === i) b.className = 'chosen';
          div.append(b);
        });
      }
      list.append(
        button(p.look.hat ? 'Снять кепку' : 'Надеть кепку', () =>
          send({ type: 'outfit', ...p.look, hat: !p.look.hat }),
        ),
      );
    } else if (panel === 'lift') {
      $('floors').replaceChildren();
      const school = p.room.startsWith('class-');
      $('buildingName').textContent = school ? 'Школа № 74 · Кабинеты' : 'ЖК Северный · Лифт';
      (school ? W.classes : W.floors).forEach((name, i) => {
        const floor = i + 1;
        const b = button(
          (school ? W.schoolLevel(floor) + ' эт.' : String(floor).padStart(2, '0')) + '   ' + name,
          () => send({ type: school ? 'classroom' : 'lift', floor }),
        );
        if (p.room === (school ? 'class-' : 'floor-') + floor) b.className = 'chosen';
        b.dataset.floor = floor;
        $('floors').append(b);
      });
    } else if (panel === 'fridgePanel') {
      const grid = $('fridgeGrid');
      const input = $('fridgeCode');
      const preview = $('fridgePreview');
      const buyByCode = (code) => {
        const c = String(code).trim();
        if (!Object.hasOwn(W.energies, c)) return toast('Введи 3-значный код от 101 до 141.');
        send({ type: 'buyEnergy', code: c });
        show(null);
      };
      const renderPreview = () => {
        const val = input.value.trim();
        for (const el of grid.children) el.classList.toggle('match', el.dataset.code === val);
        const entry = W.energies[val];
        preview.textContent = entry
          ? `Выбран #${val}: ${entry[0]} — ${rub(entry[1])}`
          : 'Нажми на банку или введи её 3-значный номер (101–141).';
      };
      grid.replaceChildren();
      for (const [code, [name, cost]] of Object.entries(W.energies)) {
        const card = button('', () => buyByCode(code));
        card.className = 'fridgeCard';
        card.dataset.code = code;
        const img = new Image();
        img.src = 'assets/energy/' + code + '.png';
        img.alt = name;
        const tag = document.createElement('span');
        tag.className = 'codeTag';
        tag.textContent = '#' + code;
        const title = document.createElement('span');
        title.className = 'canName';
        title.textContent = name;
        const price = document.createElement('span');
        price.className = 'canPrice';
        price.textContent = rub(cost);
        card.append(tag, img, title, price);
        grid.append(card);
      }
      input.value = '';
      renderPreview();
      input.oninput = renderPreview;
      $('fridgeForm').onsubmit = (e) => {
        e.preventDefault();
        buyByCode(input.value);
      };
      if (panel === 'fridgePanel') input.focus();
    } else if (panel === 'pc') {
      const game = state.board;
      $('board').replaceChildren();
      $('turn').textContent = game.winner
        ? game.winner === 'draw'
          ? 'Ничья'
          : 'Победа · ' + game.winner
        : 'Ход ' + game.turn + '   ' + (state.players.get(game.users[game.turn])?.nick || '');
      game.cells.forEach((s, cell) => $('board').append(button(s, () => send({ type: 'pc', cell }))));
    }
  }
  function nearby() {
    const p = state.me;
    if (p.room) {
      if (p.room === 'floor-20' && Math.hypot(p.x + 1.6, p.z + 3.65) < 3.1)
        return { label: 'Сыграть с другом за ПК', run: () => show('pc') };
      if (p.room.startsWith('class-')) return { label: 'Выбрать кабинет', run: () => show('lift') };
      if (p.room.startsWith('floor-')) return { label: 'Лифт · 20 этажей', run: () => show('lift') };
      if (state.coffeeReady?.has(p.room) && Math.hypot(p.x + 3.2, p.z + 11.72) < 3.2)
        return { label: 'Взять кофе в руку', run: () => state.takeCoffee?.() };
      const fp = W.fridgePos?.(p.room);
      if (fp && Math.hypot(p.x - fp.x, p.z - fp.z) < 3.4)
        return { label: 'Холодильник с энергетиками (101–141)', run: () => show('fridgePanel') };
      return { label: W.roomName(p.room) + ' · Покупки', run: () => show('shopPanel') };
    }
    if (p.ride != null)
      return { label: p.leave ? 'Отменить выход' : 'Выйти на остановке', run: () => send({ type: 'leave' }) };
    const d = nearest(W.doors, 3.35);
    if (d) return { label: 'Войти · ' + d.name, run: () => send({ type: 'enter', id: d.id }) };
    const platform = W.platform(p),
      t = platform && W.train(platform.index, Date.now() + state.offset);
    if (t && t.open && t.from === platform.stop)
      return { label: 'Сесть в трамвай № 15', run: () => send({ type: 'board' }) };
    const n = nearest(state.npcs, 2.7),
      item = Object.keys(state.vapes).find((k) => p.inventory[k] > 0);
    if (n && item)
      return {
        label:
          n.name +
          ' · Продать ' +
          state.vapes[item].name +
          ' за ' +
          rub(Math.floor(state.vapes[item].price * 1.12)),
        run: () => send({ type: 'sellNpc', item, npcId: n.id }),
      };
  }
  function place() {
    const p = state.me,
      clock = Date.now() + state.offset;
    if (p.room)
      return (
        (p.room.startsWith('class-')
          ? 'Школа № 74 · ' + W.schoolLevel(+p.room.slice(6)) + ' этаж · '
          : p.room.startsWith('floor-')
            ? p.room.slice(6) + ' этаж   ·   '
            : '') +
        W.roomName(p.room) +
        (p.room.startsWith('floor-') ? '     L  Лифт' : '') +
        '     X  На улицу'
      );
    if (p.ride != null) {
      const t = W.train(p.ride, clock);
      return (
        'Т 15   ·   ' +
        (t.open ? t.from.name + '   ·   Двери открыты' : 'Следующая   ' + t.to.name + '    ' + t.eta + ' с')
      );
    }
    const platform = W.platform(p);
    if (platform) {
      const t = W.train(platform.index, clock);
      let wait = 0;
      while (wait <= 262) {
        const next = W.train(platform.index, clock + wait * 1000);
        if (next.open && next.from === platform.stop) break;
        wait++;
      }
      return (
        'Т 15   ·   ' +
        platform.stop.name +
        '   ·   ' +
        (wait ? 'Через ' + wait + ' с' : 'R  Войти') +
        '     /     M  Карта'
      );
    }
    return p.boost > clock ? 'Ускорение   ' + Math.ceil((p.boost - clock) / 1000) + ' с' : '';
  }

  function equipment() {
    const v = state.me.vapeState;
    timer();
    $('fill').style.width = v.liquid + '%';
    if (panel !== 'assembly') return;
    bench.sync(v);
    const available = Object.keys(state.liquids).filter((k) => state.me.inventory[k] > 0);
    if (!available.includes(choice)) choice = available[0] || '';
    $('juice').replaceChildren();
    for (const k of available)
      $('juice').add(new Option(state.liquids[k].name + ' × ' + state.me.inventory[k], k));
    if (!choice) $('juice').add(new Option('Нет жидкости', ''));
    $('juice').value = choice;
    $('juice').disabled = !choice;
    $('instruction').textContent = seconds()
      ? 'Картридж можно установить. Дождись окончания пропитки.'
      : v.liquid >= 100
        ? v.assembled
          ? 'Картридж полный. Нажми F для выхода.'
          : 'Картридж полный. Установи его и собери вейп.'
        : v.cartridge
          ? 'Сними картридж кнопкой выше или нажми ПКМ по модели.'
          : 'Выбери жидкость и нажми на отверстие в бирюзовом кольце на картридже.';
    $('parts').replaceChildren();
    for (const [key, name] of Object.entries({
      dripTip: 'Мундштук',
      cartridge: 'Картридж',
      coil: 'Койл',
      base: 'Корпус',
    })) {
      const btn = button(v[key] ? 'Снять' : 'Установить', () =>
        action('toggle' + key[0].toUpperCase() + key.slice(1)),
      );
      row('parts', name, btn);
    }
    row('parts', state.liquids[v.flavor]?.name || 'Остаток', v.liquid + '%');
  }
  function nearest(objects, range) {
    let found = null;
    for (const o of objects) {
      const d = Math.hypot(o.x - state.me.x, o.z - state.me.z);
      if (d < range) {
        found = o;
        range = d;
      }
    }
    return found;
  }
  function update() {
    const p = state.me;
    if (!p) return;
    extra();
    const custom = state.heldHud?.();
    if (custom) {
      $('current').textContent = custom.name;
    } else {
      $('current').textContent = state.vapes[p.vapeState.model]?.name || 'Пусто';
    }
    $('benchName').textContent = state.vapes[p.vapeState.model]?.name || 'Пусто';
    $('playerName').textContent = p.nick;
    $('online').textContent = state.ready ? 'В сети · ' + state.players.size : 'Переподключение';
    $('dot').style.background = state.ready ? 'var(--accent)' : '#ff9678';
    $('money').textContent = rub(p.money);
    $('owned').textContent =
      'Магазинов · ' + state.shops.filter((s) => s.ownerId === p.id || s.coOwners?.includes(p.id)).length;
    equipment();
    inventory();
    players();
  }
  function timer() {
    const custom = state.heldHud?.();
    if (custom) {
      $('current').textContent = custom.name;
      $('percent').textContent = custom.right;
      $('fill').style.width = custom.pct + '%';
      return;
    }
    const v = state.me.vapeState;
    const sec = seconds();
    $('current').textContent = state.vapes[v.model]?.name || 'Пусто';
    const clock = Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
    $('percent').textContent = sec ? 'Пропитка ' + clock : v.assembled ? v.liquid + '%' : 'Разобран';
    $('fill').style.width = v.liquid + '%';
    $('soak').hidden = !sec;
    $('soakTime').textContent = 'Пропитка · ' + clock;
    $('soakFill').style.width = Math.max(0, 100 - (sec * 100) / 60) + '%';
    if (soaking && !sec) {
      toast('Пропитка завершена.', 'good');
      $('instruction').textContent = v.assembled
        ? 'Готово. Нажми F для выхода.'
        : 'Установи картридж и собери вейп.';
    }
    soaking = sec > 0;
  }
  function tick() {
    if (!state.me) return;
    timer();
    const location = place();
    if ($('place').textContent !== location) $('place').textContent = location;
    const text = nearby()?.label;
    const str = text
      ? 'E   ' + text
      : !document.pointerLockElement && !panel
        ? 'Нажми на улицу для управления мышью'
        : '';
    if ($('hint').textContent !== str) $('hint').textContent = str;
    if ($('money').textContent !== rub(state.me.money)) $('money').textContent = rub(state.me.money);
    if (!$('hud').hidden) drawMap(state, false);
    if (panel === 'mapPanel') drawMap(state, true);
  }
  return {
    get panel() {
      return panel;
    },
    show,
    toggle,
    tick,
    update,
    offer,
    chat,
    action,
    nearby,
    seconds,
    draw(dt) {
      if (panel === 'assembly') bench.draw(dt);
    },
  };
}

function drawMap(state, big) {
  const c = $(big ? 'map' : 'mini'),
    ctx = c.getContext('2d'),
    p = state.me,
    w = c.width,
    h = c.height;
  const inside = p.room && !big;
  const bigStore =
    inside && !p.room.startsWith('floor-') && !p.room.startsWith('class-') && !p.room.startsWith('shop-');
  const at = (n) => (!n.room || inside ? n : W.doorFor(n.room) || W.home);
  const here = at(p),
    s = bigStore ? 14 : inside ? 30 : big ? 2.15 : 5.2;
  const x = (a) => w / 2 + s * (a - (big || inside ? 0 : here.x)),
    z = (a) => h / 2 + s * (a - (bigStore ? -4.5 : big || inside ? 0 : here.z));
  function rect(a, b, u, v, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x(a) - (u * s) / 2, z(b) - (v * s) / 2, u * s, v * s);
  }
  function label(name, a, b, color, size = 16) {
    ctx.font = 'bold ' + size + 'px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#101e30';
    ctx.lineWidth = 4;
    ctx.strokeText(name, x(a), z(b));
    ctx.fillStyle = color;
    ctx.fillText(name, x(a), z(b));
  }
  ctx.fillStyle = '#111f31';
  ctx.fillRect(0, 0, w, h);
  if (inside) {
    rect(0, bigStore ? -4.5 : 0, bigStore ? 21.6 : 11, bigStore ? 18 : 9, '#354861');
    for (const r of W.roomBlocks(p.room)) rect(...r, '#7f92ab');
    if (p.room === 'floor-20') label('ПК', -1.6, -3.65, '#77ffde', 22);
    if (bigStore) {
      label('КОФЕ', -2.8, -12.0, '#77ffde', 12);
      label('КАССА', 6.2, -11.8, '#ffd891', 12);
    }
    label('ВЫХОД', 0, 4, 'white');
  } else {
    for (const v of W.roadsX) rect(v, 0, 7.6, 444, '#344b62');
    for (const v of W.roadsZ) rect(0, v, 438, 7.6, '#344b62');
    for (const b of [...W.buildings, ...W.districts])
      rect(b.x, b.z, b.c ? b.w : b.d, b.c ? b.d : b.w, '#27394d');
    for (const b of W.plazas) rect(b.x, b.z, b.w, b.d, '#205549');
    rect(0, 0, 0.7, 412, '#74adfc');
    for (const m of W.stops) rect(0, m.z, 3, 1.8, '#77b6ff');
    for (const d of W.doors) {
      if (d.type === 'home') label('ДОМ', 14, -44, '#ffd891', big ? 15 : 21);
      else if (d.type === 'school') label('ШКОЛА 74', -15, -74, '#72fdda', big ? 13 : 19);
      else if (d.type === 'vape') label('◆', d.x, d.z, '#ffb663', big ? 18 : 26);
      else
        label(
          d.name === 'Магнит' ? 'М' : '5',
          d.x,
          d.z,
          d.name === 'Магнит' ? '#ff808c' : '#88f390',
          big ? 14 : 22,
        );
    }
    for (const i of [0, 1]) {
      const t = W.train(i, Date.now() + state.offset);
      label('Т', t.x, t.z, '#97d1ff', big ? 17 : 23);
    }
    if (big) {
      const d = W.destinations.find((o) => o.id === $('where').value);
      if (d) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x(d.x), z(d.z), 17, 0, Math.PI * 2);
        ctx.stroke();
        label(d.name, d.x, d.z > 127 ? d.z - 11 : d.z + 11, 'white', 18);
      }
    }
  }
  for (const n of [...state.npcs, ...state.players.values()]) {
    if (n.id === p.id || (inside && p.room !== n.room)) continue;
    const a = at(n);
    ctx.fillStyle = n.adult ? '#bec9d4' : '#ff75b1';
    ctx.beginPath();
    ctx.arc(x(a.x), z(a.z), n.adult ? 3 : 7, 0, 2 * Math.PI);
    ctx.fill();
    if (big && n.nick) label(n.nick, a.x, a.z - 7, '#ff9dda');
  }
  ctx.save();
  ctx.translate(x(here.x), z(here.z));
  ctx.rotate(-p.yaw);
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(10, 11);
  ctx.lineTo(0, 7);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.strokeStyle = '#193443';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#65f9dd';
  ctx.fill();
  ctx.restore();
}
