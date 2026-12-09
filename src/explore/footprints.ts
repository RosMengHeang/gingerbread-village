import * as THREE from 'three';

const MAX = 260;

/** Boot prints pressed into the snow behind the player, oldest reused first. */
export class Footprints {
  private mesh: THREE.InstancedMesh;
  private next = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3(1, 1, 1.5);

  constructor(scene: THREE.Scene) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xa9b8dc, roughness: 1, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 12).rotateX(-Math.PI / 2), mat, MAX);
    this.mesh.count = 0;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  add(x: number, z: number, heading: number) {
    this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);
    this.m.compose(new THREE.Vector3(x, 0.035, z), this.q, this.s);
    this.mesh.setMatrixAt(this.next, this.m);
    this.next = (this.next + 1) % MAX;
    this.mesh.count = Math.min(MAX, this.mesh.count + 1);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
