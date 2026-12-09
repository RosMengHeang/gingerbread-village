import * as THREE from 'three';
import { M, caneMaterial, peppermintTexture } from '../materials';
import { makeCaneLamp } from '../houses';
import { Player } from '../player';

export const SWATCHES = [0xe63946, 0xf15bb5, 0x9b5de5, 0x00bbf9, 0x2a9d8f, 0x3fa34d, 0xfee440, 0xf4a261, 0xffffff, 0x5a2d0c];

export interface CompDef {
  id: string;
  name: string;
  /** surface: sticks flat to whatever it is dropped on. upright: stands on the ground, leaning against walls. */
  mount: 'surface' | 'upright';
  colorable?: boolean;
  defaultColor?: number;
  make(color: number): THREE.Object3D;
  thumb?: string;
}

const candyMats = new Map<number, THREE.Material>();
function candy(color: number) {
  let m = candyMats.get(color);
  if (!m) {
    m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.8, sheen: 0.4, sheenColor: new THREE.Color(0xffffff) });
    candyMats.set(color, m);
  }
  return m;
}

const swirlMats = new Map<number, THREE.Material>();
function swirl(color: number) {
  let m = swirlMats.get(color);
  if (!m) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = `#${color.toString(16).padStart(6, '0')}`;
    g.lineWidth = 11;
    g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      for (let a = 0; a < Math.PI * 5; a += 0.08) {
        const r = (a / (Math.PI * 5)) * 62;
        const ang = a + (k * Math.PI * 2) / 3;
        g.lineTo(64 + Math.cos(ang) * r, 64 + Math.sin(ang) * r);
      }
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.2, clearcoat: 1 });
    swirlMats.set(color, m);
  }
  return m;
}

const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};
const group = (...children: THREE.Object3D[]) => {
  const g = new THREE.Group();
  g.add(...children);
  return g;
};

function starShape(outer: number, inner: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

class CaneCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const s = 0.7;
    if (t < s) return target.set(0, (t / s) * 0.75, 0);
    const a = ((t - s) / (1 - s)) * Math.PI;
    return target.set(0.14 - Math.cos(a) * 0.14, 0.75 + Math.sin(a) * 0.14, 0);
  }
}

// Shared geometry and materials so placing hundreds of parts stays cheap.
const G = {
  gum: new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1),
  button: new THREE.SphereGeometry(0.1, 20, 10).scale(1, 0.35, 1).translate(0, 0.035, 0),
  icing: new THREE.SphereGeometry(0.07, 14, 10).scale(1, 0.8, 1).translate(0, 0.03, 0),
  mint: new THREE.CylinderGeometry(0.18, 0.18, 0.06, 32).translate(0, 0.03, 0),
  star: new THREE.ExtrudeGeometry(starShape(0.22, 0.1), { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }).rotateX(-Math.PI / 2).translate(0, 0.02, 0),
  wreath: new THREE.TorusGeometry(0.2, 0.07, 10, 28).rotateX(Math.PI / 2).translate(0, 0.07, 0),
  berry: new THREE.SphereGeometry(0.035, 8, 6),
  bow: new THREE.ConeGeometry(0.06, 0.12, 8),
  bar: new THREE.BoxGeometry(0.42, 0.06, 0.3).translate(0, 0.03, 0),
  barSquare: new THREE.BoxGeometry(0.11, 0.035, 0.11),
  stick: new THREE.CylinderGeometry(0.02, 0.02, 0.6, 8).translate(0, 0.3, 0),
  pop: new THREE.CylinderGeometry(0.18, 0.18, 0.06, 32).rotateX(Math.PI / 2).rotateY(Math.PI),
  cane: new THREE.TubeGeometry(new CaneCurve(), 48, 0.05, 10),
  present: new THREE.BoxGeometry(0.36, 0.32, 0.36).translate(0, 0.16, 0),
  ribbonA: new THREE.BoxGeometry(0.38, 0.33, 0.07).translate(0, 0.16, 0),
  ribbonB: new THREE.BoxGeometry(0.07, 0.33, 0.38).translate(0, 0.16, 0),
  loop: new THREE.TorusGeometry(0.06, 0.02, 6, 14),
  ball: new THREE.SphereGeometry(1, 24, 16),
  carrot: new THREE.ConeGeometry(0.03, 0.14, 8).rotateX(Math.PI / 2),
  hat: new THREE.CylinderGeometry(0.09, 0.09, 0.14, 16),
  brim: new THREE.CylinderGeometry(0.14, 0.14, 0.02, 16),
  scarf: new THREE.TorusGeometry(0.15, 0.035, 8, 20).rotateX(Math.PI / 2),
};
const pepTex = peppermintTexture();
const mintMats = [M.icing, new THREE.MeshPhysicalMaterial({ map: pepTex, roughness: 0.15, clearcoat: 1 }), M.icing];
const starMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb400, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.3 });
const caneMat = caneMaterial(10);
const coal = new THREE.MeshStandardMaterial({ color: 0x15151a, roughness: 0.9 });
const orange = new THREE.MeshStandardMaterial({ color: 0xff8c1a, roughness: 0.6 });
const milkChoc = new THREE.MeshStandardMaterial({ color: 0x6b3518, roughness: 0.4 });

// Expensive models are built once and cloned.
let kidProto: THREE.Object3D | null = null;
let lampProto: THREE.Object3D | null = null;
let treeProto: THREE.Object3D | null = null;

function makeTree() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8).translate(0, 0.1, 0), M.trunk));
  for (let i = 0; i < 3; i++) {
    const r = 0.38 - i * 0.09;
    const h = 0.42 - i * 0.05;
    const y = 0.18 + i * 0.24;
    g.add(mesh(new THREE.ConeGeometry(r, h, 9).translate(0, y + h / 2, 0), M.pine));
    g.add(mesh(new THREE.ConeGeometry(r * 0.5, h * 0.4, 9).translate(0, y + h * 0.8, 0), M.snow));
  }
  const top = mesh(new THREE.ExtrudeGeometry(starShape(0.09, 0.04), { depth: 0.03, bevelEnabled: false }).center(), starMat, 0, 1.0, 0);
  g.add(top);
  const bulbColors = [0xff4d6d, 0xffd166, 0x4cc9f0, 0x80ffdb];
  for (let i = 0; i < 12; i++) {
    const y = 0.25 + (i / 12) * 0.62;
    const rad = 0.36 * (1 - (y - 0.2) / 0.85) + 0.02;
    const a = i * 2.4;
    const c = bulbColors[i % 4];
    const b = mesh(G.berry, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2 }), Math.cos(a) * rad, y, Math.sin(a) * rad);
    g.add(b);
  }
  return g;
}

export const COMPONENTS: CompDef[] = [
  { id: 'gumdrop', name: 'Gumdrop', mount: 'surface', colorable: true, defaultColor: 0xe63946, make: (c) => group(mesh(G.gum, candy(c))) },
  { id: 'button', name: 'Candy button', mount: 'surface', colorable: true, defaultColor: 0x00bbf9, make: (c) => group(mesh(G.button, candy(c))) },
  { id: 'icing', name: 'Icing dot', mount: 'surface', colorable: true, defaultColor: 0xffffff, make: (c) => group(mesh(G.icing, c === 0xffffff ? M.icing : candy(c))) },
  { id: 'peppermint', name: 'Peppermint', mount: 'surface', make: () => group(mesh(G.mint, mintMats)) },
  { id: 'star', name: 'Gold star', mount: 'surface', make: () => group(mesh(G.star, starMat)) },
  {
    id: 'wreath',
    name: 'Wreath',
    mount: 'surface',
    make: () => {
      const g = group(mesh(G.wreath, M.pine));
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(mesh(G.berry, M.red, Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.2));
      }
      for (const s of [-1, 1]) {
        const b = mesh(G.bow, M.red, s * 0.06, 0.1, 0.24);
        b.rotation.z = (s * Math.PI) / 2;
        g.add(b);
      }
      return g;
    },
  },
  {
    id: 'chocolate',
    name: 'Chocolate tile',
    mount: 'surface',
    make: () => {
      const g = group(mesh(G.bar, M.chocolate));
      for (let x = -1; x <= 1; x++) for (let z = -0.5; z <= 0.5; z++) g.add(mesh(G.barSquare, milkChoc, x * 0.13, 0.07, z * 0.13));
      return g;
    },
  },
  {
    id: 'lollipop',
    name: 'Lollipop',
    mount: 'upright',
    colorable: true,
    defaultColor: 0xf15bb5,
    make: (c) => group(mesh(G.stick, M.icing), mesh(G.pop, [M.icing, swirl(c), swirl(c)], 0, 0.72, 0)),
  },
  { id: 'cane', name: 'Candy cane', mount: 'upright', make: () => group(mesh(G.cane, caneMat)) },
  {
    id: 'present',
    name: 'Present',
    mount: 'upright',
    colorable: true,
    defaultColor: 0x2a9d8f,
    make: (c) => {
      const g = group(mesh(G.present, candy(c)), mesh(G.ribbonA, M.gold), mesh(G.ribbonB, M.gold));
      for (const s of [-1, 1]) {
        const l = mesh(G.loop, M.gold, s * 0.06, 0.37, 0);
        l.rotation.y = Math.PI / 2;
        l.rotation.x = s * 0.5;
        g.add(l);
      }
      return g;
    },
  },
  {
    id: 'snowman',
    name: 'Snowman',
    mount: 'upright',
    make: () => {
      const g = new THREE.Group();
      [[0.22, 0.2], [0.16, 0.52], [0.12, 0.76]].forEach(([r, y]) => {
        const b = mesh(G.ball, M.snow, 0, y, 0);
        b.scale.setScalar(r);
        g.add(b);
      });
      g.add(mesh(G.carrot, orange, 0, 0.76, 0.17));
      for (const s of [-1, 1]) {
        const e = mesh(G.ball, coal, s * 0.045, 0.8, 0.105);
        e.scale.setScalar(0.018);
        g.add(e);
      }
      for (const y of [0.45, 0.53, 0.61]) {
        const b = mesh(G.ball, coal, 0, y, 0.155);
        b.scale.setScalar(0.02);
        g.add(b);
      }
      g.add(mesh(G.scarf, M.red, 0, 0.66, 0));
      g.add(mesh(G.brim, coal, 0, 0.87, 0), mesh(G.hat, coal, 0, 0.94, 0));
      return g;
    },
  },
  { id: 'tree', name: 'Pine tree', mount: 'upright', make: () => (treeProto ??= makeTree()).clone() },
  {
    id: 'kid',
    name: 'Gingerbread kid',
    mount: 'upright',
    make: () => {
      if (!kidProto) {
        const p = new Player();
        p.update(1, 0, 0, true);
        p.group.scale.setScalar(0.34);
        kidProto = group(p.group);
      }
      return kidProto.clone();
    },
  },
  {
    id: 'lamp',
    name: 'Candy lamp',
    mount: 'upright',
    make: () => {
      if (!lampProto) {
        const l = makeCaneLamp();
        l.scale.setScalar(0.42);
        lampProto = group(l);
      }
      return lampProto.clone();
    },
  },
];

export const byId: Record<string, CompDef> = Object.fromEntries(COMPONENTS.map((c) => [c.id, c]));

export function renderThumbnails(size = 112) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(size, size, false);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7fb0, 2.2));
  const key = new THREE.DirectionalLight(0xfff2dd, 2.6);
  key.position.set(2, 4, 3);
  scene.add(key);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  for (const def of COMPONENTS) {
    const o = def.make(def.defaultColor ?? SWATCHES[0]);
    scene.add(o);
    box.setFromObject(o);
    box.getCenter(center);
    const s = box.getSize(new THREE.Vector3()).length();
    const dir = def.mount === 'surface' ? new THREE.Vector3(0.15, 1, 0.8) : new THREE.Vector3(0.45, 0.3, 1);
    cam.position.copy(center).addScaledVector(dir.normalize(), s * 1.75);
    cam.lookAt(center);
    r.render(scene, cam);
    def.thumb = r.domElement.toDataURL('image/png');
    scene.remove(o);
  }
  r.dispose();
  r.forceContextLoss();
}
