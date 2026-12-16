import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart, type Box } from '../core/Voxel';
import { FloorBoss } from './Bosses';
import type { AiDuty } from './Enemy';
import type { World, EnemySpawn } from '../core/World';
import type { Player } from '../players/Player';

/**
 * ⚔️ 레이드 대장 (레이드 방 전용 중간보스)
 * - tier 1 '돌격대장': 내려찍기 · 돌진 · 함성(부하 부르기)
 * - tier 2 '마물 대장': 위에 더해 바닥 폭격, 체력이 절반 아래면 격노 (더 빠르고 함성이 크다)
 * 패턴마다 바닥에 예고가 먼저 뜬다 — 둘이 떨어져 서면 피하기 쉽다.
 */
export class RaidChief extends FloorBoss {
  readonly kind = 'chief' as const;
  name: string;
  css = 'raid';
  private C = CONFIG.raid.chief;
  private armL: THREE.Object3D;
  private armR: THREE.Object3D;
  private lockA = 0;
  private hitSet = new Set<Player>();
  /** 함성으로 부를 마물 (방장만 씀) */
  summonKinds: EnemySpawn[] = ['slime'];

  constructor(readonly tier: 1 | 2 = 1) {
    super(CONFIG.raid.chief.hp[tier - 1]);
    this.name = tier === 2 ? '마물 대장' : '돌격대장';
    this.speed = this.C.speed;
    this.color = tier === 2 ? 0xc04060 : 0xd07030;
    this.radius = 0.8;
    this.height = tier === 2 ? 2.5 : 2.2;
    const hide = tier === 2 ? 0x5a2030 : 0x6a4020, plate = 0x4a4a58, dark = 0x24141a, eye = 0xff3020, horn = 0xe8dcc0;
    const body: Box[] = [
      [-0.32, 0.4, 0, 0.42, 0.8, 0.5, dark], [0.32, 0.4, 0, 0.42, 0.8, 0.5, dark],
      [0, 1.25, 0, 1.3, 0.95, 0.85, hide],
      [0, 1.3, 0.44, 0.9, 0.6, 0.06, plate],
      [0, 1.95, 0.08, 0.66, 0.55, 0.62, hide],
      [-0.15, 2.0, 0.4, 0.12, 0.08, 0.02, eye], [0.15, 2.0, 0.4, 0.12, 0.08, 0.02, eye],
      [-0.36, 2.3, 0, 0.12, 0.34, 0.12, horn], [0.36, 2.3, 0, 0.12, 0.34, 0.12, horn],
      // 어깨 갑옷 · 등 깃발
      [-0.75, 1.65, 0, 0.36, 0.22, 0.6, plate], [0.75, 1.65, 0, 0.36, 0.22, 0.6, plate],
      [0, 2.1, -0.5, 0.06, 1.2, 0.06, 0x3a2a1a], [0.22, 2.45, -0.5, 0.4, 0.3, 0.03, tier === 2 ? 0xff3050 : 0xff9030],
    ];
    if (tier === 2) body.push([0, 2.45, 0.1, 0.5, 0.12, 0.5, 0xffc030]); // 왕관 띠
    this.body.add(part(body, this.mat));
    const arm: Box[] = [[0, -0.45, 0, 0.36, 0.9, 0.4, hide], [0, -1.0, 0.05, 0.5, 0.36, 0.5, plate]];
    this.armL = pivotPart(-0.86, 1.6, 0, arm, this.mat);
    this.armR = pivotPart(0.86, 1.6, 0, [...arm, [0, -1.25, 0.35, 0.16, 0.16, 0.9, 0x9a9aa8]], this.mat);
    this.body.add(this.armL, this.armR);
    this.cd = 2.2;
  }

  protected extraFlag() { return this.tier === 2 ? 4096 : 0; }

  protected onEnrage(w: World) {
    this.speed *= this.C.enrageSpeed;
    w.ui.floatText('격노!', this.x, this.y + this.height + 0.6, this.z, 'hint');
    this.start('cry', this.C.cryWarn);
  }

  protected choose(w: World, t: Player) {
    const d = this.dist(t);
    const opts: string[] = [];
    if (d < this.C.slamR + 1.2) opts.push('slam', 'slam');
    if (d > 3 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) opts.push('charge', 'charge');
    if (this.tier === 2) opts.push('bomb');
    if (w.enemies.filter((e) => !e.dead && e.room === this.room).length < this.C.cryBelow) opts.push('cry');
    if (!opts.length) { this.cd = 0.4; return; }
    const a = opts[Math.floor(Math.random() * opts.length)];
    const C = this.C;
    if (a === 'slam') {
      this.start('slam', C.slamWarn);
      w.telegraphs.circle(this.x, this.y, this.z, C.slamR, C.slamWarn, 0xff5020, () => ({ x: this.x, z: this.z }));
      sfx('roar', 0.35);
    } else if (a === 'charge') {
      this.lockA = Math.atan2(t.x - this.x, t.z - this.z);
      this.facing = this.lockA;
      this.start('chargeWarn', C.chargeWarn);
      w.telegraphs.line(this.x, this.y, this.z, this.lockA, C.chargeSpeed * C.chargeTime, 1.6, C.chargeWarn, 0xff6030);
      sfx('roar', 0.4);
    } else if (a === 'bomb') {
      this.start('bomb', 1.2);
      this.rain(w, C.bombs, C.bombR, C.bombDamage, 'fire', 0xff6020, 6);
    } else {
      this.start('cry', C.cryWarn);
      w.particles.ring(this.x, 0.2, this.z, 0xffa040, 2.5, 24);
    }
  }

  protected runAct(dt: number, w: World, _t: Player) {
    const C = this.C;
    if (this.act === 'slam' && this.actT <= 0) {
      this.groundHit(w, this.x, this.z, C.slamR, C.slamDamage, 'none', 0xffa060);
      w.shake(0.45);
      sfx('thump', 1);
      this.finish(0.3);
    } else if (this.act === 'chargeWarn') {
      this.facing = this.lockA;
      if (this.actT <= 0) { this.hitSet.clear(); this.start('charge', C.chargeTime); sfx('dash', 0.8); }
    } else if (this.act === 'charge') {
      this.facing = this.lockA;
      const ok = this.straightStep(this.lockA, C.chargeSpeed * dt, w);
      if (Math.random() < dt * 20) w.particles.burst(this.x, 0.15, this.z, 0x9a8060, 2, 1.5, 0.12, 0.4, 2);
      for (const p of w.players) {
        if (!p.alive() || this.hitSet.has(p) || this.dist(p) > this.radius + p.radius + 0.3) continue;
        this.hitSet.add(p);
        w.damagePlayer(p, C.chargeDamage * this.dmgMul, this.x - Math.sin(this.lockA), this.z - Math.cos(this.lockA));
      }
      if (!ok) {
        // 벽에 부딪히면 잠깐 휘청 (때릴 기회)
        this.stun = C.wallStun;
        w.shake(0.4);
        sfx('thump', 1);
        w.ui.floatText('쿵! 휘청', this.x, this.y + this.height + 0.5, this.z, 'hint');
        this.finish(0.2);
      } else if (this.actT <= 0) this.finish(0.4);
    } else if (this.act === 'bomb' && this.actT <= 0) {
      this.finish(0.6);
    } else if (this.act === 'cry' && this.actT <= 0) {
      const n = this.enraged ? C.cryCount + 2 : C.cryCount;
      sfx('roar', 0.9);
      w.shake(0.35);
      w.particles.ring(this.x, 0.2, this.z, 0xffa040, 4, 30);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, s = w.findSolidNear(this.x + Math.sin(a) * 3, this.z + Math.cos(a) * 3);
        if (w.grid.room(Math.round(s.x), Math.round(s.z)) !== this.room) continue;
        w.spawnEnemy(this.summonKinds[i % this.summonKinds.length], s.x, s.z, this.room);
      }
      this.finish(0.8);
    }
  }

  /** AI 동료: 돌진 중엔 비켜서고, 아니면 때린다 */
  aiDuty(me: Player, _lead: Player, _w: World): AiDuty | null {
    if (this.act === 'chargeWarn' || this.act === 'charge') {
      const side = this.lockA + Math.PI / 2;
      return { x: this.x + Math.sin(side) * 4, z: this.z + Math.cos(side) * 4, near: 1, why: '돌진 피하기' };
    }
    return this.dutyHit(me);
  }

  protected animate() {
    const swing = this.act === 'slam' ? -2.4 + Math.min(1, this.actT) : this.act === 'charge' ? -1.2 : Math.sin(this.animT * 4) * 0.3;
    this.armL.rotation.x = swing;
    this.armR.rotation.x = this.act === 'cry' ? -2.8 : swing * 0.8;
    this.body.position.y = this.act === 'charge' ? Math.abs(Math.sin(this.animT * 24)) * 0.12 : Math.abs(Math.sin(this.animT * 6)) * 0.04;
  }
}
