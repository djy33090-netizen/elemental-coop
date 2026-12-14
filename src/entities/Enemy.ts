import { HOLE_LIMIT } from '../dungeon/Grid';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { Actor, canOccupy } from './Actor';
import { voxelMaterial } from '../core/Voxel';
import { Status, updateStatus, type Element } from '../status/Status';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

export type EnemyKind = 'slime' | 'archer' | 'spirit' | 'golem' | 'guardian';

let NEXT_ID = 1;

export abstract class Enemy extends Actor {
  abstract readonly kind: EnemyKind;
  readonly id = NEXT_ID++;
  height = 1;
  heavy = false; // 밀쳐내기 불가
  floats = false; // 구멍/액체 위로도 이동
  boss = false;
  /** 엘리트: 빙결이 짧고 산산조각이 즉사 대신 최대 체력 비율 피해 */
  elite = false;
  immune: Element | null = null; // 이 원소의 피해와 상태이상을 받지 않음
  statusImmune: Element | null = null; // 상태이상만 받지 않음 (보스)
  /** 원소별 받는 피해 배율 (보스) */
  resist: Record<Element, number> = { fire: 1, ice: 1, none: 1 };
  status = new Status();
  stun = 0;
  cd = 0;
  state: 'chase' | 'windup' | 'attack' | 'recover' = 'chase';
  stateT = 0;
  spawnT = 0.6;
  target: Player | null = null;
  dmgMul = 1;
  color = 0xffffff; // 파티클 색
  speed = 2;
  room = -1;
  animT = Math.random() * 10;
  wanderA = Math.random() * 6.28;
  private immuneT = 0;

  constructor(hp: number) {
    super(voxelMaterial());
    this.hp = this.maxHp = hp;
    this.stepUp = CONFIG.world.stepUp;
  }

  setup(x: number, z: number, w: World, room: number) {
    this.x = x; this.z = z; this.room = room;
    this.y = w.grid.solid(Math.round(x), Math.round(z)) ? w.grid.topHeight(Math.round(x), Math.round(z)) : 0;
    const s = 1 + (w.floor - 1) * CONFIG.scaling.hpPerFloor;
    this.hp = this.maxHp = Math.round(this.maxHp * s);
    this.dmgMul = 1 + (w.floor - 1) * CONFIG.scaling.dmgPerFloor;
    this.group.position.set(this.x, this.y, this.z);
    this.group.scale.setScalar(0.01);
  }

  /** 면역 표시는 너무 자주 띄우지 않는다 */
  showImmune(w: World) {
    if (this.immuneT > 0) return false;
    this.immuneT = 0.6;
    w.ui.floatText('면역', this.x, this.y + this.height + 0.4, this.z, this.immune === 'fire' ? 'immune-fire' : 'immune-ice');
    return true;
  }

  onDeath(_w: World) {}

  pickTarget(w: World) {
    let best: Player | null = null;
    for (const p of w.players) {
      if (!p.alive()) continue;
      if (!best || this.dist(p) < this.dist(best)) best = p;
    }
    this.target = best;
  }

  /** 장애물이 있으면 옆으로 돌아서 이동 */
  moveToward(tx: number, tz: number, speed: number, dt: number, w: World, away = false) {
    let a = Math.atan2(tx - this.x, tz - this.z);
    if (away) a += Math.PI;
    return this.moveAngle(a, speed, dt, w);
  }

  moveAngle(a: number, speed: number, dt: number, w: World) {
    const step = speed * this.status.speedMul * dt;
    if (step <= 0) return false;
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) {
      const dx = Math.sin(a + off) * step, dz = Math.cos(a + off) * step;
      const top = this.groundTop(w.grid);
      if (canOccupy(w.grid, this.x + dx, this.z + dz, this.radius, top > HOLE_LIMIT && top < 50 ? top : this.y, this.stepUp, this.floats)) {
        this.x += dx; this.z += dz;
        return true;
      }
    }
    return false;
  }

  update(dt: number, w: World) {
    this.animT += dt;
    this.immuneT -= dt;
    if (this.spawnT > 0) {
      this.spawnT -= dt;
      this.group.scale.setScalar(Math.max(0.01, 1 - this.spawnT / 0.6));
      this.physics(dt, w.grid, false);
      return;
    }
    this.group.scale.setScalar(1);
    updateStatus(this, dt, w);
    if (this.dead) return;
    const s = this.status;
    const slow = s.speedMul;
    this.cd -= dt * Math.max(0.3, slow);
    if (s.frozen > 0) {
      // 얼어 있는 동안 아무것도 못 한다
    } else if (this.stun > 0) {
      this.stun -= dt;
      this.body.rotation.z = Math.sin(this.animT * 30) * 0.08;
    } else if (s.blind > 0) {
      // 수증기 속: 플레이어가 안 보여서 헤맨다
      this.target = null;
      if (Math.random() < dt) this.wanderA += (Math.random() - 0.5) * 3;
      if (!this.moveAngle(this.wanderA, this.speed * 0.5, dt, w)) this.wanderA += 1.5;
      this.facing = this.wanderA;
      if (this.state !== 'chase') this.setState('chase', 0);
    } else {
      this.body.rotation.z = 0;
      if (!this.target || !this.target.alive()) this.pickTarget(w);
      else if (Math.random() < dt * 0.5) this.pickTarget(w);
      if (this.target) this.think(dt * Math.max(0.35, slow), w, this.target);
    }
    // 적끼리 겹치지 않게
    for (const o of w.enemies) {
      if (o === this || o.dead) continue;
      const d = this.dist(o), min = this.radius + o.radius;
      if (d < min && d > 1e-4) {
        const push = (min - d) * 0.5;
        this.move(w.grid, ((this.x - o.x) / d) * push, ((this.z - o.z) / d) * push, this.floats);
      }
    }
    this.physics(dt, w.grid, !this.heavy);
    if (!this.floats && this.overHole(w.grid)) {
      const lava = w.grid.isLiquid(Math.round(this.x), Math.round(this.z));
      w.ui.floatText(lava ? '풍덩!' : '낙하!', this.x, this.y + 1, this.z, 'small');
      w.killEnemy(this, undefined);
      return;
    }
    // 상태이상 색 (번쩍임이 우선)
    if (this.flash <= 0) {
      if (s.burn > 0) this.mat.emissive.setRGB(0.45, 0.15, 0).multiplyScalar(0.6 + Math.sin(this.animT * 18) * 0.25);
      else this.frostTint();
    }
    if (s.frozen <= 0) this.animate(dt * Math.max(0.3, slow));
  }

  setState(s: Enemy['state'], t: number) { this.state = s; this.stateT = t; }

  /** 냉기 게이지만큼 서리가 덮인다 (67 이상이면 몸 전체가 하늘색), 보스 약점은 깜빡임 */
  private frostTint() {
    const s = this.status;
    if (s.weak > 0) { this.mat.emissive.setRGB(0.15, 0.4, 0.6).multiplyScalar(0.7 + Math.sin(this.animT * 10) * 0.3); return; }
    if (s.chill <= 0 || s.frozen > 0) { this.mat.emissive.setRGB(0, 0, 0); return; }
    const k = s.chill / 100;
    if (s.chill >= 67) this.mat.emissive.setRGB(0.22, 0.5, 0.7);
    else this.mat.emissive.setRGB(0.05 * k * 3, 0.15 * k * 3, 0.3 * k * 3);
  }

  /** 온라인 친구 화면: 방장이 보낸 위치·상태로 모습만 움직인다 */
  puppet(dt: number) {
    this.animT += dt;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.facing;
    this.group.scale.setScalar(this.spawnT > 0 ? Math.max(0.01, 1 - this.spawnT / 0.6) : 1);
    const s = this.status;
    if (this.flash > 0) { this.flash -= dt; this.mat.emissive.setRGB(1, 1, 1); }
    else if (s.frozen > 0) this.mat.emissive.setRGB(0.2, 0.45, 0.6);
    else if (s.burn > 0) this.mat.emissive.setRGB(0.45, 0.15, 0).multiplyScalar(0.6 + Math.sin(this.animT * 18) * 0.25);
    else this.frostTint();
    s.updateFrozenVisual(this);
    this.body.rotation.z = this.stun > 0 && s.frozen <= 0 ? Math.sin(this.animT * 30) * 0.08 : 0;
    if (s.frozen <= 0 && this.spawnT <= 0) this.animate(dt);
  }

  protected abstract think(dt: number, w: World, t: Player): void;
  protected animate(_dt: number) {}
}

/** 바라보는 방향의 빨간 조준선 (궁수 예고) */
export function aimLine(color = 0xff3030, len = 9): THREE.Mesh {
  const g = new THREE.PlaneGeometry(0.06, len);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, len / 2 + 0.3);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }));
  m.position.y = 0.9;
  m.visible = false;
  return m;
}
