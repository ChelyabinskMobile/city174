import * as T from 'three';
import { texture } from './art.js';
import { RoundedBoxGeometry } from '../vendor/addons.js';
import { showroom } from './showroom.js';
import { buildBigGrocery } from './store.js';
import { buildModernHome, buildModernLobby } from './home.js';
const W = window.cityPlan;
const ink = 0x142033,
  white = 0xe6edf2,
  mint = 0x41ebce,
  metal = 0x728198,
  wood = 0xb17a52,
  green = 0x049557;
function kit(root) {
  const cubes = [],
    matrix = new T.Matrix4(),
    plain = new T.MeshStandardMaterial({ roughness: 0.65 });
  function box(color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    matrix
      .makeRotationFromEuler(new T.Euler(rx, ry, rz))
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z);
    cubes.push([matrix.clone(), color]);
  }
  function mesh(g, m, x, y, z) {
    const obj = new T.Mesh(g, m);
    obj.position.set(x, y, z);
    root.add(obj);
    return obj;
  }
  function round(color, x, y, z, w, h, d, r, glass = 0) {
    return mesh(
      new RoundedBoxGeometry(w, h, d, 3, r),
      new T.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.28,
        transparent: !!glass,
        opacity: glass || 1,
        depthWrite: !glass,
      }),
      x,
      y,
      z,
    );
  }
  function text(s, x, y, z, w, h, bg = '#111d31', fg = '#ffffff', a = 0) {
    const H = Math.max(96, Math.round((768 * h) / w));
    const map = texture(768, H, (c) => {
      c.fillStyle = bg;
      c.fillRect(0, 0, 768, H);
      c.font = 'bold ' + Math.floor(H * 0.65) + 'px Oswald,Arial';
      c.fillStyle = fg;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(s, 384, H * 0.49, 700);
    });
    mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, toneMapped: false }), x, y, z).rotation.y =
      a;
  }
  function finish() {
    const obj = new T.InstancedMesh(new T.BoxGeometry(), plain, cubes.length);
    cubes.forEach(([m, c], i) => {
      obj.setMatrixAt(i, m);
      obj.setColorAt(i, new T.Color(c));
    });
    root.add(obj);
  }
  return { box, round, text, finish, mesh };
}
export function transit(scene) {
  const line = kit(scene),
    b = line.box;
  for (const q of [-1, 1]) {
    const x = q * 1.64;
    for (const v of [-1, 1]) {
      b(0x282e37, x + v * 0.74, 0.019, 0, 0.15, 0.025, 428);
      b(0xa6b2be, x + v * 0.74, 0.034, 0, 0.066, 0.012, 428);
    }
    b(ink, x, 5.34, 0, 0.024, 0.024, 436);
    for (const s of W.stops) {
      b(ink, q * 4.08, 1.58, s.z + 3.68, 0.07, 3, 0.07);
      b(mint, q * 4.08, 2.77, s.z + 3.68, 0.92, 0.68, 0.08);
      for (const side of [-1, 1])
        line.text(
          'Т 15 · ' + s.name.toUpperCase(),
          q * 4.08,
          2.77,
          s.z + 3.68 + side * 0.044,
          0.86,
          0.6,
          '#10374c',
          '#ffffff',
          side > 0 ? 0 : Math.PI,
        );
      // Современный стеклянный павильон остановки на платформе
      b(ink, q * 4.68, 1.38, s.z, 0.08, 2.76, 4.4);
      b(ink, q * 4.2, 2.72, s.z, 1.12, 0.09, 4.5);
      b(mint, q * 4.2, 2.66, s.z, 1.06, 0.03, 4.4);
      b(0xefc55d, q * 3.99, 0.13, s.z, 0.1, 0.036, 4.7);
    }
  }
  for (let z = -210; z <= 210; z += 20) {
    b(ink, 0, 5.49, z, 8.52, 0.045, 0.045);
    for (const q of [-1, 1]) {
      b(metal, q * 4.2, 2.78, z, 0.095, 5.56, 0.095);
      b(ink, q * 1.64, 5.4, z, 0.03, 0.19, 0.04);
    }
  }
  line.finish();
  const trains = [0, 1].map((index) => {
    const root = new T.Group();
    scene.add(root);
    const { box: b, round: r, text, finish, mesh } = kit(root),
      doors = [];

    b(0x354257, 0, 0.39, 0, 2.32, 0.08, 12.55);
    b(0x263344, 0, 0.325, 0, 2.4, 0.15, 12.7);
    r(white, 0, 3.15, 0, 2.49, 0.31, 12.9, 0.15);
    r(0x202935, 0, 3.38, 0.1, 1.88, 0.26, 7.6, 0.1);
    // Светодиодная полоса освещения потолка внутри салона
    const ceilLed = r(0xf5fcff, 0, 2.98, 0, 0.38, 0.04, 11.4, 0.015);
    ceilLed.material.emissive.set(0xe2f7ff).multiplyScalar(2.4);
    // Внутреннее электронное табло маршрута
    text('Т15  •  ЧТЗ  —  МЕТАЛЛУРГ', 0, 2.76, -5.2, 1.35, 0.24, '#0c1c2e', '#74ffdf', 0);
    text('Т15  •  ЧТЗ  —  МЕТАЛЛУРГ', 0, 2.76, 5.2, 1.35, 0.24, '#0c1c2e', '#74ffdf', Math.PI);
    // Колёсные тележки под вагоном
    const wheelMat = new T.MeshStandardMaterial({ color: 0x222830, metalness: 0.7, roughness: 0.35 });
    for (const wz of [-4.1, -3.1, 3.1, 4.1]) {
      for (const wx of [-0.74, 0.74]) {
        const wheel = mesh(new T.CylinderGeometry(0.24, 0.24, 0.11, 16), wheelMat, wx, 0.22, wz);
        wheel.rotation.z = Math.PI / 2;
      }
    }
    for (const s of [-1, 1]) {
      b(0x121922, s * 1.185, 2.91, 0, 0.123, 0.36, 12.67);
      // Бирюзовая неоновая линия вдоль борта
      const trimLed = b(mint, s * 1.24, 1.26, 0, 0.02, 0.045, 12.4);
      b(white, s * 1.13, 1.27, 0, 0.08, 0.066, 12.6);
      for (const [z, len] of [
        [-5.62, 1.25],
        [0, 7.45],
        [5.62, 1.25],
      ]) {
        b(0x0a9b61, s * 1.19, 0.8, z, 0.12, 0.95, len);
        r(0x132b3e, s * 1.19, 2, z, 0.06, 1.54, len, 0.025, 0.42);
      }
      for (const z of [-5, -3.74, -2.5, -1.25, 0, 1.25, 2.5, 3.74, 5])
        b(0x111921, s * 1.19, 2.02, z, 0.12, 1.58, 0.075);
      for (const z of [-4.37, 4.37])
        for (const n of [-1, 1]) {
          const door = new T.Group();
          root.add(door);
          const d = kit(door);
          d.box(ink, 0, 1.52, 0, 0.066, 2.4, 0.62);
          d.box(0x2d4a5e, s * 0.037, 1.78, 0, 0.02, 1.67, 0.51);
          d.box(0x0a9b61, s * 0.04, 0.62, 0, 0.018, 0.5, 0.5);
          d.finish();
          door.position.set(s * 1.264, 0, z);
          doors.push({ door, n, z });
        }
      for (let i = -3; i <= 3; i++) {
        b(0x1c5970, s * 0.86, 0.8, i, 0.51, 0.12, 0.62);
        b(0x256f87, s * 0.86, 1.1, i - 0.29, 0.54, 0.73, 0.11);
        b(metal, s * 0.86, 0.57, i, 0.12, 0.42, 0.12);
        if (i % 2 === 0) b(0xffc749, s * 0.51, 1.7, i, 0.041, 2.59, 0.041);
      }
      b(0xf8e2a8, s * 0.51, 2.53, 0, 0.045, 0.045, 10);
      b(white, s * 0.65, 2.99, 0, 0.13, 0.06, 11.8);
      const z = s * 6.28,
        dir = s === 1 ? 0 : Math.PI;
      r(white, 0, 0.85, z, 2.44, 1.15, 0.49, 0.21);
      r(0x111621, 0, 1.06, z + s * 0.1, 2.13, 1.19, 0.46, 0.21);
      r(0x091624, 0, 2.12, z + s * 0.066, 2.18, 1.56, 0.235, 0.11, 0.63);
      for (const n of [-1, 1]) {
        b(ink, n * 1.107, 2.06, z, 0.17, 2.04, 0.26);
        b(ink, n * 1.28, 2.42, z, 0.39, 0.049, 0.07);
        r(ink, n * 1.45, 2.23, z, 0.13, 0.44, 0.17, 0.055);
        const led = r(0xf7ffff, n * 0.746, 1.023, z + s * 0.34, 0.068, 0.37, 0.036, 0.012);
        led.material.emissive.set(0xddffff).multiplyScalar(5);
        led.rotation.z = -n * 0.32;
        const tail = r(0xff3838, n * 0.79, 0.768, z + s * 0.34, 0.26, 0.055, 0.032, 0.01);
        tail.material.emissive.set(0xff2222).multiplyScalar(2.4);
      }
      r(ink, 0, 2.87, z, 2.31, 0.53, 0.42, 0.16);
      text('15  •  ЧТЗ', 0, 2.74, z + s * 0.22, 1.91, 0.32, '#102446', '#9cf5ff', dir);
      text('74   000' + (index + 2), 0, 0.86, z + s * 0.34, 0.75, 0.19, '#101722', '#fff', dir);
      text('15  •  ЧТЗ', s * 1.26, 2.93, 0, 2.18, 0.27, '#0c2033', '#78ffe4', (s * Math.PI) / 2);
      b(0x151821, s * 1.04, 0.26, -3, 0.29, 0.46, 1.1);
      b(0x151821, s * 1.04, 0.26, 3, 0.29, 0.46, 1.1);
    }
    for (const q of [-1, 1]) {
      b(0xd03b32, q * 0.24, 3.96, 1.76, 0.066, 1.46, 0.065, 0.84);
      b(0xc03733, q * 0.24, 4.88, 1.76, 0.055, 1.46, 0.053, -0.84);
    }
    b(metal, 0, 5.32, 1.22, 1.54, 0.06, 0.12);
    finish();
    return { root, doors };
  });
  return (time) =>
    trains.forEach(({ root, doors }, i) => {
      const tr = W.train(i, time || 5 * 14500 + 9000);
      root.position.set(tr.x, 0, time ? tr.z : i ? -46 : 4.7);
      for (const { door, n, z } of doors) door.position.z = z + n * (0.315 + 0.605 * tr.doors);
    });
}

export function interior(id, env, assets) {
  const scene = new T.Scene();
  scene.environment = env;
  const k = kit(scene),
    { box: b, round: r, text, finish } = k,
    floor = +id.split('-')[1],
    school = id.startsWith('class-'),
    residential = id.startsWith('floor-'),
    shop = id.startsWith('shop-'),
    home = residential && floor === 20;
  if (shop) return showroom(scene, k, id, W.roomName(id));
  const name = W.roomName(id);
  if (!school && !residential) return buildBigGrocery(scene, k, name, assets);
  if (home) return buildModernHome(scene, k, floor);
  if (residential) return buildModernLobby(scene, k, floor);
  const accent = residential ? 0x375469 : 0x266583;
  const bg = residential ? '#243b52' : '#185573';
  const light = new T.DirectionalLight(0xffefd9, 1.65);
  light.position.set(-2, 6, 3);
  scene.add(light, new T.HemisphereLight(0xfffaff, 0x909bc4, 1.79));
  b(home ? wood : 0x959ca4, 0, -0.08, 0, 11.5, 0.16, 9.3);
  for (let i = -6; i <= 6; i++) b(home ? 0x795b43 : metal, i * 0.84, 0.001, 0, 0.008, 0.003, 9.2);
  for (let i = -5; i <= 5; i++) b(home ? 0x795b43 : metal, 0, 0.001, i * 0.84, 11.3, 0.003, 0.009);
  b(white, 0, 3.53, 0, 11.5, 0.12, 9.3);
  for (const q of [-1, 1]) {
    b(q < 0 ? accent : white, 0, 1.73, q * 4.58, 11.5, 3.5, 0.14);
    b(0xe1e1dc, q * 5.61, 1.73, 0, 0.14, 3.5, 9.2);
    b(accent, q * 5.52, 0.59, 0, 0.06, 1.18, 9.1);
    b(white, q * 5.47, 1.23, 0, 0.07, 0.07, 9.1);
    b(ink, q * 5.48, 0.06, 0, 0.07, 0.12, 9.1);
    b(ink, q * 2.7, 3.4, 0, 0.65, 0.1, 7.9);
    r(white, q * 2.7, 3.338, 0, 0.61, 0.038, 7.83, 0.014)
      .material.emissive.set(0xffffff)
      .multiplyScalar(2);
  }
  b(ink, 0, 1.24, 4.44, 2.12, 2.48, 0.12);
  b(metal, 0, 1.21, 4.365, 1.96, 2.38, 0.04);
  b(ink, 0, 1.21, 4.333, 0.023, 2.38, 0.02);
  text('X    ВЫХОД', 0, 2.77, 4.43, 2.1, 0.38, '#124638', '#ffffff', Math.PI);
  if (residential || school) {
    b(ink, 5.39, 1.26, 0, 0.26, 2.56, 2.19);
    b(0xb7c7cf, 5.24, 1.22, 0, 0.06, 2.43, 2.02);
    b(ink, 5.2, 1.21, 0, 0.04, 2.42, 0.03);
    text(
      school ? 'L   КАБИНЕТЫ' : 'L    ЛИФТ    /    ' + floor,
      5.24,
      2.79,
      0,
      2.19,
      0.36,
      '#102233',
      '#9bffdf',
      -Math.PI / 2,
    );
  }
  function shelf(x, z, d, levels = 5) {
    b(ink, x, 0.93, z, 0.81, 1.85, d);
    for (let j = 0; j < levels; j++) {
      b(white, x, 0.17 + j * 0.38, z, 1.03, 0.044, d);
      for (let i = 0; i < Math.floor(d / 0.29); i++)
        for (const q of [-1, 1]) {
          const col = [0xf1ba45, 0xf6e6c6, 0xb6d957, 0x328ea9, 0xc35346, 0x9eb7eb][(j * 7 + i + levels) % 6];
          b(col, x + q * 0.44, 0.34 + j * 0.38, z - d / 2 + i * 0.29 + 0.155, 0.12, 0.29, 0.24);
          b(white, x + q * 0.51, 0.32 + j * 0.38, z - d / 2 + i * 0.29 + 0.155, 0.018, 0.086, 0.2);
        }
    }
  }
  if (home) {
    b(0x264664, -1.59, 0.013, 0.35, 4.97, 0.018, 4.3);
    for (let i = 0; i < 9; i++) b(0x426582, -1.59, 0.026, -1.63 + i * 0.49, 4.95, 0.007, 0.063);
    b(wood, -1.6, 0.78, -3.65, 5, 0.11, 1.08);
    for (const x of [-3.88, 0.66]) b(ink, x, 0.38, -3.65, 0.1, 0.76, 1);
    b(ink, -1.6, 2.17, -4.43, 5.6, 2.2, 0.09);
    for (let i = 0; i < 3; i++) {
      const x = -3.41 + i * 1.81;
      b(0x58789c, x, 2.17, -4.37, 1.75, 2.05, 0.05);
      for (let j = 0; j < 6; j++) {
        const h = 0.29 + ((i * 3 + j * 5) % 8) * 0.111;
        b(0x1d334f, x - 0.73 + j * 0.29, 1.17 + h / 2, -4.31, 0.267, h, 0.045);
        for (let k = 0; k < h * 8; k += 2)
          b(0xffca74, x - 0.72 + j * 0.29, 1.21 + k * 0.11, -4.28, 0.058, 0.048, 0.03);
      }
    }
    for (const x of [-2.84, -0.36]) {
      b(ink, x, 1.09, -3.85, 0.068, 0.54, 0.085);
      r(ink, x, 1.33, -3.82, 1.27, 0.72, 0.084, 0.035);
      text('×    74    ○', x, 1.33, -3.771, 1.198, 0.652, '#162a46', '#65ffee');
      b(ink, x, 0.855, -3.36, 0.72, 0.055, 0.22);
      b(metal, x + 0.49, 0.861, -3.35, 0.105, 0.055, 0.155);
      b(ink, x + 0.878, 1.14, -3.72, 0.34, 0.62, 0.48);
      for (const y of [1.01, 1.277])
        r(mint, x + 0.878, y, -3.47, 0.208, 0.208, 0.035, 0.017).material.emissive.set(0x28bfb9);
      b(ink, x, 0.48, -2.72, 0.65, 0.09, 0.61);
      b(metal, x, 0.25, -2.72, 0.064, 0.48, 0.064);
      r(ink, x, 0.88, -2.44, 0.68, 0.86, 0.12, 0.052);
    }
    text('20     /     НАШ ДОМ', 3.24, 2.35, -4.41, 3.5, 0.62, bg);
    for (const z of [-2.14, 2.1]) {
      b(wood, 3.77, 0.24, z, 1.8, 0.48, 3.57);
      r(white, 3.77, 0.542, z, 1.77, 0.26, 3.55, 0.09);
      r(z > 0 ? 0xf1906a : 0x3376ae, 3.77, 0.69, z + 0.38, 1.81, 0.16, 2.65, 0.075);
      r(white, 3.77, 0.78, z - 1.28, 1.28, 0.22, 0.59, 0.109);
    }
    r(0x37536e, -4.81, 0.453, 1.84, 1.25, 0.84, 3.49, 0.21);
    r(0x2a455b, -5.27, 0.88, 1.84, 0.32, 0.88, 3.5, 0.15);
    b(wood, -3.13, 0.37, 1.84, 1.12, 0.13, 2.1);
    for (const q of [-1, 1]) b(ink, -3.13, 0.164, 1.84 + q * 0.81, 0.82, 0.33, 0.06);
    // Современный неоновый декор дома в стиле вейп-шопа
    const neonCyan = new T.MeshStandardMaterial({ color: 0x50edff, emissive: 0x28bfb9, emissiveIntensity: 1.4 });
    const neonPurple = new T.MeshStandardMaterial({ color: 0xa86bff, emissive: 0x6b28d9, emissiveIntensity: 1.2 });
    b(neonCyan, -1.6, 3.35, -4.42, 5.6, 0.04, 0.04);
    b(neonPurple, 3.24, 3.35, -4.42, 3.6, 0.04, 0.04);
    b(neonCyan, -1.6, 0.72, -3.1, 4.9, 0.025, 0.03);
    text('VAPE LOUNGE • 74', 3.24, 2.95, -4.41, 3.2, 0.42, '#0d1b2a', '#65ffee');
    // Стеклянная витрина с подсветкой
    b(ink, -5.2, 1.15, -2.2, 0.45, 2.1, 2.0);
    b(neonCyan, -4.96, 2.15, -2.2, 0.03, 0.03, 1.9);
    for (let s = 0; s < 3; s++) {
      b(white, -5.15, 0.65 + s * 0.52, -2.2, 0.36, 0.025, 1.85);
      for (let k = 0; k < 4; k++) {
        b(k % 2 ? 0xc68b00 : 0x50edff, -5.12, 0.77 + s * 0.52, -2.85 + k * 0.42, 0.07, 0.19, 0.07);
      }
    }
  } else if (residential && floor > 1) {
    text('СЕВЕРНЫЙ     /     ' + floor + ' ЭТАЖ', 0, 2.95, -4.42, 5.2, 0.53, bg);
    for (const q of [-1, 1]) {
      const x = q * 2.15;
      b(ink, x, 1.21, -4.38, 1.54, 2.42, 0.18);
      b(wood, x, 1.15, -4.25, 1.38, 2.3, 0.12);
      b(metal, x + 0.47, 1.07, -4.13, 0.21, 0.046, 0.09);
      text(String(floor * 10 + (q < 0 ? 1 : 2)), x, 1.67, -4.17, 0.48, 0.21);
      b(white, x, 2.58, -4.18, 0.72, 0.074, 0.21);
    }
    r(0x41586d, -4.86, 0.41, 0, 1.1, 0.79, 3.77, 0.16);
    r(0x293f57, -5.24, 0.84, 0, 0.26, 0.88, 3.8, 0.12);
    text('20   ↑   НАША КВАРТИРА', 0, 1.6, -4.34, 2.24, 0.35);
  } else if (school || residential) {
    text(
      residential ? 'ЖК    СЕВЕРНЫЙ' : 'ШКОЛА № 74    /    ' + name.toUpperCase(),
      0,
      2.91,
      -4.426,
      6.21,
      0.66,
      bg,
    );
    if (floor === 1) {
      b(school ? ink : wood, -2, 0.54, -2.7, 4.7, 1.08, 1.1);
      b(white, -2, 1.09, -2.7, 4.76, 0.08, 1.2);
      if (school) {
        const led = new T.MeshStandardMaterial({ color: 0x50edff, emissive: 0x28bfb9, emissiveIntensity: 1.3 });
        b(led, -2, 1.04, -2.14, 4.7, 0.03, 0.03);
        b(led, 0, 3.32, -4.42, 6.4, 0.04, 0.04);
      }
      text(
        residential ? 'НАША КВАРТИРА     /     ЭТАЖ 20' : '1–3   ЭТАЖИ    /    L   ВЫБРАТЬ КАБИНЕТ',
        0,
        1.94,
        -4.42,
        6,
        0.56,
      );
      shelf(-4.8, 1, 3.6);
      r(0x365466, 4, 0.46, 0, 1.8, 0.86, 3.8, 0.22);
    } else {
      b(school ? ink : wood, 0, 1.55, -4.423, 5.37, 1.79, 0.11);
      if (school) {
        const led = new T.MeshStandardMaterial({ color: 0x50edff, emissive: 0x28bfb9, emissiveIntensity: 1.2 });
        b(led, 0, 2.46, -4.36, 5.38, 0.035, 0.03);
        b(led, 0, 0.64, -4.36, 5.38, 0.035, 0.03);
      }
      text(
        [
          '',
          '',
          'А Б В Г Д Е Ё',
          'А. С. Пушкин',
          'История Урала',
          'Челябинск   •   Урал',
          'a² + b² = c²',
          'E = mc²',
          'H₂O + CO₂',
          'Биология',
          'Hello, world!',
          'Рисование',
          'Земля • Луна',
          'До   Ре   Ми',
          'Проектная',
          'Мастерская',
          'Библиотека',
          'Читальный зал',
          'Клуб',
          'Актовый зал',
        ][floor],
        0,
        1.55,
        -4.35,
        5.23,
        1.65,
        '#1c463f',
        '#f3eee1',
      );
      for (const [x, z] of W.roomBlocks(id)) {
        b(wood, x, 0.77, z - 0.19, 1.8, 0.085, 0.66);
        b(0x455475, x, 0.43, z + 0.29, 0.86, 0.089, 0.42);
        b(0x455475, x, 0.71, z + 0.47, 0.86, 0.46, 0.06);
        for (const q of [-1, 1]) {
          b(ink, x + q * 0.76, 0.37, z - 0.19, 0.067, 0.75, 0.61);
          b(ink, x + q * 0.36, 0.21, z + 0.28, 0.048, 0.42, 0.34);
        }
        b(white, x + 0.36, 0.826, z - 0.19, 0.42, 0.023, 0.34);
      }
    }
  } else {
    text(name.toUpperCase(), 0, 2.74, -4.39, 6.9, 0.86, bg);
    for (const q of [-1, 1]) shelf(q * 4.9, 0, 6.3);
    for (const q of [-1, 1]) {
      shelf(2 * q, 0, 3.93, 4);
      // Жёлто-оранжевые промо-торцы «Скидка» на стеллажах
      b(0xffa726, 2 * q, 0.95, 2.02, 0.72, 1.85, 0.08);
      text('СКИДКА', 2 * q, 1.55, 2.07, 0.66, 0.24, '#e65100', '#ffffff');
      // Подвесные оранжевые таблички «Скидка»
      b(0xff8f00, 2 * q, 2.85, 0.4, 0.95, 0.38, 0.04);
      text('СКИДКА', 2 * q, 2.85, 0.43, 0.88, 0.28, '#e65100', '#ffffff');
    }
    // Касса в центре
    b(ink, 0, 0.54, -3.55, 2.8, 1.08, 1);
    text('E     КАССА', 0, 0.64, -3.035, 2.4, 0.43, bg);

    // Кофе-зона «КОФЕ 49₽» слева у задней стены
    b(accent, -3.35, 0.52, -3.65, 2.4, 1.04, 0.9);
    b(white, -3.35, 1.06, -3.65, 2.46, 0.06, 0.96);
    text('КОФЕ  49₽', -3.35, 0.62, -3.18, 2.1, 0.44, bg, '#ffffff');
    b(ink, -3.55, 1.38, -3.75, 0.52, 0.58, 0.44); // кофемашина
    b(white, -4.15, 1.24, -3.75, 0.48, 0.3, 0.38); // микроволновка
    // Терминал самообслуживания (КСО)
    b(white, -2.35, 1.48, -3.55, 0.42, 0.72, 0.14);
    b(0x132a1e, -2.35, 1.52, -3.47, 0.34, 0.54, 0.02);
    // Оранжевые подвесные светильники над кофе-зоной
    const warmLamp = new T.MeshStandardMaterial({ color: 0xff5722, emissive: 0xd84315, emissiveIntensity: 0.9 });
    for (const lx of [-3.9, -3.1]) {
      b(ink, lx, 3.05, -3.55, 0.02, 0.85, 0.02);
      b(warmLamp, lx, 2.55, -3.55, 0.22, 0.26, 0.22);
    }

    // Стеклянный холодильник с напитками справа у задней стены
    b(accent, 3.55, 1.15, -3.7, 1.9, 2.3, 0.85);
    const fridgeGlow = new T.MeshStandardMaterial({ color: 0xe8f5e9, emissive: 0xa5d6a7, emissiveIntensity: 0.55 });
    b(fridgeGlow, 3.55, 1.18, -3.26, 1.72, 1.98, 0.04);
    for (let rIdx = 0; rIdx < 4; rIdx++) {
      b(white, 3.55, 0.48 + rIdx * 0.46, -3.23, 1.66, 0.03, 0.06);
      for (let cIdx = 0; cIdx < 5; cIdx++) {
        b(cIdx % 2 ? 0xffa726 : 0x4caf50, 2.9 + cIdx * 0.32, 0.62 + rIdx * 0.46, -3.21, 0.14, 0.24, 0.06);
      }
    }
  }
  finish();
  return scene;
}
