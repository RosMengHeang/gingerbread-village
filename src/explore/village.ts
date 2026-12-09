import * as THREE from 'three';
import { makeHouse, makeCaneLamp } from '../houses';
import { M, icedGingerMaterial, gingerMaterial, softDot } from '../materials';
import { byId } from '../builder/components';

/** World scale of the houses relative to the Workshop model. */
export const S = 1.8;
export const RING_R = 19;
export const PLAZA_R = 16;
export const PATH_END = 86;
export const pathX = (z: number) => (z > 14 ? Math.sin((z - 14) * 0.055) * 5 : 0);
export const SPAWN = new THREE.Vector3(pathX(48), 0, 48);

const SHAPES = [
  { w: 3.6, d: 3, h: 2.6 },
  { w: 3, d: 2.8, h: 3.5 },
  { w: 4.6, d: 3, h: 2.3 },
  { w: 2.7, d: 2.5, h: 2.2 },
];
const PLAN = [
  { shape: 0, roof: '#e63946', wall: 0xb8692f },
  { shape: 1, roof: '#2a9d8f', wall: 0xc98244 },
  { shape: 2, roof: '#f4a261', wall: 0x9c5427 },
  { shape: 3, roof: '#00a6e6', wall: 0xd08a4a },
  { shape: 1, roof: '#f15bb5', wall: 0xa65f2e },
  { shape: 2, roof: '#3fa34d', wall: 0xc47a3c },
  { shape: 0, roof: '#ffb703', wall: 0xb06a35 },
];
const ANGLES = [40, 88, 136, 180, 224, 272, 320].map((d) => THREE.MathUtils.degToRad(d));

export interface Circle { x: number; z: number; r: number }

export interface Spot {
  i: number;
  group: THREE.Group;
  pos: THREE.Vector3;
  yaw: number;
  /** Half extents of the wall footprint in world units. */
  hw: number;
  hd: number;
  doorHalf: number;
  /** Unit vector the front door faces. */
  facing: THREE.Vector3;
  door: THREE.Vector3;
  height: number;
  wall: number;
  roof: string;
  glass: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
  smoke: THREE.Sprite[];
  smokeOrigin: THREE.Vector3;
  lit: boolean;
}

/** Forest trees may not grow on the plaza or the path. */
export function villageKeepOut(x: number, z: number) {
  return Math.hypot(x, z) < RING_R + 7 || (z > 0 && z < PATH_END + 12 && Math.abs(x - pathX(z)) < 6.5);
}

export function localOf(p: THREE.Vector3, s: { pos: THREE.Vector3; yaw: number }) {
  const c = Math.cos(s.yaw);
  const n = Math.sin(s.yaw);
  const dx = p.x - s.pos.x;
  const dz = p.z - s.pos.z;
  return { lx: dx * c - dz * n, lz: dx * n + dz * c };
}

/** Pushes a circle of radius r at p out of an oriented box. Returns true on contact. */
export function pushOutBox(p: THREE.Vector3, cx: number, cz: number, yaw: number, hx: number, hz: number, r: number) {
  const c = Math.cos(yaw);
  const n = Math.sin(yaw);
  const dx = p.x - cx;
  const dz = p.z - cz;
  let lx = dx * c - dz * n;
  let lz = dx * n + dz * c;
  const qx = THREE.MathUtils.clamp(lx, -hx, hx);
  const qz = THREE.MathUtils.clamp(lz, -hz, hz);
  const ox = lx - qx;
  const oz = lz - qz;
  const d2 = ox * ox + oz * oz;
  if (d2 > r * r) return false;
  if (d2 > 1e-8) {
    const d = Math.sqrt(d2);
    lx = qx + (ox / d) * r;
    lz = qz + (oz / d) * r;
  } else if (hx - Math.abs(lx) < hz - Math.abs(lz)) lx = Math.sign(lx || 1) * (hx + r);
  else lz = Math.sign(lz || 1) * (hz + r);
  p.x = cx + lx * c + lz * n;
  p.z = cz - lx * n + lz * c;
  return true;
}

export function pushOutCircle(p: THREE.Vector3, x: number, z: number, r: number) {
  const dx = p.x - x;
  const dz = p.z - z;
  const d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  const d = Math.sqrt(d2) || 1e-4;
  p.x = x + (dx / d) * r;
  p.z = z + (dz / d) * r;
  return true;
}

function radialTexture(stops: [number, string][]) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) grad.addColorStop(o, col);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function cobbleTexture() {
  const S2 = 512;
  const c = document.createElement('canvas');
  c.width = c.height = S2;
  const g = c.getContext('2d')!;
  g.fillStyle = '#e8eef9';
  g.fillRect(0, 0, S2, S2);
  const rows = 8;
  const rh = S2 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * rh * 0.6;
    for (let x = -rh; x < S2 + rh; x += rh * 1.2) {
      const tone = 0.85 + Math.random() * 0.3;
      g.fillStyle = `rgb(${Math.round(206 * tone)},${Math.round(160 * tone)},${Math.round(118 * tone)})`;
      g.beginPath();
      g.roundRect(x + off + 5, r * rh + 5, rh * 1.2 - 10, rh - 10, 16);
      g.fill();
      // Snow caught on the top edge of each stone
      g.fillStyle = 'rgba(245,248,255,0.85)';
      g.beginPath();
      g.roundRect(x + off + 9, r * rh + 6, rh * 1.2 - 18, 16 + Math.random() * 14, 7);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(7, 7);
  t.anisotropy = 8;
  return t;
}

const BULB_COLORS = [0xff4d6d, 0xffd166, 0x4cc9f0, 0x80ffdb, 0xff9f1c, 0xffffff];

class Strand {
  mesh: THREE.InstancedMesh;
  mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  constructor(scene: THREE.Scene, a: THREE.Vector3, b: THREE.Vector3, sag: number) {
    const n = Math.max(8, Math.round(a.distanceTo(b) / 0.7));
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 8, 6), this.mat, n);
    const m = new THREE.Matrix4();
    const pts: THREE.Vector3[] = [];
    const col = new THREE.Color();
    for (let k = 0; k <= 24; k++) {
      const t = k / 24;
      pts.push(a.clone().lerp(b, t).setY(THREE.MathUtils.lerp(a.y, b.y, t) - sag * 4 * t * (1 - t)));
    }
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const p = a.clone().lerp(b, t).setY(THREE.MathUtils.lerp(a.y, b.y, t) - sag * 4 * t * (1 - t) - 0.1);
      m.makeTranslation(p.x, p.y, p.z);
      this.mesh.setMatrixAt(k, m);
      this.mesh.setColorAt(k, col.setHex(BULB_COLORS[k % BULB_COLORS.length]));
    }
    scene.add(this.mesh);
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x1d3a2c })));
    this.set(false);
  }
  set(on: boolean, bright = false) {
    this.mat.color.setScalar(on ? (bright ? 2.6 : 1.6) : 0.22);
  }
}

export function buildVillage(scene: THREE.Scene, bigTree: THREE.Object3D) {
  const spots: Spot[] = [];
  const circles: Circle[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  const deco = (id: string, color: number, scale: number, x: number, z: number, y = 0, rotY = 0) => {
    const o = byId[id].make(color);
    o.scale.setScalar(scale);
    o.position.set(x, y, z);
    o.rotation.y = rotY;
    o.traverse((c) => (c.castShadow = true));
    scene.add(o);
    return o;
  };

  // Houses in a ring around the tree, doors facing the plaza
  ANGLES.forEach((a, i) => {
    const plan = PLAN[i];
    const dims = SHAPES[plan.shape];
    const glass = (M.window as THREE.MeshStandardMaterial).clone();
    const house = makeHouse({
      ...dims,
      roof: plan.roof,
      seed: i * 3 + 1,
      fancy: true,
      wall: icedGingerMaterial(plan.wall),
      gable: gingerMaterial(plan.wall),
      glass,
    });
    const g = house.group;
    const pos = new THREE.Vector3(Math.sin(a) * RING_R, 0, Math.cos(a) * RING_R);
    g.position.copy(pos);
    g.scale.setScalar(S);
    const facing = new THREE.Vector3(-pos.x, 0, -pos.z).normalize();
    // Set the yaw directly: lookAt can return an equivalent Euler with rotation.y flipped.
    g.rotation.set(0, Math.atan2(facing.x, facing.z), 0);
    scene.add(g);
    const hd = (dims.d / 2) * S + 0.1;
    const door = pos.clone().addScaledVector(facing, hd);
    house.light.distance = 16;
    const smoke: THREE.Sprite[] = [];
    for (let k = 0; k < 6; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot, color: 0xdfe4ff, transparent: true, depthWrite: false, opacity: 0 }));
      g.add(s);
      smoke.push(s);
    }
    spots.push({
      i,
      group: g,
      pos,
      yaw: g.rotation.y,
      hw: (dims.w / 2) * S + 0.1,
      hd,
      doorHalf: (Math.min(0.8, dims.w * 0.26) / 2) * S + 0.3,
      facing,
      door,
      height: house.height * S,
      wall: plan.wall,
      roof: plan.roof,
      glass,
      light: house.light,
      smoke,
      smokeOrigin: house.smokeOrigin,
      lit: false,
    });

    // Presents and a lollipop beside each door
    const side = new THREE.Vector3(Math.cos(g.rotation.y), 0, -Math.sin(g.rotation.y));
    const ox = (dims.w / 2) * S - 0.5;
    const at = (lx: number, lz: number) => pos.clone().addScaledVector(side, lx).addScaledVector(facing, hd + lz);
    const lp = at(ox, 0.7);
    deco('lollipop', [0xf15bb5, 0x00bbf9, 0xfee440][i % 3], 2.6, lp.x, lp.z);
    circles.push({ x: lp.x, z: lp.z, r: 0.35 });
    const p1 = at(-ox, 0.6);
    const p2 = at(-ox + 0.75, 0.9);
    deco('present', [0x2a9d8f, 0xe63946, 0x9b5de5][i % 3], 2.3, p1.x, p1.z, 0, g.rotation.y + 0.3);
    deco('present', [0xfee440, 0x00bbf9, 0xf15bb5][i % 3], 1.6, p2.x, p2.z, 0, g.rotation.y - 0.4);
    circles.push({ x: p1.x, z: p1.z, r: 0.55 }, { x: p2.x, z: p2.z, r: 0.4 });
  });

  // Cookie cobble plaza
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_R, 64), new THREE.MeshStandardMaterial({ map: cobbleTexture(), roughness: 0.85 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  scene.add(plaza);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(PLAZA_R, 0.35, 8, 96), M.snow);
  rim.rotation.x = Math.PI / 2;
  rim.scale.z = 0.4;
  rim.receiveShadow = true;
  scene.add(rim);

  // Raised gingerbread planter around the big tree, presents on the snow inside
  const PR = 7.2;
  const wallMat = icedGingerMaterial(0xa65f2e, 6, 0.35);
  const planter = new THREE.Mesh(new THREE.CylinderGeometry(PR, PR + 0.15, 1, 64, 1, true), wallMat);
  planter.position.y = 0.5;
  planter.castShadow = planter.receiveShadow = true;
  scene.add(planter);
  const top = new THREE.Mesh(new THREE.CircleGeometry(PR, 64), M.snow);
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.95;
  top.receiveShadow = true;
  scene.add(top);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(PR, 0.32, 10, 96), M.snow);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = 1;
  lip.castShadow = lip.receiveShadow = true;
  scene.add(lip);
  bigTree.position.set(0, 0.9, 0);
  circles.push({ x: 0, z: 0, r: PR + 0.3 });
  const presentColors = [0xe63946, 0x2a9d8f, 0xfee440, 0x9b5de5, 0x00bbf9, 0xf15bb5, 0x3fa34d, 0xffffff];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3;
    const r = 4.6 + (k % 2) * 0.9;
    deco('present', presentColors[k % presentColors.length], 2.4 + (k % 3) * 0.6, Math.sin(a) * r, Math.cos(a) * r, 0.95, a * 1.7);
  }

  // Snowmen keeping watch on the plaza
  for (const a of [64, 158, 248].map((d) => THREE.MathUtils.degToRad(d))) {
    const x = Math.sin(a) * 12.5;
    const z = Math.cos(a) * 12.5;
    deco('snowman', 0, 2.6, x, z, 0, Math.atan2(-x, -z) + Math.PI);
    circles.push({ x, z, r: 0.7 });
  }

  // Candy cane lamps with warm pools of light on the snow
  const poolTex = radialTexture([[0, 'rgba(255,200,120,1)'], [0.35, 'rgba(255,170,80,0.55)'], [1, 'rgba(255,150,60,0)']]);
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 });
  const poolGeo = new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2);
  const lampScale = 1.35;
  const addLamp = (x: number, z: number, toX: number, toZ: number) => {
    const lamp = makeCaneLamp();
    lamp.scale.setScalar(lampScale);
    lamp.position.set(x, 0, z);
    lamp.rotation.y = Math.atan2(-(toZ - z), toX - x);
    scene.add(lamp);
    const bulb = new THREE.Vector3(0.7 * lampScale, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), lamp.rotation.y);
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(x + bulb.x, 0.06, z + bulb.z);
    scene.add(pool);
    circles.push({ x, z, r: 0.25 });
  };
  for (const d of [64, 112, 158, 202, 248, 296, 12, 348]) {
    const a = THREE.MathUtils.degToRad(d);
    addLamp(Math.sin(a) * 14.6, Math.cos(a) * 14.6, 0, 0);
  }
  for (let z = 24, k = 0; z < PATH_END; z += 8, k++) {
    const s = k % 2 ? 1 : -1;
    const x = pathX(z) + s * 2.4;
    addLamp(x, z, pathX(z), z);
  }

  // Trodden path through the forest with cookie stepping stones
  const pathPts: number[] = [];
  const idx: number[] = [];
  const steps = 90;
  for (let k = 0; k <= steps; k++) {
    const z = PLAZA_R - 1 + (k / steps) * (PATH_END + 14 - PLAZA_R);
    const half = 1.7 + Math.sin(z * 0.3) * 0.15;
    pathPts.push(pathX(z) - half, 0.025, z, pathX(z) + half, 0.025, z);
    if (k) idx.push((k - 1) * 2, k * 2, (k - 1) * 2 + 1, (k - 1) * 2 + 1, k * 2, k * 2 + 1);
  }
  const pathGeo = new THREE.BufferGeometry();
  pathGeo.setAttribute('position', new THREE.Float32BufferAttribute(pathPts, 3));
  pathGeo.setIndex(idx);
  pathGeo.computeVertexNormals();
  const pathMesh = new THREE.Mesh(pathGeo, new THREE.MeshStandardMaterial({ color: 0xc9d3ec, roughness: 1, side: THREE.DoubleSide }));
  pathMesh.receiveShadow = true;
  scene.add(pathMesh);
  const stoneCount = Math.floor((PATH_END + 10 - PLAZA_R) / 1.25);
  const stones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 20), M.cookie, stoneCount);
  const m = new THREE.Matrix4();
  for (let k = 0; k < stoneCount; k++) {
    const z = PLAZA_R + 0.5 + k * 1.25;
    m.makeTranslation(pathX(z) + (k % 2 ? 0.45 : -0.45), 0.0, z);
    stones.setMatrixAt(k, m);
  }
  stones.receiveShadow = true;
  scene.add(stones);

  // String lights from the tree top to every roof, and from roof to roof
  const treeStrands: Strand[] = [];
  const ringStrands: Strand[] = [];
  const peak = (s: Spot, toward: THREE.Vector3) => {
    const side = new THREE.Vector3(Math.cos(s.yaw), 0, -Math.sin(s.yaw));
    const sign = Math.sign(side.dot(toward.clone().sub(s.pos))) || 1;
    return s.pos.clone().addScaledVector(side, sign * (s.hw - 0.3)).setY(s.height - 0.25);
  };
  for (const s of spots) {
    const dir = s.pos.clone().normalize();
    treeStrands.push(new Strand(scene, dir.clone().multiplyScalar(2.2).setY(15.5), s.pos.clone().addScaledVector(s.facing, 0.6).setY(s.height + 0.1), 1.8));
  }
  spots.forEach((s, i) => {
    const n = spots[(i + 1) % spots.length];
    ringStrands.push(new Strand(scene, peak(s, n.pos), peak(n, s.pos), 1.2));
  });

  // Warm light spilling from every door onto the snow; brighter once the house is lit
  const doorPools = spots.map((s) => {
    const mat = poolMat.clone();
    const pool = new THREE.Mesh(poolGeo, mat);
    pool.scale.setScalar(0.8);
    pool.position.copy(s.door).addScaledVector(s.facing, 1.6).setY(0.07);
    scene.add(pool);
    return mat;
  });

  const star = bigTree.userData.star as THREE.Mesh;
  const starMat = star.material as THREE.MeshStandardMaterial;
  let win = false;

  updaters.push((_, t) => {
    for (const s of spots) {
      s.light.intensity = (s.lit ? (win ? 24 : 16) : 3.5) + Math.sin(t * 6 + s.i) * (s.lit ? 1.5 : 0.3);
      s.glass.emissiveIntensity = s.lit ? (win ? 4.2 + Math.sin(t * 3 + s.i) * 0.4 : 3.4) : 0.9 + Math.sin(t * 1.3 + s.i) * 0.08;
      for (const [k, sp] of s.smoke.entries()) {
        const p = (t * 0.22 + k / s.smoke.length + s.i * 0.13) % 1;
        sp.position.copy(s.smokeOrigin).add(new THREE.Vector3(Math.sin(p * 5 + s.i) * 0.3, p * 3, 0));
        sp.scale.setScalar(0.4 + p * 1.2);
        (sp.material as THREE.SpriteMaterial).opacity = (s.lit ? 0.4 : 0.18) * (1 - p);
      }
    }
    doorPools.forEach((m, k) => (m.opacity = spots[k].lit ? (win ? 0.95 : 0.7) : 0.3));
    starMat.emissiveIntensity = win ? 2.6 + Math.sin(t * 4) * 0.4 : 1.2;
  });

  return {
    spots,
    circles,
    update: (dt: number, t: number) => updaters.forEach((u) => u(dt, t)),
    get litCount() {
      return spots.filter((s) => s.lit).length;
    },
    setLit(i: number, on = true) {
      spots[i].lit = on;
      treeStrands[i].set(on || win, win);
      spots.forEach((s, k) => ringStrands[k].set(win || (s.lit && spots[(k + 1) % spots.length].lit), win));
    },
    setWin(on: boolean) {
      win = on;
      spots.forEach((s) => this.setLit(s.i, s.lit));
    },
  };
}

export type VillageData = ReturnType<typeof buildVillage>;
