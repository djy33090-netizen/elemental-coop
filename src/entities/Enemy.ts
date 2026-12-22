import { HOLE_LIMIT } from '../dungeon/Grid';
import { well } from '../progression/Well';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { Actor, canOccupy } from './Actor';
import { voxelMaterial } from '../core/Voxel';
import { Status, updateStatus, statusFx, type Element } from '../status/Status';
import type { World, DamageOpts } from '../core/World';
import type { Player } from '../players/Player';
import { eliteTick, eliteGuard, type Affix } from './Elite';
import { part } from '../core/Voxel';

import type { NativeKind } from '../content/foes';

export type EnemyKind = 'slime' | 'archer' | 'spirit' | 'golem' | 'bomber' | 'shaman' | 'guardian' | 'colossus' | 'magma' | 'warden' | 'orb' | 'king' | 'rubble' | 'pillar'
  | 'warded' | 'twin' | 'linker' | 'boar' | 'summoner' | 'shielder' | 'bat' | 'raccoon' | 'mimic' | NativeKind
  | 'lrod' | 'nest' | 'bmirror' | 'thorn' | 'sandqueen' | 'mirrorlord' | 'shade' | 'principal' | 'chief' | 'vinehunter' | 'frostalpha' | 'magmaturtle';

/** AI 동료가 할 일: (x,z)로 가서(near 안까지), aim이 있으면 그것을 공격 */
export interface AiDuty { x: number; z: number; near?: number; aim?: Enemy | null; why?: string }

let NEXT_ID = 1;

export abstract class Enemy extends Actor {
  abstract readonly kind: EnemyKind;
  readonly id = NEXT_ID++;
  /** ✨ 공명: 최근에 원소를 건 시전자 셋 (미리 만든 칸) */
  marks = [{ el: '', src: '', t: -99 }, { el: '', src: '', t: -99 }, { el: '', src: '', t: -99 }];
  resLock = 0;
  height = 1;
  heavy = false; // 밀쳐내기 불가
  floats = false; // 구멍/액체 위로도 이동
  boss = false;
  /** 부술 수 있는 물건 (잔해·기둥): 경험치·동전·치유 연출 없음 */
  prop = false;
  /** 방을 깨는 데 꼭 잡지 않아도 되는 적 (너구리 상인) */
  optional = false;
  /** 정예 '원소 흡수': 지금 흡수하는 원소 */
  absorbEl: Element = 'fire';
  /** 정예 '유령': 다음 투명해질 때까지 / 투명한 남은 시간 */
  ghostT = 3;
  ghostOn = 0;
  /** 마물 표시 (뿔·검은 무늬)를 붙였는가 */
  private marked = false;
  /** 엘리트: 빙결이 짧고 산산조각이 즉사 대신 최대 체력 비율 피해 */
  elite = false;
  /** 정예 특성 */
  affix: Affix | null = null;
  enragedElite = false;
  /** 정예: 크기·이동 배율 */
  sizeMul = 1;
  speedMul = 1;
  immune: Element | null = null; // 이 원소의 피해와 상태이상을 받지 않음
  statusImmune: Element | null = null; // 상태이상만 받지 않음 (보스)
  /** 원소별 받는 피해 배율 (보스) */
  resist: Record<Element, number> = { fire: 1, ice: 1, lightning: 1, earth: 1, wind: 1, water: 1, none: 1 };
  status = new Status();
  /** 받는 피해 배율 (0이면 무적: 보스가 땅속에 있거나 보호막) */
  dmgTaken = 1;
  /** 보호막 (주술사가 씌움): 피해를 먼저 받아 낸다 */
  barrier = 0;
  private barrierMesh: THREE.Mesh | null = null;
  /** 맞힐 수 없음 (등장 중이거나 땅속) */
  get untargetable() { return this.spawnT > 0 || this.dmgTaken <= 0; }
  stun = 0;
  /** ✋ 맞은 순간 멈춤 남은 시간 */
  stopT = 0;
  cd = 0;
  state: 'chase' | 'windup' | 'attack' | 'recover' = 'chase';
  stateT = 0;
  spawnT = 0.6;
  target: Player | null = null;
  /** 🛡 방어선: 플레이어가 가까이 없으면 이 점(바리케이드)을 향해 행군한다 */
  goal: { x: number; z: number } | null = null;
  dmgMul = 1;
  color = 0xffffff; // 파티클 색
  speed = 2;
  room = -1;
  /** 멀리 있어 업데이트를 건너뛴 시간 (모아서 한 번에) */
  farAcc = 0;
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
    // 📈 레벨을 따라 적도 단단해진다 (레벨이 너무 오르면 보스가 한 방에 녹는다는 말에)
    const lv = Math.max(0, (w.team?.level ?? 1) - 1);
    const s = CONFIG.scaling.hp * (w.hard ? CONFIG.hard.hp : 1) * Math.pow(CONFIG.scaling.hpCurve, w.floor - 1) * Math.pow(CONFIG.scaling.levelHp, lv);
    this.hp = this.maxHp = Math.round(this.maxHp * s * well.m.hp);
    this.dmgMul = CONFIG.scaling.damage * (w.hard ? CONFIG.hard.damage : 1) * (1 + (w.floor - 1) * CONFIG.scaling.dmgPerFloor) * Math.pow(CONFIG.scaling.levelDmg, lv) * well.m.dmg;
    this.speedMul *= well.m.speed;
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

  /** 1인 모드 AI 동료가 맡을 일 (보스 협동 기믹). 없으면 null */
  aiDuty(_me: Player, _lead: Player, _w: World): AiDuty | null { return null; }

  /** 쓰러지기 직전: true를 돌려주면 쓰러지지 않는다 (쌍둥이 망령) */
  beforeDeath(_w: World): boolean { return false; }

  /**
   * 받는 피해 배율 (0이면 막힘). reacted: 이번 공격이 원소 반응·공명을 일으켰는가, fx/fz: 공격이 온 곳.
   * 정예 특성(흡수·유령)도 여기서.
   */
  guard(w: World, el: Element, amount: number, _reacted: boolean, _fx: number, _fz: number, _o?: DamageOpts): number {
    return this.elite ? eliteGuard(this, w, el, amount) : 1;
  }

  /** '마물이 된 주민': 머리에 검은 뿔 둘, 몸에 검은 무늬 (보스·물건 제외) */
  private markCorrupt() {
    this.marked = true;
    if (this.boss || this.prop || this.kind === 'orb' || this.kind === 'guardian') return;
    const h = this.height, r = this.radius, horn = 0x24102e, ink = 0x140a1a;
    this.body.add(part([
      [-r * 0.5, h * 0.96, 0, 0.09, 0.2, 0.09, horn], [r * 0.5, h * 0.96, 0, 0.09, 0.2, 0.09, horn],
      [-r * 0.58, h * 1.08, -0.02, 0.06, 0.1, 0.06, horn], [r * 0.58, h * 1.08, -0.02, 0.06, 0.1, 0.06, horn],
      [-r * 0.35, h * 0.5, r * 0.96, 0.08, 0.22, 0.02, ink], [r * 0.3, h * 0.6, r * 0.96, 0.06, 0.16, 0.02, ink],
    ], this.mat));
  }

  /** 온라인: 친구 화면에 보낼 모양 정보 (보스 상태 등) */
  netFlag(): number { return (this.barrier > 0 ? 16 : 0) | (this.ghostOn > 0 ? 1024 : 0); }
  setNetFlag(n: number) {
    this.barrier = n & 16 ? 1 : 0;
    const g = n & 1024 ? 1 : 0;
    if (g !== (this.ghostOn > 0 ? 1 : 0)) this.ghostLook(g > 0);
    this.ghostOn = g;
  }

  /** 투명해 보이게 (유령 정예·그림자 추적자) */
  ghostLook(on: boolean, opacity = 0.25) {
    this.mat.transparent = on;
    this.mat.opacity = on ? opacity : 1;
    this.mat.depthWrite = !on;
  }

  /** 보호막 거품 (있을 때만 만든다) */
  showBarrier() {
    if (this.barrier <= 0) { if (this.barrierMesh) this.barrierMesh.visible = false; return; }
    if (!this.barrierMesh) {
      this.barrierMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0x60f0c0, transparent: true, opacity: 0.22, depthWrite: false }));
      this.group.add(this.barrierMesh);
    }
    const m = this.barrierMesh;
    m.visible = true;
    m.scale.setScalar(Math.max(this.radius * 1.6, this.height * 0.7));
    m.position.y = this.height * 0.5;
    (m.material as THREE.MeshBasicMaterial).opacity = 0.18 + Math.sin(this.animT * 5) * 0.06;
  }

  pickTarget(w: World) {
    // 도발 중인 캐릭터가 가까이 있으면 그쪽만 노린다
    const tr = CONFIG.warrior.taunt.radius * 1.3;
    const taunter = w.players.find((p) => p.alive() && p.tauntT > 0 && this.dist(p) < tr);
    if (taunter) { this.target = taunter; return; }
    let best: Player | null = null;
    for (const p of w.players) {
      if (!p.alive()) continue;
      if (!best || this.dist(p) < this.dist(best)) best = p;
    }
    this.target = best;
  }

  /** 길찾기 상태: 지나갈 칸 목록 */
  private path: number[] = [];
  private pathI = 0;
  private pathT = 0;
  private pathGoal = -1;
  private vantageT = Math.random();
  private vantage: { x: number; z: number } | null = null;

  /** 곧장 갈 수 있으면 곧장, 아니면 A* 길을 따라 (계단을 돌아 올라온다) */
  moveToward(tx: number, tz: number, speed: number, dt: number, w: World, away = false) {
    let a = Math.atan2(tx - this.x, tz - this.z);
    if (away) return this.moveAngle(a + Math.PI, speed, dt, w);
    const P = w.dungeon?.paths;
    if (!P || P.straight(this.x, this.z, tx, tz, this.stepUp, this.floats)) {
      this.path.length = 0;
      return this.moveAngle(a, speed, dt, w);
    }
    const g = w.grid;
    this.pathT -= dt;
    const goal = g.idx(Math.round(tx), Math.round(tz));
    const gx = this.pathGoal % g.w, gz = Math.floor(this.pathGoal / g.w);
    if (this.pathT <= 0 || this.pathI >= this.path.length || Math.hypot(gx - tx, gz - tz) > 2) {
      const p = P.find(this.x, this.z, tx, tz, this.stepUp, this.floats);
      if (p) { this.path = p; this.pathI = 0; this.pathGoal = goal; this.pathT = CONFIG.path.repath + Math.random() * 0.3; }
    }
    while (this.pathI < this.path.length) {
      const i = this.path[this.pathI];
      const nx = i % g.w, nz = Math.floor(i / g.w);
      if (Math.hypot(nx - this.x, nz - this.z) < 0.45) { this.pathI++; continue; }
      a = Math.atan2(nx - this.x, nz - this.z);
      break;
    }
    return this.moveAngle(a, speed, dt, w);
  }

  /**
   * 원거리 적: 지금보다 높은 곳 중 표적을 쏠 수 있는 자리를 찾는다 (가끔만).
   * 반환: 가야 할 자리 (이미 충분히 높거나 없으면 null)
   */
  highGround(w: World, t: Player, keep: number, dt: number): { x: number; z: number } | 'hold' | null {
    // 이미 표적보다 높은 곳에서 쏠 수 있으면 그 자리를 지킨다 (물러나다 떨어지지 않게)
    const here = w.grid.levelAt(Math.round(this.x), Math.round(this.z)), there = w.grid.levelAt(Math.round(t.x), Math.round(t.z));
    if (here > there && this.dist(t) <= keep + 3 && w.lineOfSight(this.x, this.z, t.x, t.z, 0.8)) return 'hold';
    this.vantageT -= dt;
    if (this.vantageT > 0) return this.vantage && Math.hypot(this.vantage.x - this.x, this.vantage.z - this.z) > 0.6 ? this.vantage : null;
    this.vantageT = CONFIG.path.highGroundEvery;
    this.vantage = null;
    const g = w.grid, R = CONFIG.path.highGroundSearch;
    const cx = Math.round(this.x), cz = Math.round(this.z);
    const mine = g.levelAt(cx, cz);
    let best = -1e9;
    for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) {
      if (!g.inside(x, z) || g.room(x, z) !== this.room || !g.solid(x, z) || g.rail[g.idx(x, z)] || g.stair[g.idx(x, z)]) continue;
      const lv = g.levelAt(x, z);
      if (lv <= mine) continue;
      const dt2 = Math.hypot(t.x - x, t.z - z);
      if (dt2 < keep - 2 || dt2 > keep + 3) continue;
      if (!w.lineOfSight(x, z, t.x, t.z, 0.8)) continue;
      const score = lv * 3 - Math.hypot(x - this.x, z - this.z) * 0.4;
      if (score > best) { best = score; this.vantage = { x, z }; }
    }
    return this.vantage;
  }

  moveAngle(a: number, speed: number, dt: number, w: World) {
    const step = speed * this.status.speedMul * this.speedMul * (this.floats ? 1 : w.dungeon?.hazards.slowAt(this.x, this.z) ?? 1) * dt;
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
    if (!this.marked) this.markCorrupt();
    this.animT += dt;
    this.immuneT -= dt;
    if (this.spawnT > 0) {
      this.spawnT -= dt;
      this.group.scale.setScalar(Math.max(0.01, 1 - this.spawnT / 0.6) * this.sizeMul);
      this.physics(dt, w.grid, false);
      return;
    }
    this.squash();
    if (this.elite) eliteTick(this, w, dt);
    this.showBarrier();
    updateStatus(this, dt, w);
    if (this.dead) return;
    // ✋ 맞은 순간 잠깐 멈춤 (이 적만)
    if (this.stopT > 0) { this.stopT -= dt; this.physics(0, w.grid, false); return; }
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
      const g = this.goal;
      const nearP = g && w.players.some((p) => p.alive() && this.dist(p) < CONFIG.war.line.aggro);
      if (g && !nearP && Math.hypot(g.x - this.x, g.z - this.z) > CONFIG.war.line.stop) {
        // 바리케이드까지 걸어간다 (가는 길에 플레이어를 만나면 싸운다)
        this.facing = Math.atan2(g.x - this.x, g.z - this.z);
        this.moveToward(g.x, g.z, this.speed * Math.max(0.35, slow), dt, w);
        if (this.state !== 'chase') this.setState('chase', 0);
      } else if (g && !nearP) {
        this.facing = Math.atan2(g.x - this.x, g.z - this.z); // 바리케이드에 붙어 부순다
      } else {
      if (!this.target || !this.target.alive()) this.pickTarget(w);
      else if (this.target.tauntT <= 0 && Math.random() < dt * 0.5) this.pickTarget(w);
      if (this.target) this.think(dt * Math.max(0.35, slow), w, this.target);
      }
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

  /** 맞으면 몸이 납작하게 눌렸다가 돌아온다 (번쩍임 시간 동안) */
  private squash() {
    const F = CONFIG.feel, k = Math.max(0, this.flash / F.flashTime), a = F.squash * k * (this.boss ? 0.35 : 1);
    this.group.scale.set(this.sizeMul * (1 + a), this.sizeMul * (1 - a), this.sizeMul * (1 + a));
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
  puppet(dt: number, w?: World) {
    if (!this.marked) this.markCorrupt();
    this.animT += dt;
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.facing;
    if (this.spawnT > 0) this.group.scale.setScalar(Math.max(0.01, 1 - this.spawnT / 0.6) * this.sizeMul);
    else this.squash();
    const s = this.status;
    if (this.flash > 0) { this.flash -= dt; this.mat.emissive.setRGB(1, 1, 1); }
    else if (s.frozen > 0) this.mat.emissive.setRGB(0.2, 0.45, 0.6);
    else if (s.burn > 0) this.mat.emissive.setRGB(0.45, 0.15, 0).multiplyScalar(0.6 + Math.sin(this.animT * 18) * 0.25);
    else this.frostTint();
    s.updateFrozenVisual(this);
    if (w && this.spawnT <= 0) statusFx(this, dt, w);
    this.showBarrier();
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
