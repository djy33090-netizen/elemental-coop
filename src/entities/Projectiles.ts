import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { Obj, Tile } from '../dungeon/Grid';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { Enemy } from './Enemy';
import type { Element } from '../status/Status';

export type ProjType = 'bolt' | 'fireball' | 'iceArrow' | 'arrow' | 'flame' | 'frost' | 'orb';

export interface Proj {
  type: ProjType;
  mesh: THREE.Mesh;
  x: number; y: number; z: number;
  vx: number; vz: number;
  life: number;
  dmg: number;
  owner: 'player' | 'enemy';
  by?: Player;
  element: Element;
  radius: number;
  pierce?: Set<Enemy>;
  lastCell: number;
  extra?: number; // 화염구 폭발 반지름 등
}

export const PROJ_TYPES: ProjType[] = ['bolt', 'fireball', 'iceArrow', 'arrow', 'flame', 'frost', 'orb'];

const glow = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/** 투사체 (메시 풀링). 플레이어 탄은 적을, 적 탄은 플레이어를 맞힌다 */
export class Projectiles {
  list: Proj[] = [];
  private pools = new Map<ProjType, THREE.Mesh[]>();
  private defs: Record<ProjType, { geo: THREE.BufferGeometry; mat: THREE.Material; trail?: number; trailRate?: number }>;

  constructor(private scene: THREE.Scene) {
    const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
    this.defs = {
      bolt: { geo: box(0.22, 0.22, 0.34), mat: glow(0xffa040, 2.4), trail: 0xff7a20, trailRate: 30 },
      fireball: { geo: box(0.55, 0.55, 0.55), mat: glow(0xff6a20, 2.6), trail: 0xffb040, trailRate: 60 },
      iceArrow: { geo: box(0.12, 0.12, 0.75), mat: glow(0x8ae8ff, 2.2), trail: 0xd8f8ff, trailRate: 30 },
      arrow: { geo: box(0.07, 0.07, 0.6), mat: new THREE.MeshLambertMaterial({ color: 0xe8e0c8, emissive: 0x302820 }) },
      flame: { geo: box(0.34, 0.34, 0.34), mat: glow(0xff5a20, 2), trail: 0xff8030, trailRate: 25 },
      frost: { geo: box(0.3, 0.3, 0.3), mat: glow(0x60d0ff, 1.8), trail: 0xbff0ff, trailRate: 20 },
      orb: { geo: box(0.28, 0.28, 0.28), mat: glow(0xff50c0, 2.2) },
    };
  }

  private take(type: ProjType) {
    const pool = this.pools.get(type) ?? [];
    this.pools.set(type, pool);
    const m = pool.pop() ?? new THREE.Mesh(this.defs[type].geo, this.defs[type].mat);
    m.visible = true;
    this.scene.add(m);
    return m;
  }

  private release(p: Proj) {
    p.mesh.visible = false;
    this.scene.remove(p.mesh);
    this.pools.get(p.type)!.push(p.mesh);
  }

  /** 온라인 친구 화면: 방장이 보낸 투사체 목록으로 바꾼다 [종류, x, y, z, vx, vz] */
  mirror(arr: number[][]) {
    while (this.list.length > arr.length) this.release(this.list.pop()!);
    arr.forEach((a, i) => {
      const type = PROJ_TYPES[a[0]];
      let p = this.list[i];
      if (p && p.type !== type) { this.release(p); p = undefined as unknown as Proj; }
      if (!p) {
        p = { type, mesh: this.take(type), x: 0, y: 0, z: 0, vx: 0, vz: 0, life: 1, dmg: 0, owner: 'player', element: 'none', radius: 0.2, lastCell: -1 };
        this.list[i] = p;
      }
      p.x = a[1]; p.y = a[2]; p.z = a[3]; p.vx = a[4]; p.vz = a[5];
      p.mesh.position.set(p.x, p.y, p.z);
      p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
    });
  }
  /** 친구 화면: 다음 상태가 올 때까지 속도대로 미끄러지게 */
  coast(dt: number) {
    for (const p of this.list) { p.x += p.vx * dt; p.z += p.vz * dt; p.mesh.position.set(p.x, p.y, p.z); }
  }

  spawn(type: ProjType, x: number, z: number, angle: number, speed: number, range: number, dmg: number, owner: Proj['owner'], opts: Partial<Proj> = {}) {
    const mesh = this.take(type);
    const p: Proj = {
      type, mesh, x, y: 0.8, z, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, life: range / speed,
      dmg, owner, element: 'none', radius: type === 'fireball' ? 0.4 : type === 'orb' || type === 'frost' ? 0.25 : 0.2, lastCell: -1, ...opts,
    };
    if (type === 'iceArrow') p.pierce = new Set();
    mesh.position.set(x, p.y, z);
    mesh.rotation.y = angle;
    this.list.push(p);
    return p;
  }

  update(dt: number, w: World) {
    const g = w.grid;
    this.list = this.list.filter((p) => {
      const sub = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vz) * dt) / 0.25));
      let alive = true;
      for (let s = 0; s < sub && alive; s++) {
        const k = dt / sub;
        p.x += p.vx * k; p.z += p.vz * k;
        p.life -= k;
        const cx = Math.round(p.x), cz = Math.round(p.z);
        const ci = g.inside(cx, cz) ? g.idx(cx, cz) : -1;
        const newCell = ci !== p.lastCell;
        p.lastCell = ci;
        // 얼음 화살은 지나가는 액체를 얼린다 → 다리
        if (p.type === 'iceArrow' && newCell && g.freeze(cx, cz)) { w.particles.burst(cx, 0.05, cz, 0xd8f8ff, 6, 1.5, 0.12, 0.4, 1); sfx('freeze', 0.25); }
        // 얼음벽 (스킬)
        if (g.getObj(cx, cz) === Obj.ICEWALL) {
          if (p.owner === 'enemy' || p.element === 'fire') {
            if (p.element === 'fire' && p.owner === 'player') w.iceWalls.damageAt(cx, cz, p.type === 'fireball' ? 999 : p.dmg * 2, w);
            else w.particles.burst(p.x, p.y, p.z, 0xbff0ff, 5, 2, 0.08, 0.3, 1);
            alive = this.hitStop(p, w);
            continue;
          }
        }
        // 불 투사체: 횃불 점화, 얼음 타일 녹이기
        if (p.owner === 'player' && p.element === 'fire' && w.dungeon.tryIgnite(p.x, p.z, w)) { alive = this.hitStop(p, w); continue; }
        if (g.get(cx, cz) === Tile.ICE) {
          if (p.owner === 'player' && p.element === 'fire') w.dungeon.damageIce(cx, cz, p.type === 'fireball' ? 999 : p.dmg * 1.5, w);
          else w.particles.burst(p.x, p.y, p.z, 0xbff0ff, 4, 2, 0.08, 0.3, 1);
          alive = this.hitStop(p, w);
          continue;
        }
        if (!g.projectilePasses(cx, cz, p.y)) { alive = this.hitStop(p, w); continue; }
        if (p.owner === 'player') {
          for (const e of w.enemies) {
            if (e.dead || e.spawnT > 0 || p.pierce?.has(e)) continue;
            const hr = e.radius + p.radius;
            if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 > hr * hr) continue;
            if (p.y < e.y - 0.2 || p.y > e.y + e.height + 0.6) continue;
            this.hitEnemy(p, e, w);
            if (p.pierce) { p.pierce.add(e); continue; }
            alive = false;
            if (p.type === 'fireball') this.explodeFireball(p, w);
            break;
          }
        } else {
          for (const pl of w.players) {
            if (!pl.alive() || pl.falling > 0) continue;
            const hr = pl.radius + p.radius;
            if ((pl.x - p.x) ** 2 + (pl.z - p.z) ** 2 > hr * hr) continue;
            if (pl.iframes > 0) continue;
            w.damagePlayer(pl, p.dmg, p.x - p.vx * 0.05, p.z - p.vz * 0.05);
            alive = false;
            break;
          }
        }
        if (alive && p.life <= 0) {
          alive = false;
          if (p.type === 'fireball') this.explodeFireball(p, w);
        }
      }
      if (!alive) { this.release(p); return false; }
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.type === 'fireball' || p.type === 'orb') { p.mesh.rotation.x += dt * 8; p.mesh.rotation.z += dt * 6; }
      const d = this.defs[p.type];
      if (d.trail && Math.random() < dt * (d.trailRate ?? 20)) w.particles.burst(p.x, p.y, p.z, d.trail, 1, 0.3, p.type === 'fireball' ? 0.2 : 0.09, 0.3, 0.3);
      return true;
    });
  }

  /** 벽 등에 부딪혀 멈춤. 반환은 항상 false (살아 있지 않음) */
  private hitStop(p: Proj, w: World) {
    if (p.type === 'fireball') this.explodeFireball(p, w);
    else w.particles.burst(p.x - p.vx * 0.02, p.y, p.z - p.vz * 0.02, p.element === 'ice' ? 0xbff0ff : p.element === 'fire' ? 0xffa040 : 0xcccccc, 4, 2, 0.08, 0.3, 1);
    return false;
  }

  private hitEnemy(p: Proj, e: Enemy, w: World) {
    if (p.type === 'bolt') {
      w.damageEnemy(e, p.dmg, { by: p.by, element: 'fire', kind: 'bolt', burn: CONFIG.fire.bolt.burn, knock: 0.6, fromX: p.x - p.vx, fromZ: p.z - p.vz });
    } else if (p.type === 'iceArrow') {
      w.damageEnemy(e, p.dmg, { by: p.by, element: 'ice', kind: 'arrow', chill: 1, knock: 1, fromX: p.x - p.vx, fromZ: p.z - p.vz });
    } else if (p.type === 'fireball') {
      // 폭발은 explodeFireball에서
    }
  }

  private explodeFireball(p: Proj, w: World) {
    const C = CONFIG.fire.fireball;
    const r = C.radius * (p.by?.mods.areaMul ?? 1);
    sfx('explode', 0.8);
    w.explode(p.x, p.z, r, p.dmg, 'fire', p.by, { burn: CONFIG.status.burnTime, knock: 5, kind: 'fireball' });
  }

  clear() { this.list.forEach((p) => this.release(p)); this.list = []; }
}
