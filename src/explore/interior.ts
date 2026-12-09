import * as THREE from 'three';
import { M, icedGingerMaterial, caneMaterial, CANDY_COLORS } from '../materials';
import { byId } from '../builder/components';
import { makeCandy, type CandyKind } from '../candy';
import type { Circle } from './village';

export const ROOM = { w: 12, d: 10, h: 6, door: 1.4 };

export interface Box { x: number; z: number; hx: number; hz: number }
export interface Pickup { obj: THREE.Object3D; base: THREE.Vector3; taken: number; kind: CandyKind; size: number }

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat?: [number, number]) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

const plankTex = canvasTex(512, (g, s) => {
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    for (let x = -(r % 2) * 170; x < s; x += 340) {
      const tone = 0.85 + Math.random() * 0.25;
      g.fillStyle = `rgb(${Math.round(150 * tone)},${Math.round(92 * tone)},${Math.round(52 * tone)})`;
      g.fillRect(x, (r * s) / rows, 340, s / rows);
      g.strokeStyle = 'rgba(60,30,10,0.25)';
      g.lineWidth = 2;
      for (let k = 0; k < 5; k++) {
        const y = (r * s) / rows + 8 + Math.random() * (s / rows - 16);
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 100, y + 6, x + 220, y - 6, x + 340, y);
        g.stroke();
      }
      g.strokeStyle = 'rgba(40,18,6,0.7)';
      g.lineWidth = 4;
      g.strokeRect(x, (r * s) / rows, 340, s / rows);
    }
  }
}, [2, 2]);

const rugTex = canvasTex(512, (g, s) => {
  const rings = ['#c8202f', '#fff6ea', '#c8202f', '#fff6ea', '#2a9d8f', '#fff6ea', '#c8202f', '#fff6ea', '#c8202f'];
  rings.forEach((col, i) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(s / 2, s / 2, (s / 2) * (1 - i / rings.length), 0, Math.PI * 2);
    g.fill();
  });
  g.strokeStyle = 'rgba(255,255,255,0.5)';
  g.setLineDash([6, 8]);
  g.lineWidth = 3;
  for (let i = 1; i < 9; i += 2) {
    g.beginPath();
    g.arc(s / 2, s / 2, (s / 2) * (1 - i / 9) - 6, 0, Math.PI * 2);
    g.stroke();
  }
});

const frostTex = canvasTex(256, (g, s) => {
  const grad = g.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#16306e');
  grad.addColorStop(1, '#4a78c4');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  // Distant snowy hills and a pine silhouette through the glass
  g.fillStyle = '#c9d8f5';
  g.beginPath();
  g.moveTo(0, s * 0.78);
  g.quadraticCurveTo(s * 0.35, s * 0.62, s * 0.6, s * 0.74);
  g.quadraticCurveTo(s * 0.82, s * 0.82, s, s * 0.7);
  g.lineTo(s, s);
  g.lineTo(0, s);
  g.fill();
  g.fillStyle = '#1d4a3c';
  g.beginPath();
  g.moveTo(s * 0.72, s * 0.3);
  g.lineTo(s * 0.86, s * 0.76);
  g.lineTo(s * 0.58, s * 0.76);
  g.fill();
  // Frost creeping in from the corners
  const frost = g.createRadialGradient(s / 2, s / 2, s * 0.25, s / 2, s / 2, s * 0.75);
  frost.addColorStop(0, 'rgba(235,245,255,0)');
  frost.addColorStop(1, 'rgba(235,245,255,0.95)');
  g.fillStyle = frost;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = 'rgba(255,255,255,0.8)';
  g.lineWidth = 1.5;
  for (let k = 0; k < 40; k++) {
    const corner = k % 4;
    let x = corner % 2 ? s : 0;
    let y = corner > 1 ? s : 0;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += (corner % 2 ? -1 : 1) * (6 + Math.random() * 12);
      y += (corner > 1 ? -1 : 1) * (Math.random() * 14 - 2);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let k = 0; k < 30; k++) {
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.arc(Math.random() * s, Math.random() * s * 0.7, 1 + Math.random() * 1.5, 0, 7);
    g.fill();
  }
});

const brickTex = canvasTex(256, (g, s) => {
  g.fillStyle = '#fff7ee';
  g.fillRect(0, 0, s, s);
  const rows = 8;
  const bh = s / rows;
  for (let r = 0; r < rows; r++) {
    for (let x = -(r % 2) * bh; x < s; x += bh * 2) {
      const tone = 0.85 + Math.random() * 0.3;
      g.fillStyle = `rgb(${Math.round(172 * tone)},${Math.round(70 * tone)},${Math.round(48 * tone)})`;
      g.beginPath();
      g.roundRect(x + 3, r * bh + 3, bh * 2 - 6, bh - 6, 5);
      g.fill();
    }
  }
}, [1.5, 1.2]);

const fillTex = (seed: number) =>
  canvasTex(128, (g, s) => {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, s, s);
    for (let k = 0; k < 70; k++) {
      g.fillStyle = `#${CANDY_COLORS[(k + seed) % CANDY_COLORS.length].toString(16).padStart(6, '0')}`;
      g.beginPath();
      g.arc(Math.random() * s, Math.random() * s, 7 + Math.random() * 6, 0, 7);
      g.fill();
    }
  });

const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, roughness: 0.05, clearcoat: 1, depthWrite: false });
const jarGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.75, 24, 1, true);
const fillGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.5, 20);
const lidGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.1, 24);
const fillMats = [0, 2, 4].map((s) => new THREE.MeshStandardMaterial({ map: fillTex(s), roughness: 0.4 }));

function jar(seed: number) {
  const g = new THREE.Group();
  const fill = new THREE.Mesh(fillGeo, fillMats[seed % fillMats.length]);
  fill.position.y = 0.27;
  const glass = new THREE.Mesh(jarGeo, glassMat);
  glass.position.y = 0.38;
  glass.renderOrder = 2;
  const lid = new THREE.Mesh(lidGeo, new THREE.MeshStandardMaterial({ color: CANDY_COLORS[seed % CANDY_COLORS.length], roughness: 0.4 }));
  lid.position.y = 0.8;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M.icing);
  knob.position.y = 0.88;
  g.add(fill, glass, lid, knob);
  return g;
}

const KINDS: CandyKind[] = ['cane', 'gum', 'mint', 'star', 'bonbon', 'lollipop'];

export function buildRoom(index: number, wallColor: number, accent: string) {
  const { w, d, h } = ROOM;
  wallColor = new THREE.Color(wallColor).multiplyScalar(0.55).getHex();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x120805);
  const boxes: Box[] = [];
  const circles: Circle[] = [];
  const updaters: ((dt: number, t: number) => void)[] = [];
  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => {
    o.position.set(x, y, z);
    o.traverse((c) => {
      if (c instanceof THREE.Mesh) c.receiveShadow = true;
    });
    scene.add(o);
    return o;
  };
  const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[]) => new THREE.Mesh(geo, mat);

  // Shell: plank floor, wood ceiling, iced gingerbread walls. The front wall is a low cutaway.
  add(mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: plankTex, roughness: 0.6 })), 0, 0, 0).rotation.x = -Math.PI / 2;
  add(mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: plankTex, color: 0x9a7a66, roughness: 0.9 })), 0, h, 0).rotation.x = Math.PI / 2;
  add(mesh(new THREE.PlaneGeometry(w, h), icedGingerMaterial(wallColor, 2, 1)), 0, h / 2, -d / 2);
  add(mesh(new THREE.PlaneGeometry(d, h), icedGingerMaterial(wallColor, 1.67, 1)), -w / 2, h / 2, 0).rotation.y = Math.PI / 2;
  add(mesh(new THREE.PlaneGeometry(d, h), icedGingerMaterial(wallColor, 1.67, 1)), w / 2, h / 2, 0).rotation.y = -Math.PI / 2;
  for (const [len, x, z, ry] of [[w, 0, -d / 2 + 0.06, 0], [d, -w / 2 + 0.06, 0, Math.PI / 2], [d, w / 2 - 0.06, 0, Math.PI / 2]] as const) {
    add(mesh(new THREE.BoxGeometry(len, 0.3, 0.12), M.icing), x, 0.15, z).rotation.y = ry;
  }
  const stubMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.8 });
  const stubLen = w / 2 - ROOM.door;
  for (const s of [-1, 1]) {
    add(mesh(new THREE.BoxGeometry(stubLen, 0.7, 0.3), stubMat), s * (ROOM.door + stubLen / 2), 0.35, d / 2);
    add(mesh(new THREE.BoxGeometry(stubLen + 0.1, 0.1, 0.4), M.icing), s * (ROOM.door + stubLen / 2), 0.72, d / 2);
  }
  add(mesh(new THREE.PlaneGeometry(2.2, 1.1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x7a2e1c, roughness: 1 })), 0, 0.01, d / 2 - 0.7);

  // Brick fireplace with a mantle, stockings and a crackling fire: the room's main light
  const fz = -d / 2;
  add(mesh(new THREE.BoxGeometry(4, 3.1, 1), new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.8 })), 0, 1.55, fz + 0.5);
  boxes.push({ x: 0, z: fz + 0.5, hx: 2.1, hz: 0.6 });
  add(mesh(new THREE.PlaneGeometry(2.1, 1.7), new THREE.MeshBasicMaterial({ color: 0x1a0703 })), 0, 0.95, fz + 1.01);
  for (const [bw, bh, x, y] of [[2.4, 0.16, 0, 1.85], [0.16, 1.8, -1.12, 0.9], [0.16, 1.8, 1.12, 0.9]] as const) add(mesh(new THREE.BoxGeometry(bw, bh, 0.12), M.icing), x, y, fz + 1.04);
  add(mesh(new THREE.BoxGeometry(4.6, 0.26, 1.5), M.icing), 0, 3.18, fz + 0.65);
  add(mesh(new THREE.BoxGeometry(4.4, 0.16, 1.8), new THREE.MeshStandardMaterial({ color: 0x5a3020, roughness: 0.7 })), 0, 0.08, fz + 1.1);
  add(mesh(new THREE.BoxGeometry(4.62, 0.12, 0.04), caneMaterial(10)), 0, 3.18, fz + 1.41);
  const drip = new THREE.SphereGeometry(0.07, 8, 6);
  for (let x = -2.2; x <= 2.21; x += 0.22) add(mesh(drip, M.icing), x, 3.04, fz + 1.4).scale.y = 1.2 + Math.abs(Math.sin(x * 7)) * 0.9;
  const stocking = new THREE.MeshStandardMaterial({ color: 0xc8202f, roughness: 0.8 });
  for (const x of [-1.5, 0, 1.5]) {
    const st = new THREE.Group();
    st.add(mesh(new THREE.BoxGeometry(0.34, 0.6, 0.12), stocking));
    st.children[0].position.y = -0.3;
    const toe = mesh(new THREE.BoxGeometry(0.3, 0.2, 0.12), stocking);
    toe.position.set(0.12, -0.55, 0);
    const cuff = mesh(new THREE.BoxGeometry(0.4, 0.16, 0.16), M.snow);
    st.add(toe, cuff);
    add(st, x, 3.0, fz + 1.42);
  }
  for (const [x, rz] of [[-0.3, 0.3], [0.3, -0.3]] as const) {
    const log = add(mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.3, 10), M.trunk), x * 0.4, 0.3, fz + 1.25);
    log.rotation.z = Math.PI / 2 + rz;
  }
  const flames: THREE.Mesh[] = [];
  const outer = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.55, 0.12), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const inner = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.15, 0.4), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  [[-0.35, 0.7, outer], [0.3, 0.6, outer], [0, 0.95, outer], [-0.12, 0.55, inner], [0.15, 0.5, inner]].forEach(([x, hgt, mat], k) => {
    const f = add(mesh(new THREE.ConeGeometry(0.24, 1, 10).translate(0, 0.5, 0), mat as THREE.Material), x as number, 0.3, fz + 1.3 + (k % 2) * 0.06);
    f.scale.y = hgt as number;
    flames.push(f);
  });
  const fire = new THREE.PointLight(0xff9a50, 24, 20, 1.3);
  fire.position.set(0, 1.3, fz + 2.8);
  scene.add(fire);
  updaters.push((_, t) => {
    const flick = Math.sin(t * 17) * 0.5 + Math.sin(t * 29 + 1) * 0.3 + Math.sin(t * 7) * 0.2;
    fire.intensity = 24 + flick * 5;
    flames.forEach((f, k) => {
      f.scale.x = f.scale.z = 1 + Math.sin(t * (11 + k * 3) + k) * 0.12;
      f.rotation.y = t * (1 + k * 0.3);
    });
  });
  const wreath = byId.wreath.make(0);
  wreath.scale.setScalar(3.4);
  wreath.rotation.x = Math.PI / 2;
  add(wreath, 0, 4.5, fz + 0.04);

  // Candy jar shelves on the left wall
  const shelfMat = new THREE.MeshStandardMaterial({ color: 0x7a4422, roughness: 0.7 });
  for (const y of [1.55, 2.75]) {
    add(mesh(new THREE.BoxGeometry(0.85, 0.1, 4), shelfMat), -w / 2 + 0.43, y, -0.8);
    add(mesh(new THREE.BoxGeometry(0.87, 0.06, 4.02), M.icing), -w / 2 + 0.43, y + 0.07, -0.8);
    [-2.2, -1.4, 0.8].forEach((z, k) => {
      const j = jar(index + k + (y > 2 ? 1 : 0));
      j.scale.setScalar(0.85 + ((k + index) % 3) * 0.12);
      add(j, -w / 2 + 0.45, y + 0.1, z);
    });
  }
  boxes.push({ x: -w / 2 + 0.43, z: -0.8, hx: 0.45, hz: 2 });

  // Frosted windows on the right wall
  const frost = new THREE.MeshBasicMaterial({ map: frostTex, color: new THREE.Color(1.15, 1.15, 1.2) });
  for (const z of [-2, 2]) {
    const win = add(mesh(new THREE.PlaneGeometry(1.7, 1.9), frost), w / 2 - 0.02, 2.7, z);
    win.rotation.y = -Math.PI / 2;
    for (const [bw, bh, dy, dz] of [[0.14, 2.1, 0, -0.92], [0.14, 2.1, 0, 0.92], [0.14, 0.14, 1.02, 0], [0.08, 1.9, 0, 0]] as const) {
      const f = add(mesh(new THREE.BoxGeometry(0.1, bh, bw === 0.14 && bh === 0.14 ? 1.98 : bw), M.icing), w / 2 - 0.05, 2.7 + dy, z + dz);
      f.rotation.y = 0;
    }
    add(mesh(new THREE.BoxGeometry(0.1, 0.08, 1.7), M.icing), w / 2 - 0.05, 2.7, z);
    add(mesh(new THREE.BoxGeometry(0.4, 0.14, 2.1), M.snow), w / 2 - 0.2, 1.68, z);
  }

  // Small decorated tree in the back corner with presents
  const tree = byId.tree.make(0);
  tree.scale.setScalar(3.6);
  add(tree, w / 2 - 1.5, 0, fz + 1.6);
  circles.push({ x: w / 2 - 1.5, z: fz + 1.6, r: 1.2 });
  [[0x2a9d8f, -0.9, 0.9], [0xf15bb5, 0.6, 1.2], [0xfee440, -1.3, -0.2]].forEach(([c, dx, dz], k) => {
    const p = byId.present.make(c);
    p.scale.setScalar(1.8 + k * 0.3);
    p.rotation.y = k * 0.7;
    add(p, w / 2 - 1.5 + dx, 0, fz + 1.6 + dz);
  });

  // Round rug and a cookie table on candy cane legs
  add(mesh(new THREE.CircleGeometry(2.6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 1 })), 0.6, 0.015, 0.6);
  const tx = -3;
  const tz = 1.8;
  add(mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.16, 36), M.cookie), tx, 1.25, tz);
  add(mesh(new THREE.TorusGeometry(1.15, 0.07, 8, 40).rotateX(Math.PI / 2), M.icing), tx, 1.3, tz);
  const legMat = caneMaterial(2);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 10), legMat), tx + Math.cos(a) * 0.75, 0.6, tz + Math.sin(a) * 0.75);
  }
  const plate = add(mesh(new THREE.CylinderGeometry(0.45, 0.35, 0.06, 24), M.icing), tx + 0.4, 1.36, tz - 0.3);
  plate.castShadow = true;
  add(jar(index + 5), tx - 0.4, 1.33, tz + 0.2).scale.setScalar(0.8);
  circles.push({ x: tx, z: tz, r: 1.2 });

  // Cosy armchair facing the fire
  const velvet = new THREE.MeshStandardMaterial({ color: 0x9e1f2c, roughness: 0.85 });
  const chair = new THREE.Group();
  for (const [bw, bh, bd, x, y, z] of [[1.6, 0.5, 1.4, 0, 0.45, 0], [1.6, 1.3, 0.35, 0, 1.0, 0.55], [0.3, 0.8, 1.4, -0.75, 0.8, 0], [0.3, 0.8, 1.4, 0.75, 0.8, 0]] as const) {
    const part = mesh(new THREE.BoxGeometry(bw, bh, bd), velvet);
    part.position.set(x, y, z);
    part.castShadow = true;
    chair.add(part);
  }
  const cushion = mesh(new THREE.BoxGeometry(1.15, 0.18, 1.0), M.icing);
  cushion.position.set(0, 0.78, -0.1);
  chair.add(cushion);
  chair.rotation.y = 0.5;
  add(chair, 3.4, 0, 1.2);
  circles.push({ x: 3.4, z: 1.2, r: 0.95 });

  // Ceiling beams
  const beamMat = new THREE.MeshStandardMaterial({ color: 0x5a3018, roughness: 0.8 });
  for (const z of [-3, 0, 3]) add(mesh(new THREE.BoxGeometry(w, 0.35, 0.4), beamMat), 0, h - 0.18, z);

  // Pendant lamp
  add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.2, 6), M.chocolate), 0.6, h - 0.6, 0.6);
  add(mesh(new THREE.ConeGeometry(0.55, 0.45, 20, 1, true), new THREE.MeshStandardMaterial({ color: accent, side: THREE.DoubleSide, roughness: 0.5 })), 0.6, h - 1.3, 0.6);
  add(mesh(new THREE.SphereGeometry(0.16, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.3, 0.9) })), 0.6, h - 1.5, 0.6);
  const lamp = new THREE.PointLight(0xffc58a, 9, 16, 1.4);
  lamp.position.set(0.6, h - 1.7, 0.6);
  scene.add(lamp);
  scene.add(new THREE.HemisphereLight(0xffe2c4, 0x5a3324, 0.4));
  const winLight = new THREE.DirectionalLight(0x8fb0ff, 0.5);
  winLight.position.set(10, 6, 0);
  scene.add(winLight);

  // Candy to collect, each in a different spot
  const spots: [number, number, number, number?][] = [
    [tx + 0.85, 2.05, tz + 0.2, 0.9],
    [0.9, 0.75, 0.9],
    [-1.3, 3.8, fz + 0.65],
    [w / 2 - 3.2, 0.75, fz + 1.0],
    [-w / 2 + 0.5, 2.0, -0.3, 0.75],
  ];
  const pickups: Pickup[] = spots.map(([x, y, z, size = 1.3], k) => {
    const kind = KINDS[(k + index) % KINDS.length];
    const obj = makeCandy(kind, index * 5 + k);
    obj.scale.setScalar(size);
    add(obj, x, y, z);
    return { obj, base: new THREE.Vector3(x, y, z), taken: 0, kind, size };
  });
  updaters.push((dt, t) => {
    pickups.forEach((p, k) => {
      if (p.taken > 0) {
        p.taken = Math.min(1, p.taken + dt * 3);
        p.obj.scale.setScalar(p.size * (1 - p.taken));
        p.obj.position.y = p.base.y + p.taken * 1.5;
        p.obj.visible = p.taken < 1;
      } else {
        p.obj.position.y = p.base.y + Math.sin(t * 2.4 + k) * 0.12;
      }
      p.obj.rotation.y = t * 1.6 + k + p.taken * 12;
    });
  });

  return {
    scene,
    boxes,
    circles,
    pickups,
    left: () => pickups.filter((p) => p.taken === 0).length,
    update: (dt: number, t: number) => updaters.forEach((u) => u(dt, t)),
  };
}

export type Room = ReturnType<typeof buildRoom>;
