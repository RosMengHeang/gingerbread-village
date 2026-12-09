import * as THREE from 'three';
import { M, softDot } from './materials';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export interface WorldOpts {
  /** Center and radii of the flat area; hills rise outside it. */
  flat?: { x: number; z: number; inner: number; outer: number };
  /** Return true where no forest tree may grow. */
  keepOut?: (x: number, z: number) => boolean;
  treeCount?: number;
  treeArea?: { x0: number; x1: number; z0: number; z1: number };
  bigTree?: THREE.Vector3 | null;
  /** Snow and the moon shadow follow this object, so a large world needs no huge shadow map. */
  follow?: THREE.Object3D;
}

export interface Tree { x: number; z: number; r: number }

export function createWorld(scene: THREE.Scene, opts: WorldOpts = {}) {
  const updaters: ((dt: number, t: number) => void)[] = [];
  const flat = opts.flat ?? { x: 0, z: -15, inner: 38, outer: 90 };

  // Sky dome with a vertical gradient
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: new THREE.Color(0x030a26) }, bottom: { value: new THREE.Color(0x1f3f8f) } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vP;
        void main(){ float h = normalize(vP).y; gl_FragColor = vec4(mix(bottom, top, smoothstep(-0.02, 0.55, h)), 1.0); }`,
    }),
  );
  scene.add(sky);

  // Stars
  const starPos: number[] = [];
  for (let i = 0; i < 1600; i++) {
    const v = new THREE.Vector3(rand(-1, 1), rand(0.08, 1), rand(-1, 1)).normalize().multiplyScalar(380);
    starPos.push(v.x, v.y, v.z);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, color: 0xffffff, fog: false, transparent: true });
  scene.add(new THREE.Points(starGeo, starMat));
  updaters.push((_, t) => (starMat.opacity = 0.75 + Math.sin(t * 1.7) * 0.15));

  // Moon
  const moon = new THREE.Mesh(new THREE.SphereGeometry(14, 32, 16), new THREE.MeshBasicMaterial({ fog: false }));
  (moon.material as THREE.MeshBasicMaterial).color.setRGB(1.0, 0.95, 0.85);
  moon.position.set(-110, 120, -280);
  scene.add(moon);

  // Aurora ribbon
  const auroraMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { t: { value: 0 } },
    vertexShader: `varying vec2 vUv; uniform float t; void main(){ vUv = uv; vec3 p = position; p.z += sin(p.x*0.02 + t*0.3)*25.0; p.y += sin(p.x*0.035 + t*0.2)*6.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float t;
      void main(){
        float band = sin(vUv.x*40.0 + t*0.8)*0.5+0.5;
        band *= sin(vUv.x*13.0 - t*0.5)*0.5+0.5;
        float fade = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        vec3 col = mix(vec3(0.1,0.95,0.55), vec3(0.2,0.6,0.9), vUv.y);
        gl_FragColor = vec4(col * band * fade * 0.22, 1.0);
      }`,
  });
  const aurora = new THREE.Mesh(new THREE.PlaneGeometry(600, 90, 120, 1), auroraMat);
  aurora.position.set(40, 110, -260);
  scene.add(aurora);
  updaters.push((_, t) => (auroraMat.uniforms.t.value = t));

  // Snowy terrain: flat where the village sits, rolling hills beyond
  const ground = new THREE.PlaneGeometry(500, 500, 160, 160);
  const p = ground.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = -p.getY(i);
    const r = Math.hypot(x - flat.x, (z - flat.z) * 1.2);
    const f = THREE.MathUtils.smoothstep(r, flat.inner, flat.outer);
    const h = f * (Math.sin(x * 0.04) * Math.cos(z * 0.035) * 9 + Math.sin(x * 0.11 + z * 0.07) * 3 + 6) + Math.sin(x * 1.3) * Math.cos(z * 1.1) * 0.05;
    p.setZ(i, h);
  }
  ground.computeVertexNormals();
  const groundMesh = new THREE.Mesh(ground, M.snow);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // Lights
  scene.add(new THREE.HemisphereLight(0x8ea6ff, 0x2a2a55, 0.7));
  const moonLight = new THREE.DirectionalLight(0xc4d4ff, 1.35);
  moonLight.position.set(-18, 30, 16);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(2048, 2048);
  const sc = moonLight.shadow.camera;
  sc.left = -32; sc.right = 32; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 90;
  moonLight.shadow.bias = -0.0005;
  moonLight.shadow.normalBias = 0.03;
  scene.add(moonLight);
  scene.add(moonLight.target);
  if (opts.follow) {
    const follow = opts.follow;
    updaters.push(() => {
      moonLight.target.position.set(follow.position.x, 0, follow.position.z);
      moonLight.position.set(follow.position.x - 18, 30, follow.position.z + 16);
    });
  }

  // Instanced forest
  const positions: THREE.Vector3[] = [];
  const area = opts.treeArea ?? { x0: -90, x1: 90, z0: -110, z1: 12 };
  const keepOut =
    opts.keepOut ?? ((x: number, z: number) => (Math.abs(x) < 24 && z > -44) || (z > -8 && Math.abs(x) < 34));
  for (let tries = 0; positions.length < (opts.treeCount ?? 110) && tries < 20000; tries++) {
    const x = rand(area.x0, area.x1);
    const z = rand(area.z0, area.z1);
    if (keepOut(x, z)) continue;
    const r = Math.hypot(x - flat.x, (z - flat.z) * 1.2);
    const y = THREE.MathUtils.smoothstep(r, flat.inner, flat.outer) * (Math.sin(x * 0.04) * Math.cos(z * 0.035) * 9 + Math.sin(x * 0.11 + z * 0.07) * 3 + 6);
    positions.push(new THREE.Vector3(x, y - 0.2, z));
  }
  const trees: Tree[] = addForest(scene, positions);

  // Giant centrepiece tree with ornaments and a glowing star
  const big = makeBigTree();
  big.position.copy(opts.bigTree === undefined ? new THREE.Vector3(0, 0, -27) : opts.bigTree ?? new THREE.Vector3(0, -999, 0));
  big.visible = opts.bigTree !== null;
  scene.add(big);
  updaters.push((_, t) => (big.userData.star.rotation.y = t * 0.8));

  // Falling snow
  const COUNT = 3500;
  const snowGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(COUNT * 3);
  const speeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    sp[i * 3] = rand(-45, 45);
    sp[i * 3 + 1] = rand(0, 32);
    sp[i * 3 + 2] = rand(-40, 20);
    speeds[i] = rand(0.8, 2);
  }
  snowGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const snow = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ size: 0.16, map: softDot, transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.9 }),
  );
  scene.add(snow);
  updaters.push((dt, t) => {
    if (opts.follow) snow.position.set(opts.follow.position.x, 0, opts.follow.position.z);
    for (let i = 0; i < COUNT; i++) {
      const k = i * 3;
      sp[k + 1] -= speeds[i] * dt;
      sp[k] += Math.sin(t * 0.7 + i) * 0.3 * dt;
      if (sp[k + 1] < 0) sp[k + 1] = 32;
    }
    snowGeo.attributes.position.needsUpdate = true;
  });

  return { update: (dt: number, t: number) => updaters.forEach((u) => u(dt, t)), trees, bigTree: big, moonLight };
}

function treeParts() {
  const parts: { geo: THREE.BufferGeometry; mat: THREE.Material }[] = [];
  const trunk = new THREE.CylinderGeometry(0.25, 0.35, 1.2, 8).translate(0, 0.6, 0);
  parts.push({ geo: trunk, mat: M.trunk });
  for (let i = 0; i < 3; i++) {
    const r = 2 - i * 0.5;
    const h = 2.4 - i * 0.3;
    const y = 1 + i * 1.3;
    parts.push({ geo: new THREE.ConeGeometry(r, h, 9).translate(0, y + h / 2, 0), mat: M.pine });
    parts.push({ geo: new THREE.ConeGeometry(r * 0.55, h * 0.45, 9).translate(0, y + h * 0.78, 0), mat: M.snow });
  }
  return parts;
}

function addForest(scene: THREE.Scene, positions: THREE.Vector3[]): Tree[] {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const tint = new THREE.Color();
  const scales = positions.map((_, i) => 0.8 + ((i * 7919) % 100) / 100);
  for (const { geo, mat } of treeParts()) {
    const inst = new THREE.InstancedMesh(geo, mat, positions.length);
    positions.forEach((pos, i) => {
      const k = scales[i];
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 1.7);
      s.set(k, k * (0.9 + ((i * 31) % 10) / 25), k);
      m.compose(pos, q, s);
      inst.setMatrixAt(i, m);
      // Vary the green per tree so the forest does not look copy-pasted.
      if (mat === M.pine) inst.setColorAt(i, tint.setHSL(0.4 + ((i * 13) % 10) / 160, 0.45, 0.85 + ((i * 7) % 10) / 40));
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    scene.add(inst);
  }
  return positions.map((p, i) => ({ x: p.x, z: p.z, r: 0.45 * scales[i] + 0.4 }));
}

function makeBigTree() {
  const g = new THREE.Group();
  const pine = new THREE.MeshStandardMaterial({ color: 0x23704c, roughness: 0.75 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 10).translate(0, 0.45, 0), M.trunk);
  g.add(trunk);
  const tiers: { y: number; r: number; h: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const r = 2.1 - i * 0.38;
    const h = 1.7 - i * 0.12;
    const y = 0.7 + i * 0.95;
    tiers.push({ y, r, h });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18, 1, true).translate(0, y + h / 2, 0), pine);
    cone.castShadow = true;
    g.add(cone);
    // Snow resting on the lower rim of every tier and a cap on top
    g.add(new THREE.Mesh(new THREE.ConeGeometry(r * 0.42, h * 0.32, 18).translate(0, y + h * 0.84, 0), M.snow));
  }
  const coneR = (y: number) => {
    let best = 0;
    for (const t of tiers) if (y >= t.y && y <= t.y + t.h) best = Math.max(best, t.r * (1 - (y - t.y) / t.h));
    return best;
  };
  // Shiny ornaments
  const colors = [0xe63946, 0xffd166, 0x4cc9f0, 0xf15bb5, 0xffffff, 0x9b5de5];
  const ballMats = colors.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.15, metalness: 0.3, clearcoat: 1, emissive: c, emissiveIntensity: 0.25 }));
  const ball = new THREE.SphereGeometry(0.14, 14, 10);
  for (let i = 0; i < 34; i++) {
    const y = 0.9 + ((i * 0.61) % 1) * 4.4;
    const a = i * 2.39;
    const r = coneR(y) * 0.92 + 0.05;
    if (r < 0.15) continue;
    const b = new THREE.Mesh(ball, ballMats[i % ballMats.length]);
    b.position.set(Math.cos(a) * r, y - 0.05, Math.sin(a) * r);
    b.castShadow = true;
    g.add(b);
  }
  // A spiral garland of small warm bulbs
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.05, 0.85, 0.55) });
  const bulbGeo = new THREE.SphereGeometry(0.055, 8, 6);
  for (let k = 0; k < 140; k++) {
    const f = k / 140;
    const y = 0.85 + f * 4.6;
    const a = f * Math.PI * 2 * 5.5;
    const r = coneR(y) * 0.97 + 0.03;
    if (r < 0.1) continue;
    const b = new THREE.Mesh(bulbGeo, bulbMat);
    b.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    g.add(b);
  }
  g.scale.setScalar(3.2);
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.18 : 0.42;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03 }).center();
  const star = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xffc233, emissiveIntensity: 3 }));
  star.position.y = 6.0;
  g.add(star);
  g.userData.star = star;
  const glow = new THREE.PointLight(0xffc870, 30, 18, 2);
  glow.position.y = 3;
  g.add(glow);
  return g;
}
