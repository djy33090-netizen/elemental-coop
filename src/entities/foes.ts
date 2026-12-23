import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart } from '../core/Voxel';
import { HOLE_LIMIT } from '../dungeon/Grid';
import { canOccupy } from './Actor';
import { Enemy } from './Enemy';
import { NATIVES, type NativeKind } from '../content/foes';
import type { World, EnemySpawn, DamageOpts } from '../core/World';
import type { Player } from '../players/Player';
import type { Element } from '../status/Status';

// 👾 9단계 새 마물들. 모두 '마물이 된 주민' — 쓰러뜨리면 치유되어 원래대로 돌아간다.

const glow = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
const EL_COLOR: Record<Element, number> = { fire: 0xff6020, ice: 0x80d8ff, lightning: 0xfff060, earth: 0xc09050, wind: 0x80ffc0, water: 0x4aa8ff, none: 0xe0d0ff };
const SHOT: Record<Element, 'flame' | 'frost' | 'spark' | 'orb'> = { fire: 'flame', ice: 'frost', lightning: 'spark', earth: 'orb', wind: 'orb', water: 'orb', none: 'orb' };
const angDiff = (a: number, b: number) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

/** 한 줄로 곧게 움직인다 (막히면 false: 돌진이 벽에 박혔다) */
function straight(e: Enemy, a: number, speed: number, dt: number, w: World) {
  const dx = Math.sin(a) * speed * dt, dz = Math.cos(a) * speed * dt;
  const top = e.groundTop(w.grid);
  if (!canOccupy(w.grid, e.x + dx, e.z + dz, e.radius, top > HOLE_LIMIT && top < 50 ? top : e.y, e.stepUp, e.floats)) return false;
  e.x += dx; e.z += dz;
  return true;
}

/** 근접 공격 공통: 부채꼴 예고 → 맞히기 */
function melee(e: Enemy, dt: number, w: World, t: Player, C: { attackRange: number; damage: number; cooldown: number; warn?: number }, speed: number, color: number, move = true) {
  e.stateT -= dt;
  const d = e.dist(t);
  if (e.state === 'chase') {
    if (move) { e.faceTo(t.x, t.z); e.moveToward(t.x, t.z, speed, dt, w); }
    if (d < C.attackRange + 0.5 && e.cd <= 0) {
      const warn = C.warn ?? 0.5;
      e.setState('windup', warn);
      w.telegraphs.sector(e.x, e.y, e.z, C.attackRange + 0.5, e.facing, 1.6, warn, color, () => ({ x: e.x, z: e.z, angle: e.facing }));
    }
  } else if (e.state === 'windup') {
    if (e.stateT <= 0) {
      for (const p of w.players) {
        if (!p.alive() || e.dist(p) > C.attackRange + 0.5 + p.radius) continue;
        if (Math.abs(angDiff(Math.atan2(p.x - e.x, p.z - e.z), e.facing)) > 0.9) continue;
        w.damagePlayer(p, C.damage * e.dmgMul, e.x, e.z);
      }
      sfx('swing', 0.4);
      e.cd = C.cooldown;
      e.setState('recover', 0.4);
    }
  } else if (e.stateT <= 0) e.setState('chase', 0);
}

/** 막힌 공격 표시는 가끔만 */
class Tip {
  t = 0;
  show(w: World, e: Enemy, text: string, cls = 'small') {
    if (this.t > 0) return false;
    this.t = 0.7;
    w.ui.floatText(text, e.x, e.y + e.height + 0.5, e.z, cls);
    return true;
  }
  tick(dt: number) { this.t -= dt; }
}

/* ───────────── 반응을 요구하는 마물 ───────────── */

/** 원소 보호막병: 원소 반응·공명이 일어나거나, 두 사람이 짧은 사이에 번갈아 때리면(협공) 보호막이 깨진다.
 *  협공은 원소 없는 곰돌·부엉이·너구리 짝도 깰 수 있게 (반응이 어렵다는 말에) */
export class Warded extends Enemy {
  readonly kind = 'warded' as const;
  private C = CONFIG.enemies.warded;
  ward = true;
  private brokenT = 0;
  private shell: THREE.Mesh;
  private tip = new Tip();
  constructor() {
    super(CONFIG.enemies.warded.hp);
    this.speed = this.C.speed;
    this.color = 0xa0a0ff;
    this.height = 1.3;
    this.radius = 0.4;
    const plate = 0x6a6a90, dark = 0x2a2a40, cloth = 0x5a3a6a;
    this.body.add(part([
      [-0.13, 0.22, 0, 0.16, 0.44, 0.18, dark], [0.13, 0.22, 0, 0.16, 0.44, 0.18, dark],
      [0, 0.66, 0, 0.6, 0.5, 0.42, plate], [0, 0.48, 0, 0.64, 0.14, 0.46, cloth],
      [0, 1.08, 0, 0.42, 0.36, 0.4, plate], [0, 1.08, 0.2, 0.3, 0.06, 0.02, 0xa0f0ff],
      [-0.4, 0.72, 0, 0.16, 0.42, 0.16, plate], [0.4, 0.72, 0, 0.16, 0.42, 0.16, plate],
    ], this.mat));
    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 0), new THREE.MeshBasicMaterial({ color: 0xa0c0ff, transparent: true, opacity: 0.28, depthWrite: false, wireframe: true }));
    this.shell.position.y = 0.7;
    this.group.add(this.shell);
  }
  private lastBy: Player | null = null;
  private lastT = -99;
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number, o?: DamageOpts) {
    const g = super.guard(w, el, amount, reacted, fx, fz);
    if (g <= 0) return g;
    if (!this.ward) return g * (this.brokenT > 0 ? this.C.brokenMul : 1);
    // 🤝 협공: 다른 사람이 duoWindow초 안에 이어서 때렸다
    const by = o?.by ?? null, now = w.stats.time;
    const duo = (!!by && w.merge.body === by) || (!!by && !!this.lastBy && by !== this.lastBy && now - this.lastT < this.C.duoWindow); // 🤝 합체체는 혼자서도 협공
    if (by) { this.lastBy = by; this.lastT = now; }
    if (reacted || duo) {
      this.ward = false;
      this.brokenT = this.C.broken;
      w.ui.floatText('보호막 깨짐!', this.x, this.y + this.height + 0.6, this.z, 'hint');
      w.particles.burst(this.x, this.y + 0.8, this.z, 0xa0c0ff, 30, 5, 0.12, 0.6, 2);
      sfx('wardBreak', 0.8);
      return g * this.C.brokenMul;
    }
    if (this.tip.show(w, this, '반응 또는 둘이 번갈아 때려야 깨진다!', 'fail')) sfx('block', 0.5);
    w.particles.burst(this.x, this.y + 0.8, this.z, 0xa0c0ff, 3, 2, 0.08, 0.3, 1);
    return -1; // 피해는 없고 원소는 묻는다 (다음 원소로 반응을 일으키게)
  }
  protected think(dt: number, w: World, t: Player) {
    this.tip.tick(dt);
    if (!this.ward) {
      this.brokenT -= dt;
      if (this.brokenT < -this.C.regrow + this.C.broken) { this.ward = true; sfx('magic', 0.3); w.ui.floatText('보호막 다시!', this.x, this.y + this.height + 0.5, this.z, 'small'); }
    }
    melee(this, dt, w, t, this.C, this.speed, 0x9090ff);
  }
  netFlag() { return super.netFlag() | (this.ward ? 64 : 0); }
  setNetFlag(n: number) { super.setNetFlag(n); this.ward = (n & 64) > 0; }
  protected animate() {
    this.shell.visible = this.ward;
    this.shell.rotation.y = this.animT * 0.8;
    this.shell.rotation.x = this.animT * 0.5;
    const k = (this.animT * 0.4) % 1;
    (this.shell.material as THREE.MeshBasicMaterial).color.setHSL(k, 0.7, 0.7);
  }
}

/** 쌍둥이 망령: 하나만 쓰러지면 window초 뒤 되살아난다 */
export class Twin extends Enemy {
  readonly kind = 'twin' as const;
  private C = CONFIG.enemies.twin;
  partner: Twin | null = null;
  downT = 0;
  private strafe = Math.random() < 0.5 ? 1 : -1;
  private eye: THREE.Mesh;
  constructor(pink = false) {
    super(CONFIG.enemies.twin.hp);
    this.speed = this.C.speed;
    this.floats = true;
    this.color = pink ? 0xff90d0 : 0x90f0e0;
    this.height = 1.3;
    this.radius = 0.36;
    const c = pink ? 0xf0c0e0 : 0xc0f0e8, d = pink ? 0x8a4a7a : 0x3a7a70;
    this.body.add(part([
      [0, 0.85, 0, 0.56, 0.6, 0.5, c], [0, 0.5, 0, 0.62, 0.3, 0.56, c],
      [-0.2, 0.3, 0, 0.16, 0.2, 0.5, c], [0.2, 0.28, 0, 0.16, 0.24, 0.5, c], [0, 0.32, 0.05, 0.14, 0.18, 0.4, c],
      [0, 0.85, 0.26, 0.3, 0.08, 0.02, d],
    ], this.mat));
    this.eye = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.04), glow(pink ? 0xff70c0 : 0x70ffe0, 2));
    this.eye.position.set(0, 0.95, 0.27);
    this.body.add(this.eye);
  }
  beforeDeath(w: World) {
    if (this.downT > 0) return true;
    const p = this.partner;
    if (!p || p.dead || this.overHole(w.grid)) return false;
    if (p.downT > 0) {
      // 짝도 쓰러져 있다: 둘 다 함께 사라진다
      p.partner = null; this.partner = null;
      p.downT = 0; p.dmgTaken = 1;
      w.ui.floatText('함께 쓰러뜨렸다!', this.x, this.y + this.height + 0.8, this.z, 'hint');
      w.killEnemy(p);
      return false;
    }
    this.downT = this.C.window;
    this.hp = 1;
    this.dmgTaken = 0;
    this.ghostLook(true, 0.3);
    w.ui.floatText(`${this.C.window}초 안에 짝도!`, this.x, this.y + this.height + 0.6, this.z, 'fail');
    w.bolt(this.x, this.y + 0.9, this.z, p.x, p.y + 0.9, p.z, this.color);
    sfx('magic', 0.5);
    return true;
  }
  update(dt: number, w: World) {
    if (this.downT > 0) {
      this.downT -= dt;
      if (Math.random() < dt * 10) w.particles.burst(this.x, this.y + 0.8, this.z, this.color, 1, 0.8, 0.1, 0.5, -1);
      if (this.downT <= 0 || !this.partner || this.partner.dead) {
        this.downT = 0;
        this.dmgTaken = 1;
        this.hp = Math.round(this.maxHp * this.C.revive);
        this.ghostLook(false);
        w.ui.floatText('되살아났다!', this.x, this.y + this.height + 0.6, this.z, 'fail');
        w.particles.burst(this.x, this.y + 0.8, this.z, this.color, 20, 3, 0.12, 0.6, 2);
        sfx('revive', 0.6);
      }
    }
    super.update(dt, w);
  }
  protected think(dt: number, w: World, t: Player) {
    if (this.downT > 0) return;
    this.stateT -= dt;
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      const K = this.C.keepDistance;
      if (d > K + 1) this.moveToward(t.x, t.z, this.speed, dt, w);
      else if (d < K - 1.5) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      else if (!this.moveAngle(this.facing + (Math.PI / 2) * this.strafe, this.speed * 0.6, dt, w)) this.strafe *= -1;
      if (this.cd <= 0 && d < K + 4 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) {
        this.setState('windup', 0.55);
        w.telegraphs.line(this.x, this.y, this.z, this.facing, 7, 0.5, 0.55, this.color, () => ({ x: this.x, z: this.z, angle: this.facing }));
      }
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) {
        w.projectiles.spawn('orb', this.x, this.z, this.facing, this.C.shotSpeed, 12, this.C.damage * this.dmgMul, 'enemy');
        sfx('spark', 0.4);
        this.cd = this.C.cooldown;
        this.setState('recover', 0.3);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  netFlag() { return super.netFlag() | (this.downT > 0 ? 64 : 0); }
  setNetFlag(n: number) {
    super.setNetFlag(n);
    const d = (n & 64) > 0;
    if (d !== this.downT > 0) this.ghostLook(d, 0.3);
    this.downT = d ? 1 : 0;
  }
  protected animate() {
    this.body.position.y = 0.15 + Math.sin(this.animT * 2.6 + (this.color & 1)) * 0.12;
    this.body.rotation.y = this.downT > 0 ? this.animT * 3 : 0;
  }
}

const tmpM = new THREE.Matrix4(), tmpInv = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0), tmpD = new THREE.Vector3();

/** 연결 수호병: 둘 사이 광선이 이어진 동안 거의 다치지 않는다. 빙결·감전되면 끊긴다 */
export class Linker extends Enemy {
  readonly kind = 'linker' as const;
  private C = CONFIG.enemies.linker;
  partner: Linker | null = null;
  linked = false;
  private cutT = 0;
  private hitT = 0;
  private beam: THREE.Mesh;
  private tip = new Tip();
  private gem: THREE.Mesh;
  constructor() {
    super(CONFIG.enemies.linker.hp);
    this.speed = this.C.speed;
    this.heavy = true;
    this.color = 0xffd060;
    this.height = 1.5;
    this.radius = 0.42;
    const stone = 0x8a7a60, dark = 0x3a3028;
    this.body.add(part([
      [-0.15, 0.25, 0, 0.18, 0.5, 0.2, dark], [0.15, 0.25, 0, 0.18, 0.5, 0.2, dark],
      [0, 0.78, 0, 0.66, 0.6, 0.48, stone], [0, 1.25, 0, 0.44, 0.36, 0.4, stone],
      [-0.44, 0.84, 0, 0.18, 0.5, 0.2, stone], [0.44, 0.84, 0, 0.18, 0.5, 0.2, stone],
      [0, 1.25, 0.21, 0.26, 0.06, 0.02, 0xffe080],
    ], this.mat));
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), glow(0xffd060, 2.4));
    this.gem.position.y = 1.75;
    this.body.add(this.gem);
    this.beam = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe080).multiplyScalar(2), transparent: true, opacity: 0.75, depthWrite: false }));
    this.beam.matrixAutoUpdate = false;
    this.beam.visible = false;
    this.group.add(this.beam);
  }
  /** 이 둘이 끊겼는가 (빙결·감전) */
  private broken(o: Enemy) { return o.status.frozen > 0 || o.status.shock > 0; }
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number) {
    const g = super.guard(w, el, amount, reacted, fx, fz);
    if (g <= 0 || !this.linked) return g;
    if (this.tip.show(w, this, '광선이 지킨다 — 얼리거나 감전!', 'fail')) sfx('block', 0.4);
    return g * this.C.linkedMul;
  }
  update(dt: number, w: World) {
    this.tip.tick(dt);
    const p = this.partner;
    this.cutT -= dt;
    if (p && !p.dead && (this.broken(this) || this.broken(p)) && this.linked) {
      this.cutT = p.cutT = this.C.cutTime;
      w.ui.floatText('광선 끊김!', (this.x + p.x) / 2, 1.8, (this.z + p.z) / 2, 'hint');
      sfx('wardBreak', 0.6);
    }
    this.linked = !!p && !p.dead && this.cutT <= 0 && p.cutT <= 0 && this.dist(p) < this.C.linkRange && this.spawnT <= 0;
    // 광선에 닿은 플레이어가 다친다 (짝 중 번호가 작은 쪽이 맡는다)
    this.hitT -= dt;
    if (this.linked && p && this.id < p.id && this.hitT <= 0) {
      for (const q of w.players) {
        if (!q.alive()) continue;
        const ax = p.x - this.x, az = p.z - this.z, L = ax * ax + az * az;
        const k = Math.max(0, Math.min(1, ((q.x - this.x) * ax + (q.z - this.z) * az) / L));
        if (Math.hypot(this.x + ax * k - q.x, this.z + az * k - q.z) < 0.35 + q.radius) { w.damagePlayer(q, this.C.beamDamage * 0.5 * this.dmgMul, q.x - az, q.z + ax); this.hitT = 0.5; }
      }
      if (Math.random() < dt * 2) sfx('beam', 0.25);
    }
    super.update(dt, w);
    this.drawBeam();
  }
  puppet(dt: number, w?: World) {
    super.puppet(dt, w);
    if (w && !this.partner) this.partner = w.enemies.find((o): o is Linker => o !== this && o instanceof Linker && !o.dead && this.dist(o) < this.C.linkRange) ?? null;
    if (this.partner?.dead) this.partner = null;
    this.drawBeam();
  }
  /** 광선 모양: 그룹 안에 두되 세상 좌표로 맞춘다 (그룹이 사라지면 같이 사라지게) */
  private drawBeam() {
    const p = this.partner;
    this.beam.visible = this.linked && !!p && this.id < p.id;
    if (!this.beam.visible || !p) return;
    const ax = this.x, ay = this.y + 1.2, az = this.z, bx = p.x, by = p.y + 1.2, bz = p.z;
    const len = Math.hypot(bx - ax, by - ay, bz - az);
    tmpV.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    tmpD.set(bx - ax, by - ay, bz - az).normalize();
    tmpQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tmpD);
    tmpS.set(1 + Math.sin(this.animT * 20) * 0.3, 1 + Math.sin(this.animT * 20) * 0.3, len);
    tmpM.compose(tmpV, tmpQ, tmpS);
    this.group.updateMatrixWorld();
    tmpInv.copy(this.group.matrixWorld).invert();
    this.beam.matrix.multiplyMatrices(tmpInv, tmpM);
  }
  protected think(dt: number, w: World, t: Player) {
    // 짝과 너무 붙지 않게 벌어진다 (광선이 길게 가로막도록)
    const p = this.partner;
    if (p && !p.dead && this.dist(p) < 3.5 && this.state === 'chase') this.moveToward(p.x, p.z, this.speed, dt, w, true);
    melee(this, dt, w, t, this.C, this.speed, 0xffc040);
  }
  netFlag() { return super.netFlag() | (this.linked ? 64 : 0); }
  setNetFlag(n: number) { super.setNetFlag(n); this.linked = (n & 64) > 0; }
  protected animate() {
    this.gem.rotation.y = this.animT * 3;
    this.gem.visible = this.linked;
    void UP;
  }
}

/* ───────────── 행동이 다른 마물 ───────────── */

/** 돌격 멧돼지: 줄 예고 → 곧장 돌진, 벽에 박으면 기절 */
export class Boar extends Enemy {
  readonly kind = 'boar' as const;
  private C = CONFIG.enemies.boar;
  private lock = 0;
  private hitOnce = new Set<Player>();
  constructor() {
    super(CONFIG.enemies.boar.hp);
    this.speed = this.C.speed;
    this.color = 0x8a5a3a;
    this.height = 1.0;
    this.radius = 0.5;
    const fur = 0x6a4a30, dark = 0x3a2818, tusk = 0xf0e8d0;
    this.body.add(part([
      [0, 0.55, -0.05, 0.8, 0.6, 1.1, fur], [0, 0.82, -0.25, 0.5, 0.2, 0.7, dark],
      [0, 0.55, 0.6, 0.5, 0.44, 0.34, fur], [0, 0.48, 0.8, 0.26, 0.2, 0.1, 0x9a6a5a],
      [-0.2, 0.42, 0.78, 0.06, 0.2, 0.06, tusk], [0.2, 0.42, 0.78, 0.06, 0.2, 0.06, tusk],
      [-0.14, 0.7, 0.78, 0.07, 0.07, 0.02, 0xff4020], [0.14, 0.7, 0.78, 0.07, 0.07, 0.02, 0xff4020],
      [-0.28, 0.14, 0.35, 0.16, 0.28, 0.16, dark], [0.28, 0.14, 0.35, 0.16, 0.28, 0.16, dark],
      [-0.28, 0.14, -0.4, 0.16, 0.28, 0.16, dark], [0.28, 0.14, -0.4, 0.16, 0.28, 0.16, dark],
    ], this.mat));
  }
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number) {
    const g = super.guard(w, el, amount, reacted, fx, fz);
    return g > 0 && this.stun > 0 ? g * this.C.stunMul : g;
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t);
    const C = this.C;
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed, dt, w);
      if (this.cd <= 0 && d < C.triggerRange && d > 2 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.6)) {
        this.lock = this.facing;
        this.setState('windup', C.warn);
        w.telegraphs.line(this.x, this.y, this.z, this.lock, C.dashSpeed * C.dashTime, 1.3, C.warn, 0xff6030);
        sfx('roar', 0.3);
      }
    } else if (this.state === 'windup') {
      this.facing = this.lock;
      if (Math.random() < dt * 14) w.particles.burst(this.x - this.dirX() * 0.5, 0.1, this.z - this.dirZ() * 0.5, 0x9a8060, 2, 1.5, 0.1, 0.4, 2);
      if (this.stateT <= 0) { this.setState('attack', C.dashTime); this.hitOnce.clear(); sfx('dash', 0.7); }
    } else if (this.state === 'attack') {
      this.facing = this.lock;
      if (!straight(this, this.lock, C.dashSpeed, dt, w)) {
        // 벽에 쿵!
        this.stun = C.stunTime;
        this.setState('recover', 0.1);
        this.cd = C.cooldown;
        w.shake(0.35);
        sfx('thump', 1);
        w.particles.burst(this.x + this.dirX() * 0.6, 0.6, this.z + this.dirZ() * 0.6, 0xd0c0a0, 20, 4, 0.14, 0.6, 3);
        w.ui.floatText('쿵! 기절', this.x, this.y + this.height + 0.6, this.z, 'hint');
        return;
      }
      if (Math.random() < dt * 20) w.particles.burst(this.x, 0.15, this.z, 0x9a8060, 1, 1, 0.12, 0.4, 2);
      for (const p of w.players) {
        if (!p.alive() || this.hitOnce.has(p) || this.dist(p) > this.radius + p.radius + 0.3) continue;
        this.hitOnce.add(p);
        w.damagePlayer(p, C.damage * this.dmgMul, this.x - this.dirX(), this.z - this.dirZ());
      }
      if (this.stateT <= 0) { this.cd = C.cooldown; this.setState('recover', 0.6); }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  netFlag() { return super.netFlag() | (this.state === 'windup' ? 64 : 0); }
  protected animate() {
    const dash = this.state === 'attack';
    this.body.position.y = Math.abs(Math.sin(this.animT * (dash ? 26 : 9))) * (dash ? 0.12 : 0.05);
    this.body.rotation.x = this.state === 'windup' ? 0.15 + Math.sin(this.animT * 30) * 0.05 : 0;
  }
}

/** 소환 마물: 멀리서 물렁 마물을 불러낸다 */
export class Summoner extends Enemy {
  readonly kind = 'summoner' as const;
  private C = CONFIG.enemies.summoner;
  private castT = 2.5;
  private minions: Enemy[] = [];
  private horn: THREE.Object3D;
  constructor() {
    super(CONFIG.enemies.summoner.hp);
    this.speed = this.C.speed;
    this.color = 0xd0a040;
    this.height = 1.3;
    this.radius = 0.36;
    const robe = 0x7a4a20, dark = 0x3a2010, skin = 0xd0b080;
    this.body.add(part([
      [0, 0.5, 0, 0.56, 0.8, 0.44, robe], [0, 0.18, 0, 0.62, 0.2, 0.5, dark],
      [0, 1.05, 0, 0.36, 0.32, 0.32, skin], [0, 1.28, 0, 0.44, 0.14, 0.4, robe],
      [-0.07, 1.06, 0.17, 0.06, 0.06, 0.02, 0xffe060], [0.07, 1.06, 0.17, 0.06, 0.06, 0.02, 0xffe060],
    ], this.mat));
    this.horn = pivotPart(0.3, 0.85, 0.1, [[0, 0, 0.18, 0.1, 0.1, 0.4, 0xd0a040], [0, 0, 0.42, 0.2, 0.2, 0.08, 0xf0c060]], this.mat);
    this.body.add(this.horn);
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    this.castT -= dt;
    const d = this.dist(t), C = this.C;
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      if (d < C.keepDistance - 1) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      else if (d > C.keepDistance + 3) this.moveToward(t.x, t.z, this.speed, dt, w);
      this.minions = this.minions.filter((m) => !m.dead);
      if (this.castT <= 0 && this.minions.length < C.max) {
        this.setState('windup', C.castTime);
        for (let i = 0; i < C.count; i++) {
          const a = this.facing + (i - (C.count - 1) / 2) * 1.2;
          w.telegraphs.circle(this.x + Math.sin(a) * 1.4, this.y, this.z + Math.cos(a) * 1.4, 0.6, C.castTime, 0xffc060);
        }
        sfx('summon', 0.6);
      }
    } else if (this.state === 'windup') {
      if (Math.random() < dt * 20) w.particles.burst(this.x, 1.2, this.z, 0xffc060, 1, 1.2, 0.1, 0.4, -1);
      if (this.stateT <= 0) {
        this.castT = C.every;
        for (let i = 0; i < C.count && this.minions.length < C.max; i++) {
          const a = this.facing + (i - (C.count - 1) / 2) * 1.2;
          const s = w.findSolidNear(this.x + Math.sin(a) * 1.4, this.z + Math.cos(a) * 1.4);
          const m = w.spawnEnemy('slime', s.x, s.z, this.room);
          m.spawnT = 0.3;
          this.minions.push(m);
        }
        this.setState('recover', 0.5);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  protected animate() {
    this.horn.rotation.x = this.state === 'windup' ? -0.9 : Math.sin(this.animT * 2) * 0.1;
    this.body.position.y = Math.abs(Math.sin(this.animT * 5)) * 0.03;
  }
}

/** 방패 마물: 정면 공격은 막는다. 몸을 천천히 돌린다 → 하나가 끌고 하나가 뒤를 친다 */
export class Shielder extends Enemy {
  readonly kind = 'shielder' as const;
  private C = CONFIG.enemies.shielder;
  private tip = new Tip();
  constructor() {
    super(CONFIG.enemies.shielder.hp);
    this.speed = this.C.speed;
    this.heavy = true;
    this.color = 0xb08850;
    this.height = 1.4;
    this.radius = 0.44;
    const skin = 0x7a8a50, dark = 0x3a3a28, wood = 0x8a6a3a, rim = 0x5a5a60;
    this.body.add(part([
      [-0.14, 0.24, 0, 0.18, 0.48, 0.2, dark], [0.14, 0.24, 0, 0.18, 0.48, 0.2, dark],
      [0, 0.72, 0, 0.6, 0.52, 0.44, skin], [0, 1.15, 0, 0.4, 0.34, 0.38, skin],
      [-0.08, 1.17, 0.19, 0.07, 0.07, 0.02, 0xffe060], [0.08, 1.17, 0.19, 0.07, 0.07, 0.02, 0xffe060],
      // 큰 나무 방패 (정면)
      [0, 0.75, 0.42, 0.95, 1.1, 0.12, wood], [0, 0.75, 0.49, 0.99, 0.08, 0.02, rim], [0, 1.28, 0.47, 0.99, 0.08, 0.06, rim], [0, 0.22, 0.47, 0.99, 0.08, 0.06, rim],
      [0, 0.75, 0.5, 0.18, 0.18, 0.04, rim],
    ], this.mat));
  }
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number) {
    const g = super.guard(w, el, amount, reacted, fx, fz);
    if (g <= 0) return g;
    if (Math.hypot(fx - this.x, fz - this.z) < 0.05) return g;
    const front = Math.abs(angDiff(Math.atan2(fx - this.x, fz - this.z), this.facing)) < this.C.frontArc / 2;
    if (!front) return g;
    if (this.tip.show(w, this, '막힘! 뒤로 돌아가자', 'fail')) sfx('block', 0.7);
    w.particles.burst(this.x + this.dirX() * 0.6, this.y + 0.8, this.z + this.dirZ() * 0.6, 0xffe0a0, 4, 3, 0.08, 0.3, 2);
    return this.C.frontMul;
  }
  protected think(dt: number, w: World, t: Player) {
    this.tip.tick(dt);
    // 천천히 돌아선다
    const want = Math.atan2(t.x - this.x, t.z - this.z);
    const dA = angDiff(want, this.facing), step = this.C.turn * dt;
    this.facing += Math.max(-step, Math.min(step, dA));
    if (this.state === 'chase' && Math.abs(dA) < 0.8) this.moveToward(t.x, t.z, this.speed, dt, w);
    melee(this, dt, w, t, this.C, this.speed, 0xd0a060, false);
  }
  protected animate() { this.body.position.y = Math.abs(Math.sin(this.animT * 6)) * 0.03; }
}

/** 흡혈 박쥐: 떼로 와서 물고 체력을 빨아 간다 */
export class Bat extends Enemy {
  readonly kind = 'bat' as const;
  private C = CONFIG.enemies.bat;
  private wingL: THREE.Object3D;
  private wingR: THREE.Object3D;
  private phase = Math.random() * 6.28;
  constructor() {
    super(CONFIG.enemies.bat.hp);
    this.speed = this.C.speed;
    this.floats = true;
    this.color = 0x6a3a7a;
    this.height = 0.9;
    this.radius = 0.28;
    const fur = 0x3a2a4a, wing = 0x5a3a6a;
    this.body.add(part([
      [0, 0.75, 0, 0.3, 0.3, 0.3, fur], [-0.08, 0.95, 0, 0.06, 0.12, 0.06, fur], [0.08, 0.95, 0, 0.06, 0.12, 0.06, fur],
      [-0.07, 0.8, 0.16, 0.05, 0.05, 0.02, 0xff3040], [0.07, 0.8, 0.16, 0.05, 0.05, 0.02, 0xff3040],
    ], this.mat));
    this.wingL = pivotPart(-0.15, 0.78, 0, [[-0.25, 0, 0, 0.5, 0.04, 0.3, wing]], this.mat);
    this.wingR = pivotPart(0.15, 0.78, 0, [[0.25, 0, 0, 0.5, 0.04, 0.3, wing]], this.mat);
    this.body.add(this.wingL, this.wingR);
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t), C = this.C;
    if (this.state === 'chase') {
      // 지그재그로 날아온다
      this.faceTo(t.x, t.z);
      this.moveAngle(this.facing + Math.sin(this.animT * 4 + this.phase) * 0.8, this.speed, dt, w);
      if (d < C.attackRange + 0.6 && this.cd <= 0) {
        this.setState('windup', C.warn);
        w.telegraphs.circle(this.x, this.y, this.z, C.attackRange + 0.3, C.warn, 0xc040ff, () => ({ x: this.x, z: this.z }));
      }
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) {
        if (d < C.attackRange + 0.6 + t.radius) {
          const before = t.hp;
          w.damagePlayer(t, C.damage * this.dmgMul, this.x, this.z);
          const got = before - t.hp;
          if (got > 0) { this.hp = Math.min(this.maxHp, this.hp + got * C.leech); w.particles.burst(t.x, t.y + 0.9, t.z, 0xff3050, 4, 1.5, 0.08, 0.4, -1); }
          sfx('bite', 0.6);
        }
        this.cd = C.cooldown;
        this.setState('recover', 0.4);
      }
    } else {
      this.moveToward(t.x, t.z, this.speed * 0.6, dt, w, true);
      if (this.stateT <= 0) this.setState('chase', 0);
    }
  }
  protected animate() {
    const f = Math.sin(this.animT * 28) * 0.8;
    this.wingL.rotation.z = f; this.wingR.rotation.z = -f;
    this.body.position.y = 0.35 + Math.sin(this.animT * 5 + this.phase) * 0.15;
  }
}

/** 🎁 미믹 상자: 보물 상자인 척하다 덤빈다. 입을 크게 벌리면(예고) 곧 앞으로 덥석 문다 */
export class Mimic extends Enemy {
  readonly kind = 'mimic' as const;
  private C = CONFIG.enemies.mimic;
  private lid: THREE.Object3D;
  private told = false;
  private lungeT = 0;
  constructor() {
    super(CONFIG.enemies.mimic.hp);
    this.speed = this.C.speed;
    this.color = 0xf2c14e;
    this.height = 0.9;
    this.radius = 0.45;
    const wood = 0x8a5a2a, gold = 0xf2c14e, tooth = 0xf4f0e0;
    this.body.add(part([
      [0, 0.25, 0, 0.9, 0.5, 0.6, wood], [0, 0.25, 0.31, 0.92, 0.08, 0.02, gold],
      [0, 0.47, 0.02, 0.7, 0.06, 0.42, 0x3a0a10], [0, 0.5, 0.05, 0.3, 0.04, 0.3, 0xe04050],
      [-0.3, 0.53, 0.26, 0.08, 0.08, 0.06, tooth], [-0.1, 0.53, 0.26, 0.08, 0.08, 0.06, tooth], [0.1, 0.53, 0.26, 0.08, 0.08, 0.06, tooth], [0.3, 0.53, 0.26, 0.08, 0.08, 0.06, tooth],
    ], this.mat));
    this.lid = pivotPart(0, 0.5, -0.3, [
      [0, 0.1, 0.3, 0.92, 0.2, 0.62, 0x9a6a3a], [0, 0.1, 0.6, 0.94, 0.06, 0.04, gold],
      [-0.2, -0.03, 0.56, 0.08, 0.08, 0.06, tooth], [0, -0.03, 0.56, 0.08, 0.08, 0.06, tooth], [0.2, -0.03, 0.56, 0.08, 0.08, 0.06, tooth],
      [-0.18, 0.02, 0.4, 0.1, 0.06, 0.1, 0xffe040], [0.18, 0.02, 0.4, 0.1, 0.06, 0.1, 0xffe040],
    ], this.mat);
    this.body.add(this.lid);
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t), C = this.C;
    if (!this.told) { this.told = true; w.ui.floatText('🎁 가짜 상자다!', this.x, this.y + 1.6, this.z, 'hint'); sfx('bite', 1); w.shake(0.3); }
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed, dt, w);
      if (d < C.attackRange + 1.2 && this.cd <= 0) {
        this.setState('windup', C.warn);
        w.telegraphs.circle(this.x, this.y, this.z, C.attackRange + 0.4, C.warn, 0xffb030, () => ({ x: this.x, z: this.z }));
      }
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) { this.lungeT = 0.16; this.setState('recover', 0.6); this.cd = C.cooldown; sfx('bite', 0.9); }
    } else {
      // 덥석: 앞으로 짧게 뛰어들며 문다
      if (this.lungeT > 0) {
        this.lungeT -= dt;
        this.moveAngle(this.facing, C.lunge, dt, w);
        if (this.lungeT <= 0) {
          for (const p of w.players) if (p.alive() && Math.hypot(p.x - this.x, p.z - this.z) < C.attackRange + p.radius) w.damagePlayer(p, C.damage * this.dmgMul, this.x, this.z);
          w.particles.burst(this.x + Math.sin(this.facing) * 0.6, this.y + 0.5, this.z + Math.cos(this.facing) * 0.6, 0xf4f0e0, 8, 2.5, 0.1, 0.35, 1);
        }
      }
      if (this.stateT <= 0) this.setState('chase', 0);
    }
  }
  /** 🔑 비밀 방의 미믹: 보상 배율 */
  reward = 1;
  onDeath(w: World) {
    const C = this.C, k = this.reward;
    w.addCoins(C.coins * k, this.x, this.y + 1, this.z);
    w.gainXp(C.xp * k);
    for (const p of w.players) { if (p.downed) p.revive(w, 0.5); else p.heal(p.maxHp * 0.4, w); }
    w.addCoopGauge(30);
    if (Math.random() < C.art * k) w.onArtifact(this.x, 0, this.z);
    w.ui.floatText(`🎁 진짜 보물! +${C.coins * k} 동전`, this.x, this.y + 2, this.z, 'hint');
    w.particles.burst(this.x, 0.8, this.z, 0xf2c14e, 40, 4, 0.14, 1, 5);
    sfx('chest', 1);
  }
  protected animate() {
    // 쫓을 때 딱딱 씹고, 예고 때 크게 벌리고, 물 때 꽉 닫는다
    const open = this.state === 'windup' ? 1.25 : this.lungeT > 0 ? 0 : this.state === 'recover' ? 0.2 : 0.25 + Math.abs(Math.sin(this.animT * 10)) * 0.5;
    this.lid.rotation.x += (-open - this.lid.rotation.x) * 0.35;
    this.body.position.y = this.state === 'chase' ? Math.abs(Math.sin(this.animT * 10)) * 0.12 : 0;
  }
}

/** 짐을 멘 너구리 상인 마물: 도망치다 사라진다. 잡으면 큰 보상 */
export class Raccoon extends Enemy {
  readonly kind = 'raccoon' as const;
  private C = CONFIG.enemies.raccoon;
  life: number = CONFIG.enemies.raccoon.life;
  private pack: THREE.Object3D;
  private told = false;
  constructor() {
    super(CONFIG.enemies.raccoon.hp);
    this.optional = true;
    this.speed = this.C.speed;
    this.color = 0xffd040;
    this.height = 1.0;
    this.radius = 0.38;
    const fur = 0x8a7a6a, dark = 0x2a2420, light = 0xe0d8d0;
    this.body.add(part([
      [0, 0.45, 0, 0.5, 0.5, 0.44, fur], [0, 0.85, 0.05, 0.44, 0.34, 0.38, fur],
      [0, 0.85, 0.22, 0.4, 0.1, 0.04, dark], [0, 0.76, 0.24, 0.16, 0.1, 0.06, light],
      [-0.16, 1.06, 0, 0.1, 0.12, 0.08, dark], [0.16, 1.06, 0, 0.1, 0.12, 0.08, dark],
      [0, 0.35, -0.38, 0.14, 0.14, 0.4, fur], [0, 0.35, -0.5, 0.15, 0.15, 0.1, dark],
    ], this.mat));
    this.pack = pivotPart(0, 0.65, -0.32, [[0, 0.1, -0.1, 0.56, 0.6, 0.34, 0xb06a30], [0, 0.45, -0.1, 0.6, 0.1, 0.38, 0x7a4a20], [0, 0.65, -0.1, 0.2, 0.2, 0.2, 0xffd040]], this.mat);
    this.body.add(this.pack);
  }
  update(dt: number, w: World) {
    if (this.spawnT <= 0) {
      if (!this.told) { this.told = true; w.ui.floatText('🦝 짐 꾸러미 상인!', this.x, this.y + 1.8, this.z, 'hint'); sfx('raccoon', 0.8); }
      this.life -= dt;
      if (Math.random() < dt * 5) w.particles.burst(this.x, this.y + 1.2, this.z, 0xffe070, 1, 0.8, 0.08, 0.5, -1);
      if (this.life <= 0) {
        // 사라진다 (보상 없음)
        this.dead = true;
        w.scene.remove(this.group);
        this.status.clearVisual(this);
        w.particles.burst(this.x, this.y + 0.6, this.z, 0xe0e0e0, 30, 3, 0.2, 0.8, -1);
        w.ui.floatText('도망쳤다…', this.x, this.y + 1.4, this.z, 'small');
        sfx('gust', 0.5);
        return;
      }
    }
    super.update(dt, w);
  }
  onDeath(w: World) {
    const C = this.C;
    w.addCoins(C.coins, this.x, this.y + 1, this.z);
    w.pickups.heart(this.x, this.y, this.z);
    w.pickups.heart(this.x + 0.6, this.y, this.z);
    w.gainXp(C.xp);
    w.ui.floatText(`🦝 짐 꾸러미! +${C.coins} 동전`, this.x, this.y + 2, this.z, 'hint');
    sfx('chest', 0.9);
  }
  protected think(dt: number, w: World, t: Player) {
    // 가장 가까운 플레이어에게서 달아난다
    if (!this.moveToward(t.x, t.z, this.speed, dt, w, true)) { this.wanderA += 1.3; this.moveAngle(this.wanderA, this.speed, dt, w); }
    this.facing = Math.atan2(this.x - t.x, this.z - t.z);
  }
  protected animate() {
    this.body.position.y = Math.abs(Math.sin(this.animT * 14)) * 0.08;
    this.pack.rotation.x = Math.sin(this.animT * 14) * 0.12;
  }
}

/* ───────────── 지역 전용 마물 (행동 4가지) ───────────── */

/** 지역 전용 마물: 잠복(burrow)·거울(mirror)·추적(stalker)·피뢰침(rod) */
export class Native extends Enemy {
  readonly kind: NativeKind;
  private D: (typeof NATIVES)[NativeKind];
  private hidden = false;
  private revealed = false;
  private phaseT = 1;
  private lock = 0;
  private reflectT = 0;
  private strafe = Math.random() < 0.5 ? 1 : -1;
  private shine: THREE.Mesh;
  private tip = new Tip();
  constructor(kind: NativeKind) {
    const D = NATIVES[kind];
    const hp = CONFIG.enemies[D.act].hp;
    super(hp);
    this.kind = kind;
    this.D = D;
    this.color = D.glow;
    this.speed = CONFIG.enemies[D.act].speed;
    const b = D.body, k = D.dark;
    if (D.act === 'burrow') {
      this.height = 0.9; this.radius = 0.4;
      this.body.add(part([
        [0, 0.4, 0, 0.66, 0.56, 0.74, b], [0, 0.42, 0.42, 0.36, 0.3, 0.18, b], [0, 0.38, 0.54, 0.14, 0.1, 0.06, 0xff9aa0],
        [-0.3, 0.12, 0.3, 0.2, 0.08, 0.2, k], [0.3, 0.12, 0.3, 0.2, 0.08, 0.2, k], [0, 0.66, -0.1, 0.4, 0.06, 0.4, k],
        [-0.09, 0.5, 0.52, 0.05, 0.05, 0.02, 0x101010], [0.09, 0.5, 0.52, 0.05, 0.05, 0.02, 0x101010],
      ], this.mat));
    } else if (D.act === 'mirror') {
      this.height = 1.5; this.radius = 0.4; this.floats = true;
      this.body.add(part([
        [0, 0.95, 0, 0.7, 0.9, 0.1, k], [0, 0.95, 0.06, 0.6, 0.8, 0.02, b],
        [0, 0.4, 0, 0.16, 0.3, 0.16, k], [0, 0.25, 0, 0.4, 0.06, 0.3, k],
      ], this.mat));
    } else if (D.act === 'stalker') {
      this.height = 1.5; this.radius = 0.36;
      this.body.add(part([
        [-0.1, 0.3, 0, 0.1, 0.6, 0.12, k], [0.1, 0.3, 0, 0.1, 0.6, 0.12, k],
        [0, 0.85, 0, 0.42, 0.6, 0.3, b], [0, 1.3, 0.02, 0.32, 0.3, 0.3, b],
        [-0.3, 0.75, 0.1, 0.08, 0.6, 0.08, k], [0.3, 0.75, 0.1, 0.08, 0.6, 0.08, k],
      ], this.mat));
    } else {
      this.height = 1.6; this.radius = 0.38; this.floats = true;
      this.body.add(part([
        [0, 0.5, 0, 0.14, 1.0, 0.14, k], [0, 0.3, 0, 0.44, 0.14, 0.44, b], [0, 1.0, 0, 0.3, 0.1, 0.3, b],
        [-0.2, 0.75, 0, 0.3, 0.06, 0.06, b], [0.2, 0.75, 0, 0.3, 0.06, 0.06, b],
      ], this.mat));
    }
    const sh = D.act === 'mirror' ? new THREE.BoxGeometry(0.5, 0.7, 0.03) : D.act === 'rod' ? new THREE.OctahedronGeometry(0.2) : new THREE.BoxGeometry(D.act === 'stalker' ? 0.24 : 0.2, 0.06, 0.04);
    this.shine = new THREE.Mesh(sh, glow(D.glow, D.act === 'mirror' ? 1.2 : 2.4));
    if (D.act === 'mirror') this.shine.position.set(0, 0.95, 0.08);
    else if (D.act === 'rod') this.shine.position.y = 1.25;
    else if (D.act === 'stalker') this.shine.position.set(0, 1.33, 0.17);
    else this.shine.position.set(0, 0.55, 0.5);
    this.body.add(this.shine);
    if (D.act === 'stalker') this.ghostLook(true, CONFIG.enemies.stalker.hidden);
  }
  guard(w: World, el: Element, amount: number, reacted: boolean, fx: number, fz: number) {
    const g = super.guard(w, el, amount, reacted, fx, fz);
    if (g <= 0) return g;
    const act = this.D.act;
    if (act === 'mirror' && el !== 'none') {
      // 원소를 되쏜다 (조금만 다친다)
      if (this.reflectT <= 0) {
        this.reflectT = CONFIG.enemies.mirror.reflectCd;
        const a = Math.atan2(fx - this.x, fz - this.z);
        w.projectiles.spawn(SHOT[el], this.x, this.z, a, CONFIG.enemies.mirror.shotSpeed * 1.2, 12, CONFIG.enemies.mirror.damage * this.dmgMul, 'enemy', { element: el });
        sfx('reflect', 0.6);
        if (this.tip.show(w, this, '되쏜다! 강타나 뒤쪽으로', 'fail')) { /* 안내 */ }
        (this.shine.material as THREE.MeshBasicMaterial).color.setHex(EL_COLOR[el]).multiplyScalar(2.4);
      }
      return g * 0.4;
    }
    if (act === 'rod' && el === 'lightning') {
      this.hp = Math.min(this.maxHp, this.hp + amount * CONFIG.enemies.rod.absorbHeal);
      if (this.tip.show(w, this, '번개 흡수!', 'fail')) sfx('immune', 0.5);
      return 0;
    }
    return g;
  }
  protected think(dt: number, w: World, t: Player) {
    this.tip.tick(dt);
    this.reflectT -= dt;
    this.stateT -= dt;
    const act = this.D.act;
    if (act === 'burrow') this.burrow(dt, w, t);
    else if (act === 'mirror') this.ranged(dt, w, t, CONFIG.enemies.mirror.keepDistance, CONFIG.enemies.mirror.cooldown);
    else if (act === 'stalker') this.stalk(dt, w, t);
    else this.rod(dt, w, t);
  }
  /** 땅속으로 다가와 발밑에서 튀어나온다 */
  private burrow(dt: number, w: World, t: Player) {
    const C = CONFIG.enemies.burrow;
    if (this.state === 'chase') {
      if (!this.hidden) { this.hidden = true; this.dmgTaken = 0; this.phaseT = C.hideTime; sfx('burrow', 0.5); }
      this.phaseT -= dt;
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed * 1.3, dt, w);
      if (Math.random() < dt * 14) w.particles.burst(this.x, 0.1, this.z, this.D.body, 2, 1.5, 0.1, 0.4, 3);
      if (this.phaseT <= 0 || this.dist(t) < 0.8) {
        this.setState('windup', C.warn);
        w.telegraphs.circle(this.x, this.y, this.z, C.radius, C.warn, this.D.glow);
      }
    } else if (this.state === 'windup') {
      if (Math.random() < dt * 20) w.particles.burst(this.x, 0.1, this.z, this.D.body, 2, 2, 0.12, 0.4, 4);
      if (this.stateT <= 0) {
        this.hidden = false; this.dmgTaken = 1;
        w.particles.burst(this.x, 0.3, this.z, this.D.body, 30, 5, 0.16, 0.6, 5);
        if (this.D.element === 'fire') w.particles.burst(this.x, 0.6, this.z, 0xff7020, 24, 6, 0.16, 0.6, -2);
        w.shake(0.2);
        sfx('rock', 0.7);
        for (const p of w.players) if (p.alive() && this.dist(p) < C.radius + p.radius) w.damagePlayer(p, C.damage * this.dmgMul, this.x, this.z);
        this.setState('attack', C.surfaceTime);
      }
    } else if (this.state === 'attack') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) this.setState('chase', 0);
    } else this.setState('chase', 0);
  }
  /** 거리를 두고 원소 구슬을 쏜다 */
  private ranged(dt: number, w: World, t: Player, K: number, cd: number) {
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      if (d > K + 1) this.moveToward(t.x, t.z, this.speed, dt, w);
      else if (d < K - 1.5) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      else if (!this.moveAngle(this.facing + (Math.PI / 2) * this.strafe, this.speed * 0.5, dt, w)) this.strafe *= -1;
      if (this.cd <= 0 && d < K + 4 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) {
        this.setState('windup', 0.6);
        w.telegraphs.line(this.x, this.y, this.z, this.facing, 8, 0.45, 0.6, this.D.glow, () => ({ x: this.x, z: this.z, angle: this.facing }));
      }
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) {
        const el = this.D.element;
        w.projectiles.spawn(SHOT[el], this.x, this.z, this.facing, CONFIG.enemies.mirror.shotSpeed, 12, CONFIG.enemies.mirror.damage * this.dmgMul, 'enemy', el === 'none' ? {} : { element: el });
        sfx('magic', 0.35);
        this.cd = cd;
        this.setState('recover', 0.3);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  /** 거의 안 보이게 다가와서 덮친다 (가까이·불·감전이면 드러난다) */
  private stalk(dt: number, w: World, t: Player) {
    const C = CONFIG.enemies.stalker;
    const d = this.dist(t);
    const show = w.players.some((p) => p.alive() && this.dist(p) < C.revealRange) || this.status.burn > 0 || this.status.shock > 0 || this.state !== 'chase';
    if (show !== this.revealed) { this.revealed = show; this.ghostLook(!show, C.hidden); }
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed, dt, w);
      if (d < 3.6 && this.cd <= 0) {
        this.lock = this.facing;
        this.setState('windup', C.lungeWarn);
        w.telegraphs.line(this.x, this.y, this.z, this.lock, C.lungeSpeed * C.lungeTime + 0.6, 1, C.lungeWarn, this.D.glow);
      }
    } else if (this.state === 'windup') {
      this.facing = this.lock;
      if (this.stateT <= 0) { this.setState('attack', C.lungeTime); sfx('dash', 0.4); }
    } else if (this.state === 'attack') {
      straight(this, this.lock, C.lungeSpeed, dt, w);
      if (d < this.radius + t.radius + 0.3) {
        w.damagePlayer(t, C.damage * this.dmgMul, this.x, this.z);
        this.setState('recover', 0.6);
        this.cd = C.cooldown;
      } else if (this.stateT <= 0) { this.setState('recover', 0.6); this.cd = C.cooldown; }
    } else {
      this.moveToward(t.x, t.z, this.speed * 0.6, dt, w, true);
      if (this.stateT <= 0) this.setState('chase', 0);
    }
  }
  /** 번개를 불러 떨어뜨린다 */
  private rod(dt: number, w: World, t: Player) {
    const C = CONFIG.enemies.rod;
    const d = this.dist(t);
    this.phaseT -= dt;
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      if (d > C.keepDistance + 2) this.moveToward(t.x, t.z, this.speed, dt, w);
      else if (d < C.keepDistance - 1.5) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      if (this.phaseT <= 0) {
        this.phaseT = C.every;
        this.setState('windup', C.warn);
        const pts: { x: number; z: number }[] = [];
        for (let i = 0; i < C.strikes; i++) {
          const x = t.x + (i ? (Math.random() - 0.5) * 3 : 0), z = t.z + (i ? (Math.random() - 0.5) * 3 : 0);
          pts.push({ x, z });
          w.telegraphs.circle(x, t.y, z, C.radius, C.warn, this.D.glow);
        }
        sfx('charge', 0.4);
        w.later(C.warn, () => {
          if (this.dead) return;
          for (const q of pts) {
            w.bolt(q.x, 7, q.z, q.x, 0.1, q.z, this.D.glow);
            w.particles.burst(q.x, 0.2, q.z, this.D.glow, 14, 4, 0.1, 0.4, 3);
            for (const p of w.players) if (p.alive() && Math.hypot(p.x - q.x, p.z - q.z) < C.radius + p.radius) w.damagePlayer(p, C.damage * this.dmgMul, q.x, q.z);
          }
          sfx('thunder', 0.5);
        });
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  netFlag() { return super.netFlag() | (this.hidden ? 64 : 0) | (this.revealed ? 128 : 0); }
  setNetFlag(n: number) {
    super.setNetFlag(n);
    this.hidden = (n & 64) > 0;
    const r = (n & 128) > 0;
    if (this.D.act === 'stalker' && r !== this.revealed) this.ghostLook(!r, CONFIG.enemies.stalker.hidden);
    this.revealed = r;
  }
  protected animate() {
    const act = this.D.act;
    if (act === 'burrow') {
      this.body.visible = !this.hidden || this.state === 'windup';
      this.body.position.y = this.hidden ? -0.5 : 0;
    } else if (act === 'mirror') {
      this.body.position.y = 0.1 + Math.sin(this.animT * 2) * 0.08;
      this.body.rotation.y = Math.sin(this.animT * 0.8) * 0.4;
    } else if (act === 'rod') {
      this.body.position.y = 0.1 + Math.sin(this.animT * 3) * 0.06;
      this.shine.rotation.y = this.animT * 4;
      this.shine.scale.setScalar(this.state === 'windup' ? 1.5 + Math.sin(this.animT * 30) * 0.3 : 1);
    } else {
      this.body.position.y = Math.abs(Math.sin(this.animT * 8)) * 0.03;
    }
  }
}

/** 종류 이름 → 새 마물 (방장·친구 화면 모두) */
export function makeFoe(kind: string): Enemy {
  switch (kind) {
    case 'warded': return new Warded();
    case 'twin': return new Twin();
    case 'linker': return new Linker();
    case 'boar': return new Boar();
    case 'summoner': return new Summoner();
    case 'shielder': return new Shielder();
    case 'bat': return new Bat();
    case 'raccoon': return new Raccoon();
    case 'mimic': return new Mimic();
    default: return new Native((kind in NATIVES ? kind : 'mole') as NativeKind);
  }
}

/**
 * 무리 단위로 놓는다: 쌍둥이·연결은 둘씩(짝을 맺는다), 박쥐는 떼로.
 * 반환: 놓은 적 모두
 */
export function spawnPack(w: World, kind: EnemySpawn, x: number, z: number, room: number): Enemy[] {
  if (kind === 'twin' || kind === 'linker') {
    const a = w.spawnEnemy(kind, x, z, room);
    const ang = Math.random() * Math.PI * 2, dd = kind === 'linker' ? 4.5 : 2.4;
    const s = w.findSolidNear(x + Math.sin(ang) * dd, z + Math.cos(ang) * dd);
    const b = kind === 'twin' ? new Twin(true) : w.spawnEnemy(kind, s.x, s.z, room);
    if (kind === 'twin') { w.addEnemy(b, s.x, s.z, room); w.particles.burst(s.x, 0.2, s.z, b.color, 14, 2, 0.12, 0.6, 3); }
    (a as Twin | Linker).partner = b as never;
    (b as Twin | Linker).partner = a as never;
    return [a, b];
  }
  if (kind === 'bat') {
    const out: Enemy[] = [];
    for (let i = 0; i < CONFIG.enemies.bat.swarm; i++) {
      const s = w.findSolidNear(x + (Math.random() - 0.5) * 2, z + (Math.random() - 0.5) * 2);
      out.push(w.spawnEnemy('bat', s.x, s.z, room));
    }
    return out;
  }
  return [w.spawnEnemy(kind, x, z, room)];
}
