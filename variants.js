import * as T from 'three';
import { RoundedBoxGeometry } from '../vendor/addons.js';
const photos = new Map();
export function variant(id, detail) {
  const group = new T.Group(),
    parts = {};
  group.scale.setScalar(0.001);
  for (const k of ['base', 'cartridge', 'coil', 'dripTip']) group.add((parts[k] = new T.Group()));
  const b = parts.base,
    c = parts.cartridge,
    t = parts.dripTip;
  const mat = (color, metalness = 0.37, roughness = 0.28) =>
    new T.MeshStandardMaterial({ color, roughness, metalness });
  const metal = mat(0xb9cddd, 0.76, 0.2),
    dark = mat(0x16171b),
    cap = mat(0x101115, 0.24, 0.15),
    glass = mat(0x8299ac, 0.1, 0.12),
    juiceMat = new T.MeshStandardMaterial({
      color: 0xc68b00,
      emissive: 0x3d2800,
      roughness: 0.25,
      transparent: true,
      opacity: 0.88,
    });
  Object.assign(glass, { transparent: true, opacity: 0.57, depthWrite: false });
  const liquids = [];
  function add(p, m, g, x, y, z) {
    const o = new T.Mesh(g, m);
    p.add(o);
    o.position.set(x, y, z);
    return o;
  }
  function box(p, m, x, y, z, w, h, d, r = 2) {
    return add(p, m, new RoundedBoxGeometry(w, h, d, detail ? 3 : 1, r), x, y, z);
  }
  function cyl(p, m, x, y, r, h) {
    return add(p, m, new T.CylinderGeometry(r, r, h, detail ? 36 : 14), x, y, 0);
  }
  function decal(x, y, z, w, h, left, top, right, bottom, side = false) {
    if (!photos.has(id)) {
      const tex = new T.TextureLoader().load('assets/' + id + '.webp');
      tex.colorSpace = T.SRGBColorSpace;
      photos.set(id, tex);
    }
    const g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv;
    for (let i = 0; i < 4; i++)
      uv.setXY(
        i,
        (left + uv.getX(i) * (right - left)) / (id === 'black' ? 1098 : 1536),
        1 - (bottom - uv.getY(i) * (bottom - top)) / 1536,
      );
    add(b, new T.MeshBasicMaterial({ map: photos.get(id) }), g, x, y, z).rotation.y = side ? Math.PI / 2 : 0;
  }
  function tank(x, y, w, d, h, tip, round = false) {
    const liqH = Math.max(4, h - 8);
    const liq = round
      ? cyl(c, juiceMat, x, y + 2, Math.max(4, w / 2 - 2.5), liqH)
      : box(c, juiceMat, x, y + 2, 0, Math.max(6, w - 5), liqH, Math.max(6, d - 5), 4);
    liq.geometry.translate(0, liqH / 2, 0);
    liquids.push(liq);
    if (round) cyl(c, glass, x, y + h / 2, w / 2, h);
    else box(c, glass, x, y + h / 2, 0, w, h, d, 6);
    cyl(parts.coil, metal, x, y + h * 0.5, 7, h);
    if (round) cyl(c, dark, x, y + h - 3, w / 2 + 0.5, 7);
    else box(c, dark, x, y + h - 3, 0, w, 9, d, 4);
    cyl(t, metal, x, y + h + 2, tip + 2, 4);
    cyl(t, cap, x, y + h + 13, tip, 20);
    cyl(t, dark, x, y + h + 23, tip * 0.68, 1);
  }
  if (id === 'knight') {
    box(b, dark, 0, -6, 0, 81, 148, 42, 7);
    box(b, mat(0x36e7ec), -31, -6, 0, 21, 147, 42.4, 6);
    box(b, cap, -11, -6, 21, 22, 132, 2);
    decal(-11, 34, 22.2, 17, 38, 675, 437, 798, 707);
    decal(19, -40, 21.2, 30, 66, 802, 883, 1018, 1343);
    for (const y of [-54, -44]) box(b, dark, -11, y, 23, 12, 8, 3);
    box(b, dark, -31, 47, 21, 9, 16, 3);
    tank(18, -4, 34, 43, 72, 10);
  } else if (id === 'pasito') {
    box(b, mat(0xf0bdb4), 0, -9, 0, 57, 139, 41, 5);
    box(b, mat(0x9aede2), 0, -69, 0, 57.4, 20, 41.2, 4);
    decal(0, -16, 20.8, 46, 112, 542, 562, 803, 1388);
    box(b, dark, 28, 0, 0, 3, 111, 30);
    decal(29.6, -14, 0, 20, 44, 911, 835, 994, 1141, true);
    box(b, cap, 30, 30, 0, 4, 14, 18);
    tank(0, 60, 57, 41, 25, 10);
  } else if (id === 'brusko' || id === 'ixor') {
    const lime = id === 'brusko',
      w = lime ? 62 : 39;
    box(b, mat(lime ? 0x83ff32 : 0xffbbd6, 0.16), 0, -9, 0, w, 131, 32, 10);
    if (lime) {
      box(c, cap, 0, 65, 0, w, 23, 32, 6);
      box(t, cap, 0, 79, 0, w - 2, 23, 30, 11);
      decal(0, -45, 16.2, 26, 14, 599, 1080, 788, 1193);
    } else {
      const liq = box(c, juiceMat, 0, 57, 0, w - 7, 15, 25, 3);
      liq.geometry.translate(0, 7.5, 0);
      liquids.push(liq);
      box(c, glass, 0, 65, 0, w - 2, 20, 30, 4);
      cyl(parts.coil, metal, 0, 65, 5, 20);
      box(t, cap, 0, 84, 0, 35, 25, 24, 8);
      for (let y = 21; y < 36; y += 3)
        box(b, new T.MeshBasicMaterial({ color: 0xffffff }), 0, y, 16, 2, 1.3, 1);
    }
  } else if (id === 'aegis') {
    const blue = mat(0x55ddec, 0.47);
    box(b, blue, 0, -7, 0, 75, 136, 44, 10);
    box(b, metal, 0, 58, 0, 73, 9, 43, 4);
    box(b, mat(0x81b3ee), -21, -9, 21, 23, 88, 7, 3);
    box(b, cap, 36, -7, 0, 5, 110, 29, 2);
    decal(38.7, -9, 0, 21, 49, 966, 805, 1056, 1166, true);
    decal(10, 12, 22.25, 12, 60, 752, 547, 841, 988);
    for (const y of [-53, 38]) box(b, blue, 39, y, 0, 4, 12, 16, 2);
    for (const y of [-59, 45]) box(b, metal, -14, y, 22, 6, 6, 3, 1.5);
    cyl(c, blue, -13, 72, 19, 21);
    const aegisLiq = cyl(t, juiceMat, -13, 84, 8.5, 13);
    aegisLiq.geometry.translate(0, 6.5, 0);
    liquids.push(aegisLiq);
    cyl(t, glass, -13, 91, 11, 17);
    cyl(parts.coil, metal, -13, 84, 8, 4);
  } else if (id === 'black') {
    box(b, dark, 0, -15, 0, 60, 125, 43, 8);
    for (const y of [-72, 40]) box(b, metal, 0, y, 0, 61, 11, 44, 4);
    box(b, cap, 0, -25, 21, 44, 68, 4);
    decal(0, -25, 23.2, 39, 62, 348, 829, 599, 1235);
    tank(0, 47, 59, 43, 29, 10);
  } else if (id === 'drag') {
    box(b, dark, 0, -11, 0, 46, 138, 48, 9);
    box(b, mat(0x29272b, 0.07, 0.87), 0, -15, -9, 47, 126, 33, 7);
    box(b, cap, 0, -10, 23, 31, 128, 5);
    decal(0, -8, 25.6, 20, 50, 645, 742, 716, 1008);
    cyl(b, metal, 0, 0, 8, 3).rotation.x = Math.PI / 2;
    b.children.at(-1).position.set(0, 35, 26);
    tank(0, 58, 41, 41, 32, 10, true);
  }
  return {
    group,
    update(v) {
      for (const k in parts) parts[k].visible = !!v[k] && (k === 'base' || v.cartridge);
      const level = Math.max(0, Math.min(1, (v.liquid || 0) / 100));
      for (const l of liquids) {
        l.visible = level > 0;
        if (level > 0) l.scale.y = level;
      }
    },
  };
}
