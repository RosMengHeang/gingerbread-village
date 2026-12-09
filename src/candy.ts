import * as THREE from 'three';
import { M, gumdropMats, peppermintTexture, caneMaterial } from './materials';

export type CandyKind = 'cane' | 'gum' | 'mint' | 'star' | 'bonbon' | 'lollipop';

class CaneCurve extends THREE.Curve<THREE.Vector3> {
  constructor() {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()) {
    const s = 0.62;
    if (t < s) return target.set(0, -0.55 + (t / s) * 0.85, 0);
    const a = ((t - s) / (1 - s)) * Math.PI;
    return target.set(0.22 - Math.cos(a) * 0.22, 0.3 + Math.sin(a) * 0.22, 0);
  }
}

function starShape(outer: number, inner: number) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return s;
}

const caneGeo = new THREE.TubeGeometry(new CaneCurve(), 48, 0.1, 12);
const caneMat = caneMaterial(9);
const gumGeo = new THREE.SphereGeometry(0.36, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.15, 1);
const mintGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.16, 32);
const pep = new THREE.MeshPhysicalMaterial({ map: peppermintTexture(), roughness: 0.15, clearcoat: 1 });
const mintMats = [M.icing, pep, pep];
const wrapGeo = new THREE.ConeGeometry(0.2, 0.36, 8);
const wrapMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, roughness: 0.05 });
const starGeo = new THREE.ExtrudeGeometry(starShape(0.55, 0.24), { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }).center();
const starMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, emissive: 0xffb400, emissiveIntensity: 1.6, metalness: 0.3, roughness: 0.3 });
const bonbonGeo = new THREE.SphereGeometry(0.32, 20, 14).scale(1.25, 1, 1);
const twistGeo = new THREE.ConeGeometry(0.2, 0.32, 10);
const stickGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8).translate(0, -0.45, 0);
const popGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.12, 32).rotateX(Math.PI / 2);
const bonbonColors = [0xffb703, 0x9b5de5, 0x00bbf9, 0xf15bb5, 0x3fa34d];
const bonbonMats = bonbonColors.map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.12, clearcoat: 1, transmission: 0.25, thickness: 0.4, emissive: c, emissiveIntensity: 0.15 }));

export function makeCandy(kind: CandyKind, seed = Math.floor(Math.random() * 100)): THREE.Object3D {
  const g = new THREE.Group();
  const add = (m: THREE.Mesh) => ((m.castShadow = true), g.add(m), m);
  if (kind === 'cane') add(new THREE.Mesh(caneGeo, caneMat));
  else if (kind === 'gum') add(new THREE.Mesh(gumGeo, gumdropMats[seed % gumdropMats.length])).position.y = -0.2;
  else if (kind === 'mint') {
    add(new THREE.Mesh(mintGeo, mintMats)).rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const w = add(new THREE.Mesh(wrapGeo, wrapMat));
      w.position.x = s * 0.55;
      w.rotation.z = (s * Math.PI) / 2;
    }
  } else if (kind === 'star') add(new THREE.Mesh(starGeo, starMat));
  else if (kind === 'bonbon') {
    const mat = bonbonMats[seed % bonbonMats.length];
    add(new THREE.Mesh(bonbonGeo, mat));
    for (const s of [-1, 1]) {
      const w = add(new THREE.Mesh(twistGeo, mat));
      w.position.x = s * 0.5;
      w.rotation.z = (s * Math.PI) / 2;
    }
  } else {
    add(new THREE.Mesh(stickGeo, M.icing));
    const tex = pep.map!;
    const m = new THREE.MeshPhysicalMaterial({ map: tex, color: new THREE.Color(bonbonColors[seed % bonbonColors.length]).lerp(new THREE.Color(0xffffff), 0.4), roughness: 0.15, clearcoat: 1 });
    add(new THREE.Mesh(popGeo, [M.icing, m, m]));
  }
  return g;
}
