import * as T from 'three';
import { texture, seeded } from './art.js';

function makeOakFloor(rx, ry) {
  const tex = texture(1024, 1024, (c, w, h) => {
    const rng = seeded(2026);
    c.fillStyle = '#c8b295';
    c.fillRect(0, 0, w, h);
    const rows = 8,
      cols = 4,
      ph = h / rows,
      pw = w / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (pw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * pw + offset,
          y = r * ph;
        const delta = Math.floor((rng() - 0.5) * 18);
        const R = 204 + delta,
          G = 180 + delta,
          B = 148 + delta;
        c.fillStyle = `rgb(${R},${G},${B})`;
        c.fillRect(x + 2, y + 2, pw - 4, ph - 4);
        for (let g = 0; g < 18; g++) {
          c.fillStyle = rng() > 0.5 ? 'rgba(130,98,66,0.12)' : 'rgba(255,244,225,0.1)';
          c.fillRect(x + 4, y + 4 + rng() * (ph - 8), pw - 8, 1 + rng() * 2.5);
        }
        c.strokeStyle = 'rgba(105,82,58,0.35)';
        c.lineWidth = 2;
        c.strokeRect(x + 1, y + 1, pw - 2, ph - 2);
      }
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function makeMarbleTex(baseHex, veinHex, seedNum, tileGrid = false) {
  const tex = texture(512, 512, (c, w, h) => {
    const rng = seeded(seedNum);
    c.fillStyle = baseHex;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) {
      c.strokeStyle = veinHex;
      c.globalAlpha = 0.14 + rng() * 0.16;
      c.lineWidth = 1 + rng() * 4;
      c.beginPath();
      let x = rng() * w,
        y = rng() * h;
      c.moveTo(x, y);
      for (let s = 0; s < 6; s++) {
        x += (rng() - 0.35) * 140;
        y += (rng() - 0.35) * 140;
        c.lineTo(x, y);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    if (tileGrid) {
      c.strokeStyle = 'rgba(0,0,0,0.22)';
      c.lineWidth = 3;
      for (let p = 0; p <= w; p += 128) {
        c.beginPath();
        c.moveTo(p, 0);
        c.lineTo(p, h);
        c.stroke();
        c.beginPath();
        c.moveTo(0, p);
        c.lineTo(w, p);
        c.stroke();
      }
    }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  return tex;
}

function makeCurtainTex() {
  return texture(512, 512, (c, w, h) => {
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#eef4fa');
    grad.addColorStop(0.5, '#f7f9fc');
    grad.addColorStop(1, '#e4dfd7');
    c.fillStyle = grad;
    c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 24) {
      const g = c.createLinearGradient(x, 0, x + 24, 0);
      g.addColorStop(0, 'rgba(180,174,165,0.25)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(180,174,165,0.22)');
      c.fillStyle = g;
      c.fillRect(x, 0, 24, h);
    }
  });
}

function makeMarblePainting() {
  return texture(512, 384, (c, w, h) => {
    c.fillStyle = '#e7dfd3';
    c.fillRect(0, 0, w, h);
    const cols = ['#2f6b70', '#589396', '#9cc4c0', '#c7a477', '#ede4d5', '#1d494f'];
    for (let i = 0; i < 28; i++) {
      c.strokeStyle = cols[i % cols.length];
      c.lineWidth = 10 + (i % 5) * 6;
      c.beginPath();
      c.moveTo(-40 + i * 22, h + 20);
      c.bezierCurveTo(w * 0.3, h * 0.6, w * 0.65, h * 0.35, w + 40, -20 + i * 16);
      c.stroke();
    }
  });
}

function makeMailboxTex() {
  return texture(512, 320, (c, w, h) => {
    c.fillStyle = '#1f2328';
    c.fillRect(0, 0, w, h);
    const cols = 4,
      rows = 6,
      cw = (w - 20) / cols,
      ch = (h - 20) / rows;
    let num = 1;
    for (let x = 0; x < cols; x++) {
      for (let y = 0; y < rows; y++) {
        const px = 10 + x * cw + 3,
          py = 10 + y * ch + 3;
        c.fillStyle = '#2d333b';
        c.fillRect(px, py, cw - 6, ch - 6);
        c.fillStyle = '#14171a';
        c.fillRect(px + 8, py + 7, cw - 36, 4);
        c.fillStyle = '#c9d1d9';
        c.font = 'bold 14px Arial';
        c.fillText(String(num++), px + cw - 24, py + 24);
      }
    }
  });
}

export function buildModernHome(scene, { box: b, round: r, text, mesh, finish }) {
  const ink = 0x1c2129,
    walnut = 0x6f4e37,
    cream = 0xf4eee6,
    beige = 0xdfd3c3,
    brass = 0xc8a464,
    teal = 0x3b868b;

  // Bright cozy apartment daylight + warm chandelier light
  const sun = new T.DirectionalLight(0xfff6ea, 1.45);
  sun.position.set(0, 4.5, -3);
  scene.add(sun, new T.HemisphereLight(0xfffaf3, 0xa89b8d, 1.5));
  const centerGlow = new T.PointLight(0xfff2dc, 6.5, 14);
  centerGlow.position.set(0, 2.75, 0);
  scene.add(centerGlow);

  // Light oak laminate floor
  const oakTex = makeOakFloor(4, 3.5);
  const floor = new T.Mesh(
    new T.PlaneGeometry(11.5, 9.3),
    new T.MeshStandardMaterial({ map: oakTex, roughness: 0.42, metalness: 0.05 }),
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // Cozy warm walls + recessed tray ceiling with cove LED lighting
  for (const q of [-1, 1]) {
    b(beige, 0, 1.75, q * 4.58, 11.5, 3.5, 0.14);
    b(0xe7ddd0, q * 5.61, 1.75, 0, 0.14, 3.5, 9.2);
    b(cream, q * 5.48, 0.07, 0, 0.06, 0.14, 9.1);
  }
  b(0xfaf7f2, 0, 3.55, 0, 11.5, 0.12, 9.3);
  // Tray ceiling perimeter soffit + warm cove LED glow
  const coveLed = new T.MeshBasicMaterial({ color: 0xfff5e4 });
  for (const q of [-1, 1]) {
    b(0xf2ece3, q * 4.85, 3.38, 0, 1.5, 0.28, 9.1);
    b(0xf2ece3, 0, 3.38, q * 3.9, 8.2, 0.28, 1.3);
    mesh(new T.BoxGeometry(0.04, 0.04, 6.6), coveLed, q * 4.08, 3.32, 0);
    mesh(new T.BoxGeometry(8.16, 0.04, 0.04), coveLed, 0, 3.32, q * 3.24);
  }

  // Modern 6-globe Brass Chandelier in the center of the ceiling
  const brassMat = new T.MeshStandardMaterial({ color: brass, metalness: 0.85, roughness: 0.22 });
  const globeMat = new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 0.9, roughness: 0.2 });
  mesh(new T.CylinderGeometry(0.025, 0.025, 0.55, 12), brassMat, 0, 3.2, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const arm = mesh(new T.CylinderGeometry(0.014, 0.014, 0.72, 10), brassMat, Math.cos(a) * 0.34, 2.94, Math.sin(a) * 0.34);
    arm.rotation.z = Math.PI / 2;
    arm.rotation.y = -a;
    mesh(new T.SphereGeometry(0.11, 16, 12), globeMat, Math.cos(a) * 0.68, 2.98, Math.sin(a) * 0.68);
  }

  // Exit door at front (z = 4.44) & Modern Elevator at right (x = 5.24, z = 0)
  b(ink, 0, 1.24, 4.44, 2.12, 2.48, 0.12);
  b(0xb8c0c8, 0, 1.21, 4.365, 1.96, 2.38, 0.04);
  text('X    ВЫХОД', 0, 2.77, 4.43, 2.1, 0.38, '#124638', '#ffffff', Math.PI);

  b(ink, 5.39, 1.26, 0, 0.26, 2.56, 2.19);
  b(0xc5cdd4, 5.24, 1.22, 0, 0.06, 2.43, 2.02);
  b(ink, 5.2, 1.21, 0, 0.04, 2.42, 0.03);
  text('L    ЛИФТ    /    20', 5.24, 2.79, 0, 2.19, 0.36, '#26323d', '#fff4d6', -Math.PI / 2);

  // Back wall: Huge daylight window with sheer white curtains & beige side drapes
  mesh(new T.PlaneGeometry(5.6, 2.6), new T.MeshBasicMaterial({ color: 0xdff0ff }), 0.2, 1.95, -4.46);
  const curtainMat = new T.MeshStandardMaterial({ map: makeCurtainTex(), roughness: 0.85, transparent: true, opacity: 0.92 });
  mesh(new T.PlaneGeometry(5.8, 3.25), curtainMat, 0.2, 1.65, -4.38);
  for (const cx of [-2.85, 3.25]) b(0xbcae9c, cx, 1.65, -4.32, 0.72, 3.3, 0.14);

  // Left Wall: Modern Walnut & Cream TV Unit + Wall-Mounted TV + Floating Cabinets
  b(walnut, -5.3, 1.55, 1.65, 0.36, 3.1, 3.5);
  b(cream, -4.92, 0.35, 1.65, 0.72, 0.7, 3.45);
  b(walnut, -4.92, 0.73, 1.65, 0.76, 0.06, 3.48);
  b(ink, -5.08, 1.72, 1.65, 0.08, 1.15, 2.05); // Large Flat-Screen TV
  b(0x162432, -5.03, 1.72, 1.65, 0.02, 1.05, 1.95);
  b(cream, -5.02, 2.65, 0.4, 0.45, 0.7, 1.1);

  // Back-Left PC Workstation Desk (-1.6, -3.65) keeping exact PC bounds for "E Сыграть с другом за ПК"
  b(cream, -1.6, 0.76, -3.65, 4.9, 0.08, 1.05);
  for (const x of [-3.85, 0.65]) b(walnut, x, 0.38, -3.65, 0.09, 0.76, 0.98);
  for (const x of [-2.84, -0.36]) {
    b(ink, x, 1.06, -3.85, 0.06, 0.5, 0.07);
    r(ink, x, 1.32, -3.82, 1.24, 0.7, 0.07, 0.03);
    text('×    74    ○', x, 1.32, -3.78, 1.17, 0.63, '#142334', '#79ffe8');
    b(cream, x, 0.82, -3.36, 0.68, 0.04, 0.22); // white keyboard
    b(ink, x + 0.49, 0.82, -3.35, 0.1, 0.04, 0.15);
    b(cream, x + 0.88, 1.11, -3.72, 0.32, 0.58, 0.46); // white/teal PC case
    r(teal, x, 0.48, -2.72, 0.62, 0.09, 0.58, 0.04); // Teal velvet chair (photo #3)
    b(walnut, x, 0.24, -2.72, 0.06, 0.46, 0.06);
    r(teal, x, 0.86, -2.44, 0.64, 0.82, 0.1, 0.045);
  }

  // Right Side: Luxury Beige Modern Sofa + Pillows + Wall Molding + Marble Painting + Brass Globe Lamps + Plant
  // Sofa 1 (front-right z=2.1) & Lounge Daybed (back-right z=-2.14) matching world.js blocks
  for (const z of [-2.14, 2.1]) {
    b(0xd8cbbd, 3.85, 0.26, z, 1.65, 0.52, 3.45);
    r(0xe8dfd3, 3.78, 0.58, z, 1.55, 0.2, 3.35, 0.08);
    r(0xd4c7b8, 4.55, 0.78, z, 0.32, 0.68, 3.45, 0.12); // backrest
    for (const pz of [-0.9, 0, 0.9]) {
      r(pz === 0 ? teal : pz > 0 ? 0xf7f3ed : 0x8f6b4e, 4.2, 0.82, z + pz, 0.22, 0.42, 0.48, 0.06);
    }
    r(0xf2ebe1, 3.55, 0.69, z + 0.65, 1.15, 0.08, 1.25, 0.03); // folded throw blanket
  }
  // Abstract Turquoise & Gold Marble Painting above sofa (z = 2.1, right wall)
  b(brass, 5.5, 2.02, 2.1, 0.05, 1.45, 2.25);
  mesh(new T.PlaneGeometry(2.15, 1.35), new T.MeshBasicMaterial({ map: makeMarblePainting() }), 5.47, 2.02, 2.1).rotation.y = -Math.PI / 2;
  // Two Brass & White Globe Floor/Wall Lamps (photo #3 right side)
  for (const lz of [-0.65, 3.65]) {
    mesh(new T.CylinderGeometry(0.02, 0.02, 1.75, 10), brassMat, 4.9, 0.88, lz);
    mesh(new T.SphereGeometry(0.14, 14, 12), globeMat, 4.9, 1.82, lz);
  }
  // Potted Indoor Green Plant
  mesh(new T.CylinderGeometry(0.22, 0.16, 0.38, 14), new T.MeshStandardMaterial({ color: 0xd9d2c7, roughness: 0.7 }), 2.8, 0.19, 3.5);
  mesh(new T.SphereGeometry(0.32, 12, 10), new T.MeshStandardMaterial({ color: 0x3f6e42, roughness: 0.8 }), 2.8, 0.62, 3.5);

  finish();
  return scene;
}

export function buildModernLobby(scene, { box: b, round: r, text, mesh, finish }, floor) {
  const ink = 0x181c22,
    charcoal = 0x242830,
    white = 0xf2f0ec,
    oak = 0x9b724b;

  const sun = new T.DirectionalLight(0xfff1dc, 1.3);
  sun.position.set(-2, 4, 2);
  scene.add(sun, new T.HemisphereLight(0xfef9f2, 0x7c7065, 1.35));
  const lobbyPt = new T.PointLight(0xffebd1, 5.5, 14);
  lobbyPt.position.set(0, 3.1, 0);
  scene.add(lobbyPt);

  // White Marble Floor + Sleek Black Marble Runner Stripes (photo #2)
  const whiteMarble = makeMarbleTex('#f3f1ed', '#c7c2ba', 101, true);
  whiteMarble.repeat.set(4, 3.5);
  const floorMesh = new T.Mesh(
    new T.PlaneGeometry(11.5, 9.3),
    new T.MeshStandardMaterial({ map: whiteMarble, roughness: 0.18, metalness: 0.08 }),
  );
  floorMesh.rotation.x = -Math.PI / 2;
  scene.add(floorMesh);
  for (const sx of [-1.45, 1.45]) {
    b(0x1b1e23, sx, 0.004, 0, 0.34, 0.008, 9.2);
  }

  // Warm Taupe/Brown Marble Porcelain Tile Walls + White Marble Pillars (photo #2)
  const taupeMarble = makeMarbleTex('#8d725b', '#634c3a', 202, true);
  taupeMarble.repeat.set(3.5, 1.5);
  const taupeMat = new T.MeshStandardMaterial({ map: taupeMarble, roughness: 0.32, metalness: 0.06 });
  const pillarMat = new T.MeshStandardMaterial({ map: whiteMarble, roughness: 0.25 });

  mesh(new T.BoxGeometry(11.5, 3.5, 0.14), taupeMat, 0, 1.75, -4.58);
  mesh(new T.BoxGeometry(11.5, 3.5, 0.14), taupeMat, 0, 1.75, 4.58);
  for (const q of [-1, 1]) {
    mesh(new T.BoxGeometry(0.14, 3.5, 9.2), taupeMat, q * 5.61, 1.75, 0);
    // White marble pilasters flanking the hall
    mesh(new T.BoxGeometry(0.45, 3.5, 0.65), pillarMat, q * 2.95, 1.75, 2.2);
  }
  // Dark architectural round column near back-right (photo #2)
  mesh(new T.CylinderGeometry(0.24, 0.24, 3.5, 20), new T.MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.35, metalness: 0.3 }), 2.2, 1.75, -2.9);

  // Dark Recessed Wood-Slat Ceiling with Continuous Linear LED Strips (photo #2)
  b(0x15181c, 0, 3.54, 0, 11.5, 0.12, 9.3);
  const ledStripMat = new T.MeshBasicMaterial({ color: 0xfff4df });
  for (let i = -8; i <= 8; i++) {
    b(oak, i * 0.42, 3.39, 0, 0.14, 0.12, 9.1);
    if (i % 3 === 0) mesh(new T.BoxGeometry(0.05, 0.03, 9.0), ledStripMat, i * 0.42 + 0.21, 3.44, 0);
  }

  // Glass Entrance / Exit Door + Green Emergency Exit Sign
  b(ink, 0, 1.24, 4.44, 2.12, 2.48, 0.12);
  b(0xb9ced8, 0, 1.21, 4.365, 1.96, 2.38, 0.04);
  text('X    ВЫХОД', 0, 2.77, 4.43, 2.1, 0.38, '#124638', '#ffffff', Math.PI);
  text('🏃 ВЫХОД', -2.95, 1.85, 1.85, 0.48, 0.22, '#0e8544', '#ffffff', Math.PI);

  // Brushed Steel Elevator on Right (x = 5.24, z = 0)
  b(ink, 5.39, 1.26, 0, 0.26, 2.56, 2.19);
  b(0xc5cdd4, 5.24, 1.22, 0, 0.06, 2.43, 2.02);
  b(ink, 5.2, 1.21, 0, 0.04, 2.42, 0.03);
  text('L    ЛИФТ    /    ' + floor, 5.24, 2.79, 0, 2.19, 0.36, '#1f262e', '#ffe4b5', -Math.PI / 2);

  if (floor === 1) {
    // Mailboxes bank (1..48), glowing wall sconce, radiator, and glass stairwell window (photo #2)
    text('ЖК    СЕВЕРНЫЙ    •    ПРИВЕТ!', 0, 2.92, -4.42, 6.1, 0.62, '#2d241c', '#fff3e0');
    text('20   ↑   НАША КВАРТИРА  (L — ЛИФТ)', 0, 2.1, -4.42, 5.4, 0.42, '#1f242b', '#7affdf');
    // Glass window/door on back marble wall
    b(white, 0, 1.25, -4.46, 1.5, 1.6, 0.08);
    b(0xc6e2f0, 0, 1.25, -4.43, 1.32, 1.44, 0.04);
    // Warm glowing wall sconce
    mesh(new T.CylinderGeometry(0.18, 0.18, 0.05, 16), ledStripMat, 1.55, 2.1, -4.45).rotation.x = Math.PI / 2;
    // Black Mailbox bank + white radiator on left wall (x = -5.3, z = 1.0) matching world.js block [-4.8, 1, 1.2, 3.6]
    b(charcoal, -5.25, 1.58, 1.0, 0.35, 1.15, 2.6);
    mesh(new T.PlaneGeometry(2.5, 1.1), new T.MeshBasicMaterial({ map: makeMailboxTex() }), -5.06, 1.58, 1.0).rotation.y = Math.PI / 2;
    b(white, -5.25, 0.48, 1.0, 0.25, 0.62, 1.5); // radiator
    // Concierge / reception desk at (-2, -2.7) matching world.js block
    b(taupeMat ? 0x6c523c : oak, -2, 0.54, -2.7, 4.7, 1.08, 1.1);
    b(white, -2, 1.09, -2.7, 4.76, 0.08, 1.2);
    // Lounge bench at (4, 0) matching world.js block
    r(0x282d35, 4, 0.44, 0, 1.65, 0.84, 3.6, 0.2);
  } else {
    text('ЖК  СЕВЕРНЫЙ   •   ' + floor + ' ЭТАЖ', 0, 2.95, -4.42, 5.4, 0.52, '#231e19', '#fff2dc');
    for (const q of [-1, 1]) {
      const x = q * 2.15;
      b(ink, x, 1.21, -4.38, 1.54, 2.42, 0.18);
      b(oak, x, 1.15, -4.25, 1.38, 2.3, 0.12);
      b(0xc5cdd4, x + 0.47, 1.07, -4.13, 0.21, 0.046, 0.09);
      text(String(floor * 10 + (q < 0 ? 1 : 2)), x, 1.67, -4.17, 0.52, 0.22, '#1f2329', '#ffe8b8');
      mesh(new T.BoxGeometry(0.68, 0.06, 0.16), ledStripMat, x, 2.58, -4.18);
    }
    r(0x282d35, -4.86, 0.41, 0, 1.1, 0.79, 3.77, 0.16);
    text('20   ↑   НАША КВАРТИРА', 0, 1.6, -4.34, 2.3, 0.36, '#1c222a', '#8affdf');
  }

  finish();
  return scene;
}
