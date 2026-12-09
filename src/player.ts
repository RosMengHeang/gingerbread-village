import * as THREE from 'three';
import { M, gumdropMats, stripeTexture } from './materials';

export class Player {
  group = new THREE.Group();
  private body = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private reach = 0;
  private hitT = 0;
  private phase = 0;

  constructor() {
    const cookie = M.cookie;
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, sz = 1) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.scale.z = sz;
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    const flat = 0.6;
    this.group.add(this.body);
    add(this.body, new THREE.SphereGeometry(0.5, 28, 20), cookie, 0, 2.05, 0, flat);
    add(this.body, new THREE.CapsuleGeometry(0.47, 0.5, 8, 20), cookie, 0, 1.22, 0, flat);

    for (const [grp, x] of [[this.legL, -0.27], [this.legR, 0.27]] as const) {
      grp.position.set(x, 0.85, 0);
      add(grp, new THREE.CapsuleGeometry(0.2, 0.45, 6, 14), cookie, 0, -0.4, 0, flat);
      const cuff = add(grp, new THREE.TorusGeometry(0.17, 0.035, 6, 20), M.icing, 0, -0.62, 0);
      cuff.rotation.x = Math.PI / 2;
      this.body.add(grp);
    }
    for (const [grp, x] of [[this.armL, -0.42], [this.armR, 0.42]] as const) {
      grp.position.set(x, 1.5, 0);
      add(grp, new THREE.CapsuleGeometry(0.17, 0.5, 6, 14), cookie, 0, -0.38, 0, flat);
      const cuff = add(grp, new THREE.TorusGeometry(0.15, 0.033, 6, 20), M.icing, 0, -0.58, 0);
      cuff.rotation.x = Math.PI / 2;
      this.body.add(grp);
    }

    // Face and icing
    const eye = new THREE.SphereGeometry(0.075, 12, 8);
    add(this.body, eye, M.icing, -0.16, 2.14, 0.27);
    add(this.body, eye, M.icing, 0.16, 2.14, 0.27);
    const pupil = new THREE.SphereGeometry(0.035, 8, 6);
    add(this.body, pupil, M.chocolate, -0.16, 2.14, 0.34);
    add(this.body, pupil, M.chocolate, 0.16, 2.14, 0.34);
    const smile = add(this.body, new THREE.TorusGeometry(0.16, 0.025, 6, 18, Math.PI), M.icing, 0, 1.98, 0.28);
    smile.rotation.z = Math.PI;
    const cheek = new THREE.MeshStandardMaterial({ color: 0xff7b9c, roughness: 0.6 });
    add(this.body, new THREE.SphereGeometry(0.06, 10, 8), cheek, -0.3, 1.98, 0.22);
    add(this.body, new THREE.SphereGeometry(0.06, 10, 8), cheek, 0.3, 1.98, 0.22);
    const btn = new THREE.SphereGeometry(0.085, 12, 8);
    [1.38, 1.15, 0.92].forEach((y, i) => add(this.body, btn, gumdropMats[[0, 1, 6][i]], 0, y, 0.28));

    // Striped scarf
    const scarfMat = new THREE.MeshStandardMaterial({ map: stripeTexture('#d62839', '#ffffff', 4), roughness: 0.8 });
    const scarf = add(this.body, new THREE.TorusGeometry(0.34, 0.1, 10, 28), scarfMat, 0, 1.62, 0, 0.7);
    scarf.rotation.x = Math.PI / 2;
    const tail = add(this.body, new THREE.BoxGeometry(0.18, 0.55, 0.06), scarfMat, 0.22, 1.35, 0.25);
    tail.rotation.z = 0.25;

    // Santa hat
    const hat = new THREE.Group();
    hat.position.set(0.05, 2.45, 0);
    hat.rotation.z = -0.3;
    add(hat, new THREE.ConeGeometry(0.36, 0.7, 20), M.red, 0, 0.3, 0);
    add(hat, new THREE.TorusGeometry(0.34, 0.08, 10, 24), M.snow, 0, -0.02, 0).rotation.x = Math.PI / 2;
    add(hat, new THREE.SphereGeometry(0.11, 12, 10), M.snow, 0, 0.68, 0);
    this.body.add(hat);
  }

  hit() {
    this.hitT = 1;
  }

  /** move is 0..1 of full walking speed. Returns true on the frame a foot lands. */
  update(dt: number, t: number, move: number, wantReach: boolean, wave = false) {
    const speed = THREE.MathUtils.clamp(move, 0, 1);
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * 12 * speed;
    const stepped = speed > 0.15 && Math.floor(this.phase / Math.PI) !== before;
    const step = this.phase;
    this.reach = THREE.MathUtils.damp(this.reach, wantReach ? 1 : 0, 10, dt);
    this.body.position.y = Math.abs(Math.sin(step)) * 0.14 * speed + (speed < 0.1 ? Math.sin(t * 2.2) * 0.02 : 0);
    this.body.rotation.z = Math.sin(step) * 0.1 * speed;
    this.body.rotation.x = speed * 0.1;
    this.legL.rotation.x = Math.sin(step) * 0.6 * speed;
    this.legR.rotation.x = -Math.sin(step) * 0.6 * speed;
    const base = 0.5 + this.reach * 1.9;
    const swing = Math.sin(step) * 0.3 * speed;
    this.armL.rotation.z = -base - swing;
    this.armR.rotation.z = base - swing;
    if (wave) this.armR.rotation.z = 2.4 + Math.sin(t * 8) * 0.4;
    if (this.hitT > 0) {
      this.hitT -= dt;
      this.group.visible = Math.floor(this.hitT * 14) % 2 === 0;
    } else this.group.visible = true;
    return stepped;
  }
}
