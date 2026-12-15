import * as THREE from 'three';
import { sfx } from '../core/Audio';
import { Obj } from './Grid';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import { CONFIG } from '../config';

interface Wall { x: number; z: number; hp: number; t: number; mesh: THREE.Mesh; rock?: Player; stone?: boolean }

const geo = new THREE.BoxGeometry(0.96, 2.4, 0.96);
geo.translate(0, 1.2, 0);

const rockGeo = new THREE.BoxGeometry(0.9, 2.2, 0.9);
rockGeo.translate(0, 1.1, 0);

/** 얼음 마법사의 얼음벽 + 토리의 바위 기둥: 적과 적 투사체를 막는다. 얼음벽만 불에 녹는다 */
export class IceWalls {
  list: Wall[] = [];
  private mat = new THREE.MeshLambertMaterial({ color: 0xa8e8ff, emissive: 0x1a4a6a, transparent: true, opacity: 0.82 });
  private rockMat = new THREE.MeshLambertMaterial({ color: 0x8a6a4a, emissive: 0x1a1008 });

  /** 토리의 바위 기둥 하나 (한 사람당 최대 개수를 넘으면 가장 오래된 것이 무너진다). 적은 무시하고 세운다 */
  placeRock(x: number, z: number, by: Player, w: World) {
    const g = w.grid, C = CONFIG.terra.pillar;
    if (!g.solid(x, z) || g.getObj(x, z) !== 0 || w.dungeon.isFeatureCell(x, z)) return false;
    if (w.players.some((p) => Math.hypot(p.x - x, p.z - z) < 0.5 + p.radius)) return false;
    const mine = this.list.filter((b) => b.rock === by);
    if (mine.length >= C.max) this.remove(mine[0], w, false);
    const mesh = new THREE.Mesh(rockGeo, this.rockMat);
    mesh.position.set(x, g.baseHeight(x, z), z);
    mesh.scale.y = 0.05;
    mesh.castShadow = true;
    this.scene.add(mesh);
    g.setObj(x, z, Obj.ICEWALL);
    this.list.push({ x, z, hp: C.hp, t: C.duration, mesh, rock: by });
    return true;
  }

  /** (x,z) 근처에 다른 사람의 바위 기둥이 있나 (곰돌의 대지 원소 입히기) */
  rockNear(x: number, z: number, self: Player, r: number) {
    return this.list.some((b) => b.rock && b.rock !== self && Math.hypot(b.x - x, b.z - z) <= r);
  }

  constructor(private scene: THREE.Scene) {}

  at(x: number, z: number) { return this.list.find((b) => b.x === x && b.z === z); }

  /** 반환: 실제로 세운 칸 수 */
  place(cells: { x: number; z: number }[], hp: number, duration: number, w: World, stone = false) {
    let n = 0;
    for (const { x, z } of cells) {
      const g = w.grid;
      if (!g.solid(x, z) || g.getObj(x, z) !== 0 || w.actorOnCell(x, z) || w.dungeon.isFeatureCell(x, z)) continue;
      // stone: 토리 '돌의 요새' 바위벽 (녹지 않는다)
      const mesh = new THREE.Mesh(stone ? rockGeo : geo, stone ? this.rockMat : this.mat.clone());
      mesh.position.set(x, g.baseHeight(x, z), z);
      mesh.scale.y = 0.05;
      mesh.castShadow = true;
      this.scene.add(mesh);
      g.setObj(x, z, Obj.ICEWALL);
      this.list.push({ x, z, hp, t: duration, mesh, stone });
      w.particles.burst(x, 0.3, z, stone ? 0x9a7a5a : 0xd8f8ff, 8, 2, 0.12, 0.5, 3);
      n++;
    }
    return n;
  }

  remove(b: Wall, w: World, melted: boolean) {
    this.scene.remove(b.mesh);
    if (!b.rock && !b.stone) (b.mesh.material as THREE.Material).dispose();
    w.grid.setObj(b.x, b.z, Obj.NONE);
    this.list.splice(this.list.indexOf(b), 1);
    w.particles.burst(b.x, 1, b.z, b.rock || b.stone ? 0x8a6a4a : melted ? 0xe8f4ff : 0xbff0ff, melted ? 14 : 10, 2.5, 0.14, 0.6, 2);
    if (melted) sfx('melt', 0.6);
  }

  damageAt(x: number, z: number, dmg: number, w: World) {
    const b = this.at(x, z);
    if (!b || b.rock || b.stone) return; // 바위는 불에 녹지 않는다
    b.hp -= dmg;
    b.mesh.scale.x = b.mesh.scale.z = 0.9;
    w.particles.burst(x, 1.2, z, 0xe8f4ff, 3, 1.5, 0.1, 0.4, 2);
    if (b.hp <= 0) this.remove(b, w, true);
  }

  /** 불 폭발 범위 안의 얼음벽을 녹인다 */
  meltRadius(x: number, z: number, r: number, w: World) {
    for (const b of [...this.list]) if (!b.rock && !b.stone && Math.hypot(b.x - x, b.z - z) <= r + 0.5) this.remove(b, w, true);
  }

  update(dt: number, w: World) {
    for (const b of [...this.list]) {
      b.t -= dt;
      b.mesh.scale.y = Math.min(1, b.mesh.scale.y + dt * 8);
      b.mesh.scale.x = b.mesh.scale.z = Math.min(1, b.mesh.scale.x + dt * 2);
      const m = b.mesh.material as THREE.MeshLambertMaterial;
      if (b.rock || b.stone) { if (b.t <= 0) this.remove(b, w, false); continue; }
      m.opacity = b.t < 1 && Math.floor(b.t * 10) % 2 === 0 ? 0.4 : 0.82;
      if (b.t <= 0) this.remove(b, w, false);
    }
  }

  /** 온라인: 친구 화면으로 보낼 벽 목록 [x, z, 종류(0 얼음·1 바위 기둥·2 요새 바위), 남은 시간] */
  net() { return this.list.map((b) => [b.x, b.z, b.rock ? 1 : b.stone ? 2 : 0, Math.round(b.t * 10) / 10]); }

  /** 친구 화면: 받은 목록에 맞춰 벽을 세우고 치운다 (깜빡임·사라짐은 방장 시간을 따른다) */
  applyNet(a: number[][] | undefined, w: World) {
    if (!a) return;
    const keep = new Set<number>();
    for (const [x, z, k, t] of a) {
      keep.add(x * 4096 + z);
      let b = this.at(x, z);
      if (!b) {
        const stone = k !== 0;
        const mesh = new THREE.Mesh(stone ? rockGeo : geo, stone ? this.rockMat : this.mat.clone());
        mesh.position.set(x, w.grid.baseHeight(x, z), z);
        mesh.castShadow = true;
        this.scene.add(mesh);
        w.grid.setObj(x, z, Obj.ICEWALL);
        b = { x, z, hp: 1, t, mesh, stone };
        this.list.push(b);
        w.particles.burst(x, 0.3, z, stone ? 0x9a7a5a : 0xd8f8ff, 8, 2, 0.12, 0.5, 3);
      }
      b.t = t;
      if (!b.stone) (b.mesh.material as THREE.MeshLambertMaterial).opacity = t < 1 && Math.floor(t * 10) % 2 === 0 ? 0.4 : 0.82;
    }
    for (const b of [...this.list]) if (!keep.has(b.x * 4096 + b.z)) this.remove(b, w, !b.stone);
  }

  clear() {
    for (const b of this.list) { this.scene.remove(b.mesh); if (!b.rock && !b.stone) (b.mesh.material as THREE.Material).dispose(); }
    this.list = [];
  }
}
