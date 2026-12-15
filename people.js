import * as T from 'three';
import { copySkeleton } from '../vendor/addons.js';
import { device } from './vape.js';
import { radial, texture } from './art.js';

const W = window.cityPlan;
const V = T.Vector3,
  Q = T.Quaternion;
const up = new V(0, 1, 0),
  pos = new V(),
  temp = new Q(),
  axis = new V();
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const clamp = T.MathUtils.clamp;
let ao, stamp;
const groundMesh = new T.PlaneGeometry(1, 1);
const capMat = new T.MeshStandardMaterial({ color: 0x161b22, roughness: 0.88 });
const getStamp = () =>
  texture(512, 512, (c) => {
    c.translate(256, 252);
    c.transform(1, 0, -0.17, 1, 0, 0);
    c.fillStyle = '#cef7f3';
    c.textAlign = 'center';
    c.font = '700 325px Oswald';
    c.fillText('74', 0, 80);
    c.fillStyle = '#20f5de';
    for (let i = 0; i < 3; i++) c.fillRect(-142 + i * 102, 115, 93, 15);
    c.font = '700 50px Oswald';
    c.fillStyle = '#e7e7e0';
    c.fillText('CHELYABINSK', 0, 192);
  });
function hoodie(mesh, tint, print) {
  const m = (mesh.material = mesh.material.clone());
  m.envMapIntensity = 0.42;
  m.customProgramCacheKey = () => 'hoodie';
  m.userData.dye = { value: new T.Color(tint) };
  m.userData.jeans = { value: new T.Color(0xabb9bb) };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.badge = { value: stamp };
    shader.uniforms.dye = m.userData.dye;
    shader.uniforms.jeans = m.userData.jeans;
    shader.uniforms.printed = { value: print ? 1 : 0 };
    shader.vertexShader =
      'varying vec3 rest;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrest=position;');
    shader.fragmentShader =
      'varying vec3 rest;uniform sampler2D badge; uniform vec3 dye; uniform vec3 jeans; uniform float printed;\n' +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
   #include <map_fragment>
   vec3 cloth=diffuseColor.rgb;
   float grey=abs(cloth.b-cloth.r)+abs(cloth.g-cloth.r);
   if(rest.y>-.11 && rest.y<.72 && grey<.15 && cloth.r<.62 && cloth.b>cloth.r*.88){
     float rib=sin(530.*rest.x)*sin(502.*rest.y);
     float crease=sin(73.*rest.y+sin(28.*rest.x+2.)+sin(42.*rest.z));
     diffuseColor.rgb=dye*(.42+cloth.g)*(.93+.045*rib+.14*crease);
     if(rest.z<-.01 && printed>.5){
       vec2 p=vec2(.5-rest.x*3.4,(rest.y-.109)*3.25);
       if(all(greaterThan(p,vec2(0.))) && all(lessThan(p,vec2(1.)))){
        vec4 logo=texture2D(badge,p);
        diffuseColor.rgb=mix(diffuseColor.rgb,logo.rgb*.87,logo.a);
       }
     }
   }
   if(rest.y<-.12 && rest.y>-.86 && cloth.b>cloth.r)diffuseColor.rgb=mix(diffuseColor.rgb,jeans*(.48+cloth.b),.78);`,
    );
  };
}
function addHat(head) {
  const top = new T.Mesh(new T.SphereGeometry(1, 24, 12, 0, 2 * Math.PI, 0, Math.PI * 0.56), capMat);
  top.scale.set(0.111, 0.107, 0.125);
  top.position.set(0, 0.091, -0.008);
  const brim = new T.Mesh(new T.SphereGeometry(1, 24, 8), capMat);
  brim.scale.set(0.093, 0.008, 0.074);
  brim.position.set(0, 0.091, 0.11);
  brim.rotation.x = 0.1;
  head.add(top, brim);
  return [top, brim];
}
function makeLabel(name) {
  const map = texture(384, 80, (c) => {
    c.font = '700 38px Manrope,Arial';
    c.textAlign = 'center';
    c.shadowColor = '#03040a';
    c.shadowBlur = 10;
    c.fillStyle = '#ffffff';
    c.fillText(name, 192, 54, 370);
  });
  const tag = new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false }));
  tag.position.y = 2.05;
  tag.scale.set(1.56, 0.325, 1);
  return tag;
}
function aim(bone, child, target, k) {
  const q = bone.getWorldQuaternion(new Q());
  const from = child.getWorldPosition(new V()).sub(bone.getWorldPosition(pos)).normalize();
  const to = target.clone().sub(pos).normalize();
  q.premultiply(temp.setFromUnitVectors(from, to));
  q.premultiply(bone.parent.getWorldQuaternion(temp).invert());
  bone.quaternion.slerp(q, k);
}
function raiseHand(model, bones, k) {
  const { upper, fore, hand, head } = bones;
  const wrist = head.localToWorld(new V(-0.043, -0.163, 0.212));
  const start = upper.getWorldPosition(new V()),
    line = wrist.clone().sub(start);
  const d = clamp(line.length(), 0.073, 0.554);
  line.normalize();
  const pole = new V(-0.76, -1, 0.87).applyQuaternion(model.getWorldQuaternion(temp));
  pole.addScaledVector(line, -pole.dot(line)).normalize();
  const along = (0.304 ** 2 - 0.258 ** 2 + d * d) / (2 * d);
  const elbow = start
    .addScaledVector(line, along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, 0.304 ** 2 - along ** 2)));
  aim(upper, fore, elbow, k);
  aim(fore, hand, wrist, k);
  const grip = model
    .getWorldQuaternion(new Q())
    .multiply(temp.setFromEuler(new T.Euler(-0.26, Math.PI, 0, 'YXZ')));
  grip.premultiply(hand.parent.getWorldQuaternion(temp).invert());
  hand.quaternion.slerp(grip, k);
}

export function actor(scene, asset, opts = {}) {
  ao ??= radial();
  stamp ??= getStamp();
  const { local = false, npc = false, index = 0, name = '', mist } = opts;
  const root = new T.Group(),
    model = copySkeleton(asset.scene),
    bone = (n) => model.getObjectByName(n);
  const bones = {
    upper: bone('upperarm_R'),
    fore: bone('forearm_R'),
    hand: bone('hand_R'),
    head: bone('head'),
  };
  const mixer = new T.AnimationMixer(model);
  const idle = mixer
    .clipAction(asset.animations.find((a) => a.name === (npc && index % 2 ? 'look_around' : 'idle')))
    .play();
  const walk = mixer.clipAction(asset.animations.find((a) => a.name === 'walk')).play();
  walk.weight = 0;
  idle.time = (index * 0.57) % 4;
  model.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.frustumCulled = false;
    o.castShadow = !npc;
    o.receiveShadow = true;
    if (!npc || index % 3 === 0)
      hoodie(o, local ? 0x536178 : [0x638d92, 0xb06954, 0x354259, 0xe3d3b4, 0x876788][index % 5], !npc);
    else o.material.envMapIntensity = 0.4;
  });
  const hats = !npc || index % 6 === 0 ? addHat(bones.head) : [];
  let revision = -1;
  const shadow = new T.Mesh(
    groundMesh,
    new T.MeshBasicMaterial({ map: ao, color: 0x000008, opacity: 0.8, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(0.94, 0.64, 1);
  scene.add(shadow, root);
  root.add(model);
  const label = local ? null : makeLabel(name);
  if (label) root.add(label);
  const rig = npc ? null : device();
  let fingers = [];
  if (rig) {
    bones.hand.add(rig.root);
    rig.root.position.set(-0.034, 0.096, 0.002);
    rig.root.rotation.x = Math.PI / 2;
    for (const n of ['index', 'middle', 'ring', 'pinky'])
      for (let i = 1; i <= 3; i++) fingers.push(bone(n + '_0' + i + '_R'));
  }
  const extra = [
    bones.fore,
    bones.upper,
    bones.hand,
    bone('thigh_L'),
    bone('calf_R'),
    bone('upperarm_L'),
    ...fingers,
  ];
  const pose = extra.map((b) => b.quaternion.clone());
  let started = false,
    blend = 0,
    drawHeight = 0,
    holding = false,
    release = null,
    simTime = 0;
  function step(p, dt, player) {
    const dist = Math.hypot(p.x - player.x, p.z - player.z);
    root.visible = (p.room || '') === (player.room || '') && dist < (npc ? 33 : 72);
    shadow.visible = root.visible;
    if (!root.visible) {
      release = null;
      return;
    }
    if (label) label.visible = dist < (npc ? 4.8 : 18);
    if (!started || revision !== (p.revision || 0)) {
      revision = p.revision || 0;
      root.position.set(p.x, (p.room ? 0 : W.level(p.x, p.z)) + (p.y || 0), p.z);
      root.rotation.y = Math.PI + (p.yaw || 0);
      started = true;
    }
    const moving = Math.hypot(root.position.x - p.x, root.position.z - p.z);
    const a = p.ride != null ? 1 : 1 - Math.exp(-dt * (local ? 17 : 11));
    root.position.x += (p.x - root.position.x) * a;
    root.position.z += (p.z - root.position.z) * a;
    const floor = p.room ? 0 : W.level(root.position.x, root.position.z);
    root.position.y += (floor + (p.y || 0) - root.position.y) * a;
    shadow.position.set(root.position.x, floor + 0.022, root.position.z);
    shadow.material.opacity = 0.79 - Math.max(0, root.position.y - floor) * 0.63;
    const yaw = npc
      ? dist < 3.4
        ? Math.atan2(player.x - p.x, player.z - p.z)
        : index * 2.39
      : Math.PI + p.yaw;
    root.rotation.y += wrap(yaw - root.rotation.y) * (npc ? 1 - Math.exp(-dt * 3) : a);
    simTime += dt;
    if (npc && dist > 10 && simTime < 0.1) return;
    const velocity = p.ride != null ? 0 : (moving * a) / Math.max(0.001, dt);
    blend = T.MathUtils.damp(blend, clamp(velocity / 0.94, 0, 1), 12, dt);
    walk.weight = blend;
    walk.timeScale = clamp(velocity / 1.53, 0.81, 2.38);
    idle.weight = 1 - blend;
    extra.forEach((b, i) => b.quaternion.copy(pose[i]));
    mixer.update(simTime);
    simTime = 0;
    extra.forEach((b, i) => pose[i].copy(b.quaternion));
    if (p.ride == null && p.y > 0.03) {
      const b = Math.min(1, p.y * 3);
      bone('thigh_L').rotateX(-0.56 * b);
      bone('calf_R').rotateX(0.68 * b);
      bone('upperarm_L').rotateZ(0.39 * b);
    }
    if (rig) {
      // Reset additive finger offsets even when the source track is constant.
      bones.fore.rotateX(0.34 * (1 - blend * 0.65));
      fingers.forEach((f, i) => f.rotateX(i % 3 === 0 ? -0.32 : -0.76));
      const lifting = holding || release !== null;
      drawHeight = clamp(drawHeight + dt * (lifting ? 3.8 : -2.95), 0, 1);
      const k = T.MathUtils.smoothstep(drawHeight, 0, 1);
      if (k > 0.001) raiseHand(model, bones, k);
      if (release !== null && drawHeight >= 1) {
        const mouth = bones.head.localToWorld(new V(0, 0.001, 0.12));
        mist.emit(mouth, axis.set(0, 0.08, 1).applyQuaternion(root.quaternion), release);
        release = null;
      }
    }
  }
  function dispose() {
    root.removeFromParent();
    shadow.removeFromParent();
    shadow.material.dispose();
    mixer.stopAllAction();
    if (label) {
      label.material.map.dispose();
      label.material.dispose();
    }
    if (rig)
      rig.root.traverse((m) => {
        if (m.isMesh) {
          m.geometry.dispose();
          m.material.dispose();
        }
      });
    model.traverse((m) => {
      if (m.isSkinnedMesh) {
        m.skeleton.dispose();
        if (!npc) m.material.dispose();
      }
    });
  }
  return {
    root,
    shadow,
    step,
    dispose,
    model,
    sync(v, look) {
      rig?.sync(v);
      if (!look) return;
      hats.forEach((h) => (h.visible = look.hat));
      model.traverse((o) => {
        if (o.isSkinnedMesh && o.material.userData.dye) {
          o.material.userData.dye.value.set(W.outfits[look.top][1]);
          o.material.userData.jeans.value.set(W.outfits[look.jeans][2]);
        }
      });
    },
    hold(active) {
      holding = active;
      if (!active) release = null;
    },
    puff(power) {
      holding = false;
      release = power;
    },
  };
}
