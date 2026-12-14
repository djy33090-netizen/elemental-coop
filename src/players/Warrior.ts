import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart, type Box } from '../core/Voxel';
import { Player } from './Player';
import { slot, type SkillDef } from '../skills/Skill';
import { Obj, Tile } from '../dungeon/Grid';
import type { World } from '../core/World';
import type { PlayerCommand } from '../core/Input';

const W = CONFIG.warrior;

/** 기본 공격: 3연속 대검 베기 (좌→우, 우→좌, 내려찍기) */
const cleave: SkillDef = {
  id: 'cleave', name: '대검 베기', icon: '⚔️', cooldown: W.cleave.cooldown, lock: 0.16,
  execute: (p, w) => (p as Warrior).cleave(w),
};
/** 스킬1 돌진: 앞으로 돌격하며 부딪힌 적을 날리고 기절 */
const charge: SkillDef = {
  id: 'charge', name: '돌진', icon: '🐗', cooldown: W.charge.cooldown,
  execute: (p, w) => (p as Warrior).charge(w),
};
/** 스킬2 대지 강타: 잠깐 모았다가 주변을 내려찍어 큰 피해 + 기절 */
const slam: SkillDef = {
  id: 'slam', name: '대지 강타', icon: '🔨', cooldown: W.slam.cooldown, lock: W.slam.windup + 0.12,
  execute: (p, w) => (p as Warrior).slam(w),
};
/** 궁극기 회전 베기: 몇 초간 돌면서 주변을 계속 벤다 */
const whirlwind: SkillDef = {
  id: 'whirl', name: '회전 베기', icon: '🌪️', cooldown: 0,
  execute: (p) => {
    const wa = p as Warrior;
    wa.whirlT = W.whirl.duration * p.mods.ultTime;
    wa.whirlTick = 0;
    sfx('swing');
    return true;
  },
};

interface Slash { mesh: THREE.Mesh; t: number; life: number }

/** ⚔️ 전사: 단단하고 느리다. 한 번 한 번이 무겁다 */
export class Warrior extends Player {
  readonly kind = 'warrior' as const;
  readonly displayName = '전사';
  readonly element = 'none' as const;
  readonly ultDef = whirlwind;
  readonly ultPerDamage = W.ultPerDamage;
  combo = 0; // 다음 베기 번호 0,1,2
  private comboT = 9;
  private lastHit = 0;
  whirlT = 0;
  whirlTick = 0;
  private slamT = 0;
  private slashes: Slash[] = [];
  private slashMat: THREE.MeshBasicMaterial;

  constructor(index: number) {
    super(index, W.hp, W.speed, W.color);
    this.armor = W.armor;
    this.radius = 0.34;
    this.slots = [slot(cleave), slot(charge), slot(slam)];
    buildWarrior(this);
    // 발광 임계값보다 어둡게: 블룸이 반원 전체를 번쩍이게 만들지 않도록
    this.slashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(0.8), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  }

  netExtra() { return [this.whirlT, this.slamT, this.combo]; }
  setNetExtra(a: number[]) { this.whirlT = a[0] ?? 0; this.slamT = a[1] ?? 0; this.combo = a[2] ?? 0; }

  cooldownOf(i: number) {
    if (i === 0) return (this.combo === 0 ? W.cleave.finisherCooldown : W.cleave.cooldown) / this.mods.attackSpeed;
    return super.cooldownOf(i);
  }

  update(dt: number, w: World, cmd: PlayerCommand) {
    this.comboT += dt;
    if (this.comboT > W.cleave.comboWindow) this.combo = 0;
    this.slamT = Math.max(0, this.slamT - dt);
    super.update(dt, w, cmd);
    if (this.whirlT > 0) {
      if (!this.alive()) this.whirlT = 0;
      else {
        this.whirlT -= dt;
        this.whirlTick -= dt;
        if (this.whirlTick <= 0) {
          this.whirlTick = W.whirl.tick;
          const r = W.whirl.radius * this.mods.areaMul;
          this.strike(w, r, Math.PI * 2, W.whirl.damage, 2.5, 0.2, false, true);
          this.addSlash(w, Math.random() * Math.PI * 2, Math.PI * 1.6, r, 0.9, 0.2);
          sfx('swing', 0.5);
          w.particles.ring(this.x, 0.2, this.z, 0xffe0a0, r * 0.8, 14);
        }
      }
    }
    // 베기 잔상 페이드
    this.slashes = this.slashes.filter((s) => {
      s.t += dt;
      const k = s.t / s.life;
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - k) * 0.55;
      s.mesh.scale.setScalar(1 + k * 0.15);
      if (k >= 1) { w.scene.remove(s.mesh); s.mesh.geometry.dispose(); (s.mesh.material as THREE.Material).dispose(); return false; }
      return true;
    });
  }

  /** 부채꼴 근접 판정. 반환: 맞힌 수 */
  private strike(w: World, range: number, arc: number, dmg: number, knock: number, stun: number, big: boolean, quiet = false) {
    let hits = 0;
    for (const e of [...w.enemies]) {
      if (e.dead || e.spawnT > 0) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d > range + e.radius) continue;
      if (d > 0.4 && arc < Math.PI * 2) {
        let da = Math.atan2(dx, dz) - this.facing;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > arc / 2) continue;
      }
      w.damageEnemy(e, dmg * this.mods.damage, { by: this, element: 'none', kind: 'melee', knock, stun, heavy: true, big, quiet, fromX: this.x, fromZ: this.z });
      hits++;
    }
    // 얼음 장벽도 깨부순다
    const g = w.grid;
    for (let cz = Math.round(this.z - range); cz <= Math.round(this.z + range); cz++)
      for (let cx = Math.round(this.x - range); cx <= Math.round(this.x + range); cx++) {
        if (g.get(cx, cz) !== Tile.ICE && g.getObj(cx, cz) !== Obj.CRATE) continue;
        const dx = cx - this.x, dz = cz - this.z, d = Math.hypot(dx, dz);
        if (d > range + 0.5) continue;
        if (arc < Math.PI * 2 && d > 0.6) {
          let da = Math.atan2(dx, dz) - this.facing;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if (Math.abs(da) > arc / 2 + 0.3) continue;
        }
        if (w.dungeon.features.hitCrate(cx, cz, dmg * this.mods.damage, w)) continue;
        w.dungeon.damageIce(cx, cz, dmg * W.iceDamage * this.mods.damage, w);
        w.particles.burst(cx, 0.8, cz, 0xd8f8ff, 6, 3, 0.12, 0.4, 2);
        hits++;
      }
    return hits;
  }

  /** 반원 모양의 베기 잔상 */
  private addSlash(w: World, center: number, arc: number, r: number, y: number, life: number) {
    const tc = center - Math.PI / 2;
    const geo = new THREE.RingGeometry(r * 0.35, r, 24, 1, tc - arc / 2, arc);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, this.slashMat.clone());
    m.position.set(this.x, this.y + y, this.z);
    w.scene.add(m);
    this.slashes.push({ mesh: m, t: 0, life });
  }

  cleave(w: World) {
    if (this.whirlT > 0) return false;
    const i = this.combo;
    this.lastHit = i;
    this.combo = (i + 1) % 3;
    this.comboT = 0;
    const C = W.cleave;
    const fin = i === 2;
    sfx('swing', fin ? 0.9 : 0.6);
    // 한 걸음 내디디며 벤다
    this.move(w.grid, Math.sin(this.facing) * (fin ? 0.45 : 0.28), Math.cos(this.facing) * (fin ? 0.45 : 0.28));
    w.later(C.windup * (fin ? 1.6 : 1), () => {
      if (!this.alive()) return;
      const hits = this.strike(w, C.range * (fin ? 1.1 : 1), fin ? 1.5 : C.arc, C.damage[i], C.knock[i], C.stun[i], fin);
      this.addSlash(w, this.facing, fin ? 1.4 : C.arc * 1.05, C.range * (fin ? 1.15 : 1.05), fin ? 0.15 : 0.75, fin ? 0.28 : 0.18);
      if (fin) {
        // 내려찍기: 바닥이 갈라지는 충격
        const fx = this.x + Math.sin(this.facing) * 1.2, fz = this.z + Math.cos(this.facing) * 1.2;
        w.particles.burst(fx, 0.1, fz, 0x8a7a6a, 14, 4, 0.16, 0.6, 4);
        w.particles.burst(fx, 0.1, fz, 0xffe0a0, 8, 3, 0.1, 0.4, 2);
        w.shake(0.45);
        sfx('slam', 0.8);
      }
      if (hits) { sfx('heavyHit', fin ? 0.9 : 0.6); w.hitstop(fin ? 0.11 : 0.05); w.shake(fin ? 0.5 : 0.18); }
    });
    return true;
  }

  charge(w: World) {
    const c = this.cmd!;
    const S2 = Math.SQRT1_2;
    const mx = (c.moveX - c.moveY) * S2, mz = (-c.moveX - c.moveY) * S2;
    const a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : this.aimAngle;
    const C = W.charge;
    const sp = C.distance / C.time;
    this.dashT = C.time;
    this.dashVX = Math.sin(a) * sp; this.dashVZ = Math.cos(a) * sp;
    this.facing = a;
    this.iframes = Math.max(this.iframes, C.time + 0.05);
    const hit = new Set<number>();
    this.onDashStep = (ww) => {
      ww.particles.burst(this.x, 0.15, this.z, 0x9a8a7a, 2, 1.5, 0.12, 0.4, 1.5);
      for (const e of [...ww.enemies]) {
        if (e.dead || e.spawnT > 0 || hit.has(e.id) || Math.hypot(e.x - this.x, e.z - this.z) > 1.1 + e.radius) continue;
        hit.add(e.id);
        ww.damageEnemy(e, C.damage * this.mods.damage, { by: this, element: 'none', kind: 'charge', knock: C.knock, stun: C.stun, heavy: true, big: true, fromX: this.x - Math.sin(a), fromZ: this.z - Math.cos(a) });
        ww.shake(0.35);
      }
    };
    sfx('dash');
    sfx('launch', 0.6);
    return true;
  }

  slam(w: World) {
    const C = W.slam;
    const r = C.radius * this.mods.areaMul;
    this.slamT = C.windup;
    w.telegraphs.circle(this.x, 0.05, this.z, r, C.windup, 0xffc040, () => ({ x: this.x, z: this.z }));
    sfx('charge', 0.5);
    w.later(C.windup, () => {
      if (!this.alive()) return;
      const hits = this.strike(w, r, Math.PI * 2, C.damage, 6, C.stun, true);
      w.particles.ring(this.x, 0.15, this.z, 0xffd080, r, 36);
      w.particles.ring(this.x, 0.4, this.z, 0xa08a70, r * 0.8, 24);
      w.particles.burst(this.x, 0.2, this.z, 0x8a7a6a, 40, r * 2.2, 0.2, 0.8, 5);
      w.particles.burst(this.x, 0.2, this.z, 0x6a5a4a, 20, r * 1.5, 0.28, 0.9, 6);
      sfx('bossSlam');
      w.shake(0.85);
      w.hitstop(hits ? 0.13 : 0.06);
    });
    return true;
  }

  protected pose(dt: number) {
    super.pose(dt);
    if (this.downed) return;
    this.orb.visible = false;
    if (this.whirlT > 0) {
      this.body.rotation.y += dt * 22;
      this.armR.rotation.x = -1.5;
      this.armL.rotation.x = -1.2;
      return;
    }
    this.body.rotation.y = 0;
    if (this.slamT > 0) {
      // 대검을 머리 위로 들어 올린다
      this.armR.rotation.x = -2.9; this.armL.rotation.x = -2.7;
      this.body.position.y = -0.05;
      return;
    }
    const s = this.swing;
    if (s > 0) {
      if (this.lastHit === 2) {
        // 내려찍기: 머리 위 → 아래
        this.armR.rotation.x = -0.4 - 2.5 * s;
        this.armL.rotation.x = -0.4 - 2.3 * s;
      } else {
        // 옆으로 휘두르기: 몸을 비틀며
        const dir = this.lastHit === 0 ? 1 : -1;
        this.body.rotation.y = dir * (1.6 * s - 0.7);
        this.armR.rotation.x = -1.45;
      }
    } else if (!this.moving) {
      this.armR.rotation.x = -0.5; // 대검을 앞으로 비스듬히
    } else {
      this.armR.rotation.x = -0.35;
    }
  }
}

/** 복셀 전사: 판금 갑옷, 붉은 망토, 커다란 대검 */
function buildWarrior(p: Player) {
  const mat = p.mat;
  const b = p.body;
  const steel = 0x9aa2b0, dark = 0x5a6070, gold = 0xe0a040, red = 0xa8302a, skin = 0xe0b090;
  p.legL = pivotPart(-0.13, 0.36, 0, [[0, -0.18, 0, 0.18, 0.36, 0.2, dark], [0, -0.33, 0.04, 0.2, 0.08, 0.26, 0x3a3e48]], mat);
  p.legR = pivotPart(0.13, 0.36, 0, [[0, -0.18, 0, 0.18, 0.36, 0.2, dark], [0, -0.33, 0.04, 0.2, 0.08, 0.26, 0x3a3e48]], mat);
  b.add(p.legL, p.legR);
  const torso: Box[] = [
    [0, 0.48, 0, 0.5, 0.2, 0.34, dark], // 허리 갑옷
    [0, 0.5, 0.15, 0.34, 0.3, 0.06, red], // 앞 휘장
    [0, 0.8, 0, 0.6, 0.44, 0.4, steel], // 흉갑
    [0, 0.84, 0.205, 0.36, 0.24, 0.02, 0xb8c0cc],
    [0, 0.6, 0, 0.62, 0.06, 0.42, gold], // 허리띠
    [0, 0.6, 0.21, 0.12, 0.1, 0.03, 0xf2c14e],
    [0, 0.72, -0.24, 0.56, 0.6, 0.06, red], // 망토
    [0, 0.4, -0.26, 0.5, 0.2, 0.05, 0x8a2420],
    // 투구
    [0, 1.2, 0, 0.42, 0.4, 0.4, steel],
    [0, 1.18, 0.205, 0.34, 0.05, 0.02, 0x1a1a22], // 눈 틈
    [0, 1.08, 0.205, 0.04, 0.14, 0.02, 0x4a5060],
    [0, 1.42, 0, 0.12, 0.08, 0.36, gold], // 볏
    [0, 1.48, -0.04, 0.06, 0.08, 0.26, red],
    [0, 1.02, 0.1, 0.24, 0.06, 0.2, skin],
  ];
  b.add(part(torso, mat));
  p.armL = pivotPart(-0.38, 1.0, 0, [[0, 0.02, 0, 0.26, 0.16, 0.3, steel], [0, -0.2, 0, 0.16, 0.34, 0.18, dark], [0, -0.4, 0.02, 0.15, 0.1, 0.15, 0x6a5040]], mat);
  p.armR = pivotPart(0.38, 1.0, 0, [
    [0, 0.02, 0, 0.26, 0.16, 0.3, steel], [0, -0.2, 0, 0.16, 0.34, 0.18, dark], [0, -0.4, 0.02, 0.15, 0.1, 0.15, 0x6a5040],
    // 대검: 손잡이, 코등이, 넓은 칼날
    [0, -0.42, 0.06, 0.07, 0.07, 0.3, 0x5a3a24],
    [0, -0.42, 0.24, 0.44, 0.08, 0.08, gold],
    [0, -0.42, 0.9, 0.16, 0.05, 1.2, 0xd8dee8],
    [0, -0.42, 0.9, 0.04, 0.06, 1.14, 0xa8b0bc],
    [0, -0.42, 1.54, 0.08, 0.05, 0.1, 0xd8dee8],
  ], mat);
  b.add(p.armL, p.armR);
  p.orb = new THREE.Object3D();
  p.armR.add(p.orb);
  b.scale.setScalar(1.1);
}
