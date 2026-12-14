import * as THREE from 'three';
import { sfx } from '../core/Audio';
import { Obj } from './Grid';
import type { World } from '../core/World';

interface Wall { x: number; z: number; hp: number; t: number; mesh: THREE.Mesh }

const geo = new THREE.BoxGeometry(0.96, 2.4, 0.96);
geo.translate(0, 1.2, 0);

/** 얼음 마법사의 얼음벽: 적과 적 투사체를 막고, 불에 닿으면 녹는다 */
export class IceWalls {
  list: Wall[] = [];
  private mat = new THREE.MeshLambertMaterial({ color: 0xa8e8ff, emissive: 0x1a4a6a, transparent: true, opacity: 0.82 });

  constructor(private scene: THREE.Scene) {}

  at(x: number, z: number) { return this.list.find((b) => b.x === x && b.z === z); }

  /** 반환: 실제로 세운 칸 수 */
  place(cells: { x: number; z: number }[], hp: number, duration: number, w: World) {
    let n = 0;
    for (const { x, z } of cells) {
      const g = w.grid;
      if (!g.solid(x, z) || g.getObj(x, z) !== 0 || w.actorOnCell(x, z) || w.dungeon.isFeatureCell(x, z)) continue;
      const mesh = new THREE.Mesh(geo, this.mat.clone());
      mesh.position.set(x, g.baseHeight(x, z), z);
      mesh.scale.y = 0.05;
      mesh.castShadow = true;
      this.scene.add(mesh);
      g.setObj(x, z, Obj.ICEWALL);
      this.list.push({ x, z, hp, t: duration, mesh });
      w.particles.burst(x, 0.3, z, 0xd8f8ff, 8, 2, 0.12, 0.5, 3);
      n++;
    }
    return n;
  }

  remove(b: Wall, w: World, melted: boolean) {
    this.scene.remove(b.mesh);
    (b.mesh.material as THREE.Material).dispose();
    w.grid.setObj(b.x, b.z, Obj.NONE);
    this.list.splice(this.list.indexOf(b), 1);
    w.particles.burst(b.x, 1, b.z, melted ? 0xe8f4ff : 0xbff0ff, melted ? 14 : 10, 2.5, 0.14, 0.6, 2);
    if (melted) sfx('melt', 0.6);
  }

  damageAt(x: number, z: number, dmg: number, w: World) {
    const b = this.at(x, z);
    if (!b) return;
    b.hp -= dmg;
    b.mesh.scale.x = b.mesh.scale.z = 0.9;
    w.particles.burst(x, 1.2, z, 0xe8f4ff, 3, 1.5, 0.1, 0.4, 2);
    if (b.hp <= 0) this.remove(b, w, true);
  }

  /** 불 폭발 범위 안의 얼음벽을 녹인다 */
  meltRadius(x: number, z: number, r: number, w: World) {
    for (const b of [...this.list]) if (Math.hypot(b.x - x, b.z - z) <= r + 0.5) this.remove(b, w, true);
  }

  update(dt: number, w: World) {
    for (const b of [...this.list]) {
      b.t -= dt;
      b.mesh.scale.y = Math.min(1, b.mesh.scale.y + dt * 8);
      b.mesh.scale.x = b.mesh.scale.z = Math.min(1, b.mesh.scale.x + dt * 2);
      const m = b.mesh.material as THREE.MeshLambertMaterial;
      m.opacity = b.t < 1 && Math.floor(b.t * 10) % 2 === 0 ? 0.4 : 0.82;
      if (b.t <= 0) this.remove(b, w, false);
    }
  }

  clear() {
    for (const b of this.list) { this.scene.remove(b.mesh); (b.mesh.material as THREE.Material).dispose(); }
    this.list = [];
  }
}
