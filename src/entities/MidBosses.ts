import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart, type Box } from '../core/Voxel';
import { FloorBoss } from './Bosses';
import type { AiDuty } from './Enemy';
import type { World, EnemySpawn } from '../core/World';
import type { Player } from '../players/Player';
import type { MidBossKind } from '../content/midbosses';

/**
 * 👑 중간보스 3종 (층마다 전투방 하나). 저마다 '이때 때려라' 하는 빈틈이 있다.
 * 숫자는 config.mid. 친구 화면은 netFlag로 모양만 따라 한다.
 */
const M = () => CONFIG.mid;
const midHp = (base: number, floor: number) => Math.round(base * (1 + Math.max(0, floor - 1) * CONFIG.mid.perFloorHp));

/** 걸리면 잠깐 느려지는 덩굴·서리 (플레이어) */
function snare(p: Player, t: number) { p.snareT = Math.max(p.snareT, t); }

// ═════════════ 🌿 덩굴 사냥꾼 ═════════════
/** 발밑에 덩굴 덫 · 가시 사방 발사 · 숨었다가 기습 (기습 뒤 어지러워 휘청 = 기회) */
export class VineHunter extends FloorBoss {
  readonly kind = 'vinehunter' as const;
  name = '덩굴 사냥꾼';
  css = 'mid';
  private C = M().vine;
  private armL: THREE.Object3D;
  private armR: THREE.Object3D;
  summonKinds: EnemySpawn[] = ['slime'];

  constructor(floor = 1) {
    super(midHp(CONFIG.mid.vine.hp, floor));
    this.speed = this.C.speed;
    this.color = 0x4a9a3a;
    this.radius = 0.75; this.height = 2.2;
    const leaf = 0x3a7a2a, bark = 0x5a3a20, moss = 0x8ac040, eye = 0xfff060;
    this.body.add(part([
      [-0.25, 0.4, 0, 0.3, 0.8, 0.35, bark], [0.25, 0.4, 0, 0.3, 0.8, 0.35, bark],
      [0, 1.2, 0, 0.95, 0.9, 0.7, leaf], [0, 1.25, 0.36, 0.5, 0.5, 0.04, moss],
      [0, 1.9, 0.05, 0.62, 0.55, 0.6, bark], [-0.14, 1.95, 0.36, 0.1, 0.06, 0.02, eye], [0.14, 1.95, 0.36, 0.1, 0.06, 0.02, eye],
      // 잎사귀 망토 + 머리 위 덩굴 뿔
      [0, 1.3, -0.4, 1.1, 1.1, 0.08, leaf], [-0.3, 2.3, 0, 0.1, 0.4, 0.1, moss], [0.3, 2.35, 0, 0.1, 0.5, 0.1, moss], [0, 2.25, -0.1, 0.5, 0.12, 0.4, leaf],
    ] as Box[], this.mat));
    const arm: Box[] = [[0, -0.4, 0, 0.26, 0.8, 0.3, bark], [0, -0.85, 0.1, 0.14, 0.14, 0.5, moss]];
    this.armL = pivotPart(-0.62, 1.55, 0, arm, this.mat);
    this.armR = pivotPart(0.62, 1.55, 0, arm, this.mat);
    this.body.add(this.armL, this.armR);
    this.cd = 1.8;
  }

  protected onEnrage(w: World) {
    this.speed *= 1.25;
    w.ui.floatText('덩굴이 사나워졌다!', this.x, this.y + this.height + 0.6, this.z, 'hint');
  }

  protected choose(w: World, t: Player) {
    const C = this.C, r = Math.random();
    if (r < 0.38) {
      // 덩굴 덫: 두 사람 발밑에 원
      this.start('snare', C.snareWarn);
      for (const p of w.players) if (p.alive()) {
        const x = p.x, z = p.z;
        w.telegraphs.circle(x, p.y, z, C.snareR, C.snareWarn, 0x60c040);
        w.later(C.snareWarn, () => {
          if (this.dead) return;
          w.particles.fx('upheave', x, 0.2, z, 0.5);
          w.particles.ring(x, 0.15, z, 0x60c040, C.snareR, 18);
          sfx('timber', 0.4);
          for (const q of w.players) if (q.alive() && Math.hypot(q.x - x, q.z - z) < C.snareR + q.radius) {
            w.damagePlayer(q, C.snareDamage * this.dmgMul, x, z);
            snare(q, C.snareTime);
            w.ui.floatText('덩굴!', q.x, q.y + 1.8, q.z, 'fail');
          }
        });
      }
      sfx('pull', 0.6);
    } else if (r < 0.68) {
      this.start('thorns', 0.6);
      w.particles.ring(this.x, 0.3, this.z, 0x8ac040, 1.5, 20);
    } else if (r < 0.9 || w.enemies.filter((e) => !e.dead && e.room === this.room).length > 6) {
      // 숨기: 땅속으로 사라졌다가 누군가의 등 뒤에서 나타난다
      this.start('hide', C.hideTime);
      this.hidden = true; this.dmgTaken = 0; this.group.visible = false;
      w.particles.fx('upheave', this.x, 0.2, this.z, 0.6);
      sfx('burrow', 0.7);
    } else {
      this.start('summon', 0.8);
      sfx('roar', 0.5);
    }
    void t;
  }

  protected runAct(_dt: number, w: World, t: Player) {
    const C = this.C;
    if (this.act === 'snare' && this.actT <= 0) this.finish(0.2);
    else if (this.act === 'thorns' && this.actT <= 0) {
      const n = this.enraged ? C.thorns + 4 : C.thorns, off = Math.random();
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * Math.PI * 2;
        w.projectiles.spawn('arrow', this.x + Math.sin(a) * 0.8, this.z + Math.cos(a) * 0.8, a, C.thornSpeed, 10, C.thornDamage * this.dmgMul, 'enemy', { element: 'earth' });
      }
      sfx('blade', 0.8);
      this.finish(0.3);
    } else if (this.act === 'hide' && this.actT <= 0) {
      // 대상의 등 뒤로
      const back = t.facing + Math.PI;
      const s = w.findSolidNear(t.x + Math.sin(back) * 1.6, t.z + Math.cos(back) * 1.6);
      if (w.grid.room(Math.round(s.x), Math.round(s.z)) === this.room) { this.x = s.x; this.z = s.z; }
      this.hidden = false; this.dmgTaken = 1; this.group.visible = true;
      w.particles.fx('upheave', this.x, 0.2, this.z, 0.6);
      this.start('slash', C.slashWarn);
      w.telegraphs.circle(this.x, this.y, this.z, C.slashR, C.slashWarn, 0xff5030, () => ({ x: this.x, z: this.z }));
      sfx('burrow', 0.6);
    } else if (this.act === 'slash' && this.actT <= 0) {
      this.groundHit(w, this.x, this.z, C.slashR, C.slashDamage, 'none', 0x8ac040);
      w.shake(0.3);
      // 빈틈: 기습 뒤 어지러워 휘청
      this.stun = C.dizzy;
      w.ui.floatText('어지러워 휘청!', this.x, this.y + this.height + 0.5, this.z, 'hint');
      this.finish(0.2);
    } else if (this.act === 'summon' && this.actT <= 0) {
      for (let i = 0; i < C.summon + (this.enraged ? 1 : 0); i++) {
        const a = Math.random() * Math.PI * 2, s = w.findSolidNear(this.x + Math.sin(a) * 2.5, this.z + Math.cos(a) * 2.5);
        if (w.grid.room(Math.round(s.x), Math.round(s.z)) === this.room) w.spawnEnemy(this.summonKinds[i % this.summonKinds.length], s.x, s.z, this.room);
      }
      w.particles.fx('upheave', this.x, 0.2, this.z, 1);
      this.finish(0.5);
    }
  }

  aiDuty(me: Player): AiDuty | null { return this.hidden ? null : this.dutyHit(me); }

  protected animate() {
    const s = this.act === 'thorns' ? -2.6 : this.act === 'slash' ? -2 + Math.max(0, this.actT) : Math.sin(this.animT * 3) * 0.35;
    this.armL.rotation.x = s; this.armR.rotation.x = this.act === 'thorns' ? -2.6 : -s;
    this.body.position.y = Math.abs(Math.sin(this.animT * 5)) * 0.04;
  }
}

// ═════════════ 🐺 서리 늑대 우두머리 ═════════════
/** 세 번 연속 돌진(지나간 길이 얼어붙음) · 울부짖기(주변 느려짐 + 부하) · 서리 숨결. 세 번 돌진 뒤 헉헉 = 기회 */
export class FrostAlpha extends FloorBoss {
  readonly kind = 'frostalpha' as const;
  name = '서리 늑대 우두머리';
  css = 'mid';
  private C = M().wolf;
  private lockA = 0;
  private left = 0;
  private hitSet = new Set<Player>();
  private legs: THREE.Object3D[] = [];
  private tired = false;
  summonKinds: EnemySpawn[] = ['boar'];

  constructor(floor = 1) {
    super(midHp(CONFIG.mid.wolf.hp, floor));
    this.speed = this.C.speed;
    this.color = 0x8ac8ff;
    this.radius = 0.8; this.height = 1.7;
    const fur = 0xd8e8f8, dark = 0x7a90b0, ice = 0x9ae0ff, eye = 0x40c0ff;
    this.body.add(part([
      [0, 0.95, 0, 0.8, 0.7, 1.5, fur], [0, 1.0, 0.2, 0.86, 0.5, 0.5, 0xffffff],
      [0, 1.35, 0.85, 0.6, 0.55, 0.6, fur], [0, 1.22, 1.2, 0.34, 0.26, 0.3, dark],
      [-0.16, 1.45, 1.16, 0.1, 0.06, 0.02, eye], [0.16, 1.45, 1.16, 0.1, 0.06, 0.02, eye],
      [-0.2, 1.75, 0.8, 0.14, 0.26, 0.12, fur], [0.2, 1.75, 0.8, 0.14, 0.26, 0.12, fur],
      // 등 얼음 가시 + 꼬리
      [0, 1.42, 0.2, 0.14, 0.3, 0.14, ice], [0, 1.45, -0.2, 0.14, 0.36, 0.14, ice], [0, 1.4, -0.55, 0.12, 0.26, 0.12, ice],
      [0, 1.15, -0.95, 0.22, 0.22, 0.5, fur], [0, 1.2, -1.25, 0.16, 0.16, 0.2, ice],
    ] as Box[], this.mat));
    for (const [x, z] of [[-0.28, 0.5], [0.28, 0.5], [-0.28, -0.5], [0.28, -0.5]]) {
      const l = pivotPart(x, 0.7, z, [[0, -0.33, 0, 0.2, 0.66, 0.22, dark]], this.mat);
      this.legs.push(l); this.body.add(l);
    }
    this.cd = 1.6;
  }

  protected extraFlag() { return this.tired ? 8 : 0; }
  setNetFlag(n: number) { super.setNetFlag(n); this.tired = (n & 8) !== 0; }

  protected onEnrage(w: World) {
    this.speed *= 1.2;
    w.ui.floatText('사나운 울음!', this.x, this.y + this.height + 0.6, this.z, 'hint');
    this.start('howl', this.C.howlWarn);
  }

  protected choose(w: World, t: Player) {
    const C = this.C, r = Math.random();
    if (r < 0.5 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) { this.left = C.dashes + (this.enraged ? 1 : 0); this.aim(w, t); }
    else if (r < 0.75) {
      this.start('howl', C.howlWarn);
      w.telegraphs.circle(this.x, this.y, this.z, C.howlR, C.howlWarn, 0x80c8ff, () => ({ x: this.x, z: this.z }));
      sfx('roar', 0.5);
    } else { this.faceTo(t.x, t.z); this.start('breath', 0.6); w.telegraphs.line(this.x, this.y, this.z, this.facing, 7, 2.2, 0.6, 0x80c8ff); }
  }

  /** 다음 돌진 조준 */
  private aim(w: World, t: Player) {
    const C = this.C;
    this.lockA = Math.atan2(t.x - this.x, t.z - this.z);
    this.facing = this.lockA;
    this.start('dashWarn', C.dashWarn);
    w.telegraphs.line(this.x, this.y, this.z, this.lockA, C.dashSpeed * C.dashTime, 1.5, C.dashWarn, 0x80c8ff);
    sfx('pull', 0.4);
  }

  protected runAct(dt: number, w: World, t: Player) {
    const C = this.C;
    if (this.act === 'dashWarn') {
      this.facing = this.lockA;
      if (this.actT <= 0) { this.hitSet.clear(); this.start('dash', C.dashTime); sfx('dash', 0.8); }
    } else if (this.act === 'dash') {
      this.facing = this.lockA;
      const ok = this.straightStep(this.lockA, C.dashSpeed * dt, w);
      // 지나간 길이 얼어붙는다
      w.grid.freeze(Math.round(this.x), Math.round(this.z));
      if (Math.random() < dt * 25) w.particles.fx('ice_trail', this.x, 0.3, this.z);
      for (const p of w.players) {
        if (!p.alive() || this.hitSet.has(p) || this.dist(p) > this.radius + p.radius + 0.3) continue;
        this.hitSet.add(p);
        w.damagePlayer(p, C.dashDamage * this.dmgMul, this.x - Math.sin(this.lockA), this.z - Math.cos(this.lockA));
      }
      if (!ok || this.actT <= 0) {
        this.left--;
        if (this.left > 0) this.aim(w, t);
        else {
          // 빈틈: 숨을 헐떡인다
          this.start('tired', C.tired);
          this.tired = true;
          w.ui.floatText('헉헉… 지쳤다!', this.x, this.y + this.height + 0.5, this.z, 'hint');
        }
      }
    } else if (this.act === 'tired') {
      if (this.actT <= 0) { this.tired = false; this.finish(0.3); }
    } else if (this.act === 'howl' && this.actT <= 0) {
      w.particles.fx('ice_big', this.x, 0.5, this.z, C.howlR * 0.6);
      sfx('roar', 0.9);
      for (const p of w.players) if (p.alive() && this.dist(p) < C.howlR + p.radius) { snare(p, C.howlSlow); w.ui.floatText('얼어붙는 울음!', p.x, p.y + 1.8, p.z, 'fail'); }
      for (let i = 0; i < C.summon; i++) {
        const a = Math.random() * Math.PI * 2, s = w.findSolidNear(this.x + Math.sin(a) * 3, this.z + Math.cos(a) * 3);
        if (w.grid.room(Math.round(s.x), Math.round(s.z)) === this.room) w.spawnEnemy(this.summonKinds[i % this.summonKinds.length], s.x, s.z, this.room);
      }
      this.finish(0.5);
    } else if (this.act === 'breath' && this.actT <= 0) {
      for (let i = 0; i < C.breath; i++) {
        const a = this.facing + (i - (C.breath - 1) / 2) * 0.16;
        w.projectiles.spawn('frost', this.x + Math.sin(a) * 1.2, this.z + Math.cos(a) * 1.2, a, C.breathSpeed, 9, C.breathDamage * this.dmgMul, 'enemy', { element: 'ice' });
      }
      sfx('blizzardCall', 0.6);
      this.finish(0.3);
    }
  }

  aiDuty(me: Player): AiDuty | null {
    if (this.act === 'dashWarn' || this.act === 'dash') {
      const side = this.lockA + Math.PI / 2;
      return { x: this.x + Math.sin(side) * 4, z: this.z + Math.cos(side) * 4, near: 1, why: '돌진 피하기' };
    }
    return this.dutyHit(me);
  }

  protected animate() {
    const run = this.act === 'dash' ? 26 : this.state === 'chase' ? 12 : 3;
    const k = this.act === 'dash' || this.state === 'chase' ? 0.7 : 0.1;
    this.legs.forEach((l, i) => (l.rotation.x = Math.sin(this.animT * run + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.6 : 0)) * k));
    // 지치면 고개를 숙이고 헐떡인다
    this.body.rotation.x = this.tired ? 0.25 + Math.sin(this.animT * 10) * 0.04 : this.act === 'dashWarn' ? -0.15 : 0;
  }
}

// ═════════════ 🐢 용암 거북 ═════════════
/** 등껍질 회전(단단, 벽에 튕김) → 멈추면 뒤집혀 무방비(피해 2배) · 용암 포격 · 땅 구르기 */
export class MagmaTurtle extends FloorBoss {
  readonly kind = 'magmaturtle' as const;
  name = '용암 거북';
  css = 'mid';
  private C = M().turtle;
  private spinA = 0;
  private hitT = new Map<Player, number>();
  private shell: THREE.Object3D;
  private head: THREE.Object3D;
  private spinning = false;
  private flipped = false;
  /** 거북은 부하를 부르지 않는다 (자리만) */
  summonKinds: EnemySpawn[] = [];

  constructor(floor = 1) {
    super(midHp(CONFIG.mid.turtle.hp, floor));
    this.speed = this.C.speed;
    this.color = 0xff6a20;
    this.radius = 0.95; this.height = 1.7;
    const shell = 0x4a2a1a, lava = 0xff6a20, skin = 0x7a5a3a, eye = 0xffe040;
    this.shell = part([
      [0, 0.95, 0, 1.7, 0.7, 1.8, shell], [0, 1.35, 0, 1.2, 0.3, 1.3, shell],
      [0, 1.52, 0, 0.18, 0.08, 1.1, lava], [0, 1.52, 0, 1.0, 0.08, 0.18, lava],
      [-0.55, 1.2, 0.5, 0.2, 0.1, 0.2, lava], [0.55, 1.2, -0.5, 0.2, 0.1, 0.2, lava], [0.5, 1.2, 0.55, 0.16, 0.1, 0.16, lava],
    ] as Box[], this.mat);
    this.head = part([
      [0, 0.85, 1.1, 0.55, 0.48, 0.5, skin], [-0.14, 0.95, 1.36, 0.1, 0.06, 0.02, eye], [0.14, 0.95, 1.36, 0.1, 0.06, 0.02, eye],
      [-0.6, 0.35, 0.6, 0.35, 0.5, 0.35, skin], [0.6, 0.35, 0.6, 0.35, 0.5, 0.35, skin], [-0.6, 0.35, -0.6, 0.35, 0.5, 0.35, skin], [0.6, 0.35, -0.6, 0.35, 0.5, 0.35, skin],
    ] as Box[], this.mat);
    this.body.add(this.shell, this.head);
    this.cd = 2;
  }

  protected extraFlag() { return (this.spinning ? 8 : 0) | (this.flipped ? 16 : 0); }
  setNetFlag(n: number) { super.setNetFlag(n); this.spinning = (n & 8) !== 0; this.flipped = (n & 16) !== 0; }

  protected onEnrage(w: World) {
    w.ui.floatText('등껍질이 달아올랐다!', this.x, this.y + this.height + 0.6, this.z, 'hint');
  }

  protected choose(w: World, t: Player) {
    const C = this.C, r = Math.random();
    if (r < 0.42) {
      this.spinA = Math.atan2(t.x - this.x, t.z - this.z);
      this.start('spinWarn', 0.7);
      w.telegraphs.circle(this.x, this.y, this.z, this.radius + 0.6, 0.7, 0xff5020, () => ({ x: this.x, z: this.z }));
      sfx('roar', 0.4);
    } else if (r < 0.72) {
      this.start('mortar', 1.4);
      this.rain(w, C.mortar + (this.enraged ? 2 : 0), C.mortarR, C.mortarDamage, 'fire', 0xff6020, 6);
      sfx('fireball', 0.6);
    } else {
      this.start('quake', C.quakeWarn);
      w.telegraphs.circle(this.x, this.y, this.z, C.quakeR, C.quakeWarn, 0xff7030, () => ({ x: this.x, z: this.z }));
    }
  }

  protected runAct(dt: number, w: World) {
    const C = this.C;
    if (this.act === 'spinWarn' && this.actT <= 0) {
      this.start('spin', C.spinTime * (this.enraged ? 1.25 : 1));
      this.spinning = true;
      this.dmgTaken = C.spinGuard;
      this.hitT.clear();
      sfx('whirl', 0.8);
    } else if (this.act === 'spin') {
      // 벽에 닿으면 튕겨 나간다
      if (!this.straightStep(this.spinA, C.spinSpeed * dt, w)) {
        this.spinA += Math.PI * (0.65 + Math.random() * 0.7);
        w.shake(0.15); sfx('thump', 0.5);
      }
      if (Math.random() < dt * 20) w.particles.fx('fire_trail', this.x, 0.4, this.z);
      for (const p of w.players) {
        const last = this.hitT.get(p) ?? -9;
        if (!p.alive() || this.animT - last < 0.6 || this.dist(p) > this.radius + p.radius + 0.2) continue;
        this.hitT.set(p, this.animT);
        w.damagePlayer(p, C.spinDamage * this.dmgMul, this.x, this.z);
      }
      if (this.actT <= 0) {
        // 빈틈: 뒤집혀 버둥댄다 (피해 2배)
        this.spinning = false;
        this.flipped = true;
        this.dmgTaken = C.flipMul;
        this.start('flipped', C.flipTime);
        w.ui.floatText('뒤집혔다! 지금이야!', this.x, this.y + this.height + 0.5, this.z, 'hint');
        w.particles.fx('none_big', this.x, 0.4, this.z, 1);
        sfx('thump', 1);
      }
    } else if (this.act === 'flipped' && this.actT <= 0) {
      this.flipped = false; this.dmgTaken = 1; this.finish(0.4);
    } else if (this.act === 'mortar' && this.actT <= 0) this.finish(0.4);
    else if (this.act === 'quake' && this.actT <= 0) {
      this.groundHit(w, this.x, this.z, C.quakeR, C.quakeDamage, 'fire', 0xff7030);
      w.particles.fx('earth_big', this.x, 0.4, this.z, C.quakeR * 0.6);
      w.shake(0.5);
      this.finish(0.3);
    }
  }

  aiDuty(me: Player): AiDuty | null {
    if (this.spinning) {
      const a = Math.atan2(me.x - this.x, me.z - this.z);
      return { x: this.x + Math.sin(a) * 5, z: this.z + Math.cos(a) * 5, near: 1, why: '구르는 거북 피하기' };
    }
    return this.dutyHit(me);
  }

  protected animate(dt = 1 / 60) {
    if (this.spinning) {
      this.head.visible = false;
      this.shell.rotation.y += dt * 18;
      this.body.rotation.z = 0;
    } else {
      this.head.visible = true;
      this.shell.rotation.y = 0;
      this.body.rotation.z = this.flipped ? Math.PI * 0.92 + Math.sin(this.animT * 14) * 0.08 : 0;
      this.body.position.y = this.flipped ? 1.6 : Math.abs(Math.sin(this.animT * 3)) * 0.03;
    }
  }
}

export type { MidBossKind };
/** 방 테마로 중간보스 고르기 */
export function midBossFor(theme: string): MidBossKind {
  if (theme === 'forest' || theme === 'crystal') return 'vinehunter';
  if (theme === 'ice' || theme === 'storm') return 'frostalpha';
  return 'magmaturtle';
}
export function makeMidBoss(kind: MidBossKind, floor: number) {
  return kind === 'vinehunter' ? new VineHunter(floor) : kind === 'frostalpha' ? new FrostAlpha(floor) : new MagmaTurtle(floor);
}
