import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';

interface Item { mesh: THREE.Mesh; x: number; y: number; z: number; vy: number; t: number }

const geo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
const mat = new THREE.MeshLambertMaterial({ color: 0xff4060, emissive: 0x601020 });

/** 하트: 적이 가끔 떨어뜨린다. 가까이 가면 끌려와 회복 */
export class Pickups {
  list: Item[] = [];
  constructor(private scene: THREE.Scene) {}

  heart(x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.list.push({ mesh, x, y: y + 0.6, z, vy: 4, t: 0 });
  }

  update(dt: number, w: World) {
    const D = CONFIG.drops;
    this.list = this.list.filter((it) => {
      it.t += dt;
      it.vy -= 18 * dt;
      const floor = (w.grid.solid(Math.round(it.x), Math.round(it.z)) ? w.grid.baseHeight(Math.round(it.x), Math.round(it.z)) : 0) + 0.3;
      it.y = Math.max(floor, it.y + it.vy * dt);
      if (it.y <= floor) it.vy = Math.abs(it.vy) * 0.3 < 0.8 ? 0 : Math.abs(it.vy) * 0.3;
      const p = w.players.filter((q) => q.alive()).sort((a, b) => a.dist(it) - b.dist(it))[0];
      if (p && it.t > 0.4) {
        const d = p.dist(it);
        if (d < D.magnet * w.magnetMul) { it.x += ((p.x - it.x) / d) * dt * 8; it.z += ((p.z - it.z) / d) * dt * 8; }
        if (d < 0.6) {
          // 체력이 더 적은 쪽이 먹게 하지는 않는다 — 가까운 사람이 먹는다
          p.heal(D.heartHeal, w);
          // 🍽️ 나눠 먹기: 옆 사람도 조금
          for (const q of w.players) if (q !== p && q.alive() && !q.downed) q.heal(D.heartHeal * CONFIG.together.shareHeal, w);
          sfx('heal');
          w.particles.burst(it.x, 0.6, it.z, 0xff6080, 10, 2, 0.1, 0.5, 2);
          this.scene.remove(it.mesh);
          return false;
        }
      }
      if (it.t > D.despawn) { this.scene.remove(it.mesh); return false; }
      it.mesh.position.set(it.x, it.y + Math.sin(it.t * 4) * 0.06, it.z);
      it.mesh.rotation.y += dt * 2;
      it.mesh.visible = it.t < D.despawn - 3 || Math.floor(it.t * 8) % 2 === 0;
      return true;
    });
  }

  clear() { this.list.forEach((it) => this.scene.remove(it.mesh)); this.list = []; }
}
