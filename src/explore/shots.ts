import * as THREE from 'three';
import { pathX, type VillageData } from './village';

export interface Shot {
  mode: 'out' | 'in';
  house?: number;
  player: [number, number, number];
  cam: [number, number, number];
  look: [number, number, number];
  win?: boolean;
  lit?: number[];
}

const v = (p: THREE.Vector3) => [p.x, p.y, p.z] as [number, number, number];

/** Fixed camera presets matching cook/SHOTS.md, used to render comparable stills each round. */
export function shotPresets(village: VillageData): Record<string, Shot> {
  const s0 = village.spots[0];
  const s3 = village.spots[3];
  const f0 = s0.facing;
  const p2 = s0.door.clone().addScaledVector(f0, 3.2);
  const ringAt = (deg: number, r: number, y: number) => {
    const a = THREE.MathUtils.degToRad(deg);
    return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
  };
  return {
    S01: { mode: 'out', player: [pathX(24), 24, Math.PI], cam: [0, 21, 35], look: [0, 3, -1], lit: [1, 4] },
    S02: {
      mode: 'out',
      player: [p2.x, p2.z, Math.atan2(-f0.x, -f0.z)],
      cam: v(p2.clone().addScaledVector(f0, 6.5).add(new THREE.Vector3(1.5, 3.4, 0))),
      look: v(s0.door.clone().setY(2.2)),
      lit: [0],
    },
    S03: { mode: 'out', player: [s3.door.x + 3.5, s3.door.z + 2, 0], cam: v(s3.door.clone().addScaledVector(s3.facing, 8.5).setY(2.6)), look: v(s3.door.clone().setY(3.4)), lit: [3] },
    S04: { mode: 'in', house: 0, player: [0.6, 3.2, Math.PI], cam: [0, 3.6, 8.6], look: [0, 1.9, -3] },
    S05: { mode: 'in', house: 0, player: [-0.6, 3.6, Math.PI * 1.2], cam: [-1.1, 2.7, 4.3], look: [-2.8, 1.9, 1.7] },
    S06: { mode: 'out', player: [pathX(52), 52, Math.PI], cam: [pathX(62) + 1.2, 2.4, 62], look: [pathX(38), 2.2, 38], lit: [0, 6] },
    S07: { mode: 'out', player: [3, 11, Math.PI], cam: [0, 3.2, 23], look: [0, 8.5, 0], lit: [0, 1, 2, 3, 4, 5, 6] },
    S08: { mode: 'out', player: [pathX(20), 20, Math.PI], cam: v(ringAt(26, 12.5, 3.4)), look: v(ringAt(120, 17, 3)), lit: [1, 2] },
    S09: { mode: 'out', player: [0, 12, Math.PI], cam: [0, 26, 40], look: [0, 3, -3], win: true, lit: [0, 1, 2, 3, 4, 5, 6] },
  };
}
