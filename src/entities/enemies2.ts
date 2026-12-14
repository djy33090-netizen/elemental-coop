import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart } from '../core/Voxel';
import { Enemy } from './Enemy';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/**
 * 폭탄 딱정벌레: 빠르게 달려와 심지를 태운 뒤 터진다 (예고 원).
 * 먼저 쓰러뜨리면 그 자리에서 터져서 주변 "적"이 다친다 → 적 무리 한가운데서 잡으면 이득.
 */
export class Bomber extends Enemy {
  readonly kind = 'bomber' as const;
  private C = CONFIG.enemies.bomber;
  private fuse: THREE.Mesh;
  private blown = false;
  constructor() {
    super(CONFIG.enemies.bomber.hp);
    this.speed = this.C.speed;
    this.color = 0xff9a3a;
    this.radius = 0.42;
    this.height = 0.8;
    const shell = 0x3a2a4a, belly = 0x2a1e30, mark = 0xffa040;
    this.body.add(part([
      [0, 0.32, 0, 0.7, 0.42, 0.86, shell],
      [0, 0.18, 0, 0.6, 0.12, 0.7, belly],
      [0, 0.55, -0.05, 0.5, 0.12, 0.6, shell],
      [-0.18, 0.56, 0.05, 0.1, 0.03, 0.4, mark], [0.18, 0.56, 0.05, 0.1, 0.03, 0.4, mark],
      [0, 0.32, 0.47, 0.34, 0.26, 0.1, belly],
      [-0.09, 0.38, 0.53, 0.07, 0.07, 0.02, 0xffe060], [0.09, 0.38, 0.53, 0.07, 0.07, 0.02, 0xffe060],
      // 다리
      [-0.4, 0.12, 0.2, 0.12, 0.08, 0.08, belly], [0.4, 0.12, 0.2, 0.12, 0.08, 0.08, belly],
      [-0.4, 0.12, -0.2, 0.12, 0.08, 0.08, belly], [0.4, 0.12, -0.2, 0.12, 0.08, 0.08, belly],
    ], this.mat));
    this.fuse = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), glowMat(0xffc040, 2.4));
    this.fuse.position.set(0, 0.7, -0.25);
    this.body.add(this.fuse);
  }

  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed, dt, w);
      if (d < this.C.triggerRange) {
        this.setState('windup', this.C.fuse);
        w.telegraphs.circle(this.x, this.y, this.z, this.C.radius, this.C.fuse, 0xff8020, () => ({ x: this.x, z: this.z }));
        sfx('ignite', 0.5);
      }
    } else if (this.state === 'windup') {
      // 심지가 타는 동안 천천히 따라온다
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed * this.C.fuseSlow, dt, w);
      if (this.stateT <= 0) this.blow(w, true);
    }
  }

  /** 온라인: 심지가 타는 중인지 친구 화면에도 */
  netFlag() { return super.netFlag() | (this.state === 'windup' ? 32 : 0); }
  setNetFlag(n: number) { super.setNetFlag(n); this.state = n & 32 ? 'windup' : 'chase'; }

  /** 쓰러지면 그 자리에서 터진다 (적에게만 피해) */
  onDeath(w: World) { if (!this.blown) this.blow(w, false); }

  private blow(w: World, self: boolean) {
    if (this.blown) return;
    this.blown = true;
    const C = this.C;
    w.particles.burst(this.x, 0.5, this.z, 0xff8a30, 36, 6, 0.2, 0.7, 5);
    w.particles.ring(this.x, 0.1, this.z, 0xffc060, C.radius, 22);
    sfx('explode', 0.8);
    w.shake(0.35);
    if (self) {
      for (const p of w.players) if (p.alive() && Math.hypot(p.x - this.x, p.z - this.z) < C.radius + p.radius) w.damagePlayer(p, C.damage * this.dmgMul, this.x, this.z);
      w.killEnemy(this);
    } else {
      w.ui.floatText('유폭!', this.x, this.y + 1.2, this.z, 'hint');
      w.explode(this.x, this.z, C.radius, C.chainDamage, 'fire', undefined, { kind: 'bomber', knock: 4, quiet: true });
    }
  }

  protected animate() {
    const lit = this.state === 'windup';
    const k = lit ? 1 + Math.abs(Math.sin(this.animT * 18)) * 0.6 : 1;
    this.fuse.scale.setScalar(k);
    this.body.scale.setScalar(lit ? 1 + Math.abs(Math.sin(this.animT * 18)) * 0.08 : 1);
    this.body.position.y = Math.abs(Math.sin(this.animT * 14)) * 0.05;
    if (lit && this.flash <= 0) this.mat.emissive.setRGB(0.5, 0.2, 0).multiplyScalar(Math.abs(Math.sin(this.animT * 18)));
  }
}

/**
 * 고블린 주술사: 거리를 두고 도망 다니며, 주변 동료에게 보호막을 씌운다.
 * 보호막은 일정량 피해를 먼저 받아 낸다 → 주술사를 먼저 노려야 한다.
 */
export class Shaman extends Enemy {
  readonly kind = 'shaman' as const;
  private C = CONFIG.enemies.shaman;
  private staff: THREE.Object3D;
  private gem: THREE.Mesh;
  private castT = 1.5 + Math.random();
  constructor() {
    super(CONFIG.enemies.shaman.hp);
    this.speed = this.C.speed;
    this.color = 0x60e0b0;
    this.height = 1.2;
    this.radius = 0.36;
    const skin = 0x6aa040, robe = 0x4a3a7a, dark = 0x2a2040;
    this.body.add(part([
      [-0.1, 0.18, 0, 0.12, 0.36, 0.12, dark], [0.1, 0.18, 0, 0.12, 0.36, 0.12, dark],
      [0, 0.55, 0, 0.5, 0.5, 0.4, robe],
      [0, 0.32, 0, 0.56, 0.16, 0.46, robe],
      [0, 0.98, 0.02, 0.4, 0.36, 0.36, skin],
      [-0.27, 1.02, 0, 0.16, 0.08, 0.06, skin], [0.27, 1.02, 0, 0.16, 0.08, 0.06, skin], // 귀
      [-0.08, 1.0, 0.2, 0.07, 0.07, 0.02, 0xffe060], [0.08, 1.0, 0.2, 0.07, 0.07, 0.02, 0xffe060],
      [0, 1.24, 0, 0.44, 0.1, 0.4, robe], [0, 1.34, -0.04, 0.24, 0.14, 0.24, robe],
    ], this.mat));
    this.staff = pivotPart(0.32, 0.7, 0.05, [[0, 0.1, 0, 0.06, 0.9, 0.06, 0x7a5a3a]], this.mat);
    this.gem = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), glowMat(0x60f0c0, 2.4));
    this.gem.position.y = 0.6;
    this.staff.add(this.gem);
    this.body.add(this.staff);
  }

  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    this.castT -= dt;
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      const K = this.C.keepDistance;
      if (d < K - 1) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      else if (d > K + 2) this.moveToward(t.x, t.z, this.speed, dt, w);
      if (this.castT <= 0 && this.allies(w).length) { this.setState('windup', this.C.castTime); sfx('magic', 0.4); }
      else if (this.cd <= 0 && d < K + 4 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) {
        this.cd = this.C.cooldown;
        w.projectiles.spawn('orb', this.x, this.z, Math.atan2(t.x - this.x, t.z - this.z), this.C.shotSpeed, 12, this.C.damage * this.dmgMul, 'enemy');
        sfx('spark', 0.4);
      }
    } else if (this.state === 'windup') {
      if (Math.random() < dt * 20) w.particles.burst(this.x, 1.5, this.z, 0x60f0c0, 1, 1, 0.1, 0.4, -1);
      if (this.stateT <= 0) {
        this.castT = this.C.castEvery;
        for (const a of this.allies(w)) {
          a.barrier = Math.round(this.C.barrier * (1 + (w.floor - 1) * CONFIG.scaling.hpPerFloor));
          w.bolt(this.x, 1.5, this.z, a.x, a.y + a.height * 0.6, a.z, 0x60f0c0);
        }
        sfx('heal', 0.5);
        this.setState('recover', 0.4);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }

  /** 보호막을 줄 동료 (가까운 순, 보호막 없는 적) */
  private allies(w: World) {
    return w.enemies
      .filter((e) => e !== this && !e.dead && !e.boss && e.barrier <= 0 && e.room === this.room && this.dist(e) < this.C.castRange)
      .sort((a, b) => this.dist(a) - this.dist(b))
      .slice(0, this.C.castTargets);
  }

  protected animate() {
    this.staff.rotation.x = this.state === 'windup' ? -1.2 : Math.sin(this.animT * 3) * 0.15;
    this.gem.rotation.y = this.animT * 4;
    this.body.position.y = Math.abs(Math.sin(this.animT * 6)) * 0.04;
  }
}
