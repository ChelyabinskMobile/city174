import * as T from 'three';
import { texture, seeded } from './art.js';
import { RoundedBoxGeometry } from '../vendor/addons.js';
import { buildEnergyFridge } from './fridge.js';

function makeTileFloor(repeatX, repeatY) {
  const diff = texture(1024, 1024, (c, w, h) => {
    const rng = seeded(404);
    c.fillStyle = '#bfb4a2';
    c.fillRect(0, 0, w, h);
    const cols = 4,
      rows = 4,
      tw = w / cols,
      th = h / rows,
      gap = 6;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const shade = Math.floor((rng() - 0.5) * 14);
        const r = 224 + shade,
          g = 213 + shade,
          b = 194 + shade;
        const px = x * tw + gap / 2,
          py = y * th + gap / 2,
          pw = tw - gap,
          ph = th - gap;
        const grad = c.createLinearGradient(px, py, px + pw, py + ph);
        grad.addColorStop(0, `rgb(${r + 5},${g + 5},${b + 4})`);
        grad.addColorStop(1, `rgb(${r - 6},${g - 6},${b - 6})`);
        c.fillStyle = grad;
        c.fillRect(px, py, pw, ph);
        for (let k = 0; k < 28; k++) {
          c.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(130,115,95,0.05)';
          c.fillRect(px + rng() * pw, py + rng() * ph, 6 + rng() * 30, 2 + rng() * 14);
        }
      }
    }
  });
  diff.wrapS = diff.wrapT = T.RepeatWrapping;
  diff.repeat.set(repeatX, repeatY);
  return diff;
}

function makeStripes(fg, bg) {
  const tex = texture(256, 256, (c, w, h) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = fg;
    for (let i = -h; i < w + h; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i + 16, 0);
      c.lineTo(i + 16 - h, h);
      c.lineTo(i - h, h);
      c.closePath();
      c.fill();
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makeShelfProducts(seedVal, accentHex) {
  return texture(1024, 512, (c, w, h) => {
    const rng = seeded(seedVal);
    c.fillStyle = '#1b2026';
    c.fillRect(0, 0, w, h);
    const shelves = 4,
      sh = h / shelves;
    const palettes = [
      ['#6a3d9a', '#8e54c9', '#f6e7ff'], // Milka purple
      ['#d62828', '#f77f00', '#fff3e0'], // Red snacks
      ['#1b6ca8', '#3da5d9', '#e8f7ff'], // Dairy / water
      ['#2a9d4f', '#52b788', '#e9fced'], // Tea / green packs
      ['#e9b44c', '#f4d35e', '#fffbea'], // Cereal / biscuits
      ['#8b5a2b', '#c68b59', '#fdf0e0'], // Coffee / choco
    ];
    for (let s = 0; s < shelves; s++) {
      const y0 = s * sh;
      // Dark interior shadow
      const bgGrad = c.createLinearGradient(0, y0, 0, y0 + sh);
      bgGrad.addColorStop(0, '#101419');
      bgGrad.addColorStop(1, '#262d36');
      c.fillStyle = bgGrad;
      c.fillRect(0, y0, w, sh);

      let x = 10;
      while (x < w - 26) {
        const pal = palettes[Math.floor(rng() * palettes.length)];
        const pw = 24 + Math.floor(rng() * 34);
        const ph = sh * (0.56 + rng() * 0.24);
        const py = y0 + sh - 24 - ph;
        const count = 1 + Math.floor(rng() * 3);
        for (let k = 0; k < count && x < w - 20; k++) {
          // Product body with gradient shading
          const g = c.createLinearGradient(x, py, x + pw, py);
          g.addColorStop(0, pal[0]);
          g.addColorStop(0.5, pal[1]);
          g.addColorStop(1, pal[0]);
          c.fillStyle = g;
          c.fillRect(x, py, pw, ph);
          // Label stripe
          c.fillStyle = pal[2];
          c.fillRect(x + 3, py + ph * 0.2, pw - 6, ph * 0.28);
          c.fillStyle = 'rgba(0,0,0,0.22)';
          c.fillRect(x + 5, py + ph * 0.56, pw - 10, 4);
          // Highlight edge
          c.fillStyle = 'rgba(255,255,255,0.18)';
          c.fillRect(x, py, 2, ph);
          x += pw + 4;
        }
        x += 6;
      }
      // Shelf rail + price tags
      c.fillStyle = '#d9dee3';
      c.fillRect(0, y0 + sh - 22, w, 22);
      c.fillStyle = accentHex;
      c.fillRect(0, y0 + sh - 18, w, 4);
      for (let tx = 14; tx < w - 30; tx += 52 + Math.floor(rng() * 30)) {
        c.fillStyle = rng() > 0.45 ? '#ffd60a' : '#ffffff';
        c.fillRect(tx, y0 + sh - 17, 36, 14);
        c.fillStyle = '#111';
        c.font = 'bold 10px Arial';
        c.fillText(Math.floor(49 + rng() * 190) + '₽', tx + 4, y0 + sh - 6);
      }
    }
  });
}

function makeFridgeDisplay() {
  return texture(512, 1024, (c, w, h) => {
    c.fillStyle = '#e9f2ed';
    c.fillRect(0, 0, w, h);
    const rng = seeded(777);
    // Top combo banner
    c.fillStyle = '#6ec838';
    c.fillRect(16, 14, w - 32, 62);
    c.fillStyle = '#ffffff';
    c.font = 'bold 26px Oswald,Arial';
    c.textAlign = 'center';
    c.fillText('КОМБО ЭКОНОМБО  199₽  249₽', w / 2, 54);
    const rows = 5,
      startY = 92,
      rh = (h - startY - 20) / rows;
    const drinkColors = ['#ff9f1c', '#e71d36', '#2ec4b6', '#8ac926', '#1982c4', '#ffca3a'];
    for (let r = 0; r < rows; r++) {
      const y = startY + r * rh;
      c.fillStyle = '#d7e3dc';
      c.fillRect(12, y + 6, w - 24, rh - 30);
      let x = 22;
      while (x < w - 42) {
        const bw = 24 + Math.floor(rng() * 18);
        const bh = rh * (r < 2 ? 0.68 : 0.46);
        const by = y + rh - 26 - bh;
        const col = drinkColors[Math.floor(rng() * drinkColors.length)];
        c.fillStyle = col;
        c.fillRect(x, by, bw, bh);
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.fillRect(x + 3, by + 3, 4, bh - 6);
        c.fillStyle = '#ffffff';
        c.fillRect(x + 2, by + bh * 0.35, bw - 4, bh * 0.25);
        x += bw + 7;
      }
      // Shelf rail + price tags
      c.fillStyle = '#f5f8f6';
      c.fillRect(10, y + rh - 24, w - 20, 18);
      for (let tx = 24; tx < w - 48; tx += 58) {
        c.fillStyle = tx % 116 === 24 ? '#ffd60a' : '#ffffff';
        c.fillRect(tx, y + rh - 22, 34, 14);
        c.fillStyle = '#111';
        c.font = 'bold 10px Arial';
        c.textAlign = 'left';
        c.fillText(Math.floor(79 + rng() * 140) + '₽', tx + 3, y + rh - 11);
      }
    }
  });
}

function makeCoffeeCounterTexture(bgHex) {
  return texture(1024, 384, (c, w, h) => {
    c.fillStyle = bgHex;
    c.fillRect(0, 0, w, h);
    // Trash slot box left
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.fillRect(210, 22, 120, 90);
    c.strokeStyle = 'rgba(255,255,255,0.6)';
    c.lineWidth = 3;
    c.strokeRect(210, 22, 120, 90);
    // Main КОФЕ text
    c.fillStyle = '#ffffff';
    c.font = 'bold 118px Oswald,Arial';
    c.fillText('КОФЕ', 240, 245);
    c.fillStyle = '#ffffff';
    c.fillRect(245, 265, 130, 28);
    c.fillStyle = bgHex;
    c.font = 'bold 18px Arial';
    c.fillText('100% арабика', 253, 285);
    // Cup dispenser holes
    for (const cx of [530, 615]) {
      c.fillStyle = '#1e2420';
      c.beginPath();
      c.arc(cx, 78, 28, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ff6d00';
      c.beginPath();
      c.arc(cx, 78, 17, 0, Math.PI * 2);
      c.fill();
    }
    // Menu pills
    const items = ['АМЕРИКАНО', 'ЭСПРЕССО', 'КАПУЧИНО', 'ЛАТТЕ', 'ФЛЭТ УАЙТ'];
    items.forEach((name, i) => {
      const py = 152 + i * 38;
      c.strokeStyle = 'rgba(255,255,255,0.85)';
      c.lineWidth = 2.5;
      c.strokeRect(560, py, 178, 28);
      c.fillStyle = '#ffffff';
      c.font = 'bold 16px Arial';
      c.fillText(name, 572, py + 20);
    });
    // Orange 49.99 circle
    c.fillStyle = '#f57c00';
    c.beginPath();
    c.arc(855, 195, 76, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.font = 'bold 20px Arial';
    c.fillText('от', 804, 172);
    c.font = 'bold 64px Oswald,Arial';
    c.fillText('49', 808, 224);
    c.font = 'bold 28px Oswald,Arial';
    c.fillText('99', 876, 196);
  });
}

function makeNeonCupSign() {
  return texture(512, 512, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    // Soft glow backdrop
    const g = c.createRadialGradient(256, 260, 20, 256, 260, 220);
    g.addColorStop(0, 'rgba(255, 110, 40, 0.42)');
    g.addColorStop(1, 'rgba(255, 110, 40, 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    // Orange neon cup outline
    c.strokeStyle = '#ff9e6d';
    c.shadowColor = '#ff5722';
    c.shadowBlur = 24;
    c.lineWidth = 10;
    c.beginPath();
    c.moveTo(125, 150);
    c.lineTo(355, 150);
    c.lineTo(325, 390);
    c.quadraticCurveTo(240, 425, 155, 390);
    c.closePath();
    c.stroke();
    // Handle
    c.beginPath();
    c.arc(360, 260, 52, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    // Green neon leaf
    c.strokeStyle = '#7dffb3';
    c.shadowColor = '#00e676';
    c.beginPath();
    c.moveTo(270, 145);
    c.quadraticCurveTo(320, 55, 420, 95);
    c.quadraticCurveTo(360, 165, 270, 145);
    c.stroke();
  });
}

function makeBakeryDisplay() {
  return texture(512, 512, (c, w, h) => {
    c.fillStyle = '#3b2b20';
    c.fillRect(0, 0, w, h);
    const rng = seeded(909);
    for (let r = 0; r < 3; r++) {
      const y = 30 + r * 158;
      c.fillStyle = '#5c4230';
      c.fillRect(18, y, w - 36, 128);
      c.fillStyle = 'rgba(255,215,140,0.18)';
      c.fillRect(18, y, w - 36, 30);
      for (let x = 36; x < w - 70; x += 68) {
        c.fillStyle = rng() > 0.5 ? '#d98a36' : '#c67322';
        c.beginPath();
        c.ellipse(x + 24, y + 86, 26, 17, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f2b866';
        c.fillRect(x + 12, y + 76, 24, 4);
      }
    }
  });
}

function makeCoffeeMachineScreen() {
  return texture(256, 256, (c, w, h) => {
    c.fillStyle = '#0e1612';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#18864b';
    c.fillRect(10, 10, w - 20, 42);
    c.fillStyle = '#fff';
    c.font = 'bold 20px Arial';
    c.textAlign = 'center';
    c.fillText('ВЫБЕРИТЕ НАПИТОК', w / 2, 38);
    const cols = ['#d97706', '#92400e', '#b45309', '#78350f', '#0f766e', '#15803d'];
    for (let i = 0; i < 6; i++) {
      const x = 18 + (i % 2) * 114,
        y = 66 + Math.floor(i / 2) * 58;
      c.fillStyle = '#1d2b24';
      c.fillRect(x, y, 104, 48);
      c.fillStyle = cols[i];
      c.fillRect(x + 8, y + 10, 22, 28);
      c.fillStyle = '#e5e7eb';
      c.fillRect(x + 38, y + 16, 56, 6);
      c.fillStyle = '#9ca3af';
      c.fillRect(x + 38, y + 28, 40, 5);
    }
  });
}

function makeWireGridTexture() {
  return texture(256, 256, (c, w, h) => {
    c.fillStyle = '#202624';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#19753c';
    c.lineWidth = 4;
    for (let i = 0; i <= w; i += 32) {
      c.beginPath();
      c.moveTo(i, 0);
      c.lineTo(i, h);
      c.stroke();
      c.beginPath();
      c.moveTo(0, i);
      c.lineTo(w, i);
      c.stroke();
    }
  });
}

function makePromoPoster(title, price, bgHex) {
  return texture(256, 320, (c, w, h) => {
    c.fillStyle = bgHex;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,0.12)';
    c.fillRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#ffffff';
    c.font = 'bold 34px Oswald,Arial';
    c.textAlign = 'center';
    c.fillText(title, w / 2, 76);
    c.fillStyle = '#ffd60a';
    c.beginPath();
    c.arc(w / 2, 182, 62, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#111';
    c.font = 'bold 46px Oswald,Arial';
    c.fillText(price, w / 2, 198);
    c.fillStyle = '#fff';
    c.font = 'bold 18px Arial';
    c.fillText('КОФЕ + ВЫПЕЧКА', w / 2, 282);
  });
}

function makeKioskScreen() {
  return texture(256, 384, (c, w, h) => {
    c.fillStyle = '#15201b';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#198754';
    c.fillRect(14, 14, w - 28, 64);
    c.fillStyle = '#fff';
    c.font = 'bold 22px Arial';
    c.textAlign = 'center';
    c.fillText('КАССА', w / 2, 54);
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 2; col++) {
        c.fillStyle = '#25352d';
        c.fillRect(20 + col * 112, 96 + r * 72, 102, 58);
        c.fillStyle = '#6fe39e';
        c.fillRect(28 + col * 112, 106 + r * 72, 34, 24);
      }
    c.fillStyle = '#0d9f4f';
    c.fillRect(20, 320, w - 40, 44);
    c.fillStyle = '#fff';
    c.font = 'bold 20px Arial';
    c.fillText('ОПЛАТИТЬ', w / 2, 349);
  });
}

export function buildBigGrocery(scene, { box: b, round: r, text, mesh, finish }, name, assets) {
  const isMagnit = name === 'Магнит';
  const brandHex = isMagnit ? 0xd72638 : 0x0f8a43;
  const brandStr = isMagnit ? '#d72638' : '#0f8a43';
  const ink = 0x1a1e24,
    white = 0xeff2f4,
    metal = 0x8e99a4;

  // Lighting: rich warm-cool supermarket mix
  const sun = new T.DirectionalLight(0xfff4e0, 1.35);
  sun.position.set(-4, 8, 2);
  scene.add(sun, new T.HemisphereLight(0xf6f9ff, 0x7a7267, 1.45));
  for (const lz of [-10, -4, 2]) {
    const pt = new T.PointLight(0xfff2dc, 6.5, 16);
    pt.position.set(0, 3.8, lz);
    scene.add(pt);
  }

  // Floor: realistic porcelain tile texture (21.6m x 18m, z from -13.5 to +4.5)
  const floorTex = makeTileFloor(11, 9);
  const floorMat = new T.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.28,
    metalness: 0.08,
  });
  const floorMesh = new T.Mesh(new T.PlaneGeometry(21.6, 18), floorMat);
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.set(0, 0, -4.5);
  scene.add(floorMesh);

  // Walls with real concrete PBR texture from assets if present
  const wallMat = new T.MeshStandardMaterial({
    color: 0x4b5158,
    map: assets?.concrete_wall_004_diff || null,
    normalMap: assets?.concrete_wall_004_nor_gl || null,
    roughness: 0.85,
  });
  if (assets?.concrete_wall_004_diff) {
    assets.concrete_wall_004_diff.repeat.set(4, 2);
  }
  // Back wall (z = -13.5), Front wall (z = 4.5), Left/Right walls (x = +-10.8)
  mesh(new T.BoxGeometry(21.8, 4.4, 0.2), wallMat, 0, 2.2, -13.55);
  mesh(new T.BoxGeometry(21.8, 4.4, 0.2), wallMat, 0, 2.2, 4.55);
  mesh(new T.BoxGeometry(0.2, 4.4, 18.2), wallMat, -10.85, 2.2, -4.5);
  mesh(new T.BoxGeometry(0.2, 4.4, 18.2), wallMat, 10.85, 2.2, -4.5);

  // Exposed dark industrial ceiling + metallic HVAC ducts + LED panels + pendant lamps
  b(0x282c32, 0, 4.35, -4.5, 21.8, 0.14, 18.2);
  const ductMat = new T.MeshStandardMaterial({ color: 0x9aa4ae, metalness: 0.72, roughness: 0.34 });
  for (const dx of [-5.5, 0, 5.5]) {
    const duct = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 17.5, 18), ductMat);
    duct.rotation.x = Math.PI / 2;
    duct.position.set(dx, 3.92, -4.5);
    scene.add(duct);
  }
  const crossDuct = new T.Mesh(new T.CylinderGeometry(0.26, 0.26, 20.8, 18), ductMat);
  crossDuct.rotation.z = Math.PI / 2;
  crossDuct.position.set(0, 3.95, -9.8);
  scene.add(crossDuct);

  // Linear ceiling LED panels
  const ledMat = new T.MeshBasicMaterial({ color: 0xffffff });
  for (const lx of [-7.5, -3.5, 0, 3.5, 7.5]) {
    for (const lz of [-9.5, -4.5, 0.5]) {
      mesh(new T.BoxGeometry(0.32, 0.05, 2.6), ledMat, lx, 4.24, lz);
    }
  }

  // Exit Door at front (z = 4.44)
  b(ink, 0, 1.3, 4.42, 2.4, 2.6, 0.14);
  b(0x90a4ae, 0, 1.26, 4.34, 2.18, 2.46, 0.04);
  text('X    ВЫХОД', 0, 2.86, 4.41, 2.3, 0.42, '#124638', '#ffffff', Math.PI);

  // Diagonal Green/White Striped Vinyl Panels (photo #2 signature look)
  const stripeMat = new T.MeshStandardMaterial({
    map: makeStripes(isMagnit ? '#d72638' : '#168b44', '#eef3ef'),
    roughness: 0.5,
  });
  mesh(new T.PlaneGeometry(5.6, 3.4), stripeMat, -7.8, 1.7, -13.42);
  mesh(new T.PlaneGeometry(5.4, 3.4), stripeMat, 1.5, 1.7, -13.42);

  // 1. BAKERY ZONE («ХЛЕБ») at back-left (x = -8.2, z = -12.6)
  text('ХЛЕБ  •  ВЫПЕЧКА', -8.2, 3.2, -13.38, 4.2, 0.62, brandStr, '#ffffff');
  const bakeryTex = makeBakeryDisplay();
  b(ink, -8.2, 1.12, -12.85, 4.2, 2.24, 0.9);
  mesh(new T.PlaneGeometry(3.9, 1.85), new T.MeshBasicMaterial({ map: bakeryTex }), -8.2, 1.18, -12.38);

  // 2. COFFEE CORNER («КОФЕ от 49.99») at back-center-left (x = -2.8, z = -12.0)
  const coffeeTex = makeCoffeeCounterTexture(brandStr);
  b(brandHex, -2.8, 0.52, -12.0, 5.2, 1.04, 0.95);
  b(0xd8cfc4, -2.8, 1.07, -12.0, 5.3, 0.06, 1.04);
  mesh(new T.PlaneGeometry(5.15, 1.0), new T.MeshBasicMaterial({ map: coffeeTex }), -2.8, 0.52, -11.51);

  // Bar counter + 2 red/white barstools on left of coffee counter
  b(0xd8cfc4, -5.9, 0.98, -12.1, 1.5, 0.06, 0.7);
  for (const sx of [-6.25, -5.55]) {
    b(0xd32f2f, sx, 0.36, -11.55, 0.06, 0.72, 0.06);
    b(0xf5f5f5, sx, 0.74, -11.55, 0.38, 0.08, 0.36);
  }
  // Green wire grid wall + promo posters behind coffee counter
  const wireTex = makeWireGridTexture();
  wireTex.repeat.set(4, 2);
  wireTex.wrapS = wireTex.wrapT = T.RepeatWrapping;
  mesh(new T.PlaneGeometry(5.6, 2.3), new T.MeshStandardMaterial({ map: wireTex, roughness: 0.7 }), -2.9, 2.25, -13.38);
  mesh(
    new T.PlaneGeometry(0.65, 0.82),
    new T.MeshBasicMaterial({ map: makePromoPoster('КОМБО', '69₽', '#1b7a3d') }),
    -5.0,
    2.1,
    -13.34,
  );
  mesh(
    new T.PlaneGeometry(0.65, 0.82),
    new T.MeshBasicMaterial({ map: makePromoPoster('КОФЕ', '49₽', '#d97706') }),
    -4.25,
    2.1,
    -13.34,
  );

  // Coffee machine, microwave, syrup rack, and pick-up coffee cup spot
  b(0xf0f2f4, -4.45, 1.27, -12.1, 0.55, 0.34, 0.4); // microwave
  b(0x16181c, -3.2, 1.46, -12.1, 0.72, 0.72, 0.52); // coffee machine body
  mesh(new T.BoxGeometry(0.68, 0.04, 0.32), new T.MeshStandardMaterial({ color: 0xc5cdd4, metalness: 0.8, roughness: 0.25 }), -3.2, 1.13, -11.95); // chrome drip tray
  mesh(new T.CylinderGeometry(0.11, 0.11, 0.22, 16), new T.MeshStandardMaterial({ color: 0x2f1e14, roughness: 0.4, transparent: true, opacity: 0.75 }), -3.35, 1.92, -12.15); // bean hopper 1
  mesh(new T.CylinderGeometry(0.11, 0.11, 0.22, 16), new T.MeshStandardMaterial({ color: 0x2f1e14, roughness: 0.4, transparent: true, opacity: 0.75 }), -3.05, 1.92, -12.15); // bean hopper 2
  mesh(new T.PlaneGeometry(0.36, 0.34), new T.MeshBasicMaterial({ map: makeCoffeeMachineScreen() }), -3.2, 1.56, -11.83); // coffee touchscreen

  // Syrup bottles with white pumps
  for (const [si, scol] of [
    [0, 0x8d491c],
    [1, 0xd97706],
    [2, 0xf59e0b],
  ]) {
    mesh(new T.CylinderGeometry(0.04, 0.04, 0.22, 12), new T.MeshStandardMaterial({ color: scol, roughness: 0.25 }), -2.52 + si * 0.11, 1.21, -12.18);
    b(0xffffff, -2.52 + si * 0.11, 1.35, -12.18, 0.02, 0.06, 0.02);
  }
  b(ink, -2.05, 1.24, -12.1, 0.42, 0.28, 0.42); // cup/lid caddy

  // Pick-up Coffee Cup on the coffee machine drip tray (shown when bought at checkout)
  const coffeePickup = new T.Group();
  coffeePickup.position.set(-3.2, 1.23, -11.72);
  const cupBody = new T.Mesh(
    new T.CylinderGeometry(0.055, 0.042, 0.15, 20),
    new T.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.7 }),
  );
  const cupSleeve = new T.Mesh(
    new T.CylinderGeometry(0.053, 0.046, 0.075, 20),
    new T.MeshStandardMaterial({ color: 0x116b31, roughness: 0.75 }),
  );
  cupSleeve.position.set(0, -0.005, 0);
  const cupLid = new T.Mesh(
    new T.CylinderGeometry(0.058, 0.058, 0.02, 20),
    new T.MeshStandardMaterial({ color: 0x16181c, roughness: 0.3 }),
  );
  cupLid.position.set(0, 0.08, 0);
  const cupRing = new T.Mesh(
    new T.RingGeometry(0.075, 0.1, 24),
    new T.MeshBasicMaterial({ color: 0x41ebce, side: T.DoubleSide }),
  );
  cupRing.rotation.x = -Math.PI / 2;
  cupRing.position.set(0, -0.072, 0);
  coffeePickup.add(cupBody, cupSleeve, cupLid, cupRing);
  coffeePickup.visible = false;
  scene.add(coffeePickup);
  scene.userData.coffeeCup = coffeePickup;

  // Warm spotlight over coffee corner
  const coffeeLight = new T.PointLight(0xffd6a5, 5.5, 9);
  coffeeLight.position.set(-3.2, 3.2, -11.4);
  scene.add(coffeeLight);

  // Self-checkout Kiosk (КСО) mounted on coffee counter
  b(white, -1.25, 1.58, -11.95, 0.52, 0.86, 0.16);
  mesh(new T.PlaneGeometry(0.44, 0.68), new T.MeshBasicMaterial({ map: makeKioskScreen() }), -1.25, 1.62, -11.86);

  // Glowing Neon Coffee Cup Sign behind counter
  const neonCup = new T.Mesh(
    new T.PlaneGeometry(2.1, 2.1),
    new T.MeshBasicMaterial({ map: makeNeonCupSign(), transparent: true }),
  );
  neonCup.position.set(-2.9, 2.75, -13.32);
  scene.add(neonCup);

  // Two Red/Orange Bell Pendant Lamps over Coffee Bar
  const redLamp = new T.MeshStandardMaterial({ color: 0xff3d00, emissive: 0xd50000, emissiveIntensity: 0.7 });
  for (const lx of [-5.9, -5.1]) {
    b(ink, lx, 3.25, -11.8, 0.02, 1.6, 0.02);
    mesh(new T.CylinderGeometry(0.08, 0.16, 0.26, 16), redLamp, lx, 2.38, -11.8);
  }

  // 3. DOUBLE-DOOR GLASS FRIDGE (photo #2 right side) at x = 1.6, z = -12.4
  const fridgeTex = makeFridgeDisplay();
  b(brandHex, 1.6, 1.25, -12.5, 2.8, 2.5, 0.9);
  mesh(new T.PlaneGeometry(2.55, 2.25), new T.MeshBasicMaterial({ map: fridgeTex }), 1.6, 1.24, -12.04);
  const fridgeGlass = new T.MeshStandardMaterial({
    color: 0xdff7ff,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  mesh(new T.BoxGeometry(2.6, 2.28, 0.03), fridgeGlass, 1.6, 1.24, -11.98);
  b(brandHex, 1.6, 1.24, -11.96, 0.06, 2.28, 0.04); // center door divider

  // 4. MAIN CHECKOUT («E КАССА») at back-right (x = 6.2, z = -11.8)
  text(name.toUpperCase(), 6.2, 3.35, -13.38, 6.2, 0.85, brandStr, '#ffffff');
  b(ink, 6.2, 0.54, -11.8, 3.6, 1.08, 1.1);
  b(metal, 5.4, 1.09, -11.8, 1.7, 0.03, 0.55); // conveyor belt
  b(ink, 7.2, 1.38, -11.8, 0.45, 0.42, 0.08); // POS monitor
  text('E     КАССА', 6.2, 0.56, -11.23, 2.8, 0.48, brandStr, '#ffffff');

  // 5. REALISTIC SUPERMARKET GONDOLA AISLES + WALL SHELVES
  const shelfMatA = new T.MeshStandardMaterial({ map: makeShelfProducts(101, '#ffd60a'), roughness: 0.45 });
  const shelfMatB = new T.MeshStandardMaterial({ map: makeShelfProducts(202, '#ff6d00'), roughness: 0.45 });
  const shelfMatC = new T.MeshStandardMaterial({ map: makeShelfProducts(303, '#00b4d8'), roughness: 0.45 });
  const gondolaMat = new T.MeshStandardMaterial({ color: 0x262a30, metalness: 0.35, roughness: 0.6 });
  const promoMat = new T.MeshStandardMaterial({ color: 0xffb300, roughness: 0.35 });
  const greenLamp = new T.MeshStandardMaterial({ color: 0x52c41a, emissive: 0x237804, emissiveIntensity: 0.55 });

  function buildAisle(x, z, len, mat1, mat2) {
    // Core gondola body
    mesh(new T.BoxGeometry(0.95, 1.95, len), gondolaMat, x, 0.98, z);
    // Textured product fronts on both left & right sides
    mesh(new T.PlaneGeometry(len - 0.1, 1.85), mat1, x - 0.485, 0.98, z).rotation.y = -Math.PI / 2;
    mesh(new T.PlaneGeometry(len - 0.1, 1.85), mat2, x + 0.485, 0.98, z).rotation.y = Math.PI / 2;
    // Yellow/orange promo endcaps facing entrance (+Z) and back (-Z)
    for (const dir of [-1, 1]) {
      const ez = z + dir * (len / 2 + 0.12);
      mesh(new T.BoxGeometry(1.06, 2.02, 0.24), promoMat, x, 1.01, ez);
      text('СКИДКА', x, 1.72, ez + dir * 0.13, 0.92, 0.3, '#e65100', '#ffffff', dir > 0 ? 0 : Math.PI);
      mesh(new T.PlaneGeometry(0.94, 1.35), mat1, x, 0.78, ez + dir * 0.125).rotation.y = dir > 0 ? 0 : Math.PI;
    }
  }

  // 4 long central aisles
  buildAisle(-5.8, -3.5, 8.0, shelfMatA, shelfMatB);
  buildAisle(-2.1, -3.5, 8.0, shelfMatC, shelfMatA);
  buildAisle(2.1, -3.5, 8.0, shelfMatB, shelfMatC);
  buildAisle(5.8, -3.5, 8.0, shelfMatA, shelfMatC);

  // Side-wall full-height textured shelves + 3-door black energy drink fridge on front-right
  mesh(new T.BoxGeometry(0.9, 2.2, 15.2), gondolaMat, -10.2, 1.1, -4.5);
  mesh(new T.PlaneGeometry(15.0, 2.05), shelfMatB, -9.74, 1.1, -4.5).rotation.y = Math.PI / 2;
  mesh(new T.BoxGeometry(0.9, 2.2, 11.0), gondolaMat, 10.2, 1.1, -6.5);
  mesh(new T.PlaneGeometry(10.8, 2.05), shelfMatC, 9.74, 1.1, -6.5).rotation.y = -Math.PI / 2;
  buildEnergyFridge(scene, 9.75, 1.65, -Math.PI / 2, 1);

  // Hanging round orange "СКИДКА" & green bell pendant lamps down the aisles (photo #3)
  const orangeSign = new T.MeshStandardMaterial({ color: 0xf57c00, roughness: 0.4 });
  for (const az of [-6.8, -1.2]) {
    for (const ax of [-3.95, 0, 3.95]) {
      b(ink, ax, 3.6, az, 0.02, 1.4, 0.02);
      const disc = mesh(new T.CylinderGeometry(0.46, 0.46, 0.05, 24), orangeSign, ax, 2.95, az);
      disc.rotation.x = Math.PI / 2;
      text('СКИДКА', ax, 2.95, az + 0.03, 0.74, 0.24, '#f57c00', '#ffffff');
      text('СКИДКА', ax, 2.95, az - 0.03, 0.74, 0.24, '#f57c00', '#ffffff', Math.PI);
    }
  }
  for (const lz of [-8.2, -5.2, -2.2, 0.8]) {
    for (const lx of [-7.8, 0, 7.8]) {
      b(ink, lx, 3.5, lz, 0.02, 1.4, 0.02);
      mesh(new T.CylinderGeometry(0.09, 0.19, 0.28, 16), greenLamp, lx, 2.82, lz);
    }
  }

  finish();
  return scene;
}
