import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart, type Box } from '../core/Voxel';
import { Enemy } from './Enemy';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

type Pattern = 'volley' | 'burst' | 'spikes' | 'nova' | 'rain' | 'bullets';

const B = CONFIG.boss;

/**
 * 쌍둥이 원소 수호자 (보스).
 * - 같은 원소 공격은 거의 안 통하고, 반대 원소에 약하다 → 플레이어끼리 대상을 바꿔 잡아야 한다
 * - 둘이 가까이 있으면 서로를 회복시킨다 → 떨어뜨려 놓아야 한다
 * - 한쪽이 쓰러지면 남은 쪽이 2페이즈(격노): 바닥 예고 공격, 탄막
 */
export class Guardian extends Enemy {
  readonly kind = 'guardian' as const;
  partner: Guardian | null = null;
  enraged = false;
  name: string;
  get css() { return this.element; }
  private pattern: Pattern | null = null;
  private fistL: THREE.Object3D;
  private fistR: THREE.Object3D;
  private crown: THREE.Mesh[] = [];
  private healT = 0;
  private bulletWave = 0;

  constructor(readonly element: 'fire' | 'ice') {
    super(B.hp);
    this.boss = true;
    this.heavy = true;
    this.radius = 0.8;
    this.height = 2.4;
    this.speed = B.speed;
    this.stepUp = 0.6;
    this.statusImmune = element;
    const weak = element === 'fire' ? 'ice' : 'fire';
    this.resist = { fire: 1, ice: 1, lightning: 1, earth: 1, wind: 1, water: 1, none: 1 };
    this.resist[element] = B.resistMult;
    this.resist[weak] = B.weakMult;
    this.name = element === 'fire' ? '불의 수호자' : '얼음의 수호자';
    this.color = element === 'fire' ? 0xff6a20 : 0x8ae8ff;
    const fire = element === 'fire';
    const main = fire ? 0x3a2a2a : 0xc8e8f8, dark = fire ? 0x2a1c1c : 0x7ab0d8, glow = fire ? 0xff7a20 : 0x5ad0ff;
    const body: Box[] = [
      [-0.3, 0.4, 0, 0.42, 0.8, 0.5, dark], [0.3, 0.4, 0, 0.42, 0.8, 0.5, dark],
      [0, 1.3, 0, 1.3, 1.0, 0.85, main],
      [0, 1.3, 0.43, 0.7, 0.55, 0.04, glow], // 가슴 핵
      [-0.4, 1.0, 0.43, 0.12, 0.4, 0.03, glow], [0.45, 1.55, 0.43, 0.1, 0.3, 0.03, glow],
      [0, 2.05, 0.05, 0.62, 0.52, 0.6, main],
      [-0.14, 2.08, 0.36, 0.14, 0.1, 0.02, glow], [0.14, 2.08, 0.36, 0.14, 0.1, 0.02, glow],
      [-0.72, 1.78, 0, 0.36, 0.3, 0.5, dark], [0.72, 1.78, 0, 0.36, 0.3, 0.5, dark],
    ];
    this.body.add(part(body, this.mat));
    const fist: Box[] = [[0, -0.5, 0, 0.36, 0.7, 0.4, main], [0, -1.0, 0.05, 0.5, 0.42, 0.5, dark], [0, -1.0, 0.31, 0.3, 0.2, 0.02, glow]];
    this.fistL = pivotPart(-0.9, 1.75, 0, fist, this.mat);
    this.fistR = pivotPart(0.9, 1.75, 0, fist, this.mat);
    this.body.add(this.fistL, this.fistR);
    // 떠 있는 왕관 (빛나는 조각)
    const gm = new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(2.2) });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, fire ? 0.3 : 0.4, 0.14), gm);
      this.crown.push(m);
      this.body.add(m);
    }
    this.cd = 1.5;
    // 보스는 크게 (BossFactory.growBoss와 같은 배율, 서로 부르지 않게 여기서 직접)
    this.sizeMul *= CONFIG.bosses.size; this.height *= CONFIG.bosses.size; this.radius *= CONFIG.bosses.sizeRadius;
  }

  /** 불 수호자는 불 마법사를, 얼음 수호자는 얼음 마법사를 노린다 (같은 원소끼리는 안 통하니 바꿔 잡아야 함) */
  pickTarget(w: World) {
    const same = w.players.find((p) => p.alive() && p.element === this.element);
    if (same && !this.enraged) { this.target = same; return; }
    super.pickTarget(w);
  }

  enrage(w: World) {
    if (this.enraged || this.dead) return;
    this.enraged = true;
    this.speed *= B.enrageSpeed;
    this.body.scale.setScalar(1.15);
    this.heal(this.maxHp * 0.2);
    this.cd = 1.2;
    this.pattern = null;
    this.setState('chase', 0);
    sfx('roar');
    w.shake(0.8);
    w.ui.banner(`${this.name} 격노! — 바닥 예고와 탄막을 피하라`, 4);
    w.particles.burst(this.x, 1.5, this.z, this.color, 60, 6, 0.25, 1.2, 5);
  }

  netFlag() { return (this.element === 'ice' ? 1 : 0) | (this.enraged ? 2 : 0); }
  setNetFlag(n: number) { this.enraged = (n & 2) !== 0; }

  private heal(n: number) { this.hp = Math.min(this.maxHp, this.hp + n); }

  onDeath(w: World) {
    if (this.partner && !this.partner.dead) this.partner.enrage(w);
  }

  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    // 서로 회복 (가까이 붙어 있으면)
    const pt = this.partner;
    if (pt && !pt.dead && this.dist(pt) < B.linkRange) {
      this.heal(this.maxHp * B.linkHeal * dt);
      this.healT -= dt;
      if (Math.random() < dt * 20) {
        const k = Math.random();
        w.particles.burst(this.x + (pt.x - this.x) * k, 1.6 + Math.sin(k * Math.PI), this.z + (pt.z - this.z) * k, 0x7dff9a, 1, 0.3, 0.14, 0.4, 0.5);
      }
      if (this.healT <= 0) { this.healT = 1.5; w.ui.floatText('서로 회복 중! 떨어뜨려라', (this.x + pt.x) / 2, 3.2, (this.z + pt.z) / 2, 'heal'); }
    }
    const d = this.dist(t);
    if (this.state === 'chase') {
      // 떨어져 있으면 짝에게 돌아가려 한다
      let tx = t.x, tz = t.z;
      if (pt && !pt.dead && this.dist(pt) > 9 && Math.sin(this.animT * 0.7 + (this.element === 'fire' ? 0 : 2)) > 0.2) { tx = pt.x; tz = pt.z; }
      this.faceTo(t.x, t.z);
      if (Math.hypot(tx - this.x, tz - this.z) > 2.4) this.moveToward(tx, tz, this.speed, dt, w);
      if (this.cd <= 0) this.choose(w, t, d);
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) this.execute(w, t);
    } else if (this.state === 'attack') {
      // 탄막 연속 발사
      if (this.pattern === 'bullets' && this.stateT <= 0) {
        this.fireRing(w);
        this.bulletWave++;
        if (this.bulletWave < 3) this.stateT = 0.4; else this.finish();
      } else if (this.pattern !== 'bullets' && this.stateT <= 0) this.finish();
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }

  private choose(w: World, t: Player, d: number) {
    const opts: Pattern[] = this.element === 'fire' ? ['volley', 'burst'] : ['spikes', d < 3.6 ? 'nova' : 'spikes'];
    if (this.enraged) opts.push('rain', 'bullets', 'rain');
    this.pattern = opts[Math.floor(Math.random() * opts.length)];
    const wind = { volley: 0.6, burst: 0.3, spikes: 0.5, nova: 0.9, rain: 0.4, bullets: 0.7 }[this.pattern];
    this.setState('windup', wind);
    if (this.pattern === 'nova') w.telegraphs.circle(this.x, 0, this.z, 3.3, wind, 0x60c0ff, () => ({ x: this.x, z: this.z }));
    if (this.pattern === 'burst') {
      for (const p of w.players) if (p.alive()) {
        const x = p.x, z = p.z;
        w.telegraphs.circle(x, 0, z, 1.7, 1.1, 0xff5020);
        w.later(1.1, () => this.groundHit(w, x, z, 1.7, B.burstDamage, 'fire'));
      }
    }
    if (this.pattern === 'rain') {
      sfx('magic', 0.6);
      for (let i = 0; i < 9; i++) {
        const p = w.players[i % 2];
        if (!p) continue;
        const x = p.x + (Math.random() - 0.5) * 7, z = p.z + (Math.random() - 0.5) * 7;
        const tt = 1.0 + i * 0.12;
        w.telegraphs.circle(x, 0, z, 1.4, tt, this.element === 'fire' ? 0xff5020 : 0x60c0ff);
        w.later(tt, () => this.groundHit(w, x, z, 1.4, B.rainDamage, this.element));
      }
    }
    void t;
  }

  private execute(w: World, t: Player) {
    const p = this.pattern!;
    if (p === 'volley') {
      const n = this.enraged ? 7 : 5;
      for (let i = 0; i < n; i++) w.projectiles.spawn('flame', this.x, this.z, this.facing + (i - (n - 1) / 2) * 0.17, 8.5, 14, B.volleyDamage * this.dmgMul, 'enemy', { element: 'fire' });
      sfx('fireball', 0.7);
      this.setState('attack', 0.4);
    } else if (p === 'spikes') {
      const a = this.facing;
      sfx('magic', 0.5);
      for (let i = 1; i <= 7; i++) {
        const x = this.x + Math.sin(a) * i * 1.2, z = this.z + Math.cos(a) * i * 1.2;
        const tt = 0.55 + i * 0.07;
        w.telegraphs.circle(x, 0, z, 0.85, tt, 0x60c0ff);
        w.later(tt, () => this.groundHit(w, x, z, 0.85, B.spikeDamage, 'ice'));
      }
      this.setState('attack', 0.8);
    } else if (p === 'nova') {
      sfx('nova');
      w.shake(0.4);
      w.particles.ring(this.x, 0.15, this.z, 0xbff0ff, 3.3, 40);
      for (const pl of w.players) if (pl.alive() && this.dist(pl) < 3.3 + pl.radius) w.damagePlayer(pl, B.novaDamage * this.dmgMul, this.x, this.z);
      for (let cz = Math.round(this.z - 3); cz <= Math.round(this.z + 3); cz++) for (let cx = Math.round(this.x - 3); cx <= Math.round(this.x + 3); cx++) w.grid.freeze(cx, cz);
      this.setState('attack', 0.5);
    } else if (p === 'burst' || p === 'rain') {
      this.setState('attack', 0.6);
    } else if (p === 'bullets') {
      this.bulletWave = 0;
      this.setState('attack', 0);
    }
    void t;
  }

  private fireRing(w: World) {
    const n = 14;
    const off = this.bulletWave * 0.22 + this.animT;
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2;
      w.projectiles.spawn(this.element === 'fire' ? 'flame' : 'frost', this.x + Math.sin(a) * 0.8, this.z + Math.cos(a) * 0.8, a, 6.5, 13, B.bulletDamage * this.dmgMul, 'enemy', { element: this.element });
    }
    sfx(this.element === 'fire' ? 'fireBolt' : 'iceShot', 0.8);
  }

  private groundHit(w: World, x: number, z: number, r: number, dmg: number, el: 'fire' | 'ice') {
    if (this.dead && !this.enraged) { /* 죽은 뒤 남은 예고는 그대로 터진다 */ }
    w.particles.burst(x, 0.3, z, el === 'fire' ? 0xff6a20 : 0xbff0ff, 18, 4, 0.18, 0.6, 4);
    w.particles.ring(x, 0.1, z, el === 'fire' ? 0xffb040 : 0xe8f8ff, r, 18);
    sfx(el === 'fire' ? 'explode' : 'freeze', 0.4);
    for (const p of w.players) if (p.alive() && Math.hypot(p.x - x, p.z - z) < r + p.radius) w.damagePlayer(p, dmg * this.dmgMul, x, z);
    if (el === 'ice') for (let cz = Math.round(z - r); cz <= Math.round(z + r); cz++) for (let cx = Math.round(x - r); cx <= Math.round(x + r); cx++) w.grid.freeze(cx, cz);
  }

  private finish() {
    this.cd = (this.enraged ? 1.3 : 2.0) + Math.random() * 0.8;
    this.pattern = null;
    this.setState('recover', 0.4);
  }

  protected animate() {
    const lift = this.state === 'windup' ? -2.2 : this.state === 'attack' ? -0.6 : Math.sin(this.animT * 2) * 0.2;
    this.fistL.rotation.x = lift;
    this.fistR.rotation.x = this.state === 'windup' ? lift : -lift * 0.5;
    this.fistL.position.y = this.fistR.position.y = 1.75 + Math.sin(this.animT * 2.5) * 0.08;
    this.crown.forEach((m, i) => {
      const a = this.animT * (this.enraged ? 3 : 1.5) + (i / this.crown.length) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.45, 2.55 + Math.sin(this.animT * 3 + i) * 0.06, Math.sin(a) * 0.45);
      m.rotation.y = a;
    });
    if (this.enraged && this.flash <= 0 && this.status.burn <= 0 && this.status.chill <= 0) {
      const k = 0.25 + Math.sin(this.animT * 8) * 0.12;
      if (this.element === 'fire') this.mat.emissive.setRGB(k, k * 0.3, 0); else this.mat.emissive.setRGB(0, k * 0.5, k);
    }
  }
}
