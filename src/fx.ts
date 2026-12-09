import * as THREE from 'three';
import { softDot } from './materials';

const MAX = 1500;

export class Sparks {
  private pos = new Float32Array(MAX * 3);
  private col = new Float32Array(MAX * 3);
  private vel = new Float32Array(MAX * 3);
  private life = new Float32Array(MAX);
  private gravity = new Float32Array(MAX);
  private geo = new THREE.BufferGeometry();
  private next = 0;

  constructor(scene: THREE.Scene) {
    this.pos.fill(-9999);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const pts = new THREE.Points(
      this.geo,
      new THREE.PointsMaterial({ size: 0.32, map: softDot, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    pts.frustumCulled = false;
    scene.add(pts);
  }

  burst(at: THREE.Vector3, color: THREE.ColorRepresentation, n = 40, speed = 6, gravity = 9) {
    const c = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      const k = this.next;
      this.next = (this.next + 1) % MAX;
      const dir = new THREE.Vector3().randomDirection().multiplyScalar(speed * (0.4 + Math.random() * 0.6));
      this.pos.set([at.x, at.y, at.z], k * 3);
      this.vel.set([dir.x, dir.y + speed * 0.3, dir.z], k * 3);
      const tint = 0.7 + Math.random() * 0.6;
      this.col.set([c.r * tint * 2, c.g * tint * 2, c.b * tint * 2], k * 3);
      this.life[k] = 0.6 + Math.random() * 0.8;
      this.gravity[k] = gravity;
    }
  }

  update(dt: number) {
    for (let k = 0; k < MAX; k++) {
      if (this.life[k] <= 0) continue;
      this.life[k] -= dt;
      const i = k * 3;
      if (this.life[k] <= 0) {
        this.pos[i + 1] = -9999;
        continue;
      }
      this.vel[i + 1] -= this.gravity[k] * dt;
      this.vel[i] *= 0.98;
      this.vel[i + 2] *= 0.98;
      this.pos[i] += this.vel[i] * dt;
      this.pos[i + 1] += this.vel[i + 1] * dt;
      this.pos[i + 2] += this.vel[i + 2] * dt;
      const fade = Math.min(this.life[k] * 2, 1);
      this.col[i] *= 0.985 + fade * 0.015;
      this.col[i + 1] *= 0.985 + fade * 0.015;
      this.col[i + 2] *= 0.985 + fade * 0.015;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
}
