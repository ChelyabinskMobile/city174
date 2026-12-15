import { variant } from './variants.js';
import * as T from 'three';
import { RoundedBoxGeometry } from '../vendor/addons.js';
import { texture, seeded } from './art.js';

export function device(detailed = false) {
  const root = new T.Group(),
    parts = {};
  for (const n of ['base', 'cartridge', 'coil', 'dripTip']) {
    parts[n] = new T.Group();
    root.add(parts[n]);
  }
  const { base, cartridge, coil, dripTip } = parts;
  const finish = (color, metalness, roughness) => new T.MeshStandardMaterial({ color, metalness, roughness });
  const shell = finish(0x303948, 0.77, 0.27),
    silver = finish(0xbbcfdb, 0.9, 0.18),
    black = finish(0x0b121a, 0.32, 0.28);
  const strip = new T.MeshBasicMaterial({ color: 0x50edff }),
    copper = finish(0xdf9a5c, 0.73, 0.32);
  function mesh(parent, g, m, x, y, z) {
    const child = new T.Mesh(g, m);
    child.position.set(x, y, z);
    parent.add(child);
    return child;
  }
  function rounded(parent, m, x, y, z, w, h, d, r) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, detailed ? 3 : 1, r), m, x, y, z);
  }
  function tube(parent, m, h, y, r, x = 0) {
    return mesh(parent, new T.CylinderGeometry(r, r, h, detailed ? 36 : 14), m, x, y, 0);
  }
  rounded(base, shell, 0, -0.013, 0, 0.065, 0.132, 0.047, 0.011);
  rounded(base, black, 0, -0.015, 0.021, 0.044, 0.114, 0.008, 0.004);
  rounded(base, silver, 0, 0.048, 0, 0.066, 0.013, 0.048, 0.005);
  rounded(base, strip, 0, -0.061, 0, 0.0658, 0.0028, 0.048, 0.0012);
  for (const x of [-1, 1]) rounded(base, strip, 0.031 * x, -0.018, 0.011, 0.003, 0.075, 0.005, 0.001);
  rounded(base, strip, 0, -0.008, -0.023, 0.024, 0.004, 0.002, 0.001);
  rounded(base, black, 0, 0.026, 0.025, 0.023, 0.011, 0.005, 0.002);
  rounded(base, strip, 0, 0.026, 0.028, 0.012, 0.002, 0.001, 0.0004);
  if (detailed) {
    const lcd = texture(128, 192, (c) => {
      c.fillStyle = '#061423';
      c.fillRect(0, 0, 128, 192);
      c.textAlign = 'center';
      c.fillStyle = '#a7faff';
      c.font = '700 36px Oswald';
      c.fillText('IXOR', 64, 58);
      c.fillRect(22, 76, 84, 3);
      c.font = '700 38px Oswald';
      c.fillText('74', 64, 128);
      c.fillRect(38, 150, 52, 10);
    });
    mesh(base, new T.PlaneGeometry(0.032, 0.048), new T.MeshBasicMaterial({ map: lcd }), 0, -0.011, 0.0255);
    for (let i = 0; i < 7; i++)
      rounded(base, black, 0.0323, -0.03 + i * 0.005, -0.004, 0.003, 0.002, 0.012, 0.0007);
  }
  tube(cartridge, silver, 0.009, 0.061, 0.022);
  tube(cartridge, black, 0.005, 0.068, 0.021);
  const fillMat = new T.MeshStandardMaterial({
    color: 0xc68b00,
    emissive: 0x3d2800,
    roughness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const fill = tube(cartridge, fillMat, 0.042, 0.09, 0.019);
  const glass = finish(0xc4e4ff, 0.19, 0.16);
  glass.transparent = true;
  glass.opacity = 0.27;
  glass.depthWrite = false;
  tube(cartridge, glass, 0.045, 0.09, 0.021);
  tube(cartridge, silver, 0.008, 0.114, 0.022);
  tube(coil, copper, 0.046, 0.09, 0.007);
  if (detailed)
    for (let i = 0; i < 8; i++) {
      mesh(coil, new T.TorusGeometry(0.008, 0.0016, 7, 24), copper, 0, 0.073 + i * 0.004, 0).rotation.x =
        Math.PI / 2;
    }
  tube(dripTip, black, 0.012, 0.123, 0.017);
  tube(dripTip, strip, 0.003, 0.128, 0.016);
  tube(dripTip, black, 0.016, 0.138, 0.011);
  tube(dripTip, silver, 0.002, 0.146, 0.0115);
  tube(dripTip, black, 0.002, 0.147, 0.0085);
  // Отдельный ракурс снятого картриджа с активной зоной заправки.
  const port = new T.Group();
  cartridge.add(port);
  port.position.set(0, 0.084, 0.021);
  const seal = new T.Mesh(new T.TorusGeometry(0.0075, 0.002, 12, 32), silver);
  const hole = new T.Mesh(new T.CircleGeometry(0.0065, 32), new T.MeshBasicMaterial({ color: 0x030916 }));
  const rim = new T.Mesh(new T.TorusGeometry(0.0105, 0.0006, 8, 36), strip);
  port.add(seal, hole, rim);
  hole.position.z = 0.0003;
  const hit = new T.Mesh(
    new T.CircleGeometry(0.014, 32),
    new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
  );
  port.add(hit);
  const models = new Map();
  function sync(v) {
    if (!v) return;
    root.visible = !!v.model;
    const custom =
      ['knight', 'pasito', 'ixor', 'aegis', 'brusko', 'black', 'drag'].includes(v.model) &&
      (!detailed || v.cartridge);
    if (custom && !models.has(v.model)) {
      const item = variant(v.model, detailed);
      models.set(v.model, item);
      root.add(item.group);
    }
    for (const [id, m] of models) m.group.visible = custom && id === v.model;
    if (custom) {
      for (const k in parts) parts[k].visible = false;
      models.get(v.model).update(v);
      return;
    }
    for (const key in parts) parts[key].visible = !!v[key];
    const detached = detailed && !v.cartridge;
    port.visible = detached;
    if (detached) {
      cartridge.visible = true;
      base.visible = false;
    }
    if (!detailed && !v.cartridge) coil.visible = dripTip.visible = false;
    fill.visible = v.liquid > 0;
    fill.scale.y = v.liquid / 100;
    fill.position.y = 0.069 + 0.021 * fill.scale.y;
    fillMat.color.set({ apple: 0x8ddc65, strawberry: 0xff638e, cola: 0xb67850 }[v.flavor] || 0x35d7fb);
  }
  return { root, sync, hit, rim, fill };
}

export function preview(stage, env, send, pour) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(1.5);
  stage.appendChild(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.005, 3);
  const rig = device(true);
  scene.add(rig.root);
  scene.environment = env;
  const light = new T.DirectionalLight(0xffe6d6, 2.4);
  light.position.set(1, 2, 2);
  const rim = new T.DirectionalLight(0x74eaff, 3);
  rim.position.set(-1, 1, -1);
  scene.add(light, rim, new T.HemisphereLight(0xe4efff, 0x6974ac, 1.3));
  camera.position.set(0, 0.068, 0.53);
  camera.lookAt(0, 0.032, 0);
  rig.root.rotation.set(0.05, -0.52, -0.13);
  let start = null,
    detached = false,
    previous,
    level = 0,
    target = 0;
  const ray = new T.Raycaster();
  const pointer = new T.Vector2();
  const bottle = new T.Group();
  const plastic = new T.MeshStandardMaterial({
    color: 0xb2edf3,
    roughness: 0.27,
    transparent: true,
    opacity: 0.81,
  });
  const tip = new T.Mesh(new T.CylinderGeometry(0.004, 0.001, 0.019, 20), plastic);
  const flask = new T.Mesh(new RoundedBoxGeometry(0.024, 0.043, 0.023, 3, 0.005), plastic);
  tip.position.y = 0.0095;
  flask.position.y = 0.04;
  bottle.add(tip, flask);
  scene.add(bottle);
  bottle.position.set(0, 0.084, 0.023);
  bottle.rotation.set(0.47, 0, -0.89);
  bottle.visible = false;
  function onPort(e) {
    const rect = stage.getBoundingClientRect();
    pointer.set((2 * (e.clientX - rect.left)) / rect.width - 1, 1 - (2 * (e.clientY - rect.top)) / rect.height);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(rig.hit, false).length > 0;
  }
  stage.onpointerdown = (e) => {
    if (e.button === 2) {
      send('toggleCartridge');
      return;
    }
    if (detached) {
      if (e.button === 0 && onPort(e)) pour();
      return;
    }
    stage.setPointerCapture(e.pointerId);
    start = { x: e.clientX, rot: rig.root.rotation.y };
  };
  stage.onpointermove = (e) => {
    if (detached) stage.style.cursor = onPort(e) ? 'pointer' : 'default';
    if (start) rig.root.rotation.y = start.rot + (e.clientX - start.x) * 0.018;
  };
  stage.onpointerup = (e) => {
    start = null;
  };
  stage.onpointercancel = () => (start = null);
  stage.oncontextmenu = (e) => e.preventDefault();
  return {
    sync(v) {
      const wasDetached = detached;
      detached = !v.cartridge;
      rig.sync(v);
      target = v.liquid / 100;
      if (!detached || !wasDetached || !previous || v.readyAt === previous.readyAt) level = target;
      previous = v;
      if (detached) {
        start = null;
        rig.root.rotation.set(0, 0, 0);
        camera.position.set(0, 0.092, 0.218);
        camera.lookAt(0, 0.096, 0);
      } else if (wasDetached) {
        stage.style.cursor = 'grab';
        camera.position.set(0, 0.068, 0.53);
        camera.lookAt(0, 0.032, 0);
        rig.root.rotation.set(0.05, -0.52, -0.13);
      }
    },
    draw(dt) {
      const w = stage.clientWidth,
        h = stage.clientHeight;
      if (!w || !h) return;
      if (camera.aspect !== w / h || renderer.domElement.clientWidth !== w) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
      if (!start && !detached) rig.root.rotation.y += dt * 0.32;
      bottle.visible = detached && level < target;
      if (bottle.visible) {
        level = Math.min(target, level + dt * 0.53);
        rig.fill.scale.y = level;
        rig.fill.position.y = 0.069 + 0.021 * level;
      }
      rig.rim.scale.setScalar(1 + Math.sin(performance.now() * 0.005) * 0.075);
      renderer.render(scene, camera);
    },
  };
}

// Three flow-warped density maps, shared by every plume.
function vapourMap(seed) {
  const rand = seeded(seed),
    field = Float32Array.from({ length: 4096 }, () => rand());
  const curve = (t) => t * t * (3 - 2 * t);
  function value(x, y) {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = curve(x - a),
      v = curve(y - b);
    const i = a & 63,
      j = (a + 1) & 63,
      k = (b & 63) * 64,
      l = ((b + 1) & 63) * 64;
    return (
      (1 - v) * (field[i + k] * (1 - u) + field[j + k] * u) + v * (field[l + i] * (1 - u) + field[l + j] * u)
    );
  }
  return texture(192, 192, (c, w, h) => {
    const data = c.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const a = x / 96 - 1,
          b = y / 96 - 1,
          rad = Math.sqrt(a * a + b * b);
        if (rad >= 1) continue;
        const u = a + (0.5 - value(2 * a, 2 * b)) * 0.49,
          v = b + (0.5 - value(a * 2 + 9, b * 2)) * 0.49;
        const d =
          value(u * 4, v * 4) * 0.5 +
          value(u * 9, v * 9) * 0.26 +
          value(u * 21, v * 21) * 0.16 +
          value(u * 43, v * 43) * 0.08;
        const i = (y * w + x) * 4;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = 255;
        data.data[i + 3] = 255 * Math.pow(1 - rad * rad, 2.1) * Math.pow(Math.max(0, d - 0.13), 1.43) * 1.76;
      }
    c.putImageData(data, 0, 0);
  });
}
export function mist(scene) {
  const rng = seeded(88),
    maps = [564, 752, 349].map(vapourMap);
  const pool = Array.from({ length: 112 }, (_, i) => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: maps[i % 3], depthWrite: false, transparent: true, toneMapped: false }),
    );
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  });
  let next = 0,
    purple = false;
  function reset(shop) {
    purple = shop;
    for (const v of pool) {
      v.visible = false;
      v.userData.life = 0;
    }
  }
  function emit(p, dir, power = 0.25) {
    const n = 10 + Math.round(power * 48),
      duration = 0.24 + power * 1.15;
    const side = new T.Vector3(-dir.z, 0, dir.x).normalize();
    const phase = rng() * 6.28,
      wind = (rng() - 0.36) * 0.24;
    for (let i = 0; i < n; i++) {
      const v = pool[next++ % pool.length],
        q = i / n;
      const curl = phase + q * 7.9;
      const velocity = dir
        .clone()
        .multiplyScalar((1.28 + power * 1.29) * (0.84 + rng() * 0.29) * (1 - q * 0.29));
      velocity.addScaledVector(side, Math.cos(curl) * 0.21 + (rng() - 0.5) * 0.24);
      velocity.y += Math.sin(curl) * 0.16 + (rng() - 0.5) * 0.28;
      v.userData = {
        age: -q * duration,
        life: 1.55 + power * 1.88 + rng() * 0.91,
        base: p.clone(),
        velocity,
        side,
        spin: (rng() - 0.5) * 1.25,
        wind,
        phase: curl + rng() * 0.74,
        stretch: 0.78 + rng() * 0.45,
        strength: (0.22 + 0.12 * power) * (0.75 + rng() * 0.42) * (1 - 0.38 * q),
        width: (0.75 + 1.15 * power) * (0.8 + rng() * 0.49),
      };
      v.material.color.set(purple ? 0xe0d4ff : 0xe6edf3);
      v.material.rotation = rng() * 6.28;
      v.visible = false;
    }
  }
  const smooth = T.MathUtils.smoothstep;
  function update(dt, eye) {
    for (const v of pool) {
      const t = v.userData;
      if (!t.life) continue;
      const a = (t.age += dt);
      if (a < 0) continue;
      if (a >= t.life) {
        v.visible = false;
        t.life = 0;
        continue;
      }
      const k = a / t.life,
        spread = 1 - Math.exp(-a * 0.84);
      v.position.copy(t.base).addScaledVector(t.velocity, (1 - Math.exp(-1.27 * a)) * 0.79);
      v.position.addScaledVector(t.side, spread * (0.17 * Math.sin(a * 2.35 + t.phase) + a * t.wind));
      v.position.y += a * (0.07 + 0.14 * spread) + spread * 0.118 * Math.cos(t.phase + a * 1.85);
      const size = 0.083 + t.width * (spread + 0.13 * a);
      v.scale.set(size * t.stretch, size * (1 + 0.17 * k), 1);
      v.material.rotation += t.spin * dt * (1 - 0.79 * k);
      const depth = eye ? smooth(eye.distanceTo(v.position), 0.11, 0.41) : 1;
      v.material.opacity = t.strength * smooth(a, 0, 0.13) * depth * (1 - k) ** 1.57;
      v.visible = v.material.opacity > 0.001;
    }
  }
  return {
    emit,
    update,
    reset,
    get active() {
      return pool.some((v) => v.visible);
    },
  };
}
