import * as T from 'three';
import { texture } from './art.js';

const canTextures = new Map();
const loader = new T.TextureLoader();

export function energyTexture(code) {
  const key = String(code);
  if (!canTextures.has(key)) {
    const tex = loader.load('assets/energy_wrap/' + key + '.png');
    tex.colorSpace = T.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
    tex.magFilter = T.LinearFilter;
    canTextures.set(key, tex);
  }
  return canTextures.get(key);
}

export function buildEnergyFridge(scene, x, z, rotY = 0, scale = 1) {
  const root = new T.Group();
  root.position.set(x, 0, z);
  root.rotation.y = rotY;
  root.scale.setScalar(scale);

  const black = new T.MeshStandardMaterial({ color: 0x15171b, roughness: 0.42, metalness: 0.35 });
  const canopyMat = new T.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.28, metalness: 0.48 });
  const glowBack = new T.MeshStandardMaterial({
    color: 0xf4f8fa,
    emissive: 0xdff2f8,
    emissiveIntensity: 0.65,
    roughness: 0.6,
  });
  const shelfMat = new T.MeshStandardMaterial({ color: 0xe6ecee, roughness: 0.4 });
  const glassMat = new T.MeshStandardMaterial({
    color: 0xdbf4ff,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const silverMat = new T.MeshStandardMaterial({ color: 0xd8dfe6, metalness: 0.85, roughness: 0.22 });

  const add = (g, m, px, py, pz) => {
    const o = new T.Mesh(g, m);
    o.position.set(px, py, pz);
    root.add(o);
    return o;
  };

  // Outer black body & base
  add(new T.BoxGeometry(2.86, 0.14, 0.82), black, 0, 0.07, 0);
  add(new T.BoxGeometry(2.86, 1.88, 0.12), black, 0, 1.08, -0.35);
  for (const sx of [-1.39, 1.39]) add(new T.BoxGeometry(0.08, 1.88, 0.82), black, sx, 1.08, 0);
  add(new T.BoxGeometry(2.86, 0.12, 0.82), black, 0, 1.98, 0);

  // Curved top canopy (3 sections matching the 3-door commercial fridge)
  for (const cx of [-0.94, 0, 0.94]) {
    const top = add(new T.CylinderGeometry(0.2, 0.2, 0.92, 18, 1, false, 0, Math.PI), canopyMat, cx, 2.16, 0.12);
    top.rotation.z = Math.PI / 2;
    add(new T.BoxGeometry(0.92, 0.28, 0.64), canopyMat, cx, 2.16, -0.14);
  }

  // Header sign on canopy
  const headerTex = texture(768, 128, (c, w, h) => {
    c.fillStyle = '#14171c';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#41ebce';
    c.fillRect(18, 18, 10, h - 36);
    c.fillStyle = '#ffffff';
    c.font = 'bold 34px Oswald,Arial';
    c.textAlign = 'center';
    c.fillText('⚡  ЭНЕРГЕТИКИ   •   E   ВЫБРАТЬ  (101–141)', w / 2 + 8, 76, w - 56);
  });
  add(new T.PlaneGeometry(2.68, 0.24), new T.MeshBasicMaterial({ map: headerTex }), 0, 2.16, 0.33);

  // Glowing interior backing
  add(new T.PlaneGeometry(2.68, 1.8), glowBack, 0, 1.06, -0.28);

  // 3 Doors, 5 shelves, real cropped energy cans inside
  const codes = Object.keys(window.cityPlan.energies || {});
  const canGeo = new T.CylinderGeometry(0.044, 0.044, 0.175, 24, 1, true);
  const capGeo = new T.CylinderGeometry(0.044, 0.044, 0.012, 24);
  let idx = 0;

  for (let door = 0; door < 3; door++) {
    const dx = (door - 1) * 0.92;
    // Door frame pillars & handles
    add(new T.BoxGeometry(0.045, 1.84, 0.04), black, dx - 0.44, 1.06, 0.4);
    add(new T.BoxGeometry(0.045, 1.84, 0.04), black, dx + 0.44, 1.06, 0.4);
    add(new T.BoxGeometry(0.025, 0.34, 0.05), silverMat, dx + 0.38, 1.06, 0.43);
    add(new T.BoxGeometry(0.86, 1.8, 0.02), glassMat, dx, 1.06, 0.39);

    for (let s = 0; s < 5; s++) {
      const sy = 0.22 + s * 0.35;
      add(new T.BoxGeometry(0.84, 0.024, 0.56), shelfMat, dx, sy, 0.02);
      // 4 visible cans per shelf bay across 2 depths
      for (let c = 0; c < 4; c++) {
        const code = codes[idx++ % codes.length];
        const tex = energyTexture(code);
        const mat = new T.MeshStandardMaterial({
          map: tex,
          color: 0xffffff,
          emissive: 0xffffff,
          emissiveMap: tex,
          emissiveIntensity: 0.45,
          roughness: 0.35,
          metalness: 0.05,
        });
        const cx = dx - 0.27 + c * 0.18;
        const can = add(canGeo, mat, cx, sy + 0.11, 0.16);
        can.rotation.y = Math.PI;
        add(capGeo, silverMat, cx, sy + 0.205, 0.16);
        add(capGeo, silverMat, cx, sy + 0.018, 0.16);
      }
    }
  }

  scene.add(root);
  return root;
}
