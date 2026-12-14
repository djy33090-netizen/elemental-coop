import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart, type Box } from '../core/Voxel';
import { Enemy } from './Enemy';
import { canOccupy } from './Actor';
import { HOLE_LIMIT } from '../dungeon/Grid';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { Element } from '../status/Status';

const BC = CONFIG.bosses;
const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/** 보스 체력바에 필요한 것 */
export interface BossBar extends Enemy {
  name: string;
  css: string;
  enraged: boolean;
}

/**
 * 2~4층 보스의 공통 뼈대.
 * - 패턴은 act(이름)·actT(남은 시간)로 돌린다
 * - 체력이 enrageAt 아래로 내려가면 격노 (onEnrage)
 */
abstract class FloorBoss extends Enemy implements BossBar {
  abstract name: string;
  abstract css: string;
  enraged = false;
  /** 이 비율 아래로 내려가면 격노 (고대 보스는 더 일찍) */
  enrageAt = BC.enrageAt;
  protected act: string | null = null;
  protected actT = 0;
  protected hidden = false;

  constructor(hp: number) {
    super(hp);
    this.boss = true;
    this.heavy = true;
    this.radius = 0.85;
    this.height = 2.4;
    this.stepUp = 0.6;
    this.cd = 1.6;
  }

  update(dt: number, w: World) {
    if (!this.dead && this.spawnT <= 0) {
      if (!this.enraged && this.hp < this.maxHp * this.enrageAt) this.enrage(w);
      this.tick(dt, w);
    }
    super.update(dt, w);
  }

  /** 기절·빙결과 상관없이 흐르는 시간 */
  protected tick(_dt: number, _w: World) {}

  private enrage(w: World) {
    this.enraged = true;
    sfx('roar');
    w.shake(0.8);
    w.particles.burst(this.x, 1.5, this.z, this.color, 60, 6, 0.25, 1.2, 5);
    this.onEnrage(w);
  }
  protected abstract onEnrage(w: World): void;

  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    if (this.act) {
      this.actT -= dt;
      this.runAct(dt, w, t);
      return;
    }
    this.faceTo(t.x, t.z);
    if (this.dist(t) > 2.6) this.moveToward(t.x, t.z, this.speed * (this.enraged ? 1.2 : 1), dt, w);
    if (this.cd <= 0) this.choose(w, t);
  }
  protected abstract choose(w: World, t: Player): void;
  protected abstract runAct(dt: number, w: World, t: Player): void;

  protected start(act: string, t: number) { this.act = act; this.actT = t; this.setState('windup', t); }
  protected finish(rest = 0) {
    this.act = null;
    this.setState('chase', 0);
    this.cd = (this.enraged ? 1.2 : 1.9) + Math.random() * 0.7 + rest;
  }

  /** 바닥 공격 (예고가 끝난 자리에 떨어진다) */
  protected groundHit(w: World, x: number, z: number, r: number, dmg: number, el: Element, color: number) {
    w.particles.burst(x, 0.3, z, color, 18, 4, 0.18, 0.6, 4);
    w.particles.ring(x, 0.1, z, color, r, 18);
    sfx(el === 'fire' ? 'explode' : el === 'ice' ? 'freeze' : 'thunder', 0.4);
    for (const p of w.players) if (p.alive() && Math.hypot(p.x - x, p.z - z) < r + p.radius) w.damagePlayer(p, dmg * this.dmgMul, x, z);
    if (el === 'ice') for (let cz = Math.round(z - r); cz <= Math.round(z + r); cz++) for (let cx = Math.round(x - r); cx <= Math.round(x + r); cx++) w.grid.freeze(cx, cz);
  }

  /** 플레이어들 주변에 n개의 예고 원 */
  protected rain(w: World, n: number, r: number, dmg: number, el: Element, color: number, spread = 7) {
    const live = w.players.filter((p) => p.alive());
    if (!live.length) return;
    for (let i = 0; i < n; i++) {
      const p = live[i % live.length];
      const near = i < live.length; // 첫 줄은 발밑을 노린다
      const x = p.x + (near ? 0 : (Math.random() - 0.5) * spread), z = p.z + (near ? 0 : (Math.random() - 0.5) * spread);
      const tt = 1.0 + i * 0.1;
      w.telegraphs.circle(x, 0, z, r, tt, color);
      w.later(tt, () => this.groundHit(w, x, z, r, dmg, el, color));
    }
  }

  /** 같은 방 안에서 설 수 있는 빈자리 */
  protected spotInRoom(w: World, awayFromPlayers: number): { x: number; z: number } | null {
    const r = w.dungeon?.rooms[this.room];
    if (!r) return null;
    for (let i = 0; i < 40; i++) {
      const x = r.x0 + 2 + Math.random() * (r.x1 - r.x0 - 4), z = r.z0 + 2 + Math.random() * (r.z1 - r.z0 - 4);
      const cx = Math.round(x), cz = Math.round(z);
      if (w.grid.room(cx, cz) !== this.room || !w.grid.solid(cx, cz)) continue;
      if (w.players.some((p) => Math.hypot(p.x - x, p.z - z) < awayFromPlayers)) continue;
      if (!canOccupy(w.grid, x, z, this.radius, w.grid.topHeight(cx, cz), 0.6, this.floats)) continue;
      return { x, z };
    }
    return null;
  }

  /** 옆으로 비켜 가지 않고 곧장 한 걸음 (막히면 false) */
  protected straightStep(a: number, step: number, w: World) {
    const dx = Math.sin(a) * step, dz = Math.cos(a) * step;
    const top = this.groundTop(w.grid);
    if (!canOccupy(w.grid, this.x + dx, this.z + dz, this.radius, top > HOLE_LIMIT && top < 50 ? top : this.y, this.stepUp, this.floats)) return false;
    this.x += dx; this.z += dz;
    return true;
  }

  netFlag() { return (this.enraged ? 2 : 0) | (this.hidden ? 4 : 0) | this.extraFlag(); }
  protected extraFlag() { return 0; }
  setNetFlag(n: number) {
    this.enraged = (n & 2) !== 0;
    this.hidden = (n & 4) !== 0;
    this.group.visible = !this.hidden;
  }
}

/* ───────────────────────── 얼음 동굴: 서리 거인 ───────────────────────── */

/**
 * 서리 거인 — 돌진을 피해서 벽에 부딪히게 만들면 한동안 기절하고 크게 다친다.
 * 불에 약하고 얼음은 거의 안 통한다.
 */
export class FrostColossus extends FloorBoss {
  readonly kind = 'colossus' as const;
  name = '서리 거인';
  css = 'ice';
  private C = BC.colossus;
  private armL: THREE.Object3D;
  private armR: THREE.Object3D;
  private chargeA = 0;
  private hitSet = new Set<Player>();
  private exposedT = 0;
  private leapFrom = { x: 0, z: 0 };
  private leapTo = { x: 0, z: 0 };

  constructor() {
    super(BC.colossus.hp);
    this.speed = this.C.speed;
    this.color = 0x9ad8f0;
    this.statusImmune = 'ice';
    this.resist = { fire: this.C.weakFire, ice: this.C.resistIce, lightning: 1, earth: 1, wind: 1, none: 1 };
    this.radius = 1.0;
    this.height = 2.8;
    const ice = 0xb8e4f8, dark = 0x5a98c0, rock = 0x58687a, glow = 0x7ae0ff;
    const body: Box[] = [
      [-0.38, 0.45, 0, 0.5, 0.9, 0.6, rock], [0.38, 0.45, 0, 0.5, 0.9, 0.6, rock],
      [0, 1.45, 0, 1.6, 1.1, 1.0, ice],
      [0, 1.45, 0.51, 0.8, 0.5, 0.04, dark],
      [0, 2.2, 0.1, 0.7, 0.55, 0.7, ice],
      [-0.16, 2.22, 0.46, 0.14, 0.1, 0.02, glow], [0.16, 2.22, 0.46, 0.14, 0.1, 0.02, glow],
      // 등의 얼음 가시
      [-0.5, 2.25, -0.3, 0.2, 0.7, 0.2, 0xe0f6ff], [0, 2.4, -0.4, 0.24, 0.9, 0.24, 0xe0f6ff], [0.5, 2.25, -0.3, 0.2, 0.7, 0.2, 0xe0f6ff],
    ];
    this.body.add(part(body, this.mat));
    const arm: Box[] = [[0, -0.5, 0, 0.5, 1.0, 0.55, ice], [0, -1.15, 0.05, 0.66, 0.5, 0.66, dark]];
    this.armL = pivotPart(-1.05, 1.9, 0, arm, this.mat);
    this.armR = pivotPart(1.05, 1.9, 0, arm, this.mat);
    this.body.add(this.armL, this.armR);
  }

  protected tick(dt: number) {
    if (this.exposedT > 0) {
      this.exposedT -= dt;
      if (this.exposedT <= 0) this.dmgTaken = 1;
    }
  }

  protected onEnrage(w: World) {
    w.ui.banner('서리 거인 격노! — 얼음 골렘이 깨어난다', 4);
    for (let i = 0; i < this.C.summon; i++) {
      const s = this.spotInRoom(w, 3);
      if (s) w.spawnEnemy('golem', s.x, s.z, this.room);
    }
  }

  protected choose(w: World, t: Player) {
    const d = this.dist(t);
    const r = Math.random();
    const L = this.C.leap;
    if (d > 4 && Math.random() < L.chance) {
      // 도약: 표적이 서 있는 자리로 뛰어올라 내려찍기
      const s = w.findSolidNear(t.x, t.z);
      this.leapFrom = { x: this.x, z: this.z };
      this.leapTo = { x: s.x, z: s.z };
      this.faceTo(s.x, s.z);
      this.start('leap', L.wind);
      w.telegraphs.circle(s.x, w.grid.levelAt(Math.round(s.x), Math.round(s.z)), s.z, L.radius, L.wind, 0x60c0ff);
      sfx('roar', 0.4);
      return;
    }
    if (d < 3.4 && r < 0.45) {
      this.start('slam', this.C.slamWind);
      w.telegraphs.circle(this.x, 0, this.z, this.C.slamRadius, this.C.slamWind, 0x60c0ff, () => ({ x: this.x, z: this.z }));
    } else if (r < 0.7) {
      this.chargeA = Math.atan2(t.x - this.x, t.z - this.z);
      this.facing = this.chargeA;
      this.start('chargeWind', this.C.chargeWind);
      w.telegraphs.sector(this.x, 0, this.z, this.C.chargeLine, this.chargeA, 0.22, this.C.chargeWind, 0x60c0ff);
      sfx('roar', 0.5);
    } else {
      this.start('icicles', 0.5);
      sfx('magic', 0.5);
      this.rain(w, this.C.icicles + (this.enraged ? 3 : 0), this.C.icicleRadius, this.C.icicleDamage, 'ice', 0x80d0ff);
    }
  }

  protected runAct(dt: number, w: World) {
    if (this.act === 'chargeWind') {
      this.facing = this.chargeA;
      if (this.actT <= 0) { this.hitSet.clear(); this.act = 'charge'; this.actT = this.C.chargeTime; this.setState('attack', this.actT); }
    } else if (this.act === 'charge') {
      const step = this.C.chargeSpeed * dt;
      let ok = true;
      for (let k = 0; k < 3 && ok; k++) ok = this.straightStep(this.chargeA, step / 3, w);
      if (Math.random() < dt * 30) w.particles.burst(this.x, 0.3, this.z, 0xd8f4ff, 2, 2, 0.12, 0.4, 2);
      for (const p of w.players) {
        if (!p.alive() || this.hitSet.has(p) || this.dist(p) > this.radius + p.radius + 0.3) continue;
        this.hitSet.add(p);
        w.damagePlayer(p, this.C.chargeDamage * this.dmgMul, this.x, this.z);
      }
      if (!ok) this.crash(w);
      else if (this.actT <= 0) this.finish();
    } else if (this.act === 'slam') {
      if (this.actT <= 0) {
        this.groundHit(w, this.x, this.z, this.C.slamRadius, this.C.slamDamage, 'ice', 0xbff0ff);
        w.shake(0.5);
        if (this.enraged) this.ring(w);
        this.finish();
      }
    } else if (this.act === 'leap') {
      const L = this.C.leap, k = 1 - Math.max(0, this.actT) / L.wind;
      // 처음 30%는 웅크리고, 나머지 동안 날아간다
      const f = Math.max(0, (k - 0.3) / 0.7);
      this.x = this.leapFrom.x + (this.leapTo.x - this.leapFrom.x) * f;
      this.z = this.leapFrom.z + (this.leapTo.z - this.leapFrom.z) * f;
      if (this.actT <= 0) {
        this.x = this.leapTo.x; this.z = this.leapTo.z;
        this.groundHit(w, this.x, this.z, L.radius, L.damage, 'ice', 0xbff0ff);
        for (const p of w.players) if (p.alive() && this.dist(p) < L.radius + p.radius) p.knock(p.x - this.x, p.z - this.z, 6);
        sfx('bossSlam');
        w.shake(0.8);
        if (this.enraged) this.ring(w);
        this.finish(0.3);
      }
    } else if (this.act === 'icicles') {
      if (this.actT <= 0) this.finish();
    } else if (this.act === 'stunned') {
      if (this.actT <= 0) this.finish(-0.6);
    }
  }

  /** 벽에 부딪힘: 기절 + 약점 노출 */
  private crash(w: World) {
    sfx('heavyHit');
    sfx('shatter', 0.6);
    w.shake(0.9);
    w.hitstop(0.12);
    w.particles.burst(this.x + Math.sin(this.chargeA), 1.4, this.z + Math.cos(this.chargeA), 0xe8f8ff, 40, 5, 0.2, 0.9, 6);
    w.ui.floatText('쾅! 약점 노출', this.x, this.y + this.height + 0.6, this.z, 'weak');
    this.exposedT = this.C.wallStun + 0.5;
    this.dmgTaken = this.C.exposedMult;
    this.act = 'stunned';
    this.actT = this.C.wallStun;
    this.setState('recover', this.actT);
  }

  private ring(w: World) {
    const n = this.C.ringBullets;
    for (let i = 0; i < n; i++) {
      const a = this.animT + (i / n) * Math.PI * 2;
      w.projectiles.spawn('frost', this.x + Math.sin(a), this.z + Math.cos(a), a, 6.5, 12, this.C.bulletDamage * this.dmgMul, 'enemy', { element: 'ice' });
    }
    sfx('iceShot', 0.8);
  }

  protected extraFlag() { return (this.act === 'stunned' ? 8 : 0) | (this.act === 'leap' ? 16 : 0); }
  /** 친구 화면에서 방장 상태를 받아 움직이는 중 */
  private puppetMode = false;
  setNetFlag(n: number) {
    super.setNetFlag(n);
    this.puppetMode = true;
    const leap = (n & 16) !== 0;
    if (leap && this.act !== 'leap') this.actT = this.C.leap.wind; // 친구 화면: 점프 모양만
    this.act = n & 8 ? 'stunned' : leap ? 'leap' : null;
  }

  protected animate(dt: number) {
    const stunned = this.act === 'stunned';
    // 도약: 포물선으로 떠오른다 (친구 화면은 시간을 직접 줄인다)
    if (this.act === 'leap') {
      const L = this.C.leap;
      if (this.puppetMode) this.actT -= dt;
      const k = 1 - Math.max(0, this.actT) / L.wind, f = Math.max(0, (k - 0.3) / 0.7);
      this.body.position.y = k < 0.3 ? -0.25 * (k / 0.3) : Math.sin(f * Math.PI) * L.height;
    } else this.body.position.y = 0;
    const lift = this.act === 'slam' ? -2.6 : this.act === 'chargeWind' || this.act === 'charge' ? -1.2 : Math.sin(this.animT * 2) * 0.2;
    this.armL.rotation.x = lift;
    this.armR.rotation.x = this.act === 'slam' ? lift : -lift * 0.5;
    this.body.rotation.z = stunned ? Math.sin(this.animT * 12) * 0.12 : 0;
    this.body.rotation.x = this.act === 'charge' ? 0.3 : 0;
    if (this.flash <= 0 && this.status.burn <= 0) {
      if (stunned) { const k = 0.4 + Math.sin(this.animT * 14) * 0.25; this.mat.emissive.setRGB(k, k * 0.7, 0.1); }
      else if (this.enraged) { const k = 0.2 + Math.sin(this.animT * 8) * 0.1; this.mat.emissive.setRGB(0, k * 0.5, k); }
    }
  }
}

/* ───────────────────────── 불타는 심층: 용암 군주 ───────────────────────── */

/**
 * 용암 군주 — 땅속으로 숨었다가 플레이어 발밑에서 솟아오른다. 숨어 있는 동안은 무적.
 * 얼음에 약하고 불은 거의 안 통한다.
 */
export class MagmaLord extends FloorBoss {
  readonly kind = 'magma' as const;
  name = '용암 군주';
  css = 'fire';
  private C = BC.magma;
  private sweepA = 0;
  private shots = 0;
  private sweepDir = 1;
  private dive = { x: 0, z: 0 };
  private horns: THREE.Mesh[] = [];

  constructor() {
    super(BC.magma.hp);
    this.speed = this.C.speed;
    this.color = 0xff6a20;
    this.statusImmune = 'fire';
    this.resist = { fire: this.C.resistFire, ice: this.C.weakIce, lightning: 1, earth: 1, wind: 1, none: 1 };
    const rock = 0x2a1a16, dark = 0x1a100c, lava = 0xff6a20;
    const body: Box[] = [
      [0, 0.5, 0, 1.4, 1.0, 1.2, dark],
      [0, 1.4, 0, 1.5, 1.0, 1.05, rock],
      [0, 1.4, 0.54, 0.9, 0.3, 0.04, lava], [-0.5, 1.1, 0.54, 0.1, 0.5, 0.04, lava], [0.45, 1.7, 0.54, 0.1, 0.4, 0.04, lava],
      [0, 2.15, 0.08, 0.8, 0.6, 0.75, rock],
      [-0.18, 2.18, 0.46, 0.16, 0.12, 0.02, 0xfff0a0], [0.18, 2.18, 0.46, 0.16, 0.12, 0.02, 0xfff0a0],
      [-0.9, 1.6, 0, 0.42, 0.9, 0.5, rock], [0.9, 1.6, 0, 0.42, 0.9, 0.5, rock],
    ];
    this.body.add(part(body, this.mat));
    const hm = glowMat(0xff8a20, 2.2);
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.16), hm);
      m.position.set(sx * 0.36, 2.6, 0.05);
      m.rotation.z = -sx * 0.35;
      this.horns.push(m);
      this.body.add(m);
    }
  }

  protected onEnrage(w: World) {
    w.ui.banner('용암 군주 격노! — 불꽃 정령이 몰려온다', 4);
    for (let i = 0; i < this.C.summon; i++) {
      const s = this.spotInRoom(w, 3);
      if (s) w.spawnEnemy('spirit', s.x, s.z, this.room);
    }
  }

  protected choose(w: World, t: Player) {
    const r = Math.random();
    const E = this.C.eruption;
    if (Math.random() < E.chance) {
      // 분화 고리: 바깥으로 퍼지는 불기둥 고리. 고리마다 빈칸이 있어 그 사이로 피한다
      this.start('erupt', E.wind + E.rings.length * E.every);
      sfx('quake', 0.6);
      const x0 = this.x, z0 = this.z;
      let gapA = Math.random() * Math.PI * 2;
      E.rings.forEach((R, i) => {
        const n = Math.max(6, Math.round((Math.PI * 2 * R) / 1.5));
        const gap0 = Math.round((gapA / (Math.PI * 2)) * n);
        const tt = E.wind + i * E.every;
        for (let k = 0; k < n; k++) {
          if (((k - gap0) % n + n) % n < E.gap + (this.enraged ? 0 : 1)) continue;
          const a = (k / n) * Math.PI * 2, x = x0 + Math.sin(a) * R, z = z0 + Math.cos(a) * R;
          if (!w.grid.inside(Math.round(x), Math.round(z)) || !w.grid.solid(Math.round(x), Math.round(z))) continue;
          w.telegraphs.circle(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, E.radius, tt, 0xff4010);
          w.later(tt, () => { if (this.dead) return; w.particles.burst(x, 0.4, z, 0xff8a20, 8, 4, 0.16, 0.6, 5); this.groundHit(w, x, z, E.radius, E.damage, 'fire', 0xff6a20); });
        }
        gapA += 1.4 + Math.random() * 0.8;
      });
      return;
    }
    if (r < 0.35) {
      // 잠수: 표적 발밑으로
      this.start('sink', 0.5);
      w.particles.burst(this.x, 0.3, this.z, 0xff6a20, 30, 4, 0.2, 0.8, 3);
      sfx('explode', 0.4);
      this.dive = { x: t.x, z: t.z };
    } else if (r < 0.7) {
      this.sweepA = Math.atan2(t.x - this.x, t.z - this.z) - this.C.sweepArc / 2;
      this.start('sweepWind', 0.6);
      w.telegraphs.sector(this.x, 0, this.z, 9, Math.atan2(t.x - this.x, t.z - this.z), this.C.sweepArc, 0.6, 0xff5020);
    } else {
      this.start('meteors', 0.6);
      sfx('magic', 0.6);
      this.rain(w, this.enraged ? this.C.enrageMeteors : this.C.meteors, this.C.meteorRadius, this.C.meteorDamage, 'fire', 0xff6020, 8);
    }
  }

  protected runAct(dt: number, w: World, t: Player) {
    if (this.act === 'sink') {
      if (this.actT <= 0) {
        // 땅속: 보이지 않고 맞지도 않는다. 표적을 잠깐 따라가다 자리를 고정
        this.hidden = true;
        this.group.visible = false;
        this.dmgTaken = 0;
        this.act = 'under';
        this.actT = this.C.diveTime;
        const s = w.findSolidNear(t.x, t.z);
        this.dive = { x: s.x, z: s.z };
        w.telegraphs.circle(s.x, 0, s.z, this.C.diveRadius, this.C.diveTime, 0xff3010);
      }
    } else if (this.act === 'under') {
      if (Math.random() < dt * 12) w.particles.burst(this.dive.x + (Math.random() - 0.5) * 2, 0.2, this.dive.z + (Math.random() - 0.5) * 2, 0xff8a20, 2, 2, 0.15, 0.5, 2);
      if (this.actT <= 0) this.emerge(w);
    } else if (this.act === 'sweepWind') {
      this.facing = this.sweepA + this.C.sweepArc / 2;
      if (this.actT <= 0) { this.act = 'sweep'; this.actT = this.C.sweepTime; this.shots = 0; this.sweepDir = 1; this.setState('attack', this.actT); }
    } else if (this.act === 'sweep') {
      // 부채꼴로 불꽃을 훑는다 (격노하면 되돌아오며 한 번 더)
      const k = 1 - Math.max(0, this.actT) / this.C.sweepTime;
      const want = Math.floor(k * this.C.sweepShots);
      while (this.shots < want) {
        const a = this.sweepA + this.sweepDir * (this.shots / this.C.sweepShots) * this.C.sweepArc;
        this.facing = a;
        w.projectiles.spawn('flame', this.x + Math.sin(a), this.z + Math.cos(a), a, 9, 12, this.C.sweepDamage * this.dmgMul, 'enemy', { element: 'fire' });
        this.shots++;
        if (this.shots % 4 === 0) sfx('fireball', 0.4);
      }
      if (this.actT <= 0) {
        if (this.enraged && this.sweepDir > 0) {
          this.sweepA += this.C.sweepArc;
          this.sweepDir = -1;
          this.shots = 0;
          this.actT = this.C.sweepTime;
        } else this.finish();
      }
    } else if (this.act === 'meteors' || this.act === 'erupt') {
      if (this.actT <= 0) this.finish();
    } else if (this.act === 'rise') {
      if (this.actT <= 0) this.finish();
    }
  }

  private emerge(w: World) {
    this.x = this.dive.x; this.z = this.dive.z;
    this.y = w.grid.topHeight(Math.round(this.x), Math.round(this.z));
    this.hidden = false;
    this.group.visible = true;
    this.dmgTaken = 1;
    this.groundHit(w, this.x, this.z, this.C.diveRadius, this.C.diveDamage, 'fire', 0xff6a20);
    // 밟고 있던 사람은 밀려난다
    for (const p of w.players) if (p.alive() && this.dist(p) < this.C.diveRadius + p.radius) p.knock(p.x - this.x, p.z - this.z, 6);
    w.shake(0.7);
    sfx('roar', 0.6);
    this.act = 'rise';
    this.actT = 0.7;
    this.setState('recover', 0.7);
  }

  protected animate() {
    this.horns.forEach((m, i) => { m.scale.y = 1 + Math.sin(this.animT * 6 + i) * 0.15; });
    this.body.position.y = this.act === 'sink' ? -Math.max(0, 0.5 - this.actT) * 4 : this.act === 'rise' ? -Math.max(0, this.actT - 0.4) * 6 : 0;
    if (this.flash <= 0 && this.status.chill <= 0) {
      const k = (this.enraged ? 0.35 : 0.18) + Math.sin(this.animT * (this.enraged ? 9 : 4)) * 0.1;
      this.mat.emissive.setRGB(k, k * 0.3, 0);
    }
  }
}

/* ───────────────────────── 무너진 신전: 폭풍 감시자 ───────────────────────── */

/**
 * 폭풍 감시자 — 주위를 도는 구슬이 남아 있으면 보호막 때문에 거의 안 다친다.
 * 구슬을 모두 부수면 잠깐 보호막이 꺼지고 크게 다친다. 그 뒤 구슬이 다시 생긴다.
 */
export class StormWarden extends FloorBoss {
  readonly kind = 'warden' as const;
  name = '폭풍 감시자';
  css = 'storm';
  private C = BC.warden;
  orbs: WardOrb[] = [];
  private exposedT = 0;
  private respawnT = 0;
  private blinkT = BC.warden.blinkEvery;
  private shield: THREE.Mesh;
  private rings: THREE.Mesh[] = [];

  constructor() {
    super(BC.warden.hp);
    this.speed = this.C.speed;
    this.color = 0xc8a0ff;
    this.floats = true;
    this.statusImmune = 'lightning';
    const stone = 0x8a86a0, dark = 0x4a4660, glow = 0xd0b0ff;
    const body: Box[] = [
      [0, 1.1, 0, 0.9, 1.3, 0.8, stone],
      [0, 0.35, 0, 0.6, 0.5, 0.55, dark],
      [0, 1.2, 0.41, 0.5, 0.5, 0.04, glow],
      [0, 2.05, 0, 0.66, 0.58, 0.62, stone],
      [0, 2.08, 0.32, 0.42, 0.1, 0.02, glow],
      [-0.7, 1.55, 0, 0.36, 0.3, 0.5, dark], [0.7, 1.55, 0, 0.36, 0.3, 0.5, dark],
    ];
    this.body.add(part(body, this.mat));
    const gm = glowMat(0xb080ff, 2);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.8 + i * 0.25, 0.05, 6, 24), gm);
      m.position.y = 1.3;
      this.rings.push(m);
      this.body.add(m);
    }
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0xa080ff, transparent: true, opacity: 0.18, depthWrite: false }));
    this.shield.position.y = 1.3;
    this.body.add(this.shield);
    this.dmgTaken = this.C.shieldedMult;
  }

  setup(x: number, z: number, w: World, room: number) {
    super.setup(x, z, w, room);
    this.spawnOrbs(w);
  }

  private spawnOrbs(w: World) {
    const n = this.enraged ? this.C.enrageOrbs : this.C.orbs;
    for (let i = 0; i < n; i++) {
      const o = new WardOrb(this, (i / n) * Math.PI * 2);
      const a = o.phase;
      w.addEnemy(o, this.x + Math.sin(a) * this.C.orbRadius, this.z + Math.cos(a) * this.C.orbRadius, this.room);
      this.orbs.push(o);
    }
    this.dmgTaken = this.C.shieldedMult;
    this.shield.visible = true;
  }

  orbDied(w: World) {
    this.orbs = this.orbs.filter((o) => !o.dead);
    if (this.orbs.length || this.dead) return;
    // 보호막 깨짐
    this.exposedT = this.C.exposedTime;
    this.dmgTaken = this.C.exposedMult;
    this.shield.visible = false;
    this.stun = 1.5;
    sfx('shatter');
    w.shake(0.6);
    w.particles.burst(this.x, 1.4, this.z, 0xc0a0ff, 40, 5, 0.2, 0.8, 5);
    w.ui.floatText('보호막 붕괴! 지금!', this.x, this.y + this.height + 0.8, this.z, 'weak');
  }

  protected tick(dt: number, w: World) {
    if (this.exposedT > 0) {
      this.exposedT -= dt;
      if (this.exposedT <= 0) this.respawnT = this.C.respawnDelay;
    } else if (this.respawnT > 0) {
      this.respawnT -= dt;
      if (this.respawnT <= 0) { this.spawnOrbs(w); sfx('magic', 0.6); }
    }
    // 바닥에서 떠 있는 모습
    this.body.position.y = 0.4 + Math.sin(this.animT * 2) * 0.15;
  }

  protected onEnrage(w: World) {
    w.ui.banner('폭풍 감시자 격노! — 구슬이 번개를 쏜다', 4);
    void w;
  }

  onDeath(w: World) {
    for (const o of this.orbs) if (!o.dead) w.killEnemy(o);
    this.orbs = [];
  }

  protected choose(w: World, t: Player) {
    this.blinkT -= 1;
    if (this.blinkT <= 0 || (this.dist(t) < 2.2 && Math.random() < 0.5)) {
      this.blinkT = this.C.blinkEvery;
      this.start('blink', 0.5);
      w.particles.burst(this.x, 1.3, this.z, 0xc0a0ff, 24, 3, 0.15, 0.5, 2);
      return;
    }
    const X = this.C.cross;
    if (Math.random() < X.chance) {
      // 번개 십자: 보스에서 뻗는 줄을 따라 번개 (격노하면 대각선까지 8줄)
      const n = this.enraged ? 8 : 4, base = Math.atan2(t.x - this.x, t.z - this.z); // 한 줄은 표적을 곧장 노린다
      const x0 = this.x, z0 = this.z, y0 = w.grid.levelAt(Math.round(x0), Math.round(z0));
      this.start('cross', X.wind + 0.3);
      sfx('magic', 0.6);
      for (let i = 0; i < n; i++) {
        const a = base + (i / n) * Math.PI * 2;
        w.telegraphs.sector(x0, y0, z0, X.length, a, (X.width * 2) / X.length, X.wind, 0xc080ff);
        w.later(X.wind, () => {
          if (this.dead) return;
          const ex = x0 + Math.sin(a) * X.length, ez = z0 + Math.cos(a) * X.length;
          w.bolt(x0, 1.4, z0, ex, 0.6, ez, 0xe0c0ff);
          for (const p of w.players) {
            if (!p.alive()) continue;
            const px = p.x - x0, pz = p.z - z0, along = px * Math.sin(a) + pz * Math.cos(a), side = Math.abs(px * Math.cos(a) - pz * Math.sin(a));
            // 예고 모양(부채꼴)과 같게: 멀수록 넓다
            if (along > 0 && along < X.length && side < Math.max(0.4, along * (X.width / X.length)) + p.radius) w.damagePlayer(p, X.damage * this.dmgMul, x0, z0);
          }
        });
      }
      w.later(X.wind, () => { if (!this.dead) { sfx('thunder', 0.8); w.shake(0.35); } });
      return;
    }
    if (Math.random() < 0.5) {
      this.start('strike', this.C.strikeWind + 0.2);
      sfx('magic', 0.5);
      const live = w.players.filter((p) => p.alive());
      const extra = this.enraged ? 3 : 1;
      for (let i = 0; i < live.length + extra; i++) {
        const p = live[i % live.length];
        const x = p.x + (i < live.length ? 0 : (Math.random() - 0.5) * 6), z = p.z + (i < live.length ? 0 : (Math.random() - 0.5) * 6);
        const tt = this.C.strikeWind + i * 0.15;
        w.telegraphs.circle(x, 0, z, this.C.strikeRadius, tt, 0xc080ff);
        w.later(tt, () => {
          if (this.dead) return;
          w.bolt(x, 9, z, x, 0.2, z, 0xe0c0ff);
          this.groundHit(w, x, z, this.C.strikeRadius, this.C.strikeDamage, 'lightning', 0xd0a0ff);
        });
      }
    } else {
      this.start('volleyWind', 0.5);
      this.faceTo(t.x, t.z);
    }
  }

  protected runAct(_dt: number, w: World, t: Player) {
    if (this.act === 'blink') {
      if (this.actT <= 0) {
        const s = this.spotInRoom(w, 4);
        if (s) { this.x = s.x; this.z = s.z; }
        w.particles.burst(this.x, 1.3, this.z, 0xc0a0ff, 24, 3, 0.15, 0.5, 2);
        sfx('dash', 0.6);
        this.finish(-0.8);
      }
    } else if (this.act === 'volleyWind') {
      this.faceTo(t.x, t.z);
      if (this.actT <= 0) {
        const n = this.C.volley + (this.enraged ? 2 : 0);
        for (let i = 0; i < n; i++) w.projectiles.spawn('spark', this.x, this.z, this.facing + (i - (n - 1) / 2) * 0.2, this.C.volleySpeed, 13, this.C.volleyDamage * this.dmgMul, 'enemy', { element: 'lightning' });
        sfx('spark', 0.7);
        this.act = 'after'; this.actT = 0.4;
      }
    } else if (this.actT <= 0) this.finish();
  }

  protected extraFlag() { return this.shield.visible ? 8 : 0; }
  setNetFlag(n: number) { super.setNetFlag(n); this.shield.visible = (n & 8) !== 0; }

  protected animate() {
    this.rings.forEach((m, i) => { m.rotation.x = this.animT * (1.2 + i) ; m.rotation.y = this.animT * (0.8 - i * 1.6); });
    (this.shield.material as THREE.MeshBasicMaterial).opacity = 0.14 + Math.sin(this.animT * 4) * 0.05;
    if (this.flash <= 0) {
      const k = (this.enraged ? 0.3 : 0.14) + Math.sin(this.animT * 5) * 0.08;
      this.mat.emissive.setRGB(k * 0.7, k * 0.5, k);
    }
  }
}

/** 폭풍 감시자 주위를 도는 구슬 (부수면 보호막이 약해진다) */
export class WardOrb extends Enemy {
  readonly kind = 'orb' as const;
  private shotT = 2 + Math.random() * 2;
  constructor(readonly owner: StormWarden | null, readonly phase: number) {
    super(BC.warden.orbHp);
    this.floats = true;
    this.radius = 0.4;
    this.height = 1.6;
    this.color = 0xc0a0ff;
    this.speed = 0;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), this.mat);
    m.position.y = 1.2;
    m.rotation.set(0.6, 0.6, 0);
    this.body.add(m);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), glowMat(0xd0b0ff, 2.4));
    core.position.y = 1.2;
    this.body.add(core);
  }

  onDeath(w: World) { this.owner?.orbDied(w); }

  protected think(dt: number, w: World, t: Player) {
    const o = this.owner;
    if (!o || o.dead) return;
    const a = this.phase + this.animT * BC.warden.orbSpin;
    const R = BC.warden.orbRadius;
    this.x = o.x + Math.sin(a) * R; this.z = o.z + Math.cos(a) * R;
    if (o.enraged) {
      this.shotT -= dt;
      if (this.shotT <= 0) {
        this.shotT = 3 + Math.random() * 1.5;
        w.projectiles.spawn('spark', this.x, this.z, Math.atan2(t.x - this.x, t.z - this.z), 7, 12, BC.warden.volleyDamage * 0.8 * this.dmgMul, 'enemy', { element: 'lightning' });
      }
    }
  }

  protected animate() {
    this.body.rotation.y = this.animT * 3;
    this.body.position.y = Math.sin(this.animT * 4 + this.phase) * 0.12;
  }
}

/* ───────────────────────── 8층 왕의 심장: 원소의 왕 (최종 보스) ───────────────────────── */

type KingEl = 'fire' | 'ice' | 'lightning' | 'earth';
const KING_ELS: KingEl[] = ['fire', 'ice', 'lightning', 'earth'];
const KING_OPP: Record<KingEl, KingEl> = { fire: 'ice', ice: 'fire', lightning: 'earth', earth: 'lightning' };
const KING_COLOR: Record<KingEl, number> = { fire: 0xff6a20, ice: 0x7ad8ff, lightning: 0xc8a0ff, earth: 0xc8a060 };
const KING_NAME: Record<KingEl, string> = { fire: '불', ice: '얼음', lightning: '번개', earth: '대지' };

/**
 * 원소의 왕 — 원소 하나를 빼앗겨 폭주한 탑의 주인.
 * 네 원소의 왕관을 번갈아 쓴다: 지금 원소는 거의 안 통하고, 그 반대 원소가 크게 통한다.
 * (불↔얼음, 번개↔대지) → 둘이 원소를 바꿔 가며 공격해야 한다
 */
export class ElementKing extends FloorBoss {
  readonly kind = 'king' as const;
  name = '원소의 왕';
  css = 'king';
  private C = BC.king;
  phase = 0;
  private phaseT = BC.king.phaseTime;
  private gems: THREE.Mesh[] = [];
  private gemMats: THREE.MeshBasicMaterial[] = [];
  private cape: THREE.Object3D;
  private summoned = false;

  constructor() {
    super(BC.king.hp);
    this.speed = this.C.speed;
    this.radius = 1.0;
    this.height = 3.0;
    const robe = 0x3a2a5a, dark = 0x221838, gold = 0xe8c050, skin = 0xd8c8b0;
    this.body.add(part([
      [0, 0.6, 0, 1.3, 1.2, 1.0, dark],
      [0, 1.65, 0, 1.4, 1.0, 0.9, robe],
      [0, 1.65, 0.46, 0.3, 0.9, 0.04, gold],
      [-0.85, 1.9, 0, 0.42, 0.5, 0.6, robe], [0.85, 1.9, 0, 0.42, 0.5, 0.6, robe],
      [0, 2.45, 0.05, 0.7, 0.62, 0.66, skin],
      [-0.16, 2.48, 0.39, 0.14, 0.1, 0.02, 0x30204a], [0.16, 2.48, 0.39, 0.14, 0.1, 0.02, 0x30204a],
      [0, 2.2, 0.36, 0.5, 0.3, 0.06, 0xe8e0f0], // 수염
      [0, 2.82, 0.05, 0.84, 0.14, 0.8, gold], // 왕관 띠
    ], this.mat));
    this.cape = pivotPart(0, 2.1, -0.45, [[0, -0.9, -0.05, 1.5, 1.9, 0.1, 0x8a2030]], this.mat);
    this.body.add(this.cape);
    KING_ELS.forEach((el, i) => {
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(KING_COLOR[el]).multiplyScalar(0.6) });
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.34, 0.2), m);
      const a = (i / 4) * Math.PI * 2;
      g.position.set(Math.sin(a) * 0.36, 3.05, Math.cos(a) * 0.36);
      this.gems.push(g); this.gemMats.push(m);
      this.body.add(g);
    });
    this.setPhase(0, null);
  }

  get element(): KingEl { return KING_ELS[this.phase]; }

  /** 왕관을 바꿔 쓴다: 저항·약점이 바뀐다 */
  private setPhase(i: number, w: World | null) {
    this.phase = i % 4;
    const el = this.element;
    this.resist = { fire: 1, ice: 1, lightning: 1, earth: 1, wind: 1, none: 1 };
    this.resist[el] = this.C.resistSame;
    this.resist[KING_OPP[el]] = this.C.weakOpp;
    this.statusImmune = el;
    this.color = KING_COLOR[el];
    this.gemMats.forEach((m, k) => m.color.set(KING_COLOR[KING_ELS[k]]).multiplyScalar(k === this.phase ? 2.4 : 0.5));
    if (!w) return;
    sfx('charge', 0.7);
    w.particles.burst(this.x, 3, this.z, this.color, 40, 4, 0.2, 0.8, 3);
    w.ui.floatText(`${KING_NAME[el]}의 왕관 — ${KING_NAME[KING_OPP[el]]}이 약점!`, this.x, this.y + this.height + 0.9, this.z, 'weak');
    if (this.enraged) this.ring(w, 16);
  }

  protected tick(dt: number, w: World) {
    this.phaseT -= dt;
    if (this.phaseT <= 0 && !this.act) {
      this.phaseT = this.enraged ? this.C.enragePhaseTime : this.C.phaseTime;
      this.setPhase(this.phase + 1, w);
    }
  }

  protected onEnrage(w: World) {
    w.ui.banner('원소의 왕 폭주! — 왕관이 더 빨리 바뀐다', 4);
    if (this.summoned) return;
    this.summoned = true;
    for (let i = 0; i < this.C.summon; i++) {
      const s = this.spotInRoom(w, 3);
      if (s) w.spawnEnemy(i % 2 ? 'shaman' : 'golem', s.x, s.z, this.room);
    }
  }

  protected choose(w: World, t: Player) {
    const el = this.element, C = this.C, col = this.color;
    const S = C.stalk;
    if (Math.random() < S.chance) {
      // 추적 문장: 플레이어마다 서 있던 자리에 차례로 문장이 찍힌다 → 계속 움직여야 한다
      this.start('wait', S.count * S.every + S.delay);
      sfx('magic', 0.7);
      for (let i = 0; i < S.count + (this.enraged ? 2 : 0); i++) w.later(i * S.every, () => {
        if (this.dead) return;
        for (const p of w.players) {
          if (!p.alive()) continue;
          const x = p.x, z = p.z, y = w.grid.levelAt(Math.round(x), Math.round(z)), e = this.element;
          w.telegraphs.circle(x, y, z, S.radius, S.delay, this.color);
          w.later(S.delay, () => { if (!this.dead) this.groundHit(w, x, z, S.radius, S.damage, e, KING_COLOR[e]); });
        }
      });
      return;
    }
    const alt = Math.random() < 0.5;
    if (el === 'fire') {
      if (alt) { this.start('volley', 0.6); }
      else { this.start('wait', 0.8); sfx('magic', 0.6); this.rain(w, C.rain + (this.enraged ? 4 : 0), C.rainRadius, C.rainDamage, 'fire', col, 8); }
    } else if (el === 'ice') {
      if (alt) {
        this.start('wait', 1.0);
        const a = Math.atan2(t.x - this.x, t.z - this.z);
        for (const da of this.enraged ? [-0.35, 0, 0.35] : [0]) for (let i = 1; i <= 8; i++) {
          const x = this.x + Math.sin(a + da) * i * 1.2, z = this.z + Math.cos(a + da) * i * 1.2, tt = 0.55 + i * 0.07;
          w.telegraphs.circle(x, 0, z, 0.9, tt, col);
          w.later(tt, () => this.groundHit(w, x, z, 0.9, C.spikeDamage, 'ice', 0xbff0ff));
        }
      } else {
        this.start('nova', 0.9);
        w.telegraphs.circle(this.x, 0, this.z, C.novaRadius, 0.9, col, () => ({ x: this.x, z: this.z }));
      }
    } else if (el === 'lightning') {
      if (alt) { this.start('volley', 0.5); }
      else {
        this.start('wait', 1.2);
        const live = w.players.filter((p) => p.alive());
        for (let i = 0; i < live.length + (this.enraged ? 4 : 2); i++) {
          const p = live[i % live.length];
          const x = p.x + (i < live.length ? 0 : (Math.random() - 0.5) * 7), z = p.z + (i < live.length ? 0 : (Math.random() - 0.5) * 7), tt = 1.0 + i * 0.12;
          w.telegraphs.circle(x, 0, z, C.rainRadius, tt, col);
          w.later(tt, () => { if (this.dead) return; w.bolt(x, 9, z, x, 0.2, z, 0xe0c0ff); this.groundHit(w, x, z, C.rainRadius, C.rainDamage, 'lightning', col); });
        }
      }
    } else {
      // 대지: 바깥으로 퍼지는 진동 고리 (원 셋이 차례로) 또는 바위 탄막
      if (alt) {
        this.start('wait', 1.6);
        [2.4, 4.4, 6.4].forEach((r, i) => {
          const tt = 0.8 + i * 0.35, x = this.x, z = this.z;
          w.telegraphs.circle(x, 0, z, r, tt, col);
          w.later(tt, () => {
            if (this.dead) return;
            w.particles.ring(x, 0.1, z, col, r, 30);
            sfx('quake', 0.5);
            w.shake(0.3);
            for (const p of w.players) { const d = Math.hypot(p.x - x, p.z - z); if (p.alive() && d < r + p.radius && d > r - 2.0) w.damagePlayer(p, C.quakeDamage * this.dmgMul, x, z); }
          });
        });
      } else { this.start('rocks', 0.5); }
    }
  }

  protected runAct(_dt: number, w: World, t: Player) {
    if (this.actT > 0) { if (this.act === 'volley' || this.act === 'rocks') this.faceTo(t.x, t.z); return; }
    const C = this.C;
    if (this.act === 'volley') {
      const el = this.element, n = C.volley + (this.enraged ? 2 : 0);
      const type = el === 'fire' ? 'flame' : 'spark';
      for (let i = 0; i < n; i++) w.projectiles.spawn(type, this.x, this.z, this.facing + (i - (n - 1) / 2) * 0.18, C.volleySpeed, 14, C.volleyDamage * this.dmgMul, 'enemy', { element: el === 'fire' ? 'fire' : 'lightning' });
      sfx(el === 'fire' ? 'fireball' : 'spark', 0.7);
    } else if (this.act === 'rocks') {
      this.ring(w, 12);
    } else if (this.act === 'nova') {
      this.groundHit(w, this.x, this.z, C.novaRadius, C.novaDamage, 'ice', 0xbff0ff);
      w.shake(0.5);
    }
    this.finish();
  }

  private ring(w: World, n: number) {
    const el = this.element;
    const type = el === 'fire' ? 'flame' : el === 'ice' ? 'frost' : el === 'lightning' ? 'spark' : 'rock';
    for (let i = 0; i < n; i++) {
      const a = this.animT + (i / n) * Math.PI * 2;
      w.projectiles.spawn(type, this.x + Math.sin(a), this.z + Math.cos(a), a, 6.5, 13, this.C.volleyDamage * this.dmgMul, 'enemy', { element: el });
    }
    sfx(el === 'earth' ? 'rock' : 'magic', 0.7);
  }

  protected extraFlag() { return this.phase << 8; }
  setNetFlag(n: number) {
    super.setNetFlag(n);
    const ph = (n >> 8) & 3;
    if (ph !== this.phase) this.setPhase(ph, null);
  }

  protected animate() {
    this.cape.rotation.x = 0.15 + Math.sin(this.animT * 2) * 0.08;
    this.gems.forEach((g, i) => { g.rotation.y = this.animT * 2 + i; g.position.y = 3.05 + (i === this.phase ? 0.12 + Math.sin(this.animT * 5) * 0.05 : 0); });
    if (this.flash <= 0 && this.status.burn <= 0 && this.status.chill <= 0) {
      const c = new THREE.Color(this.color).multiplyScalar((this.enraged ? 0.28 : 0.14) + Math.sin(this.animT * 4) * 0.06);
      this.mat.emissive.copy(c);
    }
  }
}

export type FloorBossKind = 'colossus' | 'magma' | 'warden' | 'king';
export function makeFloorBoss(kind: FloorBossKind): FloorBoss {
  return kind === 'colossus' ? new FrostColossus() : kind === 'magma' ? new MagmaLord() : kind === 'king' ? new ElementKing() : new StormWarden();
}

/** 보스방 문구 */
export const BOSS_TEXT: Record<FloorBossKind, { intro: string; clear: string }> = {
  colossus: { intro: '서리 거인 — 돌진을 피해 벽에 부딪히게 하라! 불이 잘 통한다', clear: '서리 거인 격파!' },
  magma: { intro: '용암 군주 — 땅속에서 솟아오른다! 붉은 원을 피하고 얼음으로 식혀라', clear: '용암 군주 격파!' },
  warden: { intro: '폭풍 감시자 — 주위의 구슬을 모두 부숴야 보호막이 꺼진다', clear: '폭풍 감시자 격파!' },
  king: { intro: '원소의 왕 — 왕관의 원소는 안 통한다! 반대 원소로 공격하라 (불↔얼음, 번개↔대지)', clear: '원소의 왕이 쓰러졌다!' },
};
