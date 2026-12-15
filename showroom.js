import * as T from 'three';
import { texture, seeded } from './art.js';
import { variant } from './variants.js';
import { buildEnergyFridge } from './fridge.js';

let stone, falloff, shelfMap, windowMap;
function surface(w, h, paint, lit = false) {
  return new T.MeshBasicMaterial({
    map: texture(w, h, paint),
    toneMapped: false,
    transparent: lit,
    depthWrite: !lit,
  });
}
function bloom(c, x, y, rx, ry, rgb) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, rgb);
  g.addColorStop(1, 'rgba(63,12,183,0)');
  c.fillStyle = g;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}
export function storefront() {
  return (windowMap ??= surface(1024, 384, (c) => {
    c.fillStyle = '#100c19';
    c.fillRect(0, 0, 1024, 384);
    for (let i = 0; i < 6; i++) {
      const x = 12 + 168 * i;
      for (let j = 0; j < 4; j++) {
        const y = 95 + 62 * j;
        bloom(c, x + 78, y, 127, 54, '#8025fcab');
        c.fillStyle = '#d3adff';
        c.fillRect(x, y, 158, 3);
        for (let l = 0; l < 9; l++) {
          c.fillStyle = ['#181222', '#644488', '#9e83a9', '#3a2a57'][(l + j) % 4];
          c.fillRect(x + l * 16 + 8, y - 37, 12, 36);
          c.fillStyle = '#e2d2ef9a';
          c.fillRect(x + l * 16 + 10, y - 29, 8, 2);
        }
      }
    }
    for (let i = -1; i < 5; i++) {
      c.save();
      c.transform(1, 0, -0.52, 1, 0, 0);
      c.fillStyle = '#9eaeff13';
      c.fillRect(230 * i, 0, 116, 384);
      c.restore();
    }
    c.fillStyle = '#191626';
    c.fillRect(0, 319, 1024, 65);
    c.fillStyle = '#bb85ff';
    c.fillRect(0, 331, 1024, 5);
    bloom(c, 510, 24, 470, 140, '#a070ff55');
  }));
}
function stoneFloor() {
  return (stone ??= surface(1024, 1024, (c, w, h) => {
    const rnd = seeded(572),
      d = c.createImageData(w, h);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const x = (i / 1024 - 0.5) * 11.2,
          z = (j / 1024 - 0.5) * 9.1;
        const tile = Math.round(x) + Math.round(z) * 4;
        const grain = 4 * (rnd() - 0.5) + 2 * Math.cos(tile * 74);
        const grout = Math.abs(x - Math.round(x)) < 0.007 || Math.abs(z - Math.round(z)) < 0.007 ? 0.51 : 1;
        const front = Math.abs(z + 1.15),
          dist = Math.max(0, Math.abs(x) - 3.4);
        const reflection = Math.exp(-dist * dist * 4 - front * 1.48) * (z > -1.19 ? 1 : 0.14);
        const side =
          Math.exp(-Math.abs(Math.abs(x) - 4.5) * 1.84) * Math.max(0, 1 - Math.max(0, Math.abs(z) - 2.7));
        const glow = (reflection + side * 0.78) * (0.88 + 0.21 * rnd());
        const ambient = (0.6 + 0.4 * Math.cos(x * 0.56)) * (0.7 + 0.3 * Math.cos(z * 0.73));
        const n = (18 + 27 * ambient + grain) * grout,
          idx = (i + j * w) * 4;
        d.data[idx] = n + 73 * glow;
        d.data[idx + 1] = n + 29 * glow;
        d.data[idx + 2] = n * 1.21 + 156 * glow;
        d.data[idx + 3] = 255;
      }
    c.putImageData(d, 0, 0);
    for (const x of [283, 741]) bloom(c, x, 632, 120, 360, '#a59acc23');
  }));
}
function shelves() {
  return (shelfMap ??= surface(1024, 512, (c, w, h) => {
    const rand = seeded(411);
    c.fillStyle = '#110e17';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) {
      const y = i * 128;
      const grad = c.createLinearGradient(0, y, 0, y + 128);
      grad.addColorStop(0, '#a46cf9');
      grad.addColorStop(0.21, '#452574');
      grad.addColorStop(0.92, '#180f2c');
      c.fillStyle = grad;
      c.fillRect(0, y, w, 116);
      for (let j = 0; j < 7; j++) {
        const tint = ['#896cbc', '#587e87', '#5b5769', '#937779', '#654b90', '#a69080', '#656776'][
          Math.floor(rand() * 7)
        ];
        const tall = 49 + rand() * 39;
        for (let k = 0; k < 4; k++) {
          const x = j * 146 + k * 31 + 12;
          c.fillStyle = tint;
          c.fillRect(x, y + 113 - tall, 28, tall);
          c.fillStyle = '#0006';
          c.fillRect(x + 23, y + 113 - tall, 5, tall);
          c.fillStyle = '#ebdfffaa';
          c.fillRect(x + 3, y + 119 - tall, 17, 3);
          c.fillRect(x + 6, y + 132 - tall, 9, 13);
          c.fillStyle = '#13131f';
          c.fillRect(x + 1, y + 99, 22, 10);
        }
      }
      c.fillStyle = '#efdaff';
      c.fillRect(0, y, w, 3);
    }
  }));
}
export function showroom(scene, kit, id, name) {
  const { box: b, mesh, round, text, finish } = kit;
  const graphite = 0x1d1926,
    trim = 0x484255,
    black = 0x100e17;
  const tint = ['#c081ff', '#ab78ff', '#bf8dff'][Number(id.slice(5)) % 3];
  const led = new T.MeshBasicMaterial({ color: tint, toneMapped: false });
  const white = new T.MeshBasicMaterial({ color: 0xf6eaff, toneMapped: false });
  function line(x, y, z, w, h, d, m = led) {
    return mesh(new T.BoxGeometry(w, h, d), m, x, y, z);
  }
  function panel(m, x, y, z, w, h, a = 0) {
    const obj = mesh(new T.PlaneGeometry(w, h), m, x, y, z);
    obj.rotation.y = a;
    return obj;
  }
  falloff ??= surface(256, 128, (c) => bloom(c, 128, 64, 128, 64, '#ac54ffba'), true);
  const wash = (x, y, z, w, h, a = 0) => panel(falloff, x, y, z, w, h, a);
  scene.add(new T.HemisphereLight(0xffedff, 0xa698c8, 1.05));
  const spot = new T.DirectionalLight(0xfff1de, 1.44);
  spot.position.set(-2, 6, 3);
  scene.add(spot);
  for (const q of [-1, 1]) {
    const violet = new T.PointLight(0x9a47ff, 15, 5.5, 2);
    violet.position.set(q * 3.65, 1.84, -2.61);
    scene.add(violet);
  }
  const top = new T.PointLight(0xffeeff, 5.4, 6);
  top.position.set(0, 2.88, -1.23);
  scene.add(top);
  panel(stoneFloor(), 0, 0, 0, 11.2, 9.1).rotation.x = -Math.PI / 2;
  b(black, 0, 3.55, 0, 11.25, 0.18, 9.25);
  b(graphite, 0, 1.735, -4.58, 11.28, 3.49, 0.18);
  b(graphite, 0, 1.735, 4.58, 11.28, 3.49, 0.18);
  for (let i = -13; i <= 13; i++) b(0x292430, i * 0.404, 3.43, 0, 0.029, 0.067, 9.1);
  for (const q of [-1, 1]) {
    const a = (-q * Math.PI) / 2;
    b(black, q * 5.61, 1.74, 0, 0.16, 3.5, 9.3);
    b(black, 4.95 * q, 0.36, 0, 1.04, 0.72, 6);
    b(trim, 4.95 * q, 0.72, 0, 1.11, 0.048, 6);
    line(4.413 * q, 0.105, 0, 0.024, 0.021, 5.97);
    b(graphite, 5.32 * q, 1.85, 0, 0.38, 2.28, 6);
    for (const z of [-1.46, 1.46]) {
      panel(shelves(), q * 5.096, 1.802, z, 2.84, 2.09, a);
      for (let j = 0; j < 5; j++) {
        const y = 0.747 + j * 0.524;
        b(trim, 4.93 * q, y, z, 0.58, 0.04, 2.86);
        line(4.632 * q, y - 0.02, z, 0.014, 0.013, 2.82);
      }
    }
    for (const z of [-2.94, 0, 2.94]) b(black, 4.88 * q, 1.8, z, 0.8, 2.2, 0.087);
    line(4.62 * q, 3.19, 0, 0.034, 0.04, 8.96);
    for (const z of [-3.75, 3.75]) {
      for (let i = -5; i <= 5; i++) b(0x52404a, q * 5.42, 1.72, z + i * 0.125, 0.14, 3.42, 0.073);
      wash(q * 5.32, 1.76, z, 1.73, 4.5, a);
      line(q * 5.29, 1.77, z, 0.03, 2.87, 0.035);
    }
    // Recessed rear display cabinets with staggered glass bottles.
    const x = 3.56 * q;
    b(black, x, 1.674, -4.25, 2.85, 3.35, 0.46);
    panel(shelves(), x, 1.72, -3.998, 2.57, 2.31);
    for (let j = 0; j < 5; j++) {
      const y = 0.55 + j * 0.582;
      b(graphite, x, y, -3.88, 2.63, 0.068, 0.37);
      line(x, y - 0.028, -3.69, 2.57, 0.013, 0.012);
      for (let k = 0; k < 7 && j < 4; k++) {
        const px = x - 0.976 + k * 0.314 + (j % 2) * 0.036;
        const h = 0.14 + 0.032 * ((j + k) % 4);
        b([0x362638, 0x81689a, 0x493258][(j + k) % 3], px, y + 0.036 + h / 2, -3.819, 0.117, h, 0.116);
        b(black, px, y + 0.067 + h, -3.819, 0.064, 0.067, 0.067);
        b(0xe4cfe4, px, y + 0.12, -3.756, 0.081, 0.017, 0.007);
      }
    }
    for (let i = 0; i < 8; i++) b(0x604535, q * (1.72 + i * 0.046), 1.71, -4.2, 0.026, 3.41, 0.4);
    wash(q * 2.094, 1.7, -3.65, 0.86, 5);
    line(q * 2.094, 1.705, -3.7, 0.029, 3.15, 0.023);
    for (const z of [-1.84, 1.7]) {
      const cx = q * 2.58;
      for (const j of [-1, 1]) b(black, cx + j * 0.58, 3.206, z, 0.014, 0.51, 0.014);
      const hoop = mesh(new T.TorusGeometry(0.584, 0.032, 8, 48), z > 0 ? led : white, cx, 2.969, z);
      hoop.rotation.x = Math.PI / 2;
    }
    for (const i of [-1, 1]) line(q * (0.91 + i * 0.073), 3.37, 0, 0.042, 0.022, 8.87, i > 0 ? white : led);
    line(q * 4.952, 3.29, -4.25, 0.24, 0.046, 0.09);
    line(q * 5.31, 3.22, 0, 0.028, 0.021, 8.94);
    for (let i = 0; i < 13; i++) b(0x473632, q * (1.45 + i * 0.089), 1.74, 4.404, 0.05, 3.47, 0.15);
    wash(q * 1.27, 1.76, 4.17, 1.28, 4.1, Math.PI);
    line(q * 1.23, 1.34, 4.28, 0.031, 2.68, 0.04);
  }
  b(black, 0, 1.299, 4.385, 2.45, 2.6, 0.18);
  for (const q of [-1, 1]) {
    b(trim, q * 0.589, 1.274, 4.271, 1.129, 2.5, 0.025);
    b(black, q * 0.122, 1.07, 4.211, 0.031, 0.58, 0.11);
  }
  text('X    ВЫХОД', 0, 2.83, 4.323, 1.68, 0.34, '#1d152c', '#eadcff', Math.PI);
  const logo = surface(1024, 768, (c, w, h) => {
    c.fillStyle = '#100e17';
    c.fillRect(0, 0, w, h);
    bloom(c, 512, 300, 540, 470, '#551c97c0');
    c.save();
    c.translate(511, 258);
    c.transform(1, 0, -0.38, 1, 0, 0);
    c.shadowColor = '#9b32ff';
    c.shadowBlur = 40;
    c.fillStyle = '#e7c9ff';
    for (let i = -1; i <= 1; i++) c.fillRect(i * 61 - 18, -83, 37, 156 - 38 * Math.abs(i));
    c.restore();
    c.textAlign = 'center';
    c.shadowColor = '#ac67ff';
    c.shadowBlur = 21;
    c.font = '700 103px Oswald, sans-serif';
    c.fillStyle = '#f9f3ff';
    c.fillText(name.toUpperCase(), 512, 479, 905);
    c.shadowBlur = 0;
    c.font = '700 28px Manrope,Arial';
    c.fillStyle = '#d5a5ff';
    c.fillText('Ч Е Л Я Б И Н С К     /     ' + id.slice(5).padStart(2, '0'), 512, 556);
  });
  panel(logo, 0, 2.095, -4.07, 3.35, 2.51);
  // Black fluted counter, recessed violet toe kick, tinted glass vitrine.
  b(black, 0, 0.41, -1.705, 6.83, 0.82, 0.962);
  for (let j = -54; j <= 54; j++) b(j % 3 ? 0x3e3442 : 0x4c3b4c, j * 0.062, 0.497, -1.213, 0.037, 0.666, 0.048);
  b(trim, 0, 0.846, -1.69, 7, 0.077, 1.059);
  line(0, 0.151, -1.189, 6.71, 0.017, 0.019);
  wash(0, 0.164, -1.155, 9.25, 0.65);
  line(0, 0.825, -1.15, 6.94, 0.014, 0.022);
  wash(0, 0.827, -1.138, 9.7, 0.46);
  const items = ['knight', 'pasito', 'ixor', 'aegis', 'brusko', 'black', 'drag'];
  const labels = ['KNIGHT 80', 'PASITO', 'XROS', 'GEEKVAPE H', 'BRUSKO', 'SMOANT 100', 'DRAG X3'];
  items.forEach((key, i) => {
    const x = (i - 3) * 0.95;
    const body = variant(key, false).group;
    body.scale.multiplyScalar(2.14);
    body.position.set(x, 1.172, -1.693);
    body.rotation.y = -0.24;
    scene.add(body);
    b(black, x, 0.942, -1.683, 0.69, 0.109, 0.537);
    line(x, 0.991, -1.683, 0.662, 0.014, 0.508, white);
    text(labels[i], x, 0.943, -1.407, 0.581, 0.092, '#120d19', '#e7d8ff');
  });
  const glass = new T.MeshStandardMaterial({
    color: 0x9889c5,
    roughness: 0.08,
    metalness: 0.27,
    opacity: 0.105,
    transparent: true,
    depthWrite: false,
  });
  mesh(new T.BoxGeometry(6.94, 0.624, 0.98), glass, 0, 1.184, -1.68);
  for (const side of [-1, 1]) {
    b(trim, 0, 1.499, -1.68 + side * 0.493, 6.98, 0.029, 0.026);
    line(0, 1.483, -1.68 + side * 0.49, 6.94, 0.008, 0.015, side > 0 ? led : white);
    for (const x of [-3.469, -1.425, 1.425, 3.469]) b(trim, x, 1.19, -1.68 + side * 0.488, 0.026, 0.612, 0.028);
  }
  text('E    КАТАЛОГ', 0, 0.481, -1.164, 1.57, 0.283, '#15101e', '#eddfff');
  buildEnergyFridge(scene, 3.5, 4.0, Math.PI, 0.84);
  finish();
  return scene;
}
