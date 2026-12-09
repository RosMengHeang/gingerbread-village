import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, gumdropMats, stripeTexture, peppermintTexture, caneMaterial } from './materials';

const pepTex = peppermintTexture();
const gumGeo = new THREE.SphereGeometry(0.16, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const dropGeo = new THREE.SphereGeometry(0.11, 10, 8);

interface HouseOpts {
  w: number;
  d: number;
  h: number;
  roof: string;
  seed: number;
  /** Skip the candy trim so the house can be decorated by hand. */
  plain?: boolean;
  snow?: boolean;
  wall?: THREE.Material;
  /** Extra snow, candy cane door posts, curtains and drifts for the explorable village. */
  fancy?: boolean;
  glass?: THREE.Material;
  /** Material for the gables and chimney, where a patterned wall texture would stretch. */
  gable?: THREE.Material;
}

const curtainMat = new THREE.MeshStandardMaterial({ color: 0xff8a3d, emissive: 0xff6a1a, emissiveIntensity: 1.6, side: THREE.DoubleSide });

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeHouse({ w, d, h, roof, seed, plain = false, snow = true, wall = M.ginger, fancy = false, glass = M.window, gable = wall }: HouseOpts) {
  const g = new THREE.Group();
  const rh = d * 0.6;
  const over = 0.35;
  const front = d / 2 + 0.02;

  g.add(box(w, h, d, wall, 0, h / 2, 0));

  // Gable filling under the roof
  const tri = new THREE.Shape();
  tri.moveTo(-d / 2, 0);
  tri.lineTo(d / 2, 0);
  tri.lineTo(0, rh);
  tri.closePath();
  const prism = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: w, bevelEnabled: false }), gable);
  prism.rotation.y = Math.PI / 2;
  prism.position.set(-w / 2, h, 0);
  prism.castShadow = true;
  g.add(prism);

  // Candy-striped roof panels with snow and icing drips
  const a = Math.atan2(rh, d / 2);
  const L = Math.hypot(d / 2, rh) + over;
  const t = 0.16;
  const roofTex = stripeTexture(roof, '#ffffff', 5);
  roofTex.repeat.set(3, 1);
  const roofMat = new THREE.MeshPhysicalMaterial({ map: roofTex, roughness: 0.35, clearcoat: 0.5 });
  const ridge = new THREE.Vector2(0, h + rh);
  for (const side of [1, -1]) {
    const dir = new THREE.Vector2(side * Math.cos(a), -Math.sin(a));
    const nrm = new THREE.Vector2(side * Math.sin(a), Math.cos(a));
    const c = ridge.clone().addScaledVector(dir, L / 2).addScaledVector(nrm, t / 2);
    const panel = box(w + over * 2, t, L, roofMat, 0, c.y, c.x);
    panel.rotation.x = side * a;
    g.add(panel);

    if (snow) {
      const sl = L * (fancy ? 0.42 : 0.34);
      const st = fancy ? 0.2 : 0.12;
      const sc = ridge.clone().addScaledVector(dir, sl / 2).addScaledVector(nrm, t / 2 + st / 2 + 0.03);
      const cap = box(w + over * 2 + 0.06, st, sl, M.snow, 0, sc.y, sc.x);
      cap.rotation.x = side * a;
      g.add(cap);
    }

    const eave = ridge.clone().addScaledVector(dir, L).addScaledVector(nrm, t / 2);
    for (let x = -w / 2 - over; x <= w / 2 + over + 0.01; x += 0.24) {
      const drop = new THREE.Mesh(dropGeo, M.icing);
      drop.position.set(x, eave.y - 0.04, eave.x);
      drop.scale.y = 1 + ((Math.sin(x * 9 + seed) + 1) * 0.6);
      g.add(drop);
    }
  }
  // Gumdrops along the ridge
  if (!plain) for (let i = 0, x = -w / 2; x <= w / 2 + 0.01; x += w / 5, i++) {
    const gd = new THREE.Mesh(gumGeo, gumdropMats[(i + seed) % gumdropMats.length]);
    gd.position.set(x, h + rh + t + (fancy ? 0.24 : 0.02), 0);
    gd.castShadow = true;
    g.add(gd);
  }

  // Chimney
  const chimX = w * 0.28;
  g.add(box(0.5, 1.3, 0.5, gable, chimX, h + rh * 0.55 + 0.35, -d * 0.18));
  g.add(box(0.64, 0.14, 0.64, M.icing, chimX, h + rh * 0.55 + 1.05, -d * 0.18));
  const smokeOrigin = new THREE.Vector3(chimX, h + rh * 0.55 + 1.2, -d * 0.18);

  // Front windows with icing frames
  const ws = Math.min(0.62, w * 0.2);
  for (const sx of [-1, 1]) {
    const x = sx * w * 0.3;
    const y = h * 0.62;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ws, ws), glass);
    pane.position.set(x, y, front);
    g.add(pane);
    const f = 0.06;
    g.add(box(ws + f * 2, f, f, M.icing, x, y + ws / 2, front));
    g.add(box(ws + f * 2, f, f, M.icing, x, y - ws / 2, front));
    g.add(box(f, ws, f, M.icing, x - ws / 2, y, front));
    g.add(box(f, ws, f, M.icing, x + ws / 2, y, front));
    g.add(box(ws, 0.04, 0.04, M.icing, x, y, front + 0.01));
    g.add(box(0.04, ws, 0.04, M.icing, x, y, front + 0.01));
    // Snowy sill with a gumdrop
    g.add(box(ws + 0.2, 0.08, 0.18, M.snow, x, y - ws / 2 - 0.08, front + 0.06));
  }
  // Round gable windows
  for (const sx of [-1, 1]) {
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.28, 20), glass);
    pane.position.set(sx * (w / 2 + 0.01), h + rh * 0.38, 0);
    pane.rotation.y = sx * Math.PI / 2;
    g.add(pane);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 24), M.icing);
    ring.position.copy(pane.position);
    ring.rotation.y = sx * Math.PI / 2;
    g.add(ring);
  }

  // Arched chocolate door with icing outline
  const dw = Math.min(0.8, w * 0.26);
  const dh = Math.min(1.35, h * 0.55);
  const doorShape = (s: number) => {
    const sh = new THREE.Shape();
    const hw = (dw / 2) * s;
    const top = dh * s - hw;
    sh.moveTo(-hw, 0);
    sh.lineTo(-hw, top);
    sh.absarc(0, top, hw, Math.PI, 0, true);
    sh.lineTo(hw, 0);
    sh.closePath();
    return sh;
  };
  const trim = new THREE.Mesh(new THREE.ExtrudeGeometry(doorShape(1.14), { depth: 0.05, bevelEnabled: false }), M.icing);
  trim.position.set(0, 0, front - 0.02);
  g.add(trim);
  const door = new THREE.Mesh(new THREE.ExtrudeGeometry(doorShape(1), { depth: 0.09, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02 }), M.chocolate);
  door.position.set(0, 0, front - 0.02);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M.gold);
  knob.position.set(dw * 0.25, dh * 0.45, front + 0.12);
  g.add(knob);

  // Peppermint over the door
  const pep = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 28), [
    M.icing,
    new THREE.MeshPhysicalMaterial({ map: pepTex, roughness: 0.2, clearcoat: 1 }),
    M.icing,
  ]);
  pep.rotation.x = Math.PI / 2;
  pep.position.set(0, dh + 0.36, front + 0.04);
  if (!plain) g.add(pep);

  // Icing corners and zigzag trim
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.1, h, 0.1, M.icing, (sx * w) / 2, h / 2, (sz * d) / 2));
  for (let i = 0; i < 10; i++) {
    const x = -w / 2 + (w * (i + 0.5)) / 10;
    const drop = new THREE.Mesh(dropGeo, M.icing);
    drop.position.set(x, h - 0.12 - (i % 2) * 0.12, front);
    g.add(drop);
  }
  // Gumdrop base
  if (!plain) for (let i = 0, x = -w / 2; x <= w / 2 + 0.01; x += 0.42, i++) {
    if (Math.abs(x) < dw * 0.7) continue;
    const gd = new THREE.Mesh(gumGeo, gumdropMats[(i * 3 + seed) % gumdropMats.length]);
    gd.position.set(x, 0, front + 0.18);
    g.add(gd);
  }

  if (fancy) {
    // Thick rounded snow lip along both eaves and down the gable edges, like a fresh snowfall.
    for (const side of [1, -1]) {
      const dir = new THREE.Vector2(side * Math.cos(a), -Math.sin(a));
      const nrm = new THREE.Vector2(side * Math.sin(a), Math.cos(a));
      const eave = ridge.clone().addScaledVector(dir, L).addScaledVector(nrm, t + 0.05);
      const lip = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, w + over * 2 - 0.2, 6, 12).rotateZ(Math.PI / 2), M.snow);
      lip.position.set(0, eave.y, eave.x);
      g.add(lip);
      for (const ex of [-1, 1]) {
        const mid = ridge.clone().addScaledVector(dir, L / 2).addScaledVector(nrm, t + 0.06);
        const edge = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, L - 0.2, 6, 10).rotateX(Math.PI / 2), M.snow);
        edge.position.set(ex * (w / 2 + over - 0.05), mid.y, mid.x);
        edge.rotation.x = side * a;
        g.add(edge);
      }
    }
    const ridgeSnow = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, w + over * 2 - 0.3, 6, 12).rotateZ(Math.PI / 2), M.snow);
    ridgeSnow.position.set(0, h + rh + t + 0.05, 0);
    g.add(ridgeSnow);
    // Candy cane door posts
    const postMat = caneMaterial(3);
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, dh + 0.1, 12), postMat);
      post.position.set(sx * (dw / 2 + 0.17), (dh + 0.1) / 2, front + 0.08);
      post.castShadow = true;
      g.add(post);
    }
    // Warm curtains inside the front windows
    for (const sx of [-1, 1]) {
      for (const cx of [-1, 1]) {
        const c = new THREE.Mesh(new THREE.PlaneGeometry(ws * 0.28, ws * 0.95), curtainMat);
        c.position.set(sx * w * 0.3 + cx * ws * 0.36, h * 0.62, front + 0.005);
        g.add(c);
      }
    }
    // Snow drifts piled against the walls
    for (let i = 0; i < 14; i++) {
      const along = (i / 13 - 0.5) * 2;
      const onFront = i % 2 === 0;
      const x = onFront ? along * w * 0.5 : (i % 4 === 1 ? -1 : 1) * (w / 2 + 0.05);
      const z = onFront ? (i % 4 === 0 ? 1 : -1) * (d / 2 + 0.05) : along * d * 0.5;
      if (onFront && i % 4 === 0 && Math.abs(x) < dw) continue;
      const drift = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), M.snow);
      const s = 0.35 + ((i * 37) % 10) / 30;
      drift.scale.set(s * 1.6, s * 0.55, s);
      drift.position.set(x, 0, z);
      g.add(drift);
    }
  }
  const light = new THREE.PointLight(0xffa64d, 0, 9, 2);
  light.position.set(0, h * 0.55, front + 1.2);
  bake(g);
  g.add(light);

  return { group: g, light, smokeOrigin, height: h + rh };
}

// Merge static parts by material so each house costs a handful of draw calls.
function bake(g: THREE.Group) {
  const byMat = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const c of [...g.children]) {
    if (!(c instanceof THREE.Mesh) || Array.isArray(c.material)) continue;
    c.updateMatrix();
    const geo = (c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone()).applyMatrix4(c.matrix);
    geo.clearGroups();
    const list = byMat.get(c.material) ?? [];
    list.push(geo);
    byMat.set(c.material, list);
    g.remove(c);
  }
  for (const [mat, geos] of byMat) {
    const merged = mergeGeometries(geos);
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  }
}

export function makeCaneLamp() {
  const g = new THREE.Group();
  class Hook extends THREE.Curve<THREE.Vector3> {
    constructor() {
      super();
    }
    getPoint(t: number, target = new THREE.Vector3()) {
      const s = 0.8;
      if (t < s) return target.set(0, (t / s) * 2.6, 0);
      const a = ((t - s) / (1 - s)) * Math.PI;
      return target.set(0.35 - Math.cos(a) * 0.35, 2.6 + Math.sin(a) * 0.35, 0);
    }
  }
  const cane = new THREE.Mesh(new THREE.TubeGeometry(new Hook(), 64, 0.1, 10), caneMaterial(14));
  cane.castShadow = true;
  g.add(cane);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffa040, emissiveIntensity: 1.15 }),
  );
  bulb.position.set(0.7, 2.35, 0);
  g.add(bulb);
  return g;
}
