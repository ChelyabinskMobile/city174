import { storefront } from './showroom.js';
import * as T from 'three';
import { seeded, rooms, shopGlass, signMap, towerMap, radial, texture } from './art.js';

const W = window.cityPlan;
const pi = Math.PI;
const color = (c) => new T.Color(c);
const basic = (c, p = {}) => new T.MeshBasicMaterial({ color: c, ...p });
const standard = (c, p = {}) => new T.MeshStandardMaterial({ color: c, ...p });
const glow = (c, a) => color(c).multiplyScalar(a);

// Each batch shares both material and geometry, including the thousands of window frames.
class Batches {
  constructor() {
    this.boxes = new Map();
    this.walls = new Map();
    this.m = new T.Matrix4();
    this.scale = new T.Vector3();
  }
  box(mat, x, y, z, w, h, d, yaw = 0) {
    if (!this.boxes.has(mat)) this.boxes.set(mat, []);
    this.m
      .makeRotationY(yaw)
      .scale(this.scale.set(w, h, d))
      .setPosition(x, y, z);
    this.boxes.get(mat).push(this.m.clone());
  }
  face(mat, x, y, z, w, h, ang, u = 0, v = 0, du = 1, dv = 1) {
    if (!this.walls.has(mat)) this.walls.set(mat, { p: [], uv: [], ix: [] });
    const { p, uv, ix } = this.walls.get(mat),
      k = p.length / 3,
      dx = (Math.cos(ang) * w) / 2,
      dz = (-Math.sin(ang) * w) / 2;
    p.push(
      x - dx,
      y - h / 2,
      z - dz,
      x + dx,
      y - h / 2,
      z + dz,
      x + dx,
      y + h / 2,
      z + dz,
      x - dx,
      y + h / 2,
      z - dz,
    );
    uv.push(u, v, u + du, v, u + du, v + dv, u, v + dv);
    ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  finish(scene) {
    const cube = new T.BoxGeometry();
    for (const [mat, ms] of this.boxes) {
      const mesh = new T.InstancedMesh(cube, mat, ms.length);
      ms.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.receiveShadow = !mat.isMeshBasicMaterial;
      mesh.castShadow = !!mat.userData.caster;
      scene.add(mesh);
    }
    for (const [mat, { p, uv, ix }] of this.walls) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      g.computeVertexNormals();
      const mesh = new T.Mesh(g, mat);
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }
}
function surfaces(a, n, c, scale = 0.65) {
  return standard(c, {
    map: a[n + '_diff'],
    normalMap: a[n + '_nor_gl'],
    normalScale: new T.Vector2(scale, scale),
    roughness: 0.82,
    envMapIntensity: 0.35,
  });
}
export function makeCity(scene, a, names) {
  const rng = seeded(9981),
    batch = new Batches(),
    box = batch.box.bind(batch);
  const brick = surfaces(a, 'red_brick_03', 0xf3dcc9),
    panel = surfaces(a, 'concrete_wall_004', 0xc6d3e2),
    sand = surfaces(a, 'concrete_wall_004', 0xffe6c6);
  const core = standard(0x424758);
  core.userData.caster = true;
  const trim = standard(0xaaa79c),
    light = standard(0xd0c8b7),
    slab = standard(0x776f69),
    coal = standard(0x292d38),
    metal = standard(0x4c5460, { metalness: 0.65, roughness: 0.34 });
  const red = standard(0x874238),
    dark = standard(0x161b22),
    amber = basic(glow(0xffcc88, 3.8)),
    white = basic(glow(0xfff1de, 4));
  const roomSheet = rooms(),
    glass = basic(0xffffff, { map: roomSheet }),
    stores = basic(0xffffff, { map: shopGlass() });
  const shade = basic(0x141820),
    shadows = [],
    pools = [],
    lights = [];
  const grid = basic(0xffffff, {
    map: texture(128, 128, (c) => {
      c.fillStyle = '#888580';
      c.fillRect(0, 0, 128, 128);
      c.fillStyle = '#363947';
      c.beginPath();
      c.arc(50, 62, 43, 0, 7);
      c.fill();
      c.fillStyle = '#77797b';
      for (let i = 8; i < 119; i += 6) c.fillRect(4, i, 96, 2);
      c.fillStyle = '#454754';
      c.fillRect(111, 12, 8, 7);
    }),
  });
  const accents = ['#ff5785', '#4de6ff', '#ffaa4f', '#8cf3ef', '#ff7a56', '#b2a1ff'];
  const violetOpen = basic(0xffffff, { map: signMap('ОТКРЫТО', '#c891ff') });
  const open = basic(0xffffff, { map: signMap('ОТКРЫТО', '#67ffd9') });
  const groceries = {};
  for (const name of ['Магнит', 'Пятёрочка'])
    groceries[name] = basic(0xffffff, {
      map: texture(768, 112, (c) => {
        c.fillStyle = name === 'Магнит' ? '#d82a35' : '#098041';
        c.fillRect(0, 0, 768, 112);
        c.fillStyle = 'white';
        c.font = 'bold 77px Arial';
        c.textAlign = 'center';
        c.fillText(name.toUpperCase(), 384, 85, 710);
      }),
      toneMapped: false,
    });
  function facade(b, side) {
    const a = ((b.turn + side) * pi) / 2,
      c = Math.round(Math.cos(a)),
      s = Math.round(Math.sin(a)),
      w = side % 2 ? b.d : b.w,
      d = side % 2 ? b.w : b.d;
    const front = side === 0,
      h = 3.78 + b.levels * 2.97;
    function place(method, mat, u, y, v, ww, hh, ...args) {
      method.call(batch, mat, b.x + c * u + s * (d / 2 + v), y, b.z - s * u + c * (d / 2 + v), ww, hh, ...args);
    }
    const beam = (mat, u, y, v, ww, hh, depth) => place(batch.box, mat, u, y, v, ww, hh, depth, a);
    const plane = (mat, u, y, v, ww, hh, ...uv) => place(batch.face, mat, u, y, v, ww, hh, a, ...uv);
    const wall = { brick, sand, panel }[b.style],
      brickwork = b.style === 'brick',
      unit = brickwork ? 1.67 : 2.97;
    plane(wall, 0, h / 2, 0.006, w, h, 0, 0, w / unit, h / unit);
    if (b.school) {
      const cream = standard(0xe4d8c6),
        frame = standard(0xeee7d7),
        teal = standard(0x125467);
      const steel = standard(0x273b4b),
        hue = basic(0xffe6ba);
      beam(coal, 0, 0.39, 0.066, w, 0.61, 0.145);
      beam(cream, 0, h - 0.23, 0.095, w + 0.17, 0.52, 0.32);
      for (const q of [-1, 1]) beam(cream, q * (w * 0.5 - 0.22), h * 0.5, 0.078, 0.4, h, 0.24);
      const windowAt = (u, y, ww, hh, idx, v = 0.1) => {
        beam(steel, u, y, v, ww + 0.2, hh + 0.2, 0.145);
        beam(frame, u, y, v + 0.073, ww + 0.079, hh + 0.08, 0.075);
        plane(
          glass,
          u,
          y,
          v + 0.118,
          ww,
          hh,
          (idx % 4) * 0.25 + 0.006,
          (3 - (idx >> 2)) * 0.25 + 0.007,
          0.238,
          0.235,
        );
        beam(frame, u, y + 0.37, v + 0.127, ww, 0.05, 0.058);
        for (const q of [-1, 1]) beam(frame, u + q * ww * 0.165, y, v + 0.135, 0.048, hh, 0.066);
        beam(cream, u, y - hh * 0.5 - 0.085, v + 0.159, ww + 0.29, 0.121, 0.38);
      };
      for (let j = 0; j < 3; j++) {
        const y = 1.94 + j * 3.04;
        for (const q of [-1, 1]) {
          const count = side % 2 ? 2 : 3;
          for (let l = 0; l < count; l++)
            windowAt(
              q * (side % 2 ? 1.19 + l * 2.33 : 3.28 + 2.42 * l),
              y,
              2.01,
              1.98,
              (l + 3 * j + (q === 1 ? 10 : 4) + side) % 16,
            );
        }
        if (!front && !(side % 2)) windowAt(0, y, 2.75, 2.02, 6 + j);
        if (j < 2) beam(cream, 0, y + 1.35, 0.07, w, 0.19, 0.29);
      }
      if (!front) return;
      beam(cream, 0, h * 0.5, 0.235, 4.27, h + 0.53, 0.58);
      beam(teal, 0, h * 0.5 + 0.047, 0.567, 3.8, h + 0.42, 0.16);
      for (const q of [-1, 1]) beam(light, q * 1.79, 5.91, 0.73, 0.081, 5.5, 0.11);
      for (const y of [4.52, 6.32]) windowAt(0, y, 3.05, 1.44, 11, 0.648);
      plane(
        basic(0xffffff, {
          map: texture(768, 298, (c) => {
            c.fillStyle = '#135364';
            c.fillRect(0, 0, 768, 298);
            c.fillStyle = '#fff4d9';
            c.font = 'bold 128px Oswald';
            c.textAlign = 'center';
            c.fillText('ШКОЛА', 384, 131, 700);
            c.font = 'bold 128px Oswald';
            c.fillText('№ 74', 384, 276);
          }),
        }),
        0,
        8.35,
        0.681,
        3.34,
        1.33,
      );
      beam(dark, 0, 1.478, 0.68, 3.7, 2.88, 0.18);
      for (const q of [-1, 1]) {
        beam(steel, q * 0.83, 1.49, 0.822, 1.56, 2.71, 0.15);
        windowAt(q * 0.83, 1.81, 1.24, 1.58, 10, 0.88);
        beam(white, q * 0.23, 1.27, 1.076, 0.05, 0.42, 0.072);
        beam(coal, q * 2.24, 1.47, 1.87, 0.143, 2.91, 0.145);
        beam(hue, q * 2.24, 2.71, 1.87, 0.16, 0.17, 0.16);
      }
      beam(steel, 0, 3.01, 1.15, 5.7, 0.26, 2.45);
      beam(white, 0, 2.876, 2.15, 4.82, 0.033, 0.047);
      beam(cream, 0, 0.166, 1.093, 5.45, 0.115, 2.32);
      beam(slab, 0, 0.113, 2.425, 5.69, 0.062, 0.36);
      beam(metal, -3.69, 10.52, 0, 0.055, 2.6, 0.055);
      [0xf8f8fc, 0x184cac, 0xc82b32].forEach((col, i) =>
        beam(standard(col), -2.95, 11.57 - i * 0.3, 0, 1.48, 0.3, 0.042),
      );
      const p = W.point(b, 0, b.d / 2 + 2.16);
      lights.push([p.x, 2.73, p.z, '#ffdea2']);
      pools.push([p.x, p.z, '#ffca91', 4.4, 0.4]);
      return;
    }

    beam(coal, 0, 0.29, 0.05, w, 0.44, 0.14);
    beam(slab, 0, 3.72, 0.05, w + 0.18, 0.22, 0.29);
    beam(light, 0, 3.87, 0.04, w + 0.16, 0.08, 0.23);
    const cols = Math.floor(w / 2.72),
      bay = w / cols;
    if (side % 2 === 1) {
      beam(coal, -w / 2 + 0.24, h / 2, 0.08, 0.13, h, 0.15);
      for (let i = 0; i < b.levels; i++) beam(metal, -w / 2 + 0.24, 3.85 + i * 2.97, 0.1, 0.19, 0.085, 0.2);
    }
    if (b.style === 'sand' || b.style === 'brick') {
      for (let i = 0; i <= cols; i += 2) {
        beam(brickwork ? red : trim, bay * i - w / 2, h / 2 + 1.9, 0.05, 0.27, h - 3.8, 0.14);
      }
    }
    const detailed = front || side === 2;
    for (let k = 0; k < b.levels; k++) {
      const y = 5.32 + k * 2.97;
      if (!brickwork || k === b.levels - 1)
        beam(b.style === 'sand' ? light : slab, 0, y + 1.38, 0.05, w, 0.085, 0.16);
      for (let j = 0; j < cols; j++) {
        const u = (j + 0.5) * bay - w / 2;
        if (side % 2 === 1 && j === 0) continue;
        const balcony = detailed && (j === 1 || j === cols - 2) && k < b.levels - 1;
        const ww = balcony ? 1.98 : 1.55,
          hh = balcony ? 2.16 : 1.5,
          wy = balcony ? y - 0.3 : y;
        const idx = rng() < 0.36 ? 8 + Math.floor(rng() * 8) : Math.floor(rng() * 8);
        beam(shade, u, wy, 0.036, ww + 0.19, hh + 0.2, 0.08);
        beam(trim, u, wy, 0.084, ww + 0.1, hh + 0.1, 0.036);
        plane(
          glass,
          u,
          wy,
          0.105,
          ww,
          hh,
          (idx % 4) * 0.25 + 0.002,
          (3 - (idx >> 2)) * 0.25 + 0.002,
          0.246,
          0.246,
        );
        beam(light, u, wy - hh / 2 - 0.055, 0.138, ww + 0.26, 0.095, 0.34);
        if (b.style === 'sand') beam(light, u, y + 0.87, 0.107, ww + 0.31, 0.12, 0.25);
        if (balcony) {
          const base = y - 1.42;
          beam(slab, u, base, 0.55, 2.52, 0.17, 1.15);
          beam(trim, u, base + 0.05, 0.59, 2.53, 0.1, 1.16);
          beam(metal, u, base + 1.05, 1.07, 2.4, 0.065, 0.065);
          for (const q of [-1, 1]) {
            beam(metal, u + q * 1.17, base + 1.04, 0.56, 0.054, 0.06, 1.02);
            beam(coal, u + q * 1.17, base + 0.55, 1.07, 0.052, 1.0, 0.052);
            beam(slab, u + q * 1.17, base + 0.44, 0.56, 0.07, 0.7, 1);
          }
          if (b.style === 'panel' || k % 3 === 2) {
            beam(b.style === 'brick' ? red : trim, u, base + 0.47, 1.06, 2.4, 0.78, 0.09);
            for (let l = -1; l <= 1; l++) beam(metal, u + l * 0.66, base + 0.46, 1.112, 0.045, 0.75, 0.03);
          } else {
            beam(metal, u, base + 0.25, 1.06, 2.37, 0.04, 0.05);
            for (let l = -5; l <= 5; l++) beam(metal, u + l * 0.195, base + 0.57, 1.06, 0.034, 0.94, 0.045);
          }
          if (rng() < 0.26) {
            beam(red, u + 0.42, base + 1.02, 1.05, 0.81, 0.2, 0.26);
            beam(standardLeaf, u + 0.42, base + 1.17, 1.05, 0.73, 0.17, 0.22);
          }
        } else if (rng() < 0.19) {
          beam(trim, u - 0.25, y - 1.21, 0.23, 0.77, 0.49, 0.39);
          plane(grid, u - 0.25, y - 1.21, 0.43, 0.75, 0.48);
        }
      }
    }
    if (front) {
      for (const q of [-1, 1]) {
        const i = q === -1 && b.shopId,
          sign = i ? names[i - 1] : q === 1 ? b.sign : b.residential ? 'ПОДЪЕЗД № 1' : 'УНИВЕРСАМ';
        const u = q * w * 0.279,
          span = w * 0.39,
          accent = i ? '#ac60ff' : accents[(i || b.number + q + 1) % accents.length];
        const neon = basic(glow(accent, 3.0));
        beam(coal, u, 1.92, 0.1, span + 0.18, 3.5, 0.28);
        plane(i ? storefront() : stores, u, 1.54, 0.252, span - 0.26, 2.36);
        for (let n = -2; n <= 2; n++) beam(dark, u + (n * (span - 0.23)) / 4, 1.54, 0.288, 0.091, 2.42, 0.16);
        beam(metal, u, 2.32, 0.293, span, 0.06, 0.085);
        beam(dark, u, 3.11, 0.26, span + 0.16, 0.86, 0.27);
        const ad = basic(glow(0xffffff, 1.95), { map: signMap(sign, accent) });
        plane(groceries[sign] || ad, u, 3.12, 0.401, span, 0.78);
        if (i || groceries[sign]) {
          beam(coal, u, 1.34, 0.4, 1.58, 2.42, 0.09);
          plane(i ? storefront() : stores, u, 1.29, 0.46, 1.37, 2.2);
          plane(i ? violetOpen : open, u, 2.15, 0.49, 1.41, 0.29);
          for (const j of [-1, 1]) beam(neon, u + j * 0.75, 1.35, 0.49, 0.032, 2.37, 0.04);
        }
        beam(coal, u, 2.69, 0.55, span + 0.27, 0.1, 0.95);
        beam(neon, u, 2.68, 1.032, span + 0.23, 0.044, 0.024);
        beam(neon, u, 0.37, 0.31, span - 0.18, 0.032, 0.04);
        beam(metal, u - q * (span * 0.34), 1.27, 0.33, 0.044, 0.55, 0.09);
        const p = W.point(b, u, b.d / 2 + 0.8);
        pools.push([p.x, p.z, accent, 5.9, 0.42]);
        lights.push([p.x, 2.5, p.z, accent]);
      }
      if (b.residential) {
        beam(coal, 0, h * 0.53, 1.16, 2.68, h - 0.6, 0.29);
        for (const j of [-1, 1]) beam(white, j * 1.29, h * 0.53, 1.32, 0.055, h - 0.6, 0.035);
        plane(
          basic(0xffffff, {
            map: texture(256, 416, (c) => {
              c.fillStyle = '#17576c';
              c.fillRect(0, 0, 256, 416);
              c.fillStyle = '#fff';
              c.textAlign = 'center';
              c.font = 'bold 72px Oswald';
              c.fillText('ДОМ', 128, 103, 230);
              c.font = 'bold 184px Oswald';
              c.fillText('74', 128, 298);
              c.font = 'bold 49px Oswald';
              c.fillText('20 ЭТАЖЕЙ', 128, 381, 215);
            }),
          }),
          0,
          6.82,
          1.35,
          2.47,
          4.1,
        );
        plane(open, 0, 2.27, 0.47, 1.4, 0.28);
      }
      beam(dark, 0, 1.45, 0.14, 1.66, 2.69, 0.3);
      beam(metal, 0, 1.44, 0.318, 1.29, 2.56, 0.075);
      beam(shade, 0, 1.78, 0.37, 0.9, 1.32, 0.065);
      beam(trim, 0.49, 1.13, 0.436, 0.06, 0.36, 0.076);
      beam(slab, 0, 2.83, 0.54, 1.96, 0.14, 1.17);
      beam(white, 0, 2.74, 0.64, 0.53, 0.075, 0.17);
      plane(
        basic(0xffffff, {
          map: texture(200, 120, (c) => {
            c.fillStyle = '#1f405a';
            c.fillRect(0, 0, 200, 120);
            c.fillStyle = 'white';
            c.font = '700 75px Oswald';
            c.textAlign = 'center';
            c.fillText(b.number, 100, 86);
          }),
        }),
        0,
        3.24,
        0.12,
        0.79,
        0.43,
      );
      for (const q of [-1, 1]) {
        beam(coal, q * (w / 2 - 0.22), h / 2, 0.1, 0.11, h, 0.16);
        beam(neonWarm, q * (w / 2 - 0.6), 2.16, 0.19, 0.11, 0.45, 0.24);
      }
    } else {
      const count = side === 2 ? 5 : 3;
      for (let j = 0; j < count; j++) {
        const u = ((j + 0.5) * w) / count - w / 2;
        if (j === 1) {
          beam(coal, u, 1.39, 0.082, 1.49, 2.64, 0.15);
          beam(metal, u, 1.33, 0.16, 1.33, 2.42, 0.048);
          beam(slab, u, 2.79, 0.65, 2.18, 0.13, 1.3);
          beam(amber, u, 2.67, 0.51, 0.52, 0.06, 0.14);
        } else {
          beam(dark, u, 1.89, 0.06, 1.74, 1.52, 0.13);
          plane(glass, u, 1.89, 0.14, 1.62, 1.42, 0, 0.75, 0.25, 0.25);
        }
      }
    }
  }
  const standardLeaf = standard(0x394b31),
    neonWarm = basic(glow(0xffe4a4, 2));
  for (const b of W.buildings) {
    const h = 3.78 + b.levels * 2.97,
      ww = b.c ? b.w : b.d,
      dd = b.c ? b.d : b.w;
    box(core, b.x, h / 2, b.z, ww, h, dd);
    box(coal, b.x, h + 0.22, b.z, ww + 0.51, 0.45, dd + 0.51);
    box(light, b.x, h + 0.06, b.z, ww + 0.59, 0.145, dd + 0.59);
    box(slab, b.x + 0.46, h + 1, b.z - 1, 4, 1.54, 3.4);
    for (const s of [-1, 1]) box(metal, b.x + s * 3, h + 0.8, b.z + 2, 0.65, 1.6, 0.69);
    for (let side = 0; side < 4; side++) facade(b, side);
  }
  const skins = ['#ad8873', '#d5d4cb', '#8b98a6', '#a85f46', '#c3ae99'].map((col, i) => {
    const map = texture(768, 768, (c) => {
      c.fillStyle = col;
      c.fillRect(0, 0, 768, 768);
      for (let j = 0; j < 32000; j++) {
        c.fillStyle = rng() > 0.5 ? '#ffffff17' : '#0000001a';
        c.fillRect(rng() * 768, rng() * 768, 2, 2);
      }
      for (let x = 0; x < 768; x += 192)
        for (let y = 0; y < 768; y += 192) {
          c.fillStyle = '#00000044';
          c.fillRect(x, y, 192, 3);
          c.fillRect(x, y, 2, 192);
          c.fillStyle = '#151b26';
          c.fillRect(x + 29, y + 31, 133, 115);
          c.fillStyle = '#dad7c7';
          c.fillRect(x + 34, y + 37, 126, 108);
          const lit = rng() > 0.66;
          const g = c.createLinearGradient(x, y + 47, x, y + 155);
          g.addColorStop(0, lit ? '#fff5b5' : '#556e85');
          g.addColorStop(1, lit ? '#c86d24' : '#131e29');
          c.fillStyle = g;
          c.fillRect(x + 39, y + 42, 116, 98);
          c.fillStyle = '#c9d1cf';
          c.fillRect(x + 83, y + 39, 5, 104);
          c.fillRect(x + 37, y + 65, 118, 4);
          c.fillStyle = '#15182966';
          c.fillRect(x + 37, y + 43, 114, 10);
          c.fillRect(x + 27, y + 147, 137, 8);
        }
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    return basic(0xbebfd0, { map });
  });
  const grass = standard(0x44633f);
  for (const p of W.plazas) {
    box(grass, p.x, 0.112, p.z, p.w, 0.018, p.d);
    box(slab, p.x, 0.13, p.z, p.w, 0.023, 2);
    box(slab, p.x, 0.129, p.z, 2, 0.022, p.d);
  }
  for (const b of W.districts) {
    const { x, z, w, d, levels, style } = b,
      h = levels * 3.1;
    box(core, x, h / 2, z, w, h, d);
    box(coal, x, h + 0.18, z, w + 0.45, 0.41, d + 0.45);
    box(slab, x + 0.7, h + 0.94, z - 1, 4, 1.65, 4);
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2,
        sz = i % 2 ? w : d,
        width = i % 2 ? d : w;
      batch.face(
        skins[style],
        x + Math.sin(a) * (sz / 2 + 0.025),
        h / 2,
        z + Math.cos(a) * (sz / 2 + 0.025),
        width,
        h,
        a,
        0,
        0,
        Math.round(width / 3.2) / 4,
        levels / 4,
      );
    }
    for (const q of [-1, 1]) {
      const zz = z + q * (d * 0.5 + 0.5);
      box(metal, x - w * 0.47, h * 0.5, zz - q * 0.39, 0.145, h, 0.16);
      for (let k = 1; k < levels; k++) {
        const xx = x + w * (style % 2 ? 0.28 : -0.24),
          yy = k * 3.1;
        box(trim, xx, yy + 0.27, zz, 3.8, 0.22, 1.21);
        box(style === 3 ? red : metal, xx, yy + 0.78, zz + q * 0.55, 3.76, 0.91, 0.095);
        for (const j of [-1, 1]) box(slab, xx + j * 1.83, yy + 0.79, zz, 0.11, 0.93, 1.12);
      }
    }
    box(dark, x, 1.48, z + d * 0.5 + 0.14, 1.96, 2.93, 0.32);
    if (b.store) {
      batch.face(groceries[b.store.name], x, 3.28, z + d * 0.5 + 0.47, 7.65, 1.11, 0);
      batch.face(open, x, 2.29, z + d * 0.5 + 0.31, 1.89, 0.36, 0);
      box(metal, x, 2.68, z + d * 0.5 + 0.51, 7.9, 0.12, 1.29);
    }
  }
  const towers = basic(0xa6adc8, { map: towerMap() });
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * 2 * pi,
      r = (242 + rng() * 24) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
      h = 12 + rng() * 36;
    box(towers, Math.cos(a) * r, h / 2, Math.sin(a) * r, 11 + rng() * 10, h, 12, a);
  }
  const marking = standard(0xbcbbbb, { roughness: 0.65 }),
    curb = standard(0x878686);
  for (const horizontal of [false, true]) {
    const roads = horizontal ? W.roadsZ : W.roadsX,
      other = horizontal ? W.roadsX : W.roadsZ;
    for (const x of roads) {
      const line = (mat, offset, t, w, d, y = 0.009, h = 0.012) =>
        horizontal ? box(mat, t, y, x + offset, d, h, w) : box(mat, x + offset, y, t, w, h, d);
      for (let t = -230; t < 230; t += 4)
        if (other.every((v) => Math.abs(t - v) > 7.8)) line(marking, 0, t, 0.092, 2.1);
      for (const z of other) {
        for (const q of [-1, 1]) {
          for (let i = -4; i <= 4; i++) line(marking, i * 0.799, z + q * 5.2, 0.43, 1.86);
          line(marking, q * 1.79, z + q * 6.92, 3.38, 0.18);
        }
      }
      const edges = [-250, ...other, 250];
      for (let k = 1; k < edges.length; k++) {
        const m = (edges[k - 1] + edges[k]) / 2,
          d = edges[k] - edges[k - 1];
        for (const q of [-1, 1]) {
          line(curb, q * 3.86, m, 0.16, d - 7.6, 0.057, 0.118);
          line(marking, q * 3.52, m, 0.082, d - 13.2);
        }
      }
    }
  }
  for (const [x, z, q] of W.lamps) {
    box(metal, x, 2.82, z, 0.094, 5.6, 0.094);
    box(coal, x, 0.53, z, 0.19, 1, 0.19);
    box(metal, x + q * 0.7, 5.56, z, 1.5, 0.09, 0.11);
    box(coal, x + q * 1.49, 5.51, z, 0.97, 0.15, 0.4);
    box(white, x + q * 1.49, 5.414, z, 0.88, 0.056, 0.34);
    pools.push([x + q * 1.49, z, '#ffb562', 8.4, 0.32]);
    lights.push([x + q * 1.49, 5.34, z, '#ffcd91']);
  }
  for (const [x, z] of [
    [-12, -37],
    [12, -27.1],
  ]) {
    for (const q of [-1, 1]) box(metal, x + q * 1.91, 1.38, z, 0.1, 2.52, 0.11);
    box(coal, x, 2.66, z, 4.22, 0.19, 1.6);
    box(white, x, 2.54, z, 3.89, 0.032, 0.2);
    box(metal, x, 0.63, z, 3.31, 0.1, 0.45);
    box(standard(0x355979, { transparent: true, opacity: 0.6 }), x, 1.34, z - 0.36, 3.8, 2.44, 0.05);
  }
  box(slab, 20, 0.89, 24.9, 1.35, 1.7, 1.35);
  for (const q of [-1, 1]) box(metal, 20 + q * 0.41, 2.74, 24.9, 0.52, 2.3, 0.52);
  const sphere = new T.Mesh(new T.SphereGeometry(0.48, 24, 16), metal);
  sphere.position.set(20, 3.4, 24.9);
  scene.add(sphere);
  box(standard(0x1d5360, { roughness: 0.1, metalness: 0.5 }), 0, 0.081, 223, 446, 0.12, 12);
  for (let i = -210; i <= 210; i += 2) box(metal, i, 0.57, 216.57, 0.055, 0.91, 0.055);
  box(metal, 0, 1, 216.57, 424, 0.068, 0.071);
  batch.finish(scene);
  scenery(a, scene, shadows);
  const halo = radial(true),
    ao = radial(false);
  const planes = new Map();
  function spot(x, z, w, d, y, col, opacity, mode) {
    const key = col + opacity + mode;
    if (!planes.has(key))
      planes.set(key, {
        material: basic(col, {
          map: mode ? halo : ao,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: mode ? T.AdditiveBlending : T.NormalBlending,
        }),
        m: [],
      });
    planes.get(key).m.push(
      new T.Matrix4()
        .makeRotationX(-pi / 2)
        .scale(new T.Vector3(w, d, 1))
        .setPosition(x, y, z),
    );
  }
  for (const [x, z, w, d] of shadows) spot(x, z, w, d, W.level(x, z) + 0.014, 0x040712, 0.79, false);
  for (const [x, z, c, r, opacity] of pools) spot(x, z, r, r, W.level(x, z) + 0.015, c, opacity * 0.49, true);
  for (const { material, m } of planes.values()) {
    const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, m.length);
    m.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    scene.add(mesh);
  }
  const bulb = new T.SpriteMaterial({
    map: halo,
    color: 0xffbc82,
    transparent: true,
    opacity: 0.76,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  for (const [x, y, z] of lights)
    if (y > 5) {
      const obj = new T.Sprite(bulb);
      obj.position.set(x, y - 0.07, z);
      obj.scale.set(2.15, 1.8, 1);
      scene.add(obj);
    }
  return lights;
}

function scenery(assets, scene, shadows) {
  const rnd = seeded(223);
  function distribute(name, list, cast = true) {
    if (!list.length) return;
    const model = assets[name].scene;
    model.updateMatrixWorld(true);
    model.traverse((o) => {
      if (!o.isMesh) return;
      const mat = o.material;
      mat.envMapIntensity = 0.48;
      if (mat.name.includes('leaves')) mat.color.multiplyScalar(0.52);
      if (mat.transmission) {
        mat.transmission = 0;
        mat.transparent = false;
        mat.color.setHex(0x213341);
        mat.roughness = 0.15;
        mat.metalness = 0.53;
      }
      if (mat.emissiveIntensity > 1) mat.emissiveIntensity = 1.35;
      const paint = mat.name.includes('paint_body');
      if (paint) mat.color.set(0xffffff);
      const inst = new T.InstancedMesh(o.geometry, mat, list.length);
      list.forEach(([x, y, z, angle, size], i) => {
        const m = new T.Matrix4()
          .makeRotationY(angle)
          .scale(new T.Vector3(size, size, size))
          .setPosition(x, y, z);
        inst.setMatrixAt(i, m.multiply(o.matrixWorld));
        if (paint)
          inst.setColorAt(i, color([0x77272a, 0xdedbc8, 0x263953, 0x607786, 0x252326, 0x91857a][i % 6]));
      });
      inst.castShadow = cast;
      inst.receiveShadow = true;
      scene.add(inst);
      // Limit each instanced draw to nearby objects in the camera's field of view.
      const matrices = list.map((_, i) => {
        const a = new T.Matrix4();
        inst.getMatrixAt(i, a);
        return a;
      });
      const paints = paint
        ? list.map((_, i) => {
            const c = new T.Color();
            inst.getColorAt(i, c);
            return c;
          })
        : null;
      const radius = cast ? 4 : name === 'hazel-shrub' ? 1.7 : 5.8;
      inst.frustumCulled = false;
      (scene.userData.filters ??= []).push((camera, limit) => {
        const x0 = camera.position.x,
          z0 = camera.position.z;
        const c = Math.cos(camera.rotation.y),
          s = Math.sin(camera.rotation.y);
        const edge = Math.cos(
          Math.min(1.56, Math.atan(0.52 * camera.aspect) + 0.14 + Math.abs(camera.rotation.x) * 0.58),
        );
        let n = 0;
        for (let i = 0; i < list.length; i++) {
          const x = list[i][0] - x0,
            z = list[i][2] - z0,
            d = Math.hypot(x, z);
          if (d > limit + radius || -x * s - z * c + radius < edge * d) continue;
          inst.setMatrixAt(n, matrices[i]);
          if (paint) inst.setColorAt(n, paints[i]);
          n++;
        }
        inst.count = n;
        inst.visible = n > 0;
        inst.instanceMatrix.needsUpdate = true;
        if (paint) inst.instanceColor.needsUpdate = true;
      });
    });
  }
  for (const kind of [0, 1]) {
    const list = W.trees
      .filter((t) => t[2] === kind)
      .map(([x, z]) => {
        shadows.push([x, z, 2.6, 2.6]);
        return [x, 0.11, z, rnd() * 6, kind ? 0.29 + rnd() * 0.14 : 0.32 + rnd() * 0.14];
      });
    distribute(kind ? 'lombardy-poplar' : 'silver-birch', list, false);
  }
  const bushes = [];
  for (const q of [-1, 1])
    for (const u of [-1, 1])
      for (let n = 0; n < 10; n++)
        bushes.push([q * 22.2, 0.115, u * (8.1 + n * 1.74), rnd() * 6, 0.22 + rnd() * 0.11]);
  distribute('hazel-shrub', bushes, false);
  for (const van of [false, true])
    distribute(
      van ? 'delivery-van' : 'hatchback',
      W.cars
        .filter((c) => c[3] === van)
        .map(([x, z, r]) => {
          const l = van ? 7 : 5.2;
          shadows.push([x, z, r % 2 ? l : 2.85, r % 2 ? 2.85 : l]);
          return [x, 0, z, (r * pi) / 2, 1];
        }),
    );
  distribute(
    'park-bench',
    W.benches.map(([x, z, r]) => {
      shadows.push([x, z, 1.7, 2.6]);
      return [x, 0.115, z, (r * pi) / 2, 1];
    }),
  );
}
