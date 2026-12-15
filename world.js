// Геометрия кварталов в метрах. Сервер и клиент используют один план.
(function () {
  'use strict';
  const limitX = 210,
    limitZ = 213;
  const spawn = { x: -4.98, z: 17.2, yaw: -0.24 };
  const roadsX = [-214, -182, -150, -118, -86, -54, -27, 0, 27, 54, 86, 118, 150, 182, 214],
    roadsZ = [-218, -186, -154, -122, -90, -58, -32, 0, 32, 58, 90, 122, 154, 186, 218],
    halfRoad = 3.8;
  const buildings = [],
    solids = [],
    trees = [],
    benches = [],
    cars = [],
    shops = [];
  const block = (x, z, w, d, h = 4) => solids.push({ x, z, w, d, h });
  // Front is local +Z, angle is an integer number of quarter turns.
  function point(b, u, v) {
    return { x: b.x + u * b.c + v * b.s, z: b.z - u * b.s + v * b.c };
  }
  function house(x, z, w, d, levels, turn, style, number, shopId, sign) {
    const c = Math.round(Math.cos((turn * Math.PI) / 2)),
      s = Math.round(Math.sin((turn * Math.PI) / 2));
    const b = { x, z, w, d, c, s, levels, turn, style, number, shopId, sign };
    buildings.push(b);
    block(x, z, c ? w : d, c ? d : w, levels * 3 + 1.6);
    if (shopId) shops[shopId - 1] = point(b, -w * 0.279, d / 2 + 0.92);
  }
  house(-12.4, 15.6, 17.2, 10.4, 5, 1, 'brick', 17, 10, 'ЦВЕТЫ');
  house(12.4, 15.6, 17.2, 10.4, 7, -1, 'sand', 18, 1, 'КОФЕ');
  house(-12.4, -15.6, 17.2, 10.4, 8, 1, 'panel', 15, 2, 'АПТЕКА');
  house(12.4, -15.6, 17.2, 10.4, 5, -1, 'brick', 16, 6, 'УРАЛ');
  house(-39, 15.6, 18, 11, 6, 1, 'sand', 31, 5, 'ПРОДУКТЫ');
  house(39, 15.6, 18, 11, 4, -1, 'brick', 32, 8, 'КОЛЛЕДЖ');
  house(-39, -15.6, 18, 11, 5, 1, 'brick', 29, 3, 'СОЮЗПЕЧАТЬ');
  house(39, -15.6, 18, 11, 9, -1, 'panel', 30, 4, 'МАРКЕТ');
  house(-14, -44, 16, 10, 5, 0, 'sand', 8, 7, 'ПЕКАРНЯ');
  house(14, -44, 16, 12, 19, -1, 'sand', 74, 0, 'ЖК СЕВЕРНЫЙ');
  buildings.at(-1).residential = true;
  house(-14, 44, 16, 10, 7, 2, 'brick', 27, 0, 'ЛИЦЕЙ №1');
  house(14, 44, 16, 10, 4, 2, 'sand', 28, 9, 'ШКОЛА ИСКУССТВ');
  for (const s of [-1, 1]) {
    house(s * 39, -44, 15, 10, 6, 0, s === 1 ? 'brick' : 'panel', 41, 0, s === 1 ? 'АЗС' : 'СПОРТ');
    house(s * 39, 44, 15, 10, 8, 2, s === 1 ? 'sand' : 'brick', 43, 0, 'МИАСС');
    for (const z of [-25.6, -14, -6.8, 6.8, 15.8, 25.6]) {
      if (z !== 15.8) trees.push([s * 4.68, z, 0]);
      trees.push([s * 31.7, z + 0.5, 1]);
      trees.push([s * 22, z, 0]);
    }
    for (const z of [-21, -16, -10, 10, 16, 21]) {
      trees.push([s * 18.9, z, 1]);
    }
    for (const z of [-19, 13, 22]) {
      benches.push([s * 19.03, z, -s]);
      block(s * 19.03, z, 0.7, 1.8, 0.85);
    }
    for (const z of [-28, 28, -36.8, 36.8]) for (const x of [9, 20, 37, 44]) trees.push([s * x, z, 0]);
  }
  for (const [x, z] of trees) block(x, z, 0.26, 0.26, 3);
  function car(x, z, r, van = false) {
    cars.push([x, z, r, van]);
    const l = van ? 5.9 : 4;
    block(x, z, r % 2 ? l : 1.9, r % 2 ? 1.9 : l, van ? 2.54 : 1.46);
  }

  car(-24.4, 9, 2);
  car(24.4, -11, 0, true);
  car(-29.5, -21, 0);
  car(29.5, 16, 2);
  car(-11, 2.6, 1);
  car(17, -2.62, -1);
  car(-19, -34.5, -1, true);
  car(11, 34.5, 1);
  const lamps = [];
  for (const x of [-31.2, -4.18, 4.18, 31.2]) {
    for (const z of [-22, -9, 9, 22]) {
      lamps.push([x, z, -Math.sign(x)]);
      block(x, z, 0.16, 0.16, 5.6);
    }
  }
  const locations = [
    ['Парк Гагарина', -20.4, -16],
    ['Парк Пушкина', 20.5, 15],
    ['Набережная Миасса', 0, 48],
    ['ТЦ «Урал»', 7.2, -20],
    ['Стадион', -39, -40],
    ['Памятник Курчатову', 20, 24.9],
    ['Кировка', -5, -9],
    ['Двор с лавочками', -20, 13],
    ['Остановка «Комсомольская»', -12, -36.7],
    ['Заправка', 39, -39],
    ['Киоск «Союзпечать»', -33, -20],
    ['Подземный переход', 12, -28],
    ['Колледж связи', 33, 11],
    ['Лицей №1', -18, 39],
    ['Школа искусств', 10, 39],
    ['Парк Победы', -100, -170],
    ['ТРК Алмаз', 102, 168],
    ['ЮУрГУ', -102, 168],
    ['Металлургический р-н', 100, -170],
  ].map(([name, x, z]) => ({ name, x, z }));
  block(20, 24.9, 1.35, 1.35, 4);
  block(-12, -37, 4, 0.85, 2.6);
  block(12, -27.1, 4, 1.24, 2.3);
  const people = [
    [-5.7, 10.7],
    [5.3, 17.5],
    [5.7, 8.6],
    [-5.4, -8.4],
    [5.7, -15],
    [-5.6, -18.5],
    [-19.9, 10],
    [20.7, -12],
    [21, 20],
    [-21, -9],
    [32.5, 16],
    [-32.5, 14],
    [32.5, -17],
    [-32.6, -10],
    [-5.8, 24],
    [7.2, -5.5],
    [5.8, -25.5],
    [-5.7, -24.4],
    [-13.5, 37.5],
    [10, 37],
    [16, -35.55],
    [-8, -37.5],
    [19.1, 5.42],
    [-14, -5.5],
  ];
  const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
  function inside(x, z, b, r) {
    return Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r;
  }
  function valid(x, z) {
    return Math.abs(x) <= limitX && Math.abs(z) <= limitZ && !solids.some((b) => inside(x, z, b, 0.29));
  }
  function move(p, dx, dz) {
    const x = clamp(p.x + dx, -limitX, limitX);
    if (!solids.some((b) => inside(x, p.z, b, 0.28))) p.x = x;
    const z = clamp(p.z + dz, -limitZ, limitZ);
    if (!solids.some((b) => inside(p.x, z, b, 0.28))) p.z = z;
  }
  function level(x, z) {
    let d = 99;
    for (const t of roadsX) d = Math.min(d, Math.abs(x - t));
    for (const t of roadsZ) d = Math.min(d, Math.abs(z - t));
    return clamp((d - halfRoad + 0.04) * 0.6, 0, 0.115);
  }
  const outlets = [
    ['Vape Chelyabinsk', 'Центр', 50000, 900],
    ['ПарУшки', 'Кировка', 15000, 320],
    ['Cloud Shop', 'Северо-Запад', 24000, 500],
    ['VapeX', 'Тракторозаводский', 19000, 420],
    ['Дымный Урал', 'Ленинский', 12000, 260],
    ['VapeZone', 'Калининский', 22000, 470],
    ['ПароМания', 'Курчатовский', 30000, 620],
    ['Cloud Nine', 'Металлургический', 27000, 560],
    ['Vape Market', 'Советский', 34000, 700],
    ['Дымок', 'Центральный', 8500, 190],
  ];
  // Outer districts use fewer meshes and share the same collision grid.
  const districts = [],
    plazas = [],
    doors = [],
    stores = [];
  const home = { id: 'home', name: 'Наш дом · ЖК Северный', type: 'home', x: 7.08, z: -44, yaw: -Math.PI / 2 };
  const campus = { id: 'school', name: 'Школа № 74', type: 'school', x: -8.48, z: -74, yaw: Math.PI / 2 };
  doors.push(home, campus);
  house(-14.9, -74, 19.8, 10.4, 2, 1, 'brick', 74, 0, 'ШКОЛА № 74');
  buildings.at(-1).school = true;
  for (const b of buildings) {
    if (b.shopId)
      doors.push({
        ...shops[b.shopId - 1],
        id: 'shop-' + b.shopId,
        name: outlets[b.shopId - 1][0],
        type: 'vape',
        yaw: (b.turn * Math.PI) / 2,
      });
  }
  const shopSigns = {
    17: 'Пятёрочка',
    18: 'Магнит',
    29: 'Магнит',
    30: 'Пятёрочка',
    31: 'Пятёрочка',
    32: 'Магнит',
    27: 'Пятёрочка',
    15: 'Магнит',
  };
  for (const b of buildings) {
    if (!shopSigns[b.number]) continue;
    b.sign = shopSigns[b.number];
    b.food = true;
    const g = {
      id: 'food-' + b.number,
      name: b.sign,
      type: 'food',
      yaw: (b.turn * Math.PI) / 2,
      ...point(b, b.w * 0.279, b.d / 2 + 0.91),
    };
    stores.push(g);
    doors.push(g);
  }
  for (let ix = 0; ix < roadsX.length - 1; ix++) {
    for (let iz = 0; iz < roadsZ.length - 1; iz++) {
      const x = (roadsX[ix] + roadsX[ix + 1]) / 2,
        z = (roadsZ[iz] + roadsZ[iz + 1]) / 2;
      if (Math.abs(x) < 54 && Math.abs(z) < 58) continue;
      const code = ix * 37 + iz * 19 + ix * iz * 3,
        east = x > 0 ? 1 : -1;
      const w = roadsX[ix + 1] - roadsX[ix] - 14,
        d = roadsZ[iz + 1] - roadsZ[iz] - 14;
      const park = code % 6 === 0 || (ix === 6 && iz === 9);
      if (ix === 6 && iz === 4) {
        for (const z of [-83, -65]) {
          trees.push([-7.42, z, 0]);
          block(-7.42, z, 0.4, 0.4);
        }
        continue;
      }
      if (park) {
        plazas.push({ x, z, w, d });
        for (const m of [-1, 1])
          for (const n of [-1, 1]) {
            trees.push([x + m * w * 0.31, z + n * d * 0.32, 0]);
            block(x + m * w * 0.31, z + n * d * 0.32, 0.36, 0.36);
          }
        benches.push([x - 3, z, 1]);
        block(x - 3, z, 0.7, 1.8);
      } else {
        const h = 4 + (code % 11),
          style = code % 5;
        const b = { x, z, w, d, levels: h, style, c: 1, s: 0 };
        districts.push(b);
        block(x, z, w, d, h * 3.1 + 0.4);
        if (
          ((ix === 6 || ix === 7) && iz % 2 === 0) ||
          ((ix === 3 || ix === 10) && (iz === 3 || iz === 7 || iz === 11))
        ) {
          const id = 'market-' + ix + '-' + iz,
            name = (ix + iz) % 2 ? 'Магнит' : 'Пятёрочка';
          const g = { id, name, type: 'food', x, z: z + d / 2 + 0.96, yaw: 0 };
          b.store = g;
          doors.push(g);
          stores.push(g);
        }
        const t = x - east * (w / 2 + 1.6);
        trees.push([t, z - d * 0.33, code % 2]);
        block(t, z - d * 0.33, 0.3, 0.3);
        if (Math.abs(t) > 8 && code % 3 === 0) car(t - east * 3.75, z, code % 2 ? 0 : 2, code % 9 === 0);
      }
      const lx = roadsX[ix] + 4.23,
        lz = z + 5.25;
      lamps.push([lx, lz, -1]);
      block(lx, lz, 0.16, 0.16, 5.6);
    }
  }
  // Same clock and interpolation on the host and both clients.
  const stops = [-200, -169, -137, -106, -74, -44, -15, 15, 45, 74, 106, 137, 169, 200].map((z, i) => ({
    id: 'stop-' + i,
    z,
    x: -4.9,
    name: [
      'Металлург',
      'Парк Победы',
      'ЧМЗ',
      'Северный',
      'Школа № 74',
      'ЖК Северный',
      'Кировка',
      'Центр',
      'Миасс',
      'Сквер',
      'Вокзал',
      'Южный',
      'Аврора',
      'ТРК Алмаз',
    ][i],
  }));
  const dwell = 6800,
    leg = 14500,
    cycle = 2 * (stops.length - 1);
  function train(index, time) {
    const t = time + index * (stops.length - 1) * leg;
    const segment = Math.floor(t / leg) % cycle;
    const pos = (k) => (k <= stops.length - 1 ? k : cycle - k);
    const from = stops[pos(segment)],
      to = stops[pos(segment + 1)];
    const phase = t % leg,
      u = clamp((phase - dwell) / (leg - dwell), 0, 1);
    const dir = Math.sign(to.z - from.z);
    const z = from.z + (to.z - from.z) * u * u * (3 - 2 * u);
    return {
      index,
      x: index ? 1.64 : -1.64,
      z,
      dir,
      from,
      to,
      open: phase < dwell,
      eta: Math.ceil((leg - phase) / 1000),
      doors: clamp(Math.min(phase, dwell - phase) / 540, 0, 1),
    };
  }
  function platform(p) {
    const stop = stops.find((s) => Math.abs(p.z - s.z) < 4.4);
    if (!stop || Math.abs(p.x) > 5.85) return null;
    return { stop, index: p.x > 0 ? 1 : 0 };
  }
  const outfits = [
    ['Ночь', '#465676', '#44465c'],
    ['Мята', '#39dec4', '#334753'],
    ['Кирпич', '#fa694e', '#353844'],
    ['Снег', '#f5f4e7', '#454a64'],
    ['Лаванда', '#b99aff', '#505179'],
    ['Лимон', '#ffcb46', '#433942'],
  ];
  const meals = {
    water: ['Вода', 35],
    bread: ['Хлеб', 56],
    milk: ['Молоко', 89],
    applePie: ['Пирог', 128],
    coffee: ['Кофе', 50],
    chips: ['Чипсы', 105],
  };
  const energies = {
    101: ['Lit Energy Original', 115],
    102: ['Lit Energy Berry Coconut', 120],
    103: ['Red Bull Classic', 150],
    104: ['Red Bull Sugarfree', 150],
    105: ['Red Bull Lilac Edition', 165],
    106: ['Red Bull Pink Edition', 165],
    107: ['Red Bull Apricot Strawberry', 165],
    108: ['Red Bull Blue Edition', 165],
    109: ['Red Bull Green Edition', 165],
    110: ['Red Bull Sea Blue Juneberry', 165],
    111: ['Red Bull Purple Edition', 165],
    112: ['Red Bull Red Edition', 165],
    113: ['Red Bull White Coconut', 165],
    114: ['Red Bull Yellow Tropical', 165],
    115: ['Red Bull Peach Nectarine', 165],
    116: ['Red Bull Festive Edition', 175],
    117: ['Red Bull Winter Edition', 175],
    118: ['Monster Mango Loco', 180],
    119: ['Monster Zero Sugar', 180],
    120: ['Monster Pipeline Punch', 180],
    121: ['Monster Zero Ultra', 180],
    122: ['Monster Monarch', 180],
    123: ['Monster Ultra Black', 190],
    124: ['Monster Ultra Peachy Keen', 185],
    125: ['Monster Original', 175],
    126: ['Monster Bad Apple', 195],
    127: ['Monster Ultra Violet', 185],
    128: ['Monster Lando Norris', 210],
    129: ['Monster Nitro Cosmic Peach', 195],
    130: ['Monster The Doctor VR46', 195],
    131: ['Monster Ultra Rosa', 185],
    132: ['Monster Lewis Hamilton', 195],
    133: ['Monster VR46 Blue', 195],
    134: ['Monster Ultra Paradise', 185],
    135: ['Monster Ultra Fiesta Mango', 185],
    136: ['Monster Rio Punch', 190],
    137: ['Monster Aussie Lemonade', 190],
    138: ['Monster Ultra Fantasy Ruby Red', 190],
    139: ['Monster Ultra Strawberry Dreams', 190],
    140: ['Monster Rehab Peach Tea', 195],
    141: ['Monster Rehab Tea + Lemonade', 195],
  };
  const classes = [
    'Вестибюль',
    'Русский язык',
    'Литература',
    'История',
    'География',
    'Математика',
    'Физика',
    'Химия',
    'Биология',
    'Иностранный язык',
    'Рисование',
    'Астрономия',
    'Музыка',
    'Проектная',
    'Мастерская',
    'Библиотека',
    'Читальный зал',
    'Клуб',
    'Актовый зал',
  ];
  const floors = Array.from({ length: 20 }, (_, i) =>
    i === 0 ? 'Холл дома' : i === 19 ? 'Наша квартира' : 'Площадка ' + (i + 1),
  );
  function doorFor(room) {
    if (room?.startsWith('class-')) return campus;
    if (room?.startsWith('floor-')) return home;
    return doors.find((d) => d.id === room);
  }
  function schoolLevel(number) {
    return number <= 6 ? 1 : number <= 13 ? 2 : 3;
  }
  const roomName = (id) =>
    id?.startsWith('class-')
      ? classes[Number(id.slice(6)) - 1]
      : id?.startsWith('floor-')
        ? floors[Number(id.slice(6)) - 1]
        : doors.find((d) => d.id === id)?.name;
  function roomBlocks(id) {
    if (id === 'floor-20')
      return [
        [-1.6, -3.65, 5, 1.08],
        [3.77, -2.14, 1.8, 3.8],
        [3.77, 2.1, 1.8, 3.5],
        [-4.8, 1.84, 1.25, 3.5],
        [-3.13, 1.84, 1.12, 2.1],
      ];
    if (id === 'floor-1' || id === 'class-1')
      return [
        [-2, -2.7, 4.7, 1.1],
        [4, 0, 1.8, 3.8],
        [-4.8, 1, 1.2, 3.6],
      ];
    if (id?.startsWith('floor-')) return [[-4.8, 0, 1.1, 3.8]];
    if (id?.startsWith('class-'))
      return [-2.9, 0, 2.9].flatMap((x) => [-1.85, 0.05, 1.95].map((z) => [x, z, 1.8, 1.09]));
    if (id?.startsWith('shop-'))
      return [
        [0, -1.7, 7, 0.99],
        [-4.94, 0, 1, 6],
        [4.94, 0, 1, 6],
        [3.5, 4.0, 2.4, 0.9],
      ];
    return [
      [-10.2, -4.5, 1.0, 15.2],
      [10.2, -6.5, 1.0, 11.2],
      [9.75, 1.65, 0.9, 2.95],
      [-5.8, -3.5, 1.15, 8.5],
      [-2.1, -3.5, 1.15, 8.5],
      [2.1, -3.5, 1.15, 8.5],
      [5.8, -3.5, 1.15, 8.5],
      [-8.2, -12.85, 4.2, 0.9],
      [-3.5, -12.0, 6.2, 1.05],
      [1.6, -12.5, 2.8, 0.9],
      [6.2, -11.8, 3.6, 1.1],
    ];
  }
  function fridgePos(id) {
    if (!id || id.startsWith('floor-') || id.startsWith('class-')) return null;
    return id.startsWith('shop-') ? { x: 3.5, z: 3.6 } : { x: 9.2, z: 1.65 };
  }
  function moveRoom(p, dx, dz) {
    const furniture = roomBlocks(p.room);
    const bigStore = !!p.room && !p.room.startsWith('floor-') && !p.room.startsWith('class-') && !p.room.startsWith('shop-');
    const open = (x, z) =>
      (bigStore ? Math.abs(x) < 10.35 && z > -13.0 && z < 4.18 : Math.abs(x) < 5.22 && Math.abs(z) < 4.18) &&
      !furniture.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + 0.24 && Math.abs(z - b) < d / 2 + 0.24);
    if (open(p.x + dx, p.z)) p.x += dx;
    if (open(p.x, p.z + dz)) p.z += dz;
  }
  const destinations = [...doors, ...stops.map((s) => ({ ...s, type: 'stop', yaw: Math.PI / 2 }))];
  const plan = {
    campus,
    home,
    classes,
    doorFor,
    schoolLevel,
    districts,
    plazas,
    doors,
    stores,
    stops,
    train,
    platform,
    outfits,
    meals,
    energies,
    fridgePos,
    floors,
    roomName,
    moveRoom,
    roomBlocks,
    destinations,
    outlets,
    limitX,
    limitZ,
    spawn,
    roadsX,
    roadsZ,
    halfRoad,
    buildings,
    solids,
    point,
    trees,
    benches,
    cars,
    lamps,
    shops,
    locations,
    people,
    valid,
    move,
    level,
    inside,
  };
  if (typeof module !== 'undefined') module.exports = plan;
  else window.cityPlan = plan;
})();
