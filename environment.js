import * as T from 'three';
import { seeded } from './art.js';

const W = window.cityPlan;
export function environment(renderer, scene, camera, a, sources) {
  const skyMap = a.sky;
  // A separate sky dome lets the road pick up the sunset without overexposing the buildings.
  const sky = new T.Mesh(
    new T.SphereGeometry(1, 48, 20),
    new T.ShaderMaterial({
      uniforms: { panorama: { value: skyMap } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 dir;
  void main(){dir=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `uniform sampler2D panorama;varying vec3 dir;
  void main(){
   vec3 d=normalize(dir);vec2 uv=vec2(fract(atan(d.z,d.x)*0.159155+.91),.505+asin(max(0.,d.y))*.30);
   vec3 col=texture2D(panorama,uv).rgb;
   col=pow(max(col,vec3(0.)),vec3(.8))*vec3(.41,.44,.67);
   col=mix(vec3(.23,.25,.38),col,smoothstep(.0,.13,d.y));
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`,
    }),
  );
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  scene.add(sky);
  const gen = new T.PMREMGenerator(renderer);
  scene.environment = gen.fromEquirectangular(skyMap).texture;
  gen.dispose();
  scene.fog = new T.FogExp2(0x495371, 0.015);
  const hemi = new T.HemisphereLight(0xa1c9ff, 0x73698d, 0.74);
  const sun = new T.DirectionalLight(0xffc7b3, 1.03);
  sun.position.set(33, 52, -42);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 0.2, far: 170 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.023;
  sun.shadow.bias = -0.0002;
  scene.add(sun, hemi);
  const nearby = Array.from({ length: 4 }, () => new T.PointLight(0xffffff, 0, 10, 2));
  scene.add(...nearby);
  const frontLight = new T.PointLight(0x9ecfff, 3.8, 4, 2);
  scene.add(frontLight);

  const mirror = new T.PerspectiveCamera(),
    target = new T.WebGLRenderTarget(480, 270, { depthBuffer: true });
  const size = { value: new T.Vector2() },
    active = { value: 1 },
    wet = { value: target.texture };
  const ground = new T.Group();
  scene.add(ground);
  function pavement(name, tile, darkness, roughness, reflection) {
    const map = a[name + '_diff'],
      normal = a[name + '_nor_gl'];
    const mat = new T.MeshStandardMaterial({
      map,
      normalMap: normal,
      normalScale: new T.Vector2(0.47, 0.47),
      roughness,
      color: darkness,
      envMapIntensity: 0.35,
    });
    mat.customProgramCacheKey = () => name;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        screen: size,
        reflected: wet,
        showWater: active,
        stain: { value: a.asphalt_04_rough },
      });
      shader.fragmentShader =
        'uniform sampler2D reflected,stain;uniform vec2 screen;uniform float showWater;\n' +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    if(showWater>.5){
     vec2 st=gl_FragCoord.xy/screen;
     float f=pow(clamp(1.-dot(normal,normalize(vViewPosition)),0.,1.),2.);
     vec3 ripple=texture2D(normalMap,vMapUv*1.52).rgb-.5;
     float patchiness=texture2D(stain,vMapUv*.41).r;
     vec2 pos=vec2(st.x,1.-st.y);
     pos+=ripple.xy*vec2(.029,.095)*(.24+patchiness);
     vec3 mirror=texture2D(reflected,clamp(pos,.002,.998)).rgb;
     float weight=clamp(${reflection.toFixed(2)}*(.18+f)*(.18+smoothstep(.38,.77,patchiness)),.03,.82);
     outgoingLight=mix(outgoingLight,mirror,weight);
    }
    #include <opaque_fragment>`,
      );
    };
    return (x, z, w, d, y) => {
      const g = new T.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      const tex = g.attributes.uv;
      for (let i = 0; i < tex.count; i++) tex.setXY(i, (tex.getX(i) * w) / tile, (tex.getY(i) * d) / tile);
      const mesh = new T.Mesh(g, mat);
      mesh.position.set(x, y, z);
      mesh.receiveShadow = true;
      ground.add(mesh);
    };
  }
  const road = pavement('asphalt_02', 5, 0x999aa5, 0.56, 0.76),
    walk = pavement('concrete_pavement', 2.45, 0xaab3c4, 0.68, 0.32);
  road(0, 0, 560, 560, 0);
  const xs = [-260, ...W.roadsX, 260],
    zs = [-260, ...W.roadsZ, 260];
  for (let i = 1; i < xs.length; i++)
    for (let j = 1; j < zs.length; j++) {
      const w = xs[i] - xs[i - 1] - W.halfRoad * 2,
        d = zs[j] - zs[j - 1] - W.halfRoad * 2;
      walk(xs[i] - W.halfRoad - w / 2, zs[j] - W.halfRoad - d / 2, w, d, 0.115);
    }
  const rand = seeded(46),
    drops = new Float32Array(1500 * 6),
    rainGeo = new T.BufferGeometry();
  for (let i = 0; i < drops.length; i += 6) {
    drops[i] = rand() * 40 - 20;
    drops[i + 1] = rand() * 15 - 4;
    drops[i + 2] = rand() * 40 - 20;
    drops[i + 3] = drops[i] - 0.012;
    drops[i + 4] = drops[i + 1] + 0.057 + rand() * 0.1;
    drops[i + 5] = drops[i + 2];
  }
  rainGeo.setAttribute('position', new T.BufferAttribute(drops, 3));
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({ transparent: true, opacity: 0.175, color: 0xbbd8f6, depthWrite: false }),
  );
  scene.add(rain);
  let ratio = 0.41,
    cast = true,
    propRange = 42;
  function resize() {
    renderer.getDrawingBufferSize(size.value);
    const k = Math.min(ratio, 1000 / size.value.x);
    target.setSize(Math.max(2, Math.round(size.value.x * k)), Math.max(2, Math.round(size.value.y * k)));
  }
  function configure({ quality, post, shadows, distance, rainy }) {
    ratio = quality === 'Ultra' ? 0.63 : quality === 'High' ? 0.5 : 0.36;
    propRange = { Low: 25, Medium: 42, High: 55, Ultra: 75 }[quality];
    active.value = post && quality !== 'Low' ? 1 : 0;
    cast = shadows && quality !== 'Low';
    rain.visible = rainy;
    sun.castShadow = cast;
    renderer.shadowMap.enabled = cast;
    camera.far = distance;
    camera.updateProjectionMatrix();
    scene.fog.density = Math.max(0.014, 1.55 / distance);
    resize();
  }
  function draw(dt, focus) {
    for (let i = 0; i < drops.length; i += 6) {
      const delta = drops[i + 1] < -4 ? 15 : -dt * 9.8;
      drops[i + 1] += delta;
      drops[i + 4] += delta;
    }
    rainGeo.attributes.position.needsUpdate = true;
    for (const filter of scene.userData.filters || []) filter(camera, propRange);
    const p = camera.position;
    rain.position.copy(p);
    frontLight.position.copy(p);
    frontLight.position.y += 0.82;
    const priority = (s) => (s[0] - focus.x) ** 2 + (s[2] - focus.z) ** 2;
    sources.sort((a, b) => priority(a) - priority(b));
    nearby.forEach((lamp, i) => {
      const [x, y, z, c] = sources[i];
      lamp.position.set(x, y, z);
      lamp.color.set(c);
      lamp.intensity = (y > 5 ? 41 : 15) * Math.max(0, 1 - priority(sources[i]) / 250);
    });
    if (active.value) {
      mirror.copy(camera, false);
      mirror.position.y = -p.y + 0.105;
      mirror.rotation.set(-camera.rotation.x, camera.rotation.y, 0, 'YXZ');
      const wasRain = rain.visible;
      rain.visible = ground.visible = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, mirror);
      renderer.setRenderTarget(null);
      renderer.shadowMap.autoUpdate = true;
      ground.visible = true;
      rain.visible = wasRain;
    }
    renderer.render(scene, camera);
  }
  return { draw, configure, resize };
}
