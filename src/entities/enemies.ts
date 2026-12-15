import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, pivotPart } from '../core/Voxel';
import { Enemy, aimLine } from './Enemy';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

const glowMat = (c: number, k = 2) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/** 슬라임: 통통 튀며 다가와 몸통 박치기 */
export class Slime extends Enemy {
  readonly kind = 'slime' as const;
  private C = CONFIG.enemies.slime;
  constructor() {
    super(CONFIG.enemies.slime.hp);
    this.speed = this.C.speed;
    this.color = 0x5ad04a;
    this.radius = 0.4;
    this.height = 0.8;
    this.body.add(part([
      [0, 0.38, 0, 0.78, 0.7, 0.78, 0x5ad04a],
      [0, 0.38, 0, 0.6, 0.5, 0.6, 0x3a9a30],
      [-0.17, 0.48, 0.4, 0.14, 0.18, 0.04, 0x10200c],
      [0.17, 0.48, 0.4, 0.14, 0.18, 0.04, 0x10200c],
      [0.15, 0.68, 0.2, 0.16, 0.08, 0.16, 0x9af08a],
    ], this.mat));
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed, dt, w);
      if (d < this.C.attackRange + 0.4 && this.cd <= 0) {
        const warn = CONFIG.enemies.slimeWarn;
        this.setState('windup', warn);
        w.telegraphs.sector(this.x, this.y, this.z, this.C.attackRange + 0.6, this.facing, 1.2, warn, 0xff5040, () => ({ x: this.x, z: this.z, angle: this.facing }));
      }
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) { this.setState('attack', 0.18); this.knock(t.x - this.x, t.z - this.z, 9); }
    } else if (this.state === 'attack') {
      if (d < this.C.attackRange + 0.3) { w.damagePlayer(t, this.C.damage * this.dmgMul, this.x, this.z); this.setState('recover', 0.5); }
      else if (this.stateT <= 0) this.setState('recover', 0.5);
    } else if (this.stateT <= 0) { this.cd = this.C.cooldown; this.setState('chase', 0); }
  }
  protected animate() {
    const squash = this.state === 'windup' ? 0.75 : 1 + Math.abs(Math.sin(this.animT * 7)) * 0.12;
    this.body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  }
}

/** 해골 궁수: 거리를 두고 조준선을 보여 준 뒤 쏜다 */
export class Archer extends Enemy {
  readonly kind = 'archer' as const;
  private C = CONFIG.enemies.archer;
  private line = aimLine();
  private armL: THREE.Object3D;
  private strafe = Math.random() < 0.5 ? 1 : -1;
  constructor() {
    super(CONFIG.enemies.archer.hp);
    this.speed = this.C.speed;
    this.color = 0xe8e0c8;
    this.height = 1.4;
    const bone = 0xe8e0c8, dark = 0x2a2420;
    this.body.add(part([
      [-0.1, 0.25, 0, 0.1, 0.5, 0.1, bone], [0.1, 0.25, 0, 0.1, 0.5, 0.1, bone],
      [0, 0.55, 0, 0.36, 0.1, 0.2, bone],
      [0, 0.82, 0, 0.08, 0.48, 0.08, bone],
      [0, 0.75, 0.02, 0.3, 0.06, 0.16, bone], [0, 0.88, 0.02, 0.32, 0.06, 0.16, bone], [0, 1.0, 0.02, 0.34, 0.06, 0.18, bone],
      [0, 1.24, 0, 0.36, 0.34, 0.34, bone],
      [-0.08, 1.24, 0.17, 0.09, 0.09, 0.02, 0xff3030], [0.08, 1.24, 0.17, 0.09, 0.09, 0.02, 0xff3030],
      [0, 1.1, 0.17, 0.2, 0.05, 0.02, dark],
    ], this.mat));
    this.armL = pivotPart(-0.24, 1.0, 0, [[0, -0.2, 0, 0.08, 0.4, 0.08, bone], [0, -0.42, 0.12, 0.05, 0.7, 0.05, 0x6a4a2a]], this.mat);
    this.body.add(this.armL, this.line);
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t);
    this.line.visible = this.state === 'windup';
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      const K = this.C.keepDistance;
      const hg = this.highGround(w, t, K, dt);
      if (hg === 'hold') { /* 높은 곳을 지킨다 */ } else if (hg) this.moveToward(hg.x, hg.z, this.speed, dt, w);
      else if (d > K + 1) this.moveToward(t.x, t.z, this.speed, dt, w);
      else if (d < K - 1.5) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      else if (!this.moveAngle(this.facing + (Math.PI / 2) * this.strafe, this.speed * 0.5, dt, w)) this.strafe *= -1;
      if (this.cd <= 0 && d < K + 4 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) this.setState('windup', 0.75);
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) {
        w.projectiles.spawn('arrow', this.x + this.dirX() * 0.4, this.z + this.dirZ() * 0.4, this.facing, this.C.arrowSpeed, 14, this.C.damage * this.dmgMul, 'enemy');
        sfx('arrow', 0.6);
        this.cd = this.C.cooldown;
        this.setState('recover', 0.35);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  protected animate() { this.armL.rotation.x = this.state === 'windup' ? -1.5 : Math.sin(this.animT * 6) * 0.3; }
}

/** 불꽃 정령: 불 면역. 떠다니며 불덩이 3발을 쏜다 → 얼음 마법사가 상대 */
export class FlameSpirit extends Enemy {
  readonly kind = 'spirit' as const;
  private C = CONFIG.enemies.spirit;
  private flames: THREE.Mesh[] = [];
  private core: THREE.Mesh;
  private strafe = Math.random() < 0.5 ? 1 : -1;
  constructor() {
    super(CONFIG.enemies.spirit.hp);
    this.speed = this.C.speed;
    this.color = 0xff7a20;
    this.immune = 'fire';
    this.floats = true;
    this.height = 1.3;
    this.radius = 0.38;
    // 어두운 숯 몸통 + 빛나는 불꽃 조각
    this.body.add(part([
      [0, 0.75, 0, 0.5, 0.5, 0.5, 0x3a1a10],
      [-0.12, 0.82, 0.26, 0.1, 0.12, 0.02, 0xfff0a0], [0.12, 0.82, 0.26, 0.1, 0.12, 0.02, 0xfff0a0],
    ], this.mat));
    this.core = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.36), glowMat(0xff8a20, 2.2));
    this.core.position.y = 0.75;
    this.core.scale.setScalar(1.15);
    const mats = [glowMat(0xff5a10, 2), glowMat(0xffb030, 2.2), glowMat(0xffe070, 2)];
    for (let i = 0; i < 7; i++) {
      const s = 0.14 + Math.random() * 0.14;
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 1.4, s), mats[i % 3]);
      this.flames.push(m);
      this.body.add(m);
    }
    this.body.add(this.core);
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      const K = this.C.keepDistance;
      const hg = this.highGround(w, t, K, dt);
      if (hg === 'hold') { /* 높은 곳을 지킨다 */ } else if (hg) this.moveToward(hg.x, hg.z, this.speed, dt, w);
      else if (d > K + 1) this.moveToward(t.x, t.z, this.speed, dt, w);
      else if (d < K - 1.5) this.moveToward(t.x, t.z, this.speed, dt, w, true);
      else if (!this.moveAngle(this.facing + (Math.PI / 2) * this.strafe, this.speed * 0.7, dt, w)) this.strafe *= -1;
      if (this.cd <= 0 && d < K + 4 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) { this.setState('windup', 0.6); sfx('magic', 0.4); }
    } else if (this.state === 'windup') {
      this.faceTo(t.x, t.z);
      if (this.stateT <= 0) {
        for (const off of [-0.25, 0, 0.25]) w.projectiles.spawn('flame', this.x, this.z, this.facing + off, this.C.shotSpeed, 12, this.C.damage * this.dmgMul, 'enemy', { element: 'fire' });
        sfx('fireball', 0.4);
        this.cd = this.C.cooldown;
        this.setState('recover', 0.4);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  protected animate() {
    this.body.position.y = 0.15 + Math.sin(this.animT * 3) * 0.1;
    const charge = this.state === 'windup' ? 1.5 : 1;
    this.core.scale.setScalar((1.1 + Math.sin(this.animT * 12) * 0.1) * charge);
    this.flames.forEach((f, i) => {
      const a = this.animT * 2.5 + (i / this.flames.length) * Math.PI * 2;
      const r = 0.32 + Math.sin(this.animT * 5 + i) * 0.06;
      f.position.set(Math.cos(a) * r, 0.75 + ((this.animT * 1.6 + i * 0.37) % 1) * 0.8 - 0.2, Math.sin(a) * r);
      f.rotation.y = a;
    });
  }
}

/** 서리 골렘: 얼음 면역. 느리고 단단하다. 주변 내려찍기 → 불 마법사가 상대 */
export class FrostGolem extends Enemy {
  readonly kind = 'golem' as const;
  private C = CONFIG.enemies.golem;
  private armL: THREE.Object3D;
  private armR: THREE.Object3D;
  constructor() {
    super(CONFIG.enemies.golem.hp);
    this.speed = this.C.speed;
    this.color = 0x9ad8f0;
    this.immune = 'ice';
    this.heavy = true;
    this.radius = 0.55;
    this.height = 1.7;
    const ice = 0x9ad8f0, dark = 0x5a98c0, rock = 0x6a7a8a;
    this.body.add(part([
      [-0.22, 0.3, 0, 0.3, 0.6, 0.34, rock], [0.22, 0.3, 0, 0.3, 0.6, 0.34, rock],
      [0, 0.95, 0, 0.9, 0.7, 0.6, ice],
      [0, 0.95, 0.31, 0.5, 0.4, 0.04, dark],
      [0, 1.45, 0.05, 0.44, 0.36, 0.42, ice],
      [-0.1, 1.48, 0.27, 0.1, 0.08, 0.02, 0x10304a], [0.1, 1.48, 0.27, 0.1, 0.08, 0.02, 0x10304a],
      // 어깨 얼음 결정
      [-0.38, 1.42, -0.05, 0.14, 0.34, 0.14, 0xd8f4ff], [-0.28, 1.36, -0.15, 0.1, 0.24, 0.1, 0xd8f4ff],
      [0.38, 1.42, -0.05, 0.14, 0.34, 0.14, 0xd8f4ff], [0.3, 1.5, 0.08, 0.1, 0.3, 0.1, 0xd8f4ff],
    ], this.mat));
    this.armL = pivotPart(-0.58, 1.18, 0, [[0, -0.35, 0, 0.3, 0.7, 0.32, ice], [0, -0.75, 0.02, 0.36, 0.22, 0.36, dark]], this.mat);
    this.armR = pivotPart(0.58, 1.18, 0, [[0, -0.35, 0, 0.3, 0.7, 0.32, ice], [0, -0.75, 0.02, 0.36, 0.22, 0.36, dark]], this.mat);
    this.body.add(this.armL, this.armR);
  }
  protected think(dt: number, w: World, t: Player) {
    this.stateT -= dt;
    const d = this.dist(t);
    if (this.state === 'chase') {
      this.faceTo(t.x, t.z);
      this.moveToward(t.x, t.z, this.speed, dt, w);
      if (d < this.C.attackRange + 0.4 && this.cd <= 0) {
        this.setState('windup', 0.9);
        w.telegraphs.circle(this.x, 0, this.z, this.C.slamRadius, 0.9, 0x60c0ff, () => ({ x: this.x, z: this.z }));
      }
    } else if (this.state === 'windup') {
      if (this.stateT <= 0) {
        sfx('bossSlam', 0.6);
        w.shake(0.35);
        w.particles.ring(this.x, 0.1, this.z, 0xbff0ff, this.C.slamRadius, 30);
        for (const p of w.players) if (p.alive() && this.dist(p) < this.C.slamRadius + p.radius) w.damagePlayer(p, this.C.damage * this.dmgMul, this.x, this.z);
        for (let cz = Math.round(this.z - 2); cz <= Math.round(this.z + 2); cz++) for (let cx = Math.round(this.x - 2); cx <= Math.round(this.x + 2); cx++) if (Math.hypot(cx - this.x, cz - this.z) <= this.C.slamRadius) w.grid.freeze(cx, cz);
        this.cd = this.C.cooldown;
        this.setState('recover', 0.6);
      }
    } else if (this.stateT <= 0) this.setState('chase', 0);
  }
  protected animate() {
    const up = this.state === 'windup' ? -2.6 : this.state === 'recover' ? -0.2 : Math.sin(this.animT * 4) * 0.25;
    this.armL.rotation.x = up;
    this.armR.rotation.x = this.state === 'windup' || this.state === 'recover' ? up : -up;
    this.body.position.y = this.state === 'chase' ? Math.abs(Math.sin(this.animT * 4)) * 0.05 : 0;
  }
}
