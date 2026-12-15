import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart } from '../core/Voxel';
import { Player } from './Player';
import { animalBoxes, elementAura, type AnimalLook } from './models';
import type { SkillDef } from '../skills/Skill';
import type { CharacterDef } from '../content/characters/types';
import { Obj, Tile } from '../dungeon/Grid';
import type { World } from '../core/World';
import type { PlayerCommand } from '../core/Input';
import { ELEMENT_COLOR, ELEMENT_NAME, type Element } from '../status/Status';

const W = CONFIG.warrior;

/** 기본 공격: 3연속 대검 베기 (좌→우, 우→좌, 내려찍기) */
export const cleave: SkillDef = {
  id: 'cleave', name: '대검 베기', icon: '⚔️', cooldown: W.cleave.cooldown, lock: 0.16,
  execute: (p, w) => (p as Warrior).cleave(w),
};
/** 스킬1 방패 돌진: 방패를 앞세워 돌격하며 부딪힌 적을 날리고 기절 */
export const charge: SkillDef = {
  id: 'charge', name: '방패 돌진', icon: '🐗', cooldown: W.charge.cooldown,
  aim: { kind: 'dash', range: W.charge.distance },
  execute: (p, w) => (p as Warrior).charge(w),
};
/** 스킬2 도발: 주변 적의 표적을 자기에게 + 받는 피해 감소 */
export const taunt: SkillDef = {
  id: 'taunt', name: '도발', icon: '🛡️', cooldown: W.taunt.cooldown, lock: 0.25,
  aim: { kind: 'self', range: 0, radius: W.taunt.radius },
  execute: (p, w) => (p as Warrior).doTaunt(w),
};
/** 궁극기 대지 가르기: 조준 방향으로 땅이 차례로 갈라지며 적을 띄우고 상태이상을 터뜨린다 */
export const groundSplit: SkillDef = {
  id: 'split', name: '대지 가르기', icon: '⛰️', cooldown: 0,
  aim: { kind: 'line', range: W.split.length, width: W.split.width },
  execute: (p, w) => (p as Warrior).groundSplit(w),
};

const IMBUE_COLOR = ELEMENT_COLOR;
const IMBUE_NAME = ELEMENT_NAME;
const EL_CODE: Element[] = ['none', 'fire', 'ice', 'lightning', 'earth', 'wind'];

interface Slash { mesh: THREE.Mesh; t: number; life: number }

/**
 * 🛡️ 곰돌 (전사): 단단하고 느리다. 한 번 한 번이 무겁다.
 * 원소 입히기: 동료의 원소 범위 안에 들어가면 8초 동안 베기에 그 원소가 붙는다.
 * 폭발: 강타(heavy)는 적에게 걸린 상태이상을 터뜨린다 (빙결 → 산산조각, 화상 → 화염 분쇄)
 */
export class Warrior extends Player {
  combo = 0; // 다음 베기 번호 0,1,2
  private comboT = 9;
  private lastHit = 0;
  /** 원소 입히기: 붙은 원소와 남은 시간 */
  imbue: Element = 'none';
  imbueT = 0;
  /** 대지 가르기 자세 남은 시간 */
  private splitT = 0;
  private glow!: THREE.Mesh;
  private slashes: Slash[] = [];
  private slashMat: THREE.MeshBasicMaterial;

  constructor(index: number, def: CharacterDef) {
    super(index, def);
    this.radius = 0.34;
    buildWarrior(this);
    // 원소 입히기 때 대검 칼날이 빛난다
    this.glow = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 1.26), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.position.set(0, -0.3, 0.9);
    this.glow.visible = false;
    this.armR.add(this.glow);
    // 발광 임계값보다 어둡게: 블룸이 반원 전체를 번쩍이게 만들지 않도록
    this.slashMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(0.8), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  }

  netExtra() { return [this.tauntT, this.splitT, this.combo, EL_CODE.indexOf(this.imbue), this.imbueT]; }
  setNetExtra(a: number[]) {
    this.tauntT = a[0] ?? 0; this.splitT = a[1] ?? 0; this.combo = a[2] ?? 0;
    this.imbue = EL_CODE[a[3] ?? 0] ?? 'none'; this.imbueT = a[4] ?? 0;
    this.showImbue();
  }

  damageTakenMul() { return this.tauntT > 0 ? (this.has('up2') ? CONFIG.tree.warrior.tauntGuard : W.taunt.guard) : 1; }

  cooldownOf(i: number) {
    if (i === 0) return (this.combo === 0 ? W.cleave.finisherCooldown : W.cleave.cooldown) / this.mods.attackSpeed * this.pathCd;
    // 🛤️ 완전 각성 A: 체력 절반 아래에서는 돌진 쿨타임이 거의 없다
    if (this.fullA && this.slots[i].def.id === 'charge' && this.hp < this.maxHp / 2) return CONFIG.paths.warrior.fullCd;
    return super.cooldownOf(i);
  }

  update(dt: number, w: World, cmd: PlayerCommand) {
    this.comboT += dt;
    if (this.comboT > W.cleave.comboWindow) this.combo = 0;
    this.splitT = Math.max(0, this.splitT - dt);
    super.update(dt, w, cmd);
    if (this.tauntT > 0) {
      this.tauntT = this.alive() ? this.tauntT - dt : 0;
      if (Math.random() < dt * 10) w.particles.burst(this.x, this.y + 0.2, this.z, 0xffd070, 1, 1.2, 0.1, 0.5, 2);
    }
    // 원소 입히기
    if (this.alive()) {
      const el = w.zones.elementAt(this.x, this.z, this, w);
      if (el && el !== 'none') {
        if (this.imbue !== el || this.imbueT <= 0) {
          sfx('charge', 0.5);
          w.ui.floatText(`원소 입히기: ${IMBUE_NAME[el] ?? ''}!`, this.x, this.y + 2.1, this.z, el);
          w.particles.burst(this.x, this.y + 1, this.z, IMBUE_COLOR[el] ?? 0xffffff, 16, 3, 0.12, 0.5, 2);
        }
        this.imbue = el;
        this.imbueT = W.imbue.duration;
      }
    }
    if (this.imbueT > 0) {
      this.imbueT -= dt;
      if (this.imbueT <= 0) this.imbue = 'none';
      else if (Math.random() < dt * 14) {
        const a = this.facing, d = 0.6 + Math.random() * 1.1;
        w.particles.burst(this.x + Math.sin(a) * d, this.y + 0.6, this.z + Math.cos(a) * d, IMBUE_COLOR[this.imbue] ?? 0xffffff, 1, 0.6, 0.08, 0.35, 1.5);
      }
    }
    this.showImbue();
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
      if (e.dead || e.untargetable) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d > range + e.radius) continue;
      if (d > 0.4 && arc < Math.PI * 2) {
        let da = Math.atan2(dx, dz) - this.facing;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        if (Math.abs(da) > arc / 2) continue;
      }
      // 🛤️ 7b 방패 밀치기: 짝 쪽으로 밀어 보낸다
      let fx = this.x, fz = this.z, kn = knock;
      const mate = this.has('L7b') ? w.players.find((q) => q !== this && q.alive()) : undefined;
      if (mate) { fx = e.x - (mate.x - e.x); fz = e.z - (mate.z - e.z); kn = Math.max(knock, CONFIG.paths.warrior.nudge); }
      w.damageEnemy(e, dmg * this.mods.damage, { by: this, ...this.imbueOpts(), kind: 'melee', knock: kn, stun, heavy: true, big, quiet, fromX: fx, fromZ: fz });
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
        w.dungeon.damageIce(cx, cz, dmg * W.iceDamage * this.mods.damage, w, 'heavy');
        w.particles.burst(cx, 0.8, cz, 0xd8f8ff, 6, 3, 0.12, 0.4, 2);
        hits++;
      }
    return hits;
  }

  /** 원소가 붙어 있으면 그 원소로 벤다 (화상·냉기도 같이) */
  private imbueOpts(): { element: Element; burn?: number; chill?: number; shock?: number; press?: number } {
    if (this.imbueT <= 0 || this.imbue === 'none') return { element: 'none' };
    if (this.imbue === 'fire') return { element: 'fire', burn: W.imbue.burn };
    if (this.imbue === 'ice') return { element: 'ice', chill: W.imbue.chill };
    if (this.imbue === 'lightning') return { element: 'lightning', shock: CONFIG.status.shockTime };
    return { element: 'earth', press: CONFIG.status.pressTime };
  }

  /** 대검 칼날 빛 */
  private showImbue() {
    if (!this.glow) return;
    const on = this.imbueT > 0 && this.imbue !== 'none';
    this.glow.visible = on;
    if (on) (this.glow.material as THREE.MeshBasicMaterial).color.setHex(IMBUE_COLOR[this.imbue] ?? 0xffffff).multiplyScalar(1.6);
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
    if (this.splitT > 0) return false;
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
      const hits = this.strike(w, C.range * (fin ? 1.1 : 1), fin ? 1.5 : C.arc, C.damage[i] * (fin && this.has('L7a') ? CONFIG.paths.warrior.finisher : 1), C.knock[i], C.stun[i], fin);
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
    // 🎯 꾹 눌러 정한 곳까지만 돌진
    this.dashT = this.castAimed ? Math.max(C.time * 0.25, Math.min(C.time, this.aimDistance() / sp)) : C.time;
    this.dashVX = Math.sin(a) * sp; this.dashVZ = Math.cos(a) * sp;
    this.facing = a;
    this.iframes = Math.max(this.iframes, C.time + 0.05);
    const hit = new Set<number>();
    this.onDashStep = (ww) => {
      ww.particles.burst(this.x, 0.15, this.z, 0x9a8a7a, 2, 1.5, 0.12, 0.4, 1.5);
      for (const e of [...ww.enemies]) {
        if (e.dead || e.untargetable || hit.has(e.id) || Math.hypot(e.x - this.x, e.z - this.z) > 1.1 + e.radius) continue;
        hit.add(e.id);
        ww.damageEnemy(e, C.damage * this.mods.damage, { by: this, ...this.imbueOpts(), kind: 'charge', knock: C.knock, stun: C.stun, heavy: true, big: true, fromX: this.x - Math.sin(a), fromZ: this.z - Math.cos(a) });
        ww.shake(0.35);
        // 🌳 연쇄 돌진: 맞히면 쿨타임이 바로 줄어든다 (돌진 한 번에 한 번)
        if (this.has('v1a') && hit.size === 1) ww.later(0, () => { const s = this.slots[this.treeSlot('s1')]; s.cd *= 1 - CONFIG.tree.warrior.chainCut; });
      }
    };
    // 🌳 방패 밀치기: 돌진 끝에 앞쪽 적을 크게 밀쳐 낸다
    if (this.has('v1b')) w.later(C.time + 0.02, () => {
      const B = CONFIG.tree.warrior;
      const fx = this.x + Math.sin(a), fz = this.z + Math.cos(a);
      w.explode(fx, fz, B.bashRadius, B.bashDamage, 'none', this, { knock: B.bashKnock, stun: 0.5, kind: 'bash' });
      w.particles.ring(fx, 0.4, fz, 0xffd070, B.bashRadius, 24);
      sfx('slam', 0.6);
    });
    sfx('dash');
    sfx('launch', 0.6);
    return true;
  }

  doTaunt(w: World) {
    const C = W.taunt;
    const r = C.radius * this.mods.areaMul * (this.has('L6a') ? CONFIG.paths.warrior.tauntWide : 1); // 🛤️ 6a 도발 범위 2배
    this.tauntT = C.duration;
    let n = 0;
    for (const e of w.enemies) {
      if (e.dead || this.dist(e) > r) continue;
      e.target = this;
      n++;
      w.ui.floatText('!', e.x, e.y + e.height + 0.4, e.z, 'taunt');
    }
    w.particles.ring(this.x, 0.2, this.z, 0xffd070, r, 40);
    w.particles.ring(this.x, 0.6, this.z, 0xffa040, r * 0.6, 24);
    w.ui.floatText(n ? `도발! (${n})` : '도발!', this.x, this.y + 2.1, this.z, 'warrior big');
    sfx('slam', 0.7);
    sfx('charge', 0.6);
    w.shake(0.3);
    this.swing = 1;
    return true;
  }

  groundSplit(w: World) {
    const C = W.split;
    const a = this.aimAngle;
    this.facing = a;
    this.splitT = C.windup + 0.25;
    const len = C.length * this.ultLen;
    const ox = this.x, oz = this.z;
    sfx('charge', 0.6);
    const hit = new Set<number>();
    const steps = Math.ceil(len / 0.9);
    // 🌳 세 갈래 가르기
    const angles = this.has('ult+') ? [a, a - CONFIG.tree.warrior.splitAngle, a + CONFIG.tree.warrior.splitAngle] : [a];
    for (const ang of angles) {
    const sx = Math.sin(ang), sz = Math.cos(ang);
    for (let i = 1; i <= steps; i++) {
      w.later(C.windup + i * C.step, () => {
        const d = i * 0.9, x = ox + sx * d, z = oz + sz * d;
        const cx = Math.round(x), cz = Math.round(z);
        if (w.grid.get(cx, cz) === Tile.WALL) return; // 벽 너머로는 안 간다
        w.particles.burst(x, 0.1, z, 0x8a7a6a, 8, 4, 0.18, 0.6, 7);
        w.particles.burst(x, 0.1, z, 0xffd080, 4, 3, 0.1, 0.4, 5);
        if (i % 3 === 0) sfx('slam', 0.5);
        for (const e of [...w.enemies]) {
          if (e.dead || e.untargetable || hit.has(e.id)) continue;
          const px = e.x - ox, pz = e.z - oz, along = px * sx + pz * sz;
          if (along < 0 || along > d + 0.5) continue;
          if (Math.abs(px * sz - pz * sx) > C.width + e.radius) continue;
          hit.add(e.id);
          w.damageEnemy(e, C.damage * this.mods.damage, { by: this, ...this.imbueOpts(), kind: 'split', knock: C.knock, stun: C.stun, heavy: true, big: true, fromX: x - sx, fromZ: z - sz });
        }
        if (w.dungeon.features.hitCrate(cx, cz, C.damage, w)) return;
        if (w.grid.get(cx, cz) === Tile.ICE) w.dungeon.damageIce(cx, cz, C.damage * W.iceDamage, w, 'heavy');
      });
    }
    }
    w.later(C.windup, () => { sfx('bossSlam'); w.shake(0.9); w.hitstop(0.08); });
    return true;
  }

  protected pose(dt: number) {
    super.pose(dt);
    if (this.downed) return;
    this.orb.visible = false;
    this.body.rotation.y = 0;
    if (this.tauntT > 0 && this.swing <= 0) this.armL.rotation.x = -1.3; // 방패를 앞으로
    if (this.splitT > 0) {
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

/** 곰 전사: 뿔 달린 투구, 갑옷 조끼, 둥근 방패와 커다란 대검 */
export const BEAR_LOOK: AnimalLook = {
  kind: 'bear', deco: 'none', fur: 0x8a5a34, dark: 0x5e3c22, belly: 0xd8b48a,
  cape: 0x7a8494, trim: 0xc8ccd4, glow: 0xffc860, glow2: 0xffffff, orb: 0, staff: 0,
};

function buildWarrior(p: Player) {
  const mat = p.mat;
  const b = p.body;
  const c = BEAR_LOOK;
  const gold = 0xe0a040, red = 0xa8302a;
  p.legL = pivotPart(-0.13, 0.22, 0.02, [[0, -0.11, 0, 0.17, 0.22, 0.19, c.dark]], mat);
  p.legR = pivotPart(0.13, 0.22, 0.02, [[0, -0.11, 0, 0.17, 0.22, 0.19, c.dark]], mat);
  b.add(p.legL, p.legR);
  const [boxes] = animalBoxes(c);
  // 갑옷 허리띠 + 버클 + 붉은 망토
  boxes.push([0, 0.46, 0.175, 0.4, 0.06, 0.02, 0x5a4030], [0, 0.46, 0.18, 0.08, 0.08, 0.02, gold], [0, 0.46, -0.2, 0.48, 0.42, 0.03, red]);
  b.add(part(boxes, mat));
  const ax = 0.33;
  p.armL = pivotPart(-ax, 0.58, 0.02, [
    [0, -0.12, 0, 0.13, 0.26, 0.15, c.fur], [0, -0.26, 0.02, 0.14, 0.08, 0.14, c.dark],
    // 둥근 방패 (팔 바깥쪽)
    [-0.1, -0.2, 0.08, 0.06, 0.48, 0.4, 0x7a5030],
    [-0.13, -0.2, 0.08, 0.02, 0.52, 0.44, gold],
    [-0.14, -0.2, 0.08, 0.03, 0.4, 0.3, red],
    [-0.16, -0.2, 0.08, 0.03, 0.12, 0.12, gold],
  ], mat);
  p.armR = pivotPart(ax, 0.58, 0.02, [
    [0, -0.12, 0, 0.13, 0.26, 0.15, c.fur], [0, -0.26, 0.02, 0.14, 0.08, 0.14, c.dark],
    // 대검: 손잡이, 코등이, 넓은 칼날
    [0, -0.3, 0.06, 0.07, 0.07, 0.3, 0x5a3a24],
    [0, -0.3, 0.24, 0.44, 0.08, 0.08, gold],
    [0, -0.3, 0.9, 0.16, 0.05, 1.2, 0xd8dee8],
    [0, -0.3, 0.9, 0.04, 0.06, 1.14, 0xa8b0bc],
    [0, -0.3, 1.54, 0.08, 0.05, 0.1, 0xd8dee8],
  ], mat);
  b.add(p.armL, p.armR);
  p.orb = new THREE.Object3D();
  p.armR.add(p.orb);
  b.scale.setScalar(1.25);
  elementAura(p, c);
}
