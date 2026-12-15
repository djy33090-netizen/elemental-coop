import * as THREE from 'three';
import { boxesGeometry, type Box } from '../core/Voxel';
import { petById, type PetId } from '../content/cosmetics';

/** 🐾 펫: 주인 뒤를 졸졸 따라다니는 작은 복셀 친구 (판을 시작할 때 한 번만 만든다) */
export class Pet {
  readonly group = new THREE.Group();
  private t = Math.random() * 6;
  private x = 0;
  private z = 0;
  constructor(readonly id: PetId) {
    const d = petById(id)!;
    const c = d.color, dark = new THREE.Color(c).multiplyScalar(0.6).getHex();
    const shapes: Record<PetId, Box[]> = {
      chick: [[0, 0.22, 0, 0.36, 0.32, 0.34, c], [0, 0.46, 0.04, 0.26, 0.22, 0.24, c], [0, 0.44, 0.18, 0.1, 0.06, 0.08, 0xff9030]],
      turtle: [[0, 0.18, 0, 0.5, 0.2, 0.6, dark], [0, 0.3, 0, 0.42, 0.14, 0.5, c], [0, 0.2, 0.36, 0.18, 0.16, 0.16, 0x90c070]],
      bee: [[0, 0.55, 0, 0.3, 0.26, 0.38, c], [0, 0.55, -0.06, 0.32, 0.27, 0.08, 0x302010], [-0.2, 0.7, 0, 0.18, 0.04, 0.22, 0xe8f4ff], [0.2, 0.7, 0, 0.18, 0.04, 0.22, 0xe8f4ff]],
      butterfly: [[0, 0.6, 0, 0.08, 0.08, 0.3, 0x302838], [-0.2, 0.62, 0, 0.3, 0.04, 0.34, c], [0.2, 0.62, 0, 0.3, 0.04, 0.34, c]],
      hedgehog: [[0, 0.2, 0, 0.44, 0.3, 0.5, dark], [0, 0.32, -0.04, 0.38, 0.16, 0.42, 0x5a4030], [0, 0.18, 0.28, 0.2, 0.16, 0.14, 0xe0c090]],
    };
    const m = new THREE.Mesh(boxesGeometry(shapes[id]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.group.add(m);
  }
  place(x: number, z: number) { this.x = x; this.z = z; this.group.position.set(x, 0, z); }
  /** 주인(x,z,y) 뒤 조금 떨어진 곳으로 */
  update(dt: number, ox: number, oz: number, oy = 0) {
    this.t += dt;
    const dx = ox - this.x, dz = oz - this.z, d = Math.hypot(dx, dz);
    if (d > 12) this.place(ox, oz);
    else if (d > 1.3) { const k = Math.min(1, dt * (d > 3 ? 6 : 3)); this.x += dx * k * (1 - 1.1 / d); this.z += dz * k * (1 - 1.1 / d); }
    const fly = this.id === 'bee' || this.id === 'butterfly';
    this.group.position.set(this.x, oy + (fly ? 0.4 + Math.sin(this.t * 3) * 0.15 : Math.abs(Math.sin(this.t * (d > 1.4 ? 10 : 2))) * 0.08), this.z);
    if (d > 0.05) this.group.rotation.y = Math.atan2(dx, dz);
    if (this.id === 'butterfly') this.group.children[0].scale.x = 0.6 + Math.abs(Math.sin(this.t * 9)) * 0.4;
  }
  dispose() { this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } }); this.group.removeFromParent(); }
}
