import { pathProjEnd, pathProjImmune } from '../skills/pathSkills';
import { carryTick, owlAfterHit } from '../skills/owlSkills';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { Obj, Tile } from '../dungeon/Grid';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { Enemy } from './Enemy';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import { STAFF_STATS } from '../content/staffs';

const STAFF_BOUNCE_RANGE = STAFF_STATS.bounce.bounceRange;

export type ProjType = 'bolt' | 'fireball' | 'iceArrow' | 'arrow' | 'flame' | 'frost' | 'orb' | 'spray' | 'snipe' | 'shard' | 'frostBall' | 'cyclone' | 'spark' | 'rock' | 'blade' | 'feather' | 'featherG' | 'moonArrow' | 'bubble' | 'jet' | 'cracker';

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
  // ── 지팡이 투사체용 ──
  kind?: string; // 피해 종류 이름
  burn?: number;
  chill?: number;
  shock?: number;
  press?: number;
  gust?: number;
  wet?: number;
  /** 회오리: 이 반경 안의 적을 초당 pull만큼 끌어당긴다 */
  pull?: number;
  pullR?: number;
  stun?: number;
  knock?: number;
  quiet?: boolean;
  big?: boolean;
  bounces?: number; // 남은 튕김 횟수
  bounceRange?: number; // 튕겨 갈 적을 찾는 거리 (없으면 지팡이 기본값)
  hit?: Set<Enemy>; // 튕김: 이미 맞힌 적
  tickT?: number; // 회오리: 같은 적을 다시 때리는 간격
  tick?: number;
  /** 🛤️ 불멍 7b: 짝을 스치면 이만큼 회복 (한 번) */
  healMate?: number;
  /** 🦉 부엉이 화살: 짝과 이 거리 안을 지나면 짝의 원소를 싣는다 / 이미 실렸다 */
  carry?: number;
  carried?: boolean;
  /** 강타처럼 맞힌다 (짝의 상태이상을 터뜨림) · 상태이상을 건 사람 */
  heavy?: boolean;
  statusBy?: Player;
  /** 맞힌 뒤 할 일 (문어 물보라 등, 방장만) */
  onHit?: (e: Enemy, w: World) => void;
}

// 온라인 동기화가 순서 번호를 쓰므로 새 종류는 끝에 추가
export const PROJ_TYPES: ProjType[] = ['bolt', 'fireball', 'iceArrow', 'arrow', 'flame', 'frost', 'orb', 'spray', 'snipe', 'shard', 'frostBall', 'cyclone', 'spark', 'rock', 'blade', 'feather', 'featherG', 'moonArrow', 'bubble', 'jet', 'cracker'];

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
      spray: { geo: box(0.26, 0.26, 0.26), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a20).multiplyScalar(1.6), transparent: true, opacity: 0.75, depthWrite: false }), trail: 0xffb040, trailRate: 14 },
      snipe: { geo: box(0.2, 0.2, 1.1), mat: glow(0xffd070, 2.6), trail: 0xff8a30, trailRate: 90 },
      shard: { geo: box(0.2, 0.2, 0.42), mat: glow(0x60c8ff, 2.2), trail: 0xbff0ff, trailRate: 30 },
      frostBall: { geo: box(0.32, 0.32, 0.32), mat: glow(0xa8ecff, 2.0), trail: 0xe0f8ff, trailRate: 35 },
      spark: { geo: box(0.3, 0.3, 0.3), mat: glow(0xfff080, 2.6), trail: 0xffe860, trailRate: 45 },
      blade: { geo: box(0.7, 0.08, 0.22), mat: glow(0xa8ffd0, 2.2), trail: 0xd8fff0, trailRate: 40 },
      feather: { geo: box(0.08, 0.08, 0.66), mat: new THREE.MeshLambertMaterial({ color: 0xfff4dc, emissive: 0x403020 }), trail: 0xfff0d0, trailRate: 12 },
      featherG: { geo: box(0.12, 0.12, 0.72), mat: glow(0xfff0b0, 2.4), trail: 0xffffff, trailRate: 45 },
      moonArrow: { geo: box(0.16, 0.16, 1.2), mat: glow(0xe8f0ff, 2.8), trail: 0xc8d8ff, trailRate: 80 },
      bubble: { geo: box(0.3, 0.3, 0.3), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6ac0ff).multiplyScalar(1.7), transparent: true, opacity: 0.8, depthWrite: false }), trail: 0xc8ecff, trailRate: 22 },
      cracker: { geo: box(0.2, 0.2, 0.34), mat: glow(0xff6ab0, 2.4), trail: 0xffe060, trailRate: 40 },
      jet: { geo: box(0.5, 0.4, 1.1), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4aa8ff).multiplyScalar(1.8), transparent: true, opacity: 0.85, depthWrite: false }), trail: 0xd8f4ff, trailRate: 70 },
      rock: { geo: box(0.42, 0.38, 0.42), mat: new THREE.MeshLambertMaterial({ color: 0x8a6a4a, emissive: 0x201408 }), trail: 0x9a7a5a, trailRate: 18 },
      cyclone: { geo: new THREE.CylinderGeometry(0.9, 0.35, 1.3, 8, 1, true), mat: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbfeeff).multiplyScalar(1.3), transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }), trail: 0xe8f8ff, trailRate: 40 },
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

  /** 🦉 날아가는 중에 모양을 바꾼다 (원소가 실린 화살) */
  retype(p: Proj, type: ProjType) {
    if (p.type === type) return;
    this.release(p);
    p.type = type;
    p.mesh = this.take(type);
    p.mesh.position.set(p.x, p.y, p.z);
    p.mesh.rotation.y = Math.atan2(p.vx, p.vz);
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

  /** 쏜 자리의 바닥 높이 (World가 연결한다) */
  levelAt: (x: number, z: number) => number = () => 0;

  spawn(type: ProjType, x: number, z: number, angle: number, speed: number, range: number, dmg: number, owner: Proj['owner'], opts: Partial<Proj> = {}) {
    const mesh = this.take(type);
    // 높이: 쏜 자리 바닥 + 0.8. 높은 곳에서 쏘면 사거리가 늘어난다
    const lv = this.levelAt(x, z);
    if (lv >= CONFIG.world.highGroundLevel) range *= 1 + CONFIG.world.highGroundRange;
    const p: Proj = {
      type, mesh, x, y: 0.8 + lv, z, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, life: range / speed,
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
      if (p.tick !== undefined && p.tickT) {
        // 회오리: 일정 간격마다 같은 적을 다시 때릴 수 있다
        p.tick -= dt;
        if (p.tick <= 0) { p.tick = p.tickT; p.pierce?.clear(); }
      }
      // 바람 회오리: 주변 적을 가운데로 끌어당긴다 (보스·무거운 적은 약하게)
      if (p.pull && p.owner === 'player') {
        const R = p.pullR ?? 2;
        for (const e of w.enemies) {
          if (e.dead || e.untargetable) continue;
          const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
          if (d > R || d < 0.3) continue;
          const k = p.pull * dt * (e.boss || e.heavy ? 0.25 : 1) / d;
          e.move(g, dx * k, dz * k, e.floats);
        }
      }
      for (let s = 0; s < sub && alive; s++) {
        const k = dt / sub;
        p.x += p.vx * k; p.z += p.vz * k;
        p.life -= k;
        const cx = Math.round(p.x), cz = Math.round(p.z);
        const ci = g.inside(cx, cz) ? g.idx(cx, cz) : -1;
        const newCell = ci !== p.lastCell;
        p.lastCell = ci;
        // 지나가는 액체: 얼음 화살은 얼리고(다리), 불은 물을 증발시키고, 바위는 징검돌을 놓는다
        if (p.owner === 'player' && newCell && g.isLiquid(cx, cz)) {
          if (p.type === 'iceArrow' && g.freeze(cx, cz)) { w.particles.burst(cx, 0.05, cz, 0xd8f8ff, 6, 1.5, 0.12, 0.4, 1); sfx('freeze', 0.25); }
          else if (p.element === 'fire' || p.element === 'earth') w.liquidHit(cx, cz, p.element);
        }
        // 얼음벽 (스킬)
        if (g.getObj(cx, cz) === Obj.ICEWALL) {
          // 🌳 반사벽: 빙냥의 얼음벽에 맞은 적 투사체는 되돌아간다
          if (p.owner === 'enemy' && newCell && w.players.some((q) => q.kind === 'ice' && q.has('v2b'))) {
            p.owner = 'player'; p.mesh.rotation.y += Math.PI; p.vx = -p.vx; p.vz = -p.vz; p.by = w.players.find((q) => q.kind === 'ice');
            p.life = Math.max(p.life, 1.2);
            w.particles.burst(p.x, p.y, p.z, 0xbff0ff, 8, 3, 0.1, 0.3, 1);
            sfx('iceShot', 0.4);
            continue;
          }
          if (p.owner === 'enemy' || p.element === 'fire' || p.element === 'earth') {
            if (p.element === 'fire' && p.owner === 'player') w.iceWalls.damageAt(cx, cz, p.type === 'fireball' ? 999 : p.dmg * 2, w);
            else w.particles.burst(p.x, p.y, p.z, 0xbff0ff, 5, 2, 0.08, 0.3, 1);
            alive = this.hitStop(p, w);
            continue;
          }
        }
        // 불·번개 투사체: 횃불 점화 (찌릿의 번개도 불을 붙인다), 얼음 타일 녹이기
        if (p.owner === 'player' && (p.element === 'fire' || p.element === 'lightning') && w.dungeon.tryIgnite(p.x, p.z, w)) { alive = this.hitStop(p, w); continue; }
        if (g.get(cx, cz) === Tile.ICE) {
          // 원소마다 깨는 속도가 다르다 (불은 녹이고, 번개는 금을 내고, 바람은 깎고, 얼음은 공명시킨다)
          if (p.owner === 'player') w.dungeon.damageIce(cx, cz, p.type === 'fireball' ? 999 : p.dmg * 1.5, w, p.element);
          else w.particles.burst(p.x, p.y, p.z, 0xbff0ff, 4, 2, 0.08, 0.3, 1);
          alive = this.hitStop(p, w);
          continue;
        }
        // 🌿 기믹 칸 (풀·덩굴·반응 문·금 간 벽·열매)에 닿음
        if (newCell && p.owner === 'player' && ci >= 0 && w.dungeon.gimmicks.has(ci)) w.dungeon.gimmicks.touch(cx, cz, 0.2, p.element, CONFIG.props.breakPower.proj[p.type] ?? 0, w);
        if (!g.projectilePasses(cx, cz, p.y)) {
          if (p.owner === 'player') w.dungeon.hazards.hitElement(cx, cz, 0.2, p.element, w, p.by);
          w.dungeon.features.hitCrate(cx, cz, p.type === 'fireball' ? 999 : p.dmg, w); // 상자면 부서진다
          alive = this.hitStop(p, w);
          continue;
        }
        if (p.owner === 'player') {
          if (p.carry !== undefined && !p.carried) carryTick(p, w);
          for (const e of w.enemies) {
            if (e.dead || e.untargetable || p.pierce?.has(e) || p.hit?.has(e)) continue; // 튕김: 이미 맞힌 적은 다시 안 맞는다
            const hr = e.radius + p.radius;
            if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 > hr * hr) continue;
            if (p.y < e.y - 0.2 || p.y > e.y + e.height + 0.6) continue;
            this.hitEnemy(p, e, w);
            if (p.carried) owlAfterHit(p, e, w);
            p.onHit?.(e, w);
            if (p.bounces && this.bounce(p, e, w)) break;
            if (p.pierce) { p.pierce.add(e); continue; }
            alive = false;
            this.end(p, w);
            break;
          }
          if (alive && p.healMate) for (const pl of w.players) {
            if (pl === p.by || !pl.alive() || Math.hypot(pl.x - p.x, pl.z - p.z) > CONFIG.paths.fire.spark.radius) continue;
            pl.heal(p.healMate, w);
            w.particles.burst(pl.x, pl.y + 1, pl.z, 0xffc070, 4, 1.5, 0.1, 0.4, -1);
            p.healMate = 0;
            break;
          }
        } else {
          for (const pl of w.players) {
            if (!pl.alive() || pl.falling > 0) continue;
            const hr = pl.radius + p.radius;
            if ((pl.x - p.x) ** 2 + (pl.z - p.z) ** 2 > hr * hr) continue;
            if (pl.iframes > 0) { w.justDodge(pl); continue; }
            if (pathProjImmune(pl, w)) { w.particles.burst(p.x, p.y, p.z, 0x9a7a5a, 5, 2, 0.08, 0.3, 1); alive = false; break; }
            w.damagePlayer(pl, p.dmg, p.x - p.vx * 0.05, p.z - p.vz * 0.05);
            alive = false;
            break;
          }
        }
        if (alive && p.life <= 0) {
          alive = false;
          this.end(p, w);
        }
      }
      if (!alive) { this.release(p); return false; }
      p.mesh.position.set(p.x, p.y, p.z);
      if (p.type === 'fireball' || p.type === 'orb' || p.type === 'spark' || p.type === 'rock') { p.mesh.rotation.x += dt * 8; p.mesh.rotation.z += dt * 6; }
      if (p.type === 'cyclone') { p.mesh.rotation.y += dt * 14; p.mesh.position.y = p.y - 0.15; }
      if (p.type === 'spray') p.mesh.scale.setScalar(1 + (1 - p.life / 0.35) * 1.6);
      const d = this.defs[p.type];
      if (d.trail && Math.random() < dt * (d.trailRate ?? 20)) {
        // ✨ 원소 꼬리: 불씨는 떠오르고 서리는 퍼지고 번개는 튄다
        if (p.element !== 'none') w.particles.fx(`${p.element}_trail`, p.x, p.y, p.z);
        else w.particles.burst(p.x, p.y, p.z, d.trail, 1, 0.3, 0.09, 0.3, 0.3);
      }
      return true;
    });
  }

  /** 벽 등에 부딪혀 멈춤. 반환은 항상 false (살아 있지 않음) */
  private hitStop(p: Proj, w: World) {
    if (p.type === 'fireball' || p.type === 'frostBall') this.end(p, w);
    else w.particles.fx(`${p.element}_hit`, p.x - p.vx * 0.02, p.y, p.z - p.vz * 0.02);
    return false;
  }

  private hitEnemy(p: Proj, e: Enemy, w: World) {
    if (p.type === 'bolt') {
      w.damageEnemy(e, p.dmg, { by: p.by, element: 'fire', kind: 'bolt', burn: p.burn ?? CONFIG.fire.bolt.burn, knock: 0.6, fromX: p.x - p.vx, fromZ: p.z - p.vz });
    } else if (p.type === 'iceArrow') {
      w.damageEnemy(e, p.dmg, { by: p.by, element: 'ice', kind: 'arrow', chill: p.chill ?? CONFIG.chill.perHit, knock: 1, fromX: p.x - p.vx, fromZ: p.z - p.vz });
    } else if (p.type === 'fireball') {
      // 폭발은 explodeFireball에서
    } else if (p.kind) {
      if (p.hit) p.hit.add(e);
      w.damageEnemy(e, p.dmg, { by: p.by, element: p.element, kind: p.kind, burn: p.burn, chill: p.chill, shock: p.shock, press: p.press, gust: p.gust, wet: p.wet, stun: p.stun, knock: p.knock ?? 0.6, quiet: p.quiet, big: p.big, heavy: p.heavy, statusBy: p.statusBy, fromX: p.x - p.vx, fromZ: p.z - p.vz });
    }
  }

  /** 튕김: 가까운 다른 적에게 방향을 바꾼다. 튕겼으면 true */
  private bounce(p: Proj, from: Enemy, w: World) {
    let best: Enemy | null = null, bd = p.bounceRange ?? STAFF_BOUNCE_RANGE;
    for (const e of w.enemies) {
      if (e === from || e.dead || e.untargetable || p.hit?.has(e)) continue;
      const d = Math.hypot(e.x - from.x, e.z - from.z);
      if (d < bd && w.lineOfSight(from.x, from.z, e.x, e.z, 0.8)) { bd = d; best = e; }
    }
    if (!best) return false;
    p.bounces! -= 1;
    const sp = Math.hypot(p.vx, p.vz), a = Math.atan2(best.x - from.x, best.z - from.z);
    p.vx = Math.sin(a) * sp; p.vz = Math.cos(a) * sp;
    p.x = from.x; p.z = from.z;
    p.life = Math.max(p.life, (bd + 1) / sp);
    p.mesh.rotation.y = a;
    w.particles.burst(from.x, p.y, from.z, ELEMENT_COLOR[p.element], 5, 2, 0.08, 0.3, 1);
    sfx(p.element === 'lightning' ? 'spark' : 'iceShot', 0.25);
    return true;
  }

  /** 투사체가 사라질 때: 화염구 폭발, 빙판탄 빙판 */
  private end(p: Proj, w: World) {
    if (p.type === 'fireball') this.explodeFireball(p, w);
    pathProjEnd(p, w);
    if (p.type === 'frostBall') w.zones.addFrostPatch(p.x, p.z, STAFF_STATS.field.patchRadius * (p.by?.mods.areaMul ?? 1), STAFF_STATS.field.patchTime, p.by ?? null, w);
  }

  private explodeFireball(p: Proj, w: World) {
    const C = CONFIG.fire.fireball;
    const r = C.radius * (p.by?.mods.areaMul ?? 1);
    sfx('explode', 0.8);
    w.explode(p.x, p.z, r, p.dmg, 'fire', p.by, { burn: CONFIG.status.burnTime, knock: 5, kind: 'fireball' });
    const by = p.by, F = CONFIG.tree.fire;
    if (!by || p.kind === 'split') return;
    // 🌳 분열 화염구: 작은 불꽃으로 갈라진다
    if (by.has('v1a')) for (let i = 0; i < F.splitCount; i++)
      this.spawn('bolt', p.x, p.z, (i / F.splitCount) * Math.PI * 2, CONFIG.fire.bolt.speed * 0.8, 4, F.splitDamage * by.mods.damage, 'player', { by, element: 'fire', kind: 'split' });
    // 🌳 지옥불 구덩이: 터진 자리에 불바다
    if (by.has('v1b')) {
      const R = Math.round(F.pitRadius);
      for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++)
        if (dx * dx + dz * dz <= F.pitRadius * F.pitRadius) w.zones.addFlame(Math.round(p.x) + dx, Math.round(p.z) + dz, F.pitTime, by, w);
    }
  }

  clear() { this.list.forEach((p) => this.release(p)); this.list = []; }
}
