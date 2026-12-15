import * as T from 'three';
import { device } from './vape.js';
import { energyTexture } from './fridge.js';

const V = T.Vector3;
const palmMat = new T.MeshStandardMaterial({
  color: 0xffffff,
  roughness: 0.65,
  vertexColors: true,
  envMapIntensity: 0.22,
});
const nails = new T.MeshStandardMaterial({
  color: 0xffffff,
  vertexColors: true,
  roughness: 0.39,
  envMapIntensity: 0.32,
});
const seam = new T.MeshStandardMaterial({ color: 0xbd7655, roughness: 0.9 });

// A continuous tapered surface through the joint centres, in millimetres.
function contour(parent, profile, guide, material = palmMat, ribs = 0) {
  const path = new T.CatmullRomCurve3(profile.map(([x, y, z]) => new V(x, y, z)));
  const steps = (profile.length - 1) * 5,
    N = ribs ? 112 : 20;
  const vertices = [],
    colors = [],
    ix = [];
  const base = new T.Color(0xd58d6c),
    tip = new T.Color(0xd17562);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      p = path.getPoint(t),
      axis = path.getTangent(t);
    const across = guide.clone().addScaledVector(axis, -guide.dot(axis)).normalize(),
      normal = axis.clone().cross(across);
    const j = Math.min(Math.floor(i / 5), profile.length - 2),
      k = i / 5 - j;
    const attr = (idx, def = 1) => T.MathUtils.lerp(profile[j][idx] ?? def, profile[j + 1][idx] ?? def, k);
    const a = attr(3),
      b = attr(4),
      tone = attr(5);
    for (let n = 0; n < N; n++) {
      const angle = (2 * Math.PI * n) / N,
        cs = Math.cos(angle),
        sn = Math.sin(angle),
        groove = ribs ? 1 + 0.014 * Math.cos(angle * 40) : 1;
      const v = p
        .clone()
        .addScaledVector(across, a * cs * groove)
        .addScaledVector(normal, b * sn * groove);
      vertices.push(v.x, v.y, v.z);
      const col = base
        .clone()
        .lerp(tip, attr(6, 0))
        .multiplyScalar(tone * (0.93 + 0.07 * sn));
      colors.push(col.r, col.g, col.b);
      if (i) {
        const z = i * N + n,
          q = i * N + ((n + 1) % N);
        ix.push(z - N, q - N, z, z, q - N, q);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  const obj = new T.Mesh(geo, material);
  parent.add(obj);
  return obj;
}
function grip(hand, w, d, fabric, cuff) {
  const group = new T.Group();
  hand.add(group);
  group.scale.setScalar(0.001);
  // Fit each curved nail plate directly to the outer surface of its fingertip.
  function nail(x, y, z, wide, long, rot) {
    const finger = group.children[group.children.length - 1];
    const surface = new T.Mesh(finger.geometry, palmMat);
    const ray = new T.Raycaster(),
      down = new V(0, 0, -1),
      vert = [],
      tri = [],
      colors = [];
    const N = 12,
      M = 18;
    const c = new T.Color(0xe4a18c),
      edge = new T.Color(0xf8d9bd);
    for (let i = 0; i <= M; i++) {
      const v = (2 * i) / M - 1;
      for (let j = 0; j <= N; j++) {
        const u = (2 * j) / N - 1,
          dx = wide * 0.5 * u * (1 - 0.18 * v * v - 0.07 * v ** 6);
        const dy = long * 0.5 * v * (1 - (0.175 - 0.09 * v) * u * u);
        const xx = x + dx * Math.cos(rot) - dy * Math.sin(rot),
          yy = y + dx * Math.sin(rot) + dy * Math.cos(rot);
        ray.set(new V(xx, yy, 90), down);
        const point = ray.intersectObject(surface, false)[0]?.point;
        vert.push(xx, yy, (point?.z ?? z) + 0.18 + 0.48 * (1 - u * u) * (1 - v * v));
        const col = c.clone().lerp(edge, i === M ? 0.95 : i === M - 1 ? 0.52 : i < 3 ? 0.18 : 0.04);
        col.multiplyScalar(0.88 + 0.12 * (1 - u * u));
        colors.push(col.r, col.g, col.b);
        const m = i * (N + 1) + j;
        if (i && j) tri.push(m - N - 2, m - N - 1, m, m - N - 2, m, m - 1);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(vert, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    group.add(new T.Mesh(geo, nails));
  }
  const side = w + 17;
  contour(
    group,
    [
      [side, -7, -4, 1, 1],
      [side, 17, -9, 0.1, 0.1],
      [side, 12, -7, 15, 17],
      [side, 2, -3, 19, 21],
      [side, -22, 0, 19, 23],
      [side + 5, -39, 6, 20, 25],
      [side + 12, -52, 12, 22, 25],
      [side + 23, -63, 21, 24, 24],
      [side + 48, -83, 37, 29, 25],
      [side + 64, -98, 50, 24, 22],
    ].slice(1),
    new V(0, 0, 1),
  );
  // The thumb pad and the wrist meet beneath the cuff.
  contour(
    group,
    [
      [side + 20, -56, 10, 7, 7, 0.77],
      [side + 10, -44, 11, 17, 16, 0.91],
      [side + 5, -26, 17, 20, 17],
      [w + 11, -12, d + 9, 17, 14.4],
      [w + 1, -1, d + 12, 13, 12.6, 0.93],
      [w - 3, 3, d + 12, 12, 11.8, 0.85, 0.25],
      [w - 6, 9, d + 12, 11.7, 11.6, 1, 0.29],
      [w - 10, 15, d + 11, 11.3, 10.8, 1, 0.33],
      [w - 13, 20, d + 10, 9.3, 9.4, 0.98, 0.45],
      [w - 14.5, 23, d + 10, 6, 6, 0.94, 0.54],
      [w - 15, 24.4, d + 10, 0.16, 0.18, 0.91, 0.62],
    ],
    new V(0, 0, 1),
  );
  nail(w - 10.35, 14.05, d + 21.05, 13.1, 13.6, 0.53);
  for (let i = 0; i < 4; i++) {
    const rad = [10.4, 10.7, 9.8, 8.5][i],
      y = [7, -12.6, -31.85, -49.3][i],
      xx = -w + [11, 14, 12, 8][i];
    const edge = -w - 6.1 + i * 0.7;
    contour(
      group,
      [
        [side + 10, y + i * 2, -9, 4, 5, 0.67],
        [w + 10, y + 3, -d - 4, rad, rad * 1.14, 0.91],
        [w * 0.2, y + 2, -d - rad + 1, rad, rad, 0.94],
        [edge + 8, y + 1, -d - rad + 2, rad, rad, 0.98, 0.08],
        [edge, y, -d - 2, rad, rad, 1, 0.21],
        [edge - 2, y - 1, 2, rad * 0.96, rad * 0.91, 0.95],
        [edge, y - 1, d - 1, rad * 1.01, rad * 0.93, 1, 0.21],
        [edge + 3, y - 1, d + 4, rad * 0.91, rad * 0.86, 0.87, 0.15],
        [xx - 7, y - 0.7, d + rad - 1.6, rad * 0.91, rad * 0.88, 0.99, 0.3],
        [xx, y, d + rad - 1.4, rad * 0.83, rad * 0.85, 1, 0.34],
        [xx + 4, y + 0.6, d + rad - 2, rad * 0.56, rad * 0.66, 0.89, 0.45],
        [xx + 6.6, y + 1, d + rad - 2, 0.07, 0.07, 0.84, 0.54],
      ],
      new V(0, 1, 0),
    );
    nail(xx - 2, y - 0.46, d + rad * 1.73 - 1.51, rad * 1.14, rad * 1.16, -1.47);
  }
  // Anatomical creases over the thumb joint.
  for (let i = 0; i < 2; i++) {
    const pts = [
      [-6, 0, -1.7],
      [-2, -0.55, 0],
      [2, -0.2, 0],
      [5.3, -1, -1.3],
    ].map(([x, y, z]) => new V(w - 3 + x, 3.8 + x * 0.52 + y - i * 1.52, d + 23.65 + z));
    group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 8, 0.166, 5, false), seam));
  }
  const axis = new V(0, 0, 1);
  contour(
    group,
    [
      [side + 21, -63, 20, 19, 19],
      [side + 24, -66, 22, 31, 31],
      [side + 28, -69, 25, 32, 31],
      [side + 43, -82, 35, 34, 32],
      [side + 48, -86, 38, 33, 32],
    ],
    axis,
    cuff,
    40,
  );
  contour(
    group,
    [
      [side + 36, -75, 29, 27, 26],
      [side + 46, -84, 36, 39, 39],
      [side + 54, -90, 42, 45, 43],
      [side + 65, -99, 48, 42, 41],
      [side + 74, -107, 55, 48, 48],
      [side + 97, -123, 69, 52, 54],
      [side + 156, -161, 112, 62, 59],
      [side + 199, -202, 146, 62, 60],
    ],
    axis,
    fabric,
  );
  return group;
}

function makeCoffeeCup() {
  const cup = new T.Group();
  const paper = new T.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.72 });
  const sleeve = new T.MeshStandardMaterial({ color: 0x116b31, roughness: 0.78 });
  const band = new T.MeshStandardMaterial({ color: 0xf57c00, roughness: 0.65 });
  const lid = new T.MeshStandardMaterial({ color: 0x16181c, roughness: 0.35, metalness: 0.1 });
  const body = new T.Mesh(new T.CylinderGeometry(0.036, 0.027, 0.108, 28), paper);
  const wrap = new T.Mesh(new T.CylinderGeometry(0.0345, 0.03, 0.052, 28), sleeve);
  const accent = new T.Mesh(new T.CylinderGeometry(0.0348, 0.0332, 0.014, 28), band);
  accent.position.y = 0.012;
  const cap = new T.Mesh(new T.CylinderGeometry(0.0385, 0.0385, 0.012, 28), lid);
  cap.position.y = 0.056;
  const rim = new T.Mesh(new T.CylinderGeometry(0.034, 0.037, 0.008, 28), lid);
  rim.position.y = 0.065;
  cup.add(body, wrap, accent, cap, rim);
  cup.position.set(0, 0.015, 0);
  return cup;
}

function makeEnergyCan() {
  const can = new T.Group();
  const alu = new T.MeshStandardMaterial({ color: 0xdbe2e9, metalness: 0.88, roughness: 0.2 });
  const darkTab = new T.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.7, roughness: 0.3 });
  const labelMat = new T.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.28,
    roughness: 0.35,
    metalness: 0.08,
  });
  const body = new T.Mesh(new T.CylinderGeometry(0.0325, 0.0325, 0.142, 32, 1, true), labelMat);
  body.rotation.y = Math.PI + 0.35;
  const topCone = new T.Mesh(new T.CylinderGeometry(0.0265, 0.0325, 0.012, 32), alu);
  topCone.position.y = 0.077;
  const topLip = new T.Mesh(new T.TorusGeometry(0.0265, 0.002, 10, 32), alu);
  topLip.rotation.x = Math.PI / 2;
  topLip.position.y = 0.083;
  const lid = new T.Mesh(new T.CylinderGeometry(0.026, 0.026, 0.004, 32), alu);
  lid.position.y = 0.081;
  const tab = new T.Mesh(new T.BoxGeometry(0.012, 0.002, 0.022), darkTab);
  tab.position.set(0, 0.084, 0.004);
  const botCone = new T.Mesh(new T.CylinderGeometry(0.0325, 0.027, 0.009, 32), alu);
  botCone.position.y = -0.075;
  can.add(body, topCone, topLip, lid, tab, botCone);
  can.position.set(0, 0.01, 0);
  return { can, labelMat };
}

export function firstPerson(renderer, environment) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(60, 1, 0.008, 2);
  scene.environment = environment;
  const hand = new T.Group(),
    vape = device(true),
    coffeeCup = makeCoffeeCup(),
    energyCan = makeEnergyCan();
  scene.add(hand);
  hand.add(vape.root, coffeeCup, energyCan.can);
  const lamp = new T.DirectionalLight(0xffefd9, 1.76),
    rim = new T.DirectionalLight(0xa6c9ff, 1.26);
  lamp.position.set(-1, 3, 2);
  rim.position.set(2, 1, -1);
  scene.add(lamp, rim, new T.HemisphereLight(0xdbeaff, 0x956968, 1.14));
  const fabric = new T.MeshStandardMaterial({ roughness: 0.91 }),
    cuff = fabric.clone();
  const grips = new Map();
  let progress = 0,
    inspect = 0,
    lastEnergyCode = '';
  return function draw(state, down, dt, time, speed, look, closeUp = false, heldMode = 'vape', energyCode = '') {
    if (heldMode === 'none') return;
    const isCoffee = heldMode === 'coffee';
    const isEnergy = heldMode === 'energy' && !!energyCode;
    if (!isCoffee && !isEnergy && !state.model) return;
    const shape = isCoffee || isEnergy
      ? [32.5, 32.5]
      : {
          ixor: [19.5, 16],
          knight: [40.5, 21],
          aegis: [37.5, 22],
          drag: [23, 24],
          black: [30, 21.5],
          pasito: [28.5, 20.5],
          brusko: [31, 16],
        }[state.model] || [32, 24];
    const id = shape.join('/');
    if (!grips.has(id)) grips.set(id, grip(hand, ...shape, fabric, cuff));
    for (const [k, obj] of grips) obj.visible = k === id;
    fabric.color.set(window.cityPlan.outfits[look?.top || 0][1]);
    cuff.color.copy(fabric.color).multiplyScalar(0.51);
    vape.root.visible = !isCoffee && !isEnergy;
    coffeeCup.visible = isCoffee;
    energyCan.can.visible = isEnergy;
    if (isEnergy && energyCode !== lastEnergyCode) {
      lastEnergyCode = energyCode;
      const tex = energyTexture(energyCode);
      energyCan.labelMat.map = tex;
      energyCan.labelMat.emissiveMap = tex;
      energyCan.labelMat.needsUpdate = true;
    }
    if (!isCoffee && !isEnergy) vape.sync(state);
    progress = T.MathUtils.damp(progress, down ? 1 : 0, down ? 10 : 8, dt);
    inspect = T.MathUtils.damp(inspect, closeUp && !down ? 1 : 0, 11, dt);
    const k = progress,
      j = inspect,
      side = Math.min(1, camera.aspect),
      sway = Math.sin(time * 0.008) * speed * 0.007;
    if (isCoffee || isEnergy) {
      hand.position.set(
        (0.205 - 0.195 * k - 0.154 * j) * side + sway,
        -0.141 + 0.068 * k + 0.129 * j + Math.sin(time * 0.002) * 0.002,
        -0.464 + 0.255 * k + 0.154 * j,
      );
      hand.rotation.set(0.12 + 1.18 * k - 0.21 * j, -0.35 + 0.3 * k + 0.1 * j, 0.08 + 0.22 * k + 0.04 * j);
    } else {
      hand.position.set(
        (0.205 - 0.183 * k - 0.154 * j) * side + sway,
        -0.141 + 0.002 * k + 0.129 * j + Math.sin(time * 0.002) * 0.002,
        -0.464 + 0.256 * k + 0.154 * j,
      );
      hand.rotation.set(0.16 + 0.96 * k - 0.21 * j, -0.38 + 0.25 * k + 0.1 * j, 0.11 + 0.045 * k + 0.04 * j);
    }
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(scene, camera);
    renderer.autoClear = clear;
  };
}
