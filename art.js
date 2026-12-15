import * as T from 'three';
import { GLTFLoader, KTX2Loader, MeshoptDecoder, RGBELoader } from '../vendor/addons.js';

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function texture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function radial(soft = false) {
  return texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'white');
    g.addColorStop(soft ? 0.22 : 0.5, soft ? '#ffffff52' : '#ffffffae');
    g.addColorStop(1, '#ffffff00');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
}
export async function loadAssets(renderer, progress) {
  const ktx = new KTX2Loader().setTranscoderPath('./vendor/').setWorkerLimit(2).detectSupport(renderer);
  const loader = new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
  const tl = new T.TextureLoader(),
    src = './assets/',
    out = {};
  const jobs = [];
  const add = (name, promise) =>
    jobs.push(
      promise.then((res) => {
        out[name] = res;
        progress(++done, jobs.length);
      }),
    );
  let done = 0;
  for (const n of [
    'hero',
    'citizen',
    'hiker',
    'road-worker',
    'silver-birch',
    'lombardy-poplar',
    'hazel-shrub',
    'delivery-van',
    'hatchback',
    'park-bench',
  ])
    add(n, loader.loadAsync(src + n + '.glb'));
  for (const n of ['red_brick_03', 'concrete_wall_004', 'asphalt_02', 'concrete_pavement', 'asphalt_04']) {
    for (const key of n === 'asphalt_04' ? ['rough'] : ['diff', 'nor_gl']) {
      const f = n + '_' + key;
      add(
        f,
        tl.loadAsync(src + f + '.jpg').then((t) => {
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          if (key === 'diff') t.colorSpace = T.SRGBColorSpace;
          return t;
        }),
      );
    }
  }
  add('sky', new RGBELoader().loadAsync(src + 'the_sky_is_on_fire.hdr'));
  add('type', document.fonts.load('700 36px Oswald', 'Челябинск Vape'));
  await Promise.all(jobs);
  ktx.dispose();
  return out;
}
// Листы текстур собираются один раз. В разных квартирах видны шторы, растения и люстры.
export function rooms() {
  const rand = seeded(133);
  return texture(1024, 1024, (c) => {
    for (let i = 0; i < 16; i++) {
      c.save();
      c.translate((i % 4) * 256, (i >> 2) * 256);
      const dark = i < 8;
      const box = (x, y, w, h, col) => {
        c.fillStyle = col;
        c.fillRect(x, y, w, h);
      };
      const base = dark
        ? ['#253349', '#172231', '#24374c', '#343949', '#3a4e5e', '#334258', '#2b3341', '#132334'][i]
        : ['#fed296', '#fca157', '#ffe0ab', '#ffe4c5', '#f79962', '#ffce83', '#9ccee1', '#d5ecff'][i - 8];
      const bg = c.createLinearGradient(0, 0, 90, 256);
      bg.addColorStop(0, dark ? '#050d18' : '#775954');
      bg.addColorStop(0.33, base);
      bg.addColorStop(1, dark ? '#080f17' : '#d08a50');
      box(0, 0, 256, 256, bg);
      box(0, 10, 256, 24, '#17132133');
      box(14, 32, 214, 3, '#20182738');
      if (i % 3 !== 1) {
        const l = 70 + rand() * 120;
        box(l, 0, 2, 63, '#181c24ae');
        c.fillStyle = dark ? '#121929' : '#fffad9';
        c.shadowColor = '#ffe6bc';
        c.shadowBlur = dark ? 0 : 30;
        c.beginPath();
        c.ellipse(l, 62, 18, 8, 0, Math.PI, 2 * Math.PI);
        c.fill();
        c.shadowBlur = 0;
      }
      box(i % 2 ? 175 : 8, 120, 67, 140, '#2a233070');
      box(4, 218, 250, 42, '#120d1b73');
      if (i % 5 === 1) for (let y = 10; y < 160; y += 9) box(0, y, 256, 5, '#080d1769');
      for (const side of [0, 1]) {
        let w = rand() ** 2 * 80 + 14;
        for (let n = 0; n < w; n += 4)
          box(side ? 252 - n : n, 0, 4, 256, rand() > 0.5 ? '#0c09185f' : '#17203292');
      }
      if (i % 3 === 0) {
        box(145, 207, 32, 30, '#211625');
        c.fillStyle = '#192329';
        for (let j = 0; j < 14; j++) {
          c.beginPath();
          c.ellipse(158 + rand() * 34 - 17, 187 + rand() * 20, 4, 29, rand() * 3, 0, 7);
          c.fill();
        }
      }
      box(0, 0, 256, 10, '#101722');
      box(0, 246, 256, 12, '#161c29');
      box(0, 0, 9, 256, '#17202a');
      box(247, 0, 10, 256, '#17202a');
      box(98, 0, 9, 256, '#17212b');
      box(98, 0, 3, 256, '#667180');
      if (i % 2) box(108, 69, 145, 7, '#121b27');
      c.restore();
    }
  });
}
export function shopGlass() {
  const r = seeded(813);
  return texture(1024, 384, (c) => {
    const rect = (x, y, w, h, col) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    const g = c.createLinearGradient(0, 0, 0, 384);
    g.addColorStop(0, '#846d66');
    g.addColorStop(0.4, '#ffdea7');
    g.addColorStop(1, '#503733');
    rect(0, 0, 1024, 384, g);
    for (let x = 45; x < 1024; x += 190) {
      rect(x, 0, 3, 52, '#1f2229');
      rect(x - 25, 46, 54, 10, '#141316');
      rect(x - 23, 56, 50, 5, '#fff7b2');
      rect(x - 16, 118, 171, 231, '#372e2c');
      for (let y = 170; y <= 348; y += 58) {
        rect(x - 16, y, 171, 5, '#c59865');
        rect(x - 16, y + 5, 171, 2, '#ffdfa1');
        for (let q = x - 11; q < x + 142; q += 11) {
          const h = 12 + r() * 24;
          rect(q, y - h, 8, h, ['#987263', '#cfa475', '#d3c3b4', '#4d676c', '#795444'][Math.floor(r() * 5)]);
        }
      }
    }
    rect(0, 316, 1024, 80, '#211b25');
    rect(20, 274, 350, 55, '#482b24');
    for (let x = 0; x < 1024; x += 71) rect(x, 0, 10, 384, '#9cc7dd10');
    const shade = c.createLinearGradient(0, 0, 1024, 384);
    shade.addColorStop(0, '#131d33ad');
    shade.addColorStop(0.5, '#12182c18');
    shade.addColorStop(1, '#1720315a');
    rect(0, 0, 1024, 384, shade);
  });
}
export function signMap(label, color) {
  return texture(768, 96, (c, w, h) => {
    c.fillStyle = '#090e18';
    c.fillRect(0, 0, w, h);
    c.font = '700 63px Oswald, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = color;
    c.shadowColor = color;
    c.shadowBlur = 14;
    c.fillText(label.toUpperCase(), w / 2, 43, 630);
    c.shadowBlur = 0;
    c.fillStyle = '#ffffffbf';
    c.fillText(label.toUpperCase(), w / 2, 43, 630);
    for (const x of [22, 717]) {
      c.fillStyle = color;
      c.fillRect(x, 42, 29, 5);
    }
  });
}
export function towerMap() {
  const r = seeded(17);
  return texture(512, 1024, (c) => {
    c.fillStyle = '#192339';
    c.fillRect(0, 0, 512, 1024);
    for (let y = 15; y < 1024; y += 40)
      for (let x = 8; x < 512; x += 32) {
        c.fillStyle = r() < 0.17 ? (r() > 0.25 ? '#dca072' : '#92b9e7') : '#0c1628';
        c.fillRect(x, y, 18, 21);
        c.fillStyle = '#1f2c46';
        c.fillRect(x + 8, y, 2, 21);
      }
  });
}
