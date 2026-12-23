import { emptyArts, type ArtSlot } from '../coop/Artifacts';
import { well } from '../progression/Well';
import { BLOCKED, HOLE_LIMIT } from '../dungeon/Grid';
import * as THREE from 'three';
import type { Face, Expr } from './models';
import { sfx } from '../core/Audio';
import { CONFIG } from '../config';
import { passiveSpeedMul } from '../content/passives';
import { Actor, canOccupy } from '../entities/Actor';
import { voxelMaterial } from '../core/Voxel';
import type { PlayerCommand } from '../core/Input';
import type { World } from '../core/World';
import { slot, type SkillDef, type SkillSlot, type AimShape } from '../skills/Skill';
import type { CharacterDef, CharacterId } from '../content/characters/types';
import type { Element } from '../status/Status';
import { TREES, type TreeFlag } from '../content/skilltree';
import { treeAfterCast } from '../skills/treeFx';
import { turtleTick } from '../skills/turtleSkills';
import { castShape } from '../skills/castShape';
import { hasPath, pathLocked, isFull } from '../content/paths';

export interface PlayerMods {
  damage: number;
  speed: number;
  attackSpeed: number;
  cd: Record<string, number>;
  burnDmg: number;
  freezeTime: number;
  areaMul: number;
  ultTime: number;
  ultCharge: number;
  multiShot: number; // 기본 발사 추가 갈래
  regen: number; // 초당 회복
  /** ⭐ 숙련: 기본 공격 피해 배율 · 모든 스킬 쿨타임 배율 · 스킬 충전 (1이면 두 번씩) */
  basic: number;
  cdAll: number;
  charges: number;
}

export function defaultMods(): PlayerMods {
  return { damage: 1, speed: 1, attackSpeed: 1, cd: {}, burnDmg: 1, freezeTime: 1, areaMul: 1, ultTime: 1, ultCharge: 1, multiShot: 0, regen: 0, basic: 1, cdAll: 1, charges: 0 };
}

const S2 = Math.SQRT1_2;

export type PlayerKind = CharacterId;

/** 플레이어 캐릭터. 이름·능력치·스킬은 content/characters의 데이터(def)에서 온다 */
/** 🌱 진화하면 오래 가는 궁극기 (강화판이 따로 없는 B 궁극기) */
const EVO_LONG = new Set(['phoenix', 'fort', 'fence', 'fortress', 'roar', 'song']);

/** 조준·발동 번호에서 궁극기 (1·2·3은 스킬 칸) */
export const ULT_K = 4;

export abstract class Player extends Actor {
  readonly kind: PlayerKind;
  readonly displayName: string;
  readonly element: Element;
  /** 궁극기 (길 캐릭터는 5레벨에 고른 것으로 바뀐다) */
  ultDef: SkillDef;
  /** 스킬 칸·궁극기가 바뀔 때마다 +1 (HUD가 다시 그린다) */
  loadoutVer = 0;
  /** 무적 남은 시간 (불사조의 날개) — 깜빡이지 않는다 */
  invulnT = 0;
  readonly ultPerDamage: number;
  readonly color: number;
  slots: SkillSlot[] = []; // [기본 발사, 스킬1, 스킬2]
  mods = defaultMods();
  /** 받는 피해 배율 (전사 갑옷) */
  armor = 1;
  ult = 0;
  /** 🙌 하이파이브 힘 남은 시간 / 💎 입은 꾸미기 */
  hfT = 0;
  skin = '';
  downed = false;
  lastSafe = { x: 0, z: 0 };
  dodgeCd = 0;
  dodgeT = 0;
  dodgeX = 0; dodgeZ = 0;
  iframes = 0;
  /** 🎒 아티팩트 두 칸 (id·레벨·쿨타임) */
  arts: ArtSlot[] = emptyArts();
  lock = 0;
  /** 덩굴·서리에 걸려 느려진 시간 (중간보스) */
  snareT = 0;
  animT = 0;
  swing = 0;
  moving = false;
  cmd: PlayerCommand | null = null;
  /** 🎯 꾹 눌러 조준 중: k = 1·2(스킬 칸) / 3(궁극기), t = 누른 시간, x·z = 조준 표시, free = 조준 장치 없이 이동 입력으로 옮기는 중 */
  aimHold: { k: number; t: number; x: number; z: number; free: boolean } | null = null;
  /** 지금 쓰는 스킬이 꾹 눌러 정한 자리에 쓰는 것인가 (스킬 코드가 거리 등을 맞출 때) */
  castAimed = false;
  private reticle: THREE.Group | null = null;
  baseSpeed: number;
  /** 조준 방향 (sin,cos 규약)과 조준점 */
  aimAngle = 0;
  aimPoint = { x: 0, z: 0 };
  aimed = false; // 이번 프레임에 명시적으로 조준했는가
  /** 다른 스킬이 덮어쓰는 특수 이동 (불길 대시 등) */
  dashT = 0; dashVX = 0; dashVZ = 0;
  onDashStep: ((w: World) => void) | null = null;
  // 모델 파츠
  legL!: THREE.Object3D; legR!: THREE.Object3D; armL!: THREE.Object3D; armR!: THREE.Object3D;
  orb!: THREE.Object3D;
  /** 몸 주변을 도는 원소 빛 알갱이 (없으면 null) */
  fx: THREE.Object3D | null = null;
  /** 발밑 원소 고리: 성장 단계마다 두꺼워진다 */
  footRing: THREE.Mesh | null = null;
  evoStage = 0;
  /** 🤝 협동 장치: 바통 터치 궁극기 남은 시간 · 등 맞대기 이어진 시간 · 던져져 날아가는 중 · 던지기 쿨다운 */
  batonT = 0;
  /** 🎨 변형 캐릭터 (기본 패시브 대신 변형 패시브) */
  variant = false;
  /** 🍃 축복 '서두르는 별': 회피를 못 한다 */
  noDodge = false;
  backT = 0;
  tossT = 0;
  tossDur = 0;
  tossFrom = { x: 0, y: 0, z: 0 };
  tossTo = { x: 0, z: 0 };
  tossCd = 0;
  /** 🙂 얼굴 (표정) */
  face: Face | null = null;
  expr: Expr = 'normal';
  exprT = 0;
  /** 표정 짓기: 더 중요한 표정(쓰러짐 > 궁극기 > 맞음 > 기쁨)이 떠 있으면 덮어쓰지 않는다 */
  feel(e: Expr, t: number) {
    const rank = (x: Expr) => (x === 'ult' ? 3 : x === 'hurt' ? 2 : x === 'happy' ? 1 : 0);
    if (this.exprT > 0 && rank(this.expr) > rank(e)) return;
    this.expr = e; this.exprT = t;
  }
  aimMarker: THREE.Mesh;
  /** 차징 지팡이: 모은 정도 0..1, 가득 찬 뒤 지난 시간 */
  /** 들고 있는 지팡이 id ('' = 지팡이 없음) */
  staffId = '';
  staffCharge = 0;
  /** 냉기 줄기: 자원(0..max)·과열 남은 시간·피해 간격 */
  frost = { v: CONFIG.ice.stream.resource, over: 0, tick: 0, on: false };
  /** 냉기 줄기 원뿔 (처음 쓸 때 만든다) */
  streamFx: THREE.Mesh | null = null;
  staffFull = 0;
  /** 유물: 회피 후 다음 기본 공격 강화 대기 */
  empower = false;
  /** 🌳 스킬트리에서 배운 것 (레벨은 팀이 함께: World.team) */
  tree = new Set<TreeFlag>();
  /** 두 번 쓰기: 칸마다 덤 한 번이 준비됐는가, 다시 채워질 때까지 남은 시간 */
  extraReady = [true, true, true, true];
  extraT = [0, 0, 0, 0];
  /** 같은 스킬 한 번 더 (미리 만들어 둔 칸을 돌려 쓴다) */
  echoes = [{ t: 0, i: 0, da: 0 }, { t: 0, i: 0, da: 0 }, { t: 0, i: 0, da: 0 }];
  echoing = false;
  /** 스킬을 쓰기 직전 위치 (점멸 자리 덫 등) */
  castX = 0; castZ = 0;
  /** 🌿 계속 뿜는 공격이 기믹에 닿는 간격 */
  private gmT = 0;
  /** 🛤️ 길 효과로 잠깐 바뀌는 배율 (매 프레임 pathFx가 다시 계산): 재사용 대기 · 이동 속도 · 주는 피해 */
  pathCd = 1; pathSpd = 1; pathDmg = 1;

  constructor(readonly index: number, readonly def: CharacterDef) {
    super(voxelMaterial());
    const st = def.stats;
    this.kind = def.id;
    this.displayName = def.name;
    this.element = def.element;
    this.ultDef = def.ult;
    this.ultPerDamage = st.ultPerDamage;
    this.hp = this.maxHp = st.hp;
    this.baseSpeed = st.speed;
    this.color = st.color;
    this.armor = st.armor ?? 1;
    this.slots = def.skills.map(slot);
    const color = st.color;
    this.radius = 0.3;
    // 발밑 조준 표시 (화살표)
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 1.3, -0.22, 0, 0.9, 0.22, 0, 0.9], 3));
    this.aimMarker = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }));
    this.aimMarker.position.y = 0.05;
  }

  cooldownOf(i: number) {
    const s = this.slots[i];
    let c = s.def.cooldown * (this.mods.cd[s.def.id] ?? 1) * well.m.cd;
    if (i === 0) c /= this.mods.attackSpeed; else c *= this.mods.cdAll;
    return c * this.pathCd;
  }

  alive() { return !this.downed && !this.dead && !this.riding; }
  /** 궁극기 지속·길이 배율 (빙냥·찌릿 10b, 곰돌 10a는 2배) */
  get ultLen() {
    const k = this.kind, long = (this.has('L10b') && (k === 'ice' || k === 'nova')) || (this.has('L10a') && k === 'warrior');
    const evo = this.ultEvo && EVO_LONG.has(this.ultDef?.id) ? CONFIG.growth.evoLen : 1; // 🌱 B 궁극기 진화: 더 오래
    return this.mods.ultTime * (long ? CONFIG.paths.ultLong : 1) * evo;
  }
  ultReady() { return this.ult >= CONFIG.ult.max && this.has('ult'); }
  /** 🛤️ 완전 각성 (길 완주 + 10레벨도 같은 길) */
  get fullA() { return hasPath(this.kind) && isFull(this, 'a'); }
  get fullB() { return hasPath(this.kind) && isFull(this, 'b'); }
  /** 스킬트리에서 이것을 배웠는가 */
  has(f: TreeFlag) { return this.tree.has(f) || (f === 'ult+' && this.ultEvo); }
  /** 🌱 Lv10 궁극기 진화 (팀 레벨로 저절로) */
  ultEvo = false;
  /** 스킬 칸 번호 (1·2)가 트리의 스킬1·스킬2 중 무엇인가 */
  treeSlot(which: 's1' | 's2') { return TREES[this.kind].s1 === 1 ? (which === 's1' ? 1 : 2) : which === 's1' ? 2 : 1; }
  /** 아직 배우지 않아 못 쓰는 칸인가 (스킬2는 2레벨에) */
  locked(i: number) {
    if (hasPath(this.kind)) return pathLocked(this, i);
    if (i === 3) return !this.tree.has('L3a' as TreeFlag) && !this.tree.has('L3b' as TreeFlag) && !this.tree.has('up1' as TreeFlag);
    return i > 0 && i === this.treeSlot('s2') && !this.has('skill2');
  }
  /** 잠긴 칸을 배우는 레벨 */
  lockLv(i: number) { return i === 3 ? CONFIG.skill3.unlockLv : hasPath(this.kind) && i === this.treeSlot('s1') ? 1 : 2; }
  lockHint = 0;
  /** ⭐ 숙련 평타 강화: 기본 공격을 쓰는 동안만 피해 배율을 올린다 */
  private basicBoost<T>(f: () => T): T {
    const d = this.mods.damage;
    if (this.mods.basic === 1) return f();
    this.mods.damage = d * this.mods.basic;
    try { return f(); } finally { this.mods.damage = d; }
  }
  /** 스킬트리: 덤 한 번 다시 채우기 + 예약한 한 번 더 쓰기 */
  private tickTree(dt: number, w: World) {
    this.lockHint = Math.max(0, this.lockHint - dt);
    this.invulnT = Math.max(0, this.invulnT - dt);
    for (let i = 0; i < 4; i++) if (!this.extraReady[i] && (this.extraT[i] -= dt) <= 0) this.extraReady[i] = true;
    for (const e of this.echoes) {
      if (e.t <= 0 || (e.t -= dt) > 0) continue;
      e.t = 0;
      if (!this.alive() || !this.slots[e.i]) continue;
      const a = this.aimAngle, px = this.aimPoint.x, pz = this.aimPoint.z;
      this.aimAngle += e.da;
      // 바닥을 노리는 스킬(낙뢰)은 조금 옆을 친다
      this.aimPoint.x += Math.sin(this.aimAngle + Math.PI / 2) * e.da * 8; this.aimPoint.z += Math.cos(this.aimAngle + Math.PI / 2) * e.da * 8;
      this.echoing = true;
      try { this.slots[e.i].def.execute(this, w); } finally { this.echoing = false; }
      this.aimAngle = a; this.aimPoint.x = px; this.aimPoint.z = pz;
    }
  }
  /** 한 번 더 쓰기 예약 (delay초 뒤 같은 칸을 조준 각도 da만큼 틀어서) */
  queueEcho(i: number, delay: number, da: number) {
    const e = this.echoes.find((q) => q.t <= 0);
    if (e) { e.t = delay; e.i = i; e.da = da; }
  }

  /** 궁극기를 쓴 뒤 남은 '피해로 충전 안 됨' 시간 */
  ultLockT = 0;
  /** 친구 폰: 이번 프레임에 손을 뗀(쓴) 칸 — 시전 연출을 먼저 보여 주는 데 쓴다 */
  previewCast = 0;
  /** ✋ 입력 저장 (스킬 칸·남은 시간 / 회피 남은 시간) */
  private skillBuf = { i: 0, t: 0 };
  private dodgeBuf = 0;
  /** 저스트 회피 판정 남은 시간 (회피를 시작하면 켜진다), 이번 회피에 이미 터졌는지 */
  justT = 0;
  justUsed = false;
  /** 마지막으로 때린 적 (짝의 빠른 시전 보정에 쓴다) */
  hitTarget: import('../entities/Enemy').Enemy | null = null;
  addUlt(n: number, w: World) {
    if (!this.alive()) return;
    this.ult = Math.min(CONFIG.ult.max, this.ult + n * this.mods.ultCharge);
    // 💥 준비 알림은 이름표 옆 불꽃 + '딩' (Hud, 각자 화면에서)
  }

  setPosition(x: number, z: number, w: World) {
    this.x = x; this.z = z;
    this.y = w.grid.solid(Math.round(x), Math.round(z)) ? w.grid.topHeight(Math.round(x), Math.round(z)) : 0;
    this.lastSafe = { x, z };
    this.falling = 0;
    this.kbx = this.kbz = 0;
    this.group.position.set(x, this.y, z);
  }

  /** 입력 → 조준 방향. 마우스 > 오른스틱 > 자동 조준(가까운 적) > 바라보는 방향 */
  private resolveAim(cmd: PlayerCommand, w: World) {
    this.aimed = false;
    if (cmd.aimWorld) {
      const dx = cmd.aimWorld.x - this.x, dz = cmd.aimWorld.z - this.z;
      if (Math.hypot(dx, dz) > 0.2) this.aimAngle = Math.atan2(dx, dz);
      this.aimPoint = { x: cmd.aimWorld.x, z: cmd.aimWorld.z };
      this.aimed = true;
      return;
    }
    if (Math.hypot(cmd.aimX, cmd.aimY) > 0.3) {
      const wx = (cmd.aimX - cmd.aimY) * S2, wz = (-cmd.aimX - cmd.aimY) * S2;
      this.aimAngle = Math.atan2(wx, wz);
      // 🎯 스틱 보정: 대충 적 쪽으로 밀면 그 적을 향해 쏜다
      const t = this.stickAssist(w, this.aimAngle);
      const reach = 3 + Math.min(1, Math.hypot(cmd.aimX, cmd.aimY)) * 5;
      if (t) this.aimAngle = Math.atan2(t.x - this.x, t.z - this.z);
      this.aimPoint = t ? { x: t.x, z: t.z } : { x: this.x + Math.sin(this.aimAngle) * reach, z: this.z + Math.cos(this.aimAngle) * reach };
      this.aimed = true;
      return;
    }
    // 조준 입력이 없으면: 앞쪽의 가까운 적을 자동 조준
    let t: { x: number; z: number } | null = this.assist(w, this.facing, 0.8);
    // ✋ 빠른 시전 보정: 앞에 없으면 짝이 때리던 적, 그다음 가까운 적
    if (!t) t = this.quickTarget(w);
    if (t) {
      this.aimAngle = Math.atan2(t.x - this.x, t.z - this.z);
      this.aimPoint = { x: t.x, z: t.z };
    } else {
      this.aimAngle = this.facing;
      this.aimPoint = { x: this.x + Math.sin(this.facing) * 5, z: this.z + Math.cos(this.facing) * 5 };
    }
  }

  private quickTarget(w: World): { x: number; z: number } | null {
    const R = CONFIG.feel.assistRange, mate = w.players.find((q) => q !== this);
    const m = mate?.hitTarget;
    if (m && !m.dead && Math.hypot(m.x - this.x, m.z - this.z) <= R) return m;
    let best: { x: number; z: number } | null = null, bd = R;
    for (const e of w.enemies) {
      if (e.dead || e.untargetable || e.spawnT > 0 || e.prop) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  /**
   * 🎯 꾹 눌러 조준: 스킬·궁극기 버튼을 누르면 바로 쓰지 않고 기다린다.
   * 짧게 눌렀다 떼면(톡) 지금처럼 바로, CONFIG.aim.hold초 넘게 누르면 조준 표시가 뜨고 손을 떼는 곳에 쓴다.
   * 누르고 있는지 알려 주지 않는 조작(AI 동료·예전 입력)은 누르는 즉시 쓴다.
   * 돌려주는 값: 이번 프레임에 쓸 칸 (1·2·3 스킬, 4 궁극기, 0 없음).
   * mode 'wait': 대시·회피 중 — 떼도 끝날 때까지 기다렸다 쓴다 / 'preview': 쓰지 않고 표시만 (온라인 친구 폰)
   */
  updateAimHold(cmd: PlayerCommand, dt: number, w: World, mode: 'cast' | 'wait' | 'preview' = 'cast'): number {
    const preview = mode === 'preview';
    const A = CONFIG.aim;
    const press = [false, cmd.skill1, cmd.skill2, !!cmd.skill3, cmd.ult], held = [false, !!cmd.hold1, !!cmd.hold2, !!cmd.hold3, !!cmd.holdU];
    let cast = 0;
    const h = this.aimHold;
    if (h) {
      if (held[h.k] && this.alive()) {
        h.t += dt;
        if (cmd.aimWorld) { h.x = cmd.aimWorld.x; h.z = cmd.aimWorld.z; h.free = false; }
        else if (Math.hypot(cmd.aimX, cmd.aimY) > A.touchDead) {
          const ax = (cmd.aimX - cmd.aimY) * S2, az = (-cmd.aimX - cmd.aimY) * S2, m = Math.min(1, Math.hypot(cmd.aimX, cmd.aimY));
          const a = Math.atan2(ax, az);
          h.x = this.x + Math.sin(a) * m * A.range; h.z = this.z + Math.cos(a) * m * A.range; h.free = false;
        } else if (Math.hypot(cmd.moveX, cmd.moveY) > 0.1 && h.t >= A.hold) {
          h.free = true;
          h.x += (cmd.moveX - cmd.moveY) * S2 * A.moveSpeed * dt; h.z += (-cmd.moveX - cmd.moveY) * S2 * A.moveSpeed * dt;
        }
        const d = Math.hypot(h.x - this.x, h.z - this.z), R = this.aimShape(h.k).range || A.range;
        if (d > R) { h.x = this.x + ((h.x - this.x) / d) * R; h.z = this.z + ((h.z - this.z) / d) * R; }
      } else if (mode === 'wait') {
        this.showReticle(w);
        return 0;
      } else {
        cast = h.k;
        this.castAimed = h.t >= A.hold && this.alive();
        if (this.castAimed) { this.aimPoint = { x: h.x, z: h.z }; }
        this.aimHold = null;
      }
    }
    for (let k = 1; k <= ULT_K; k++) {
      if (mode === 'wait' || !press[k] || cast === k || this.aimHold) continue;
      if (held[k]) {
        const d = Math.hypot(this.aimPoint.x - this.x, this.aimPoint.z - this.z), m = d > A.range ? A.range / d : 1;
        this.aimHold = { k, t: 0, x: this.x + (this.aimPoint.x - this.x) * m, z: this.z + (this.aimPoint.z - this.z) * m, free: false };
      } else if (!cast) cast = k;
    }
    this.showReticle(w);
    if (preview) { this.castAimed = false; this.previewCast = cast; return 0; }
    return cast;
  }

  /** 꾹 눌러 정한 자리로 조준을 돌리고, 이동 방향을 쓰는 스킬(대시·점멸·돌진)도 그쪽으로 가게 한다 */
  private beginAimedCast(cmd: PlayerCommand): PlayerCommand | null {
    if (!this.castAimed) return null;
    const dx = this.aimPoint.x - this.x, dz = this.aimPoint.z - this.z;
    if (Math.hypot(dx, dz) > 0.2) this.aimAngle = this.facing = Math.atan2(dx, dz);
    this.cmd = { ...cmd, moveX: 0, moveY: 0, aimWorld: { x: this.aimPoint.x, z: this.aimPoint.z } };
    return cmd;
  }
  private endAimedCast(cmd: PlayerCommand | null) {
    if (cmd) this.cmd = cmd;
    this.castAimed = false;
  }
  /** 조준 표시 거리 (스킬이 정한 곳까지 가는 대시·점멸용) */
  aimDistance() { return Math.hypot(this.aimPoint.x - this.x, this.aimPoint.z - this.z); }

  /** 지금 꾹 누르고 있는 칸의 조준 모양 (스킬마다 다르다) */
  aimShape(k: number): AimShape {
    const d = k === ULT_K ? this.ultDef : this.slots[k]?.def;
    return d?.aim ?? { kind: 'circle', range: CONFIG.aim.range, radius: CONFIG.aim.ring };
  }

  /**
   * 🎯 조준 표시 (처음 쓸 때 한 번 만들고 돌려 쓴다). 스킬 모양대로:
   * 원(떨어질 자리) · 줄(날아가는 길) · 화살표(이동) · 부채꼴 · 벽 · 내 주변 원 · 동료 표시 + 닿는 거리 원
   */
  private showReticle(w: World) {
    const h = this.aimHold, on = !!h && h.t >= CONFIG.aim.hold && this.alive();
    if (!on && !this.reticle) return;
    if (!this.reticle) {
      const col = new THREE.Color(this.color).multiplyScalar(1.6);
      const mat = (o: number) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: o, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
      const flat = (g: THREE.BufferGeometry, o: number, name: string) => { const m = new THREE.Mesh(g.rotateX(-Math.PI / 2), mat(o)); m.name = name; m.renderOrder = 5; return m; };
      const g = new THREE.Group();
      g.add(
        flat(new THREE.RingGeometry(0.9, 1, 48), 0.95, 'ring'), // 0 원 테두리 (반지름 1 → scale)
        flat(new THREE.CircleGeometry(1, 40), 0.16, 'fill'), // 1 원 안쪽
        flat(new THREE.CircleGeometry(0.16, 12), 0.95, 'dot'), // 2 가운데 점
        flat(new THREE.RingGeometry(0.985, 1, 96), 0.3, 'range'), // 3 닿는 거리 원
        flat(new THREE.PlaneGeometry(1, 1).translate(0, -0.5, 0), 0.28, 'lane'), // 4 줄·화살표·벽 (길이 1 → scale)
        flat(new THREE.CircleGeometry(1, 28, 0, 1), 0.25, 'cone'), // 5 부채꼴 (각도마다 다시 만든다)
        Object.assign(new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.7, 3).rotateX(Math.PI / 2), mat(0.9)), { name: 'tip', renderOrder: 5 }), // 6 화살촉
      );
      g.renderOrder = 5;
      this.reticle = g;
    }
    const r = this.reticle;
    if (r.parent !== w.scene) w.scene.add(r);
    r.visible = on;
    if (!on || !h) return;
    const S = this.aimShape(h.k);
    const [ring, fill, dot, range, lane, cone, tip] = r.children as THREE.Mesh[];
    for (const c of r.children) c.visible = false;
    const lv = (x: number, z: number) => (w.grid ? w.grid.levelAt(Math.round(x), Math.round(z)) : 0) + 0.08;
    const py = this.y + 0.07, pulse = 0.94 + Math.sin(h.t * 10) * 0.06;
    const ang = Math.atan2(h.x - this.x, h.z - this.z), dist = Math.hypot(h.x - this.x, h.z - this.z);
    const circle = (x: number, z: number, rad: number) => {
      ring.visible = fill.visible = dot.visible = true;
      const y = lv(x, z);
      ring.position.set(x, y, z); fill.position.set(x, y - 0.01, z); dot.position.set(x, y, z);
      ring.scale.setScalar(rad * pulse); fill.scale.setScalar(rad);
    };
    const laneTo = (len: number, width: number) => {
      lane.visible = true;
      lane.position.set(this.x, py, this.z);
      lane.rotation.set(0, ang, 0);
      lane.scale.set(width, 1, Math.max(0.01, len));
    };
    if (S.range > 0) { range.visible = true; range.position.set(this.x, py, this.z); range.scale.setScalar(S.range); }
    switch (S.kind) {
      case 'circle': circle(h.x, h.z, S.radius ?? 1); break;
      case 'shot': laneTo(dist, 0.35); circle(h.x, h.z, S.radius ?? 1); break;
      case 'line': laneTo(S.range, S.width ?? 1); dot.visible = true; dot.position.set(h.x, lv(h.x, h.z), h.z); break;
      case 'dash': {
        laneTo(dist, 0.55);
        tip.visible = true; tip.position.set(h.x, lv(h.x, h.z) + 0.02, h.z); tip.rotation.set(0, ang, 0);
        if (S.radius) circle(h.x, h.z, S.radius);
        break;
      }
      case 'cone': {
        const arc = S.arc ?? 0.6;
        if (cone.userData.arc !== arc) { cone.geometry.dispose(); cone.geometry = new THREE.CircleGeometry(1, 28, -Math.PI / 2 - arc, arc * 2).rotateX(-Math.PI / 2); cone.userData.arc = arc; }
        cone.visible = true; cone.position.set(this.x, py, this.z); cone.rotation.set(0, ang, 0); cone.scale.setScalar(S.range);
        range.visible = false;
        break;
      }
      case 'wall': {
        lane.visible = dot.visible = true;
        const y = lv(h.x, h.z), wd = S.width ?? 3;
        lane.rotation.set(0, ang + Math.PI / 2, 0);
        lane.position.set(h.x - Math.cos(ang) * wd / 2, y, h.z + Math.sin(ang) * wd / 2);
        lane.scale.set(0.7, 1, wd);
        dot.position.set(h.x, y, h.z);
        break;
      }
      case 'self': circle(this.x, this.z, S.radius ?? 1); break;
      case 'ally': {
        let best: Player = this, bd = 1e9;
        for (const o of w.players) { if (!o.alive() || this.dist(o) > S.range) continue; const d = Math.hypot(o.x - h.x, o.z - h.z); if (d < bd) { bd = d; best = o; } }
        circle(best.x, best.z, 1.1);
        dot.position.set(h.x, lv(h.x, h.z), h.z);
        break;
      }
    }
  }

  /** 방향 cone 안의 가장 가까운 적 (보이는 적만) */
  /** 조준 스틱 보정 대상: 스틱 방향과 각도가 가까운 적 우선 (거리는 조금만 따진다) */
  private stickAssist(w: World, angle: number) {
    const A = CONFIG.feel.stickAssist;
    let best = null as null | { x: number; z: number }, bs = Infinity;
    for (const e of w.enemies) {
      if (e.dead || e.untargetable || e.prop || e.spawnT > 0) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d > A.range || d < 0.01) continue;
      let da = Math.atan2(dx, dz) - angle;
      da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
      if (da > A.cone) continue;
      const s = da / A.cone + (d / A.range) * A.distWeight;
      if (s >= bs || !w.lineOfSight(this.x, this.z, e.x, e.z, 0.8)) continue;
      bs = s; best = e;
    }
    return best;
  }

  assist(w: World, angle: number, cone: number) {
    let best = null as null | { x: number; z: number; d: number };
    for (const e of w.enemies) {
      if (e.dead || e.untargetable) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz);
      if (d > 12) continue;
      let da = Math.atan2(dx, dz) - angle;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > cone) continue;
      if (!w.lineOfSight(this.x, this.z, e.x, e.z, 0.8)) continue;
      if (!best || d < best.d) best = { x: e.x, z: e.z, d };
    }
    return best;
  }

  update(dt: number, w: World, cmd: PlayerCommand) {
    this.cmd = cmd;
    this.frost.on = false;
    if (this.streamFx) this.streamFx.visible = false;
    this.animT += dt;
    for (const s of this.slots) s.cd = Math.max(0, s.cd - dt);
    for (const a of this.arts) a.cd = Math.max(0, a.cd - dt);
    this.tickTree(dt, w);
    this.dodgeCd = Math.max(0, this.dodgeCd - dt);
    this.iframes = Math.max(0, this.iframes - dt);
    this.lock = Math.max(0, this.lock - dt);
    this.snareT = Math.max(0, this.snareT - dt);
    this.swing = Math.max(0, this.swing - dt * 5);

    this.tossCd = Math.max(0, this.tossCd - dt);
    // 🤝 합체체에 탄 사람: 몸을 따라다니며 막기·궁극기만 (Merge가 처리)
    if (this.riding) { this.aimMarker.visible = false; w.merge.riderAct(cmd, w); return; }
    if (this.stunT > 0 && !this.downed) {
      this.stunT -= dt;
      this.physics(dt, w.grid, false);
      this.aimMarker.visible = false;
      this.pose(dt);
      return;
    }
    if (this.tossT > 0) { this.aimMarker.visible = false; return; } // 🤝 던져져 날아가는 중 (CoopMech가 움직인다)
    if (this.downed) {
      this.physics(dt, w.grid, false);
      this.aimMarker.visible = false;
      this.pose(dt);
      return;
    }
    this.addUlt(CONFIG.ult.passive * dt, w);
    if (this.ultLockT > 0) this.ultLockT -= dt;
    if (this.mods.regen) this.hp = Math.min(this.maxHp, this.hp + this.mods.regen * dt);
    if (this.kind === 'turtle') turtleTick(this, w, dt); // 🐢 느긋한 곁
    if (this.falling > 0) {
      this.falling -= dt;
      this.y -= dt * 9;
      this.group.position.y = this.y;
      if (this.falling <= 0) this.respawnFromFall(w);
      return;
    }

    // ✋ 입력 저장: 회피를 눌렀으면 잠깐 기억 (회피·대시가 끝나는 순간 바로)
    if (cmd.dodge && this.noDodge && !this.lockHint) { this.lockHint = 1; w.ui.floatText('🌟 서두르는 별: 이번 판은 회피 없음', this.x, this.y + 1.8, this.z, 'fail'); }
    if (cmd.dodge && !this.noDodge) this.dodgeBuf = CONFIG.feel.buffer; else if (this.dodgeBuf > 0) this.dodgeBuf -= dt;
    if (this.skillBuf.t > 0) this.skillBuf.t -= dt;
    if (this.justT > 0) this.justT -= dt;
    // 화면 기준 입력 → 월드 방향 (카메라 yaw 45°). 조준 장치 없이 조준 표시를 옮기는 중이면 제자리
    const still = this.aimHold?.free && this.aimHold.t >= CONFIG.aim.hold ? 0 : 1;
    const wx = (cmd.moveX - cmd.moveY) * S2 * still;
    const wz = (-cmd.moveX - cmd.moveY) * S2 * still;
    const mag = Math.hypot(wx, wz);
    this.moving = false;

    if (this.dashT > 0) {
      this.dashT -= dt;
      const cr = this.crossRule('dash');
      this.move(w.grid, this.dashVX * dt, this.dashVZ * dt, !!cr);
      this.onDashStep?.(w);
      if (cr) this.crossStep(w, cr.tiles, Math.hypot(this.dashVX, this.dashVZ), 'dash', dt);
      if (this.dashT <= 0) this.onDashStep = null;
      this.moving = true;
    } else if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      const sp = CONFIG.dodge.distance / CONFIG.dodge.duration;
      const cr = this.crossRule('dodge');
      this.move(w.grid, this.dodgeX * sp * dt, this.dodgeZ * sp * dt, !!cr);
      if (cr) this.crossStep(w, cr.tiles, sp, 'dodge', dt);
    } else {
      if (mag > 0.1) {
        const slow = (this.lock > 0 ? 0.4 : cmd.fire ? 0.8 : 1) * (w.dungeon?.hazards.slowAt(this.x, this.z) ?? 1) * (this.snareT > 0 ? CONFIG.mid.snareSlow : 1);
        const sp = this.baseSpeed * this.mods.speed * slow * passiveSpeedMul(this, w) * this.pathSpd * dt;
        this.move(w.grid, wx * sp, wz * sp);
        this.facing = Math.atan2(wx, wz);
        this.moving = true;
      }
      if (this.dodgeBuf > 0 && this.dodgeCd <= 0) {
        this.dodgeBuf = 0;
        this.justT = CONFIG.feel.justWindow; this.justUsed = false;
        const dx = mag > 0.1 ? wx / mag : this.dirX();
        const dz = mag > 0.1 ? wz / mag : this.dirZ();
        this.dodgeX = dx; this.dodgeZ = dz;
        this.facing = Math.atan2(dx, dz);
        this.dodgeT = CONFIG.dodge.duration;
        this.dodgeCd = CONFIG.dodge.cooldown;
        this.iframes = CONFIG.dodge.iframes;
        sfx('dodge');
        w.particles.burst(this.x, this.y + 0.1, this.z, 0xcccccc, 6, 2, 0.1, 0.3, 1);
      }
    }
    this.resolveAim(cmd, w);
    if (cmd.art1) w.artifacts.use(this, 0, w);
    if (cmd.art2) w.artifacts.use(this, 1, w);
    if (w.merge.body === this) {
      // 🤝 합체체의 몸: 평타 · 합체 스킬 · 꾹 눌러 풀기
      if (this.aimed || cmd.fire || this.lock > 0) this.facing = this.aimAngle;
      w.merge.bodyAct(this, cmd, dt, w);
    } else if (this.dashT <= 0 && this.dodgeT <= 0) {
      // 조준 중이거나 쏘는 중이면 조준 방향을 본다
      if (this.aimed || cmd.fire || this.lock > 0) this.facing = this.aimAngle;
      const cast = this.updateAimHold(cmd, dt, w);
      if (this.lock > 0 && (cast >= 1 && cast <= 3) && !this.castAimed && this.lock <= CONFIG.feel.buffer) this.skillBuf = { i: cast, t: CONFIG.feel.buffer };
      if (this.lock <= 0) {
        const want = [cmd.fire, cast === 1, cast === 2, cast === 3];
        // ✋ 쿨다운이 곧 끝나는 스킬을 톡 눌렀으면 저장 → 끝나는 순간 발동
        if ((cast >= 1 && cast <= 3) && !this.castAimed && this.slots[cast] && this.slots[cast].cd > 0 && this.slots[cast].cd <= CONFIG.feel.buffer) this.skillBuf = { i: cast, t: CONFIG.feel.buffer };
        if (this.skillBuf.t > 0 && this.slots[this.skillBuf.i]?.cd <= 0) want[this.skillBuf.i] = true;
        const hold = this.slots[0]?.def.hold;
        if (hold) {
          this.basicBoost(() => hold(this, w, dt, cmd.fire)); want[0] = false;
          // 🌿 계속 뿜는 공격(냉기 줄기 등): 앞쪽 기믹에 가끔 닿음
          this.gmT -= dt;
          if (cmd.fire && this.gmT <= 0) { this.gmT = CONFIG.props.tick; w.dungeon?.gimmicks.touch(this.x + Math.sin(this.aimAngle) * 2, this.z + Math.cos(this.aimAngle) * 2, 1.5, this.element, 0, w); }
        }
        for (let i = 0; i < this.slots.length; i++) {
          const s = this.slots[i];
          if (!want[i] || s.cd > 0) continue;
          if (this.locked(i)) { if (i > 0 && !this.lockHint) { this.lockHint = 1; w.ui.floatText(`Lv ${this.lockLv(i)}에 배워요`, this.x, this.y + 1.8, this.z, 'fail'); } continue; }
          this.castX = this.x; this.castZ = this.z;
          const aimedCmd = this.beginAimedCast(cmd);
          const ok = i === 0 ? this.basicBoost(() => s.def.execute(this, w)) : s.def.execute(this, w);
          if (ok && i > 0) castShape(this, s.def, w);
          if (ok && (i > 0 || this.def.ai.melee)) w.dungeon?.gimmicks.cast(this, s.def, w); // 🌿 스킬·근접 평타가 기믹에 닿음
          this.endAimedCast(aimedCmd);
          if (ok) {
            if (this.skillBuf.i === i) this.skillBuf.t = 0;
            s.cd = this.cooldownOf(i);
            treeAfterCast(this, w, i);
            this.lock = s.def.lock ?? 0;
            this.swing = 1;
            break;
          } else if (i > 0) w.ui.floatText('X', this.x, this.y + 1.8, this.z, 'fail');
        }
      }
      if (cast === ULT_K) { const c0 = this.beginAimedCast(cmd); w.fusion.request(this, w); this.endAimedCast(c0); }
      else if (cmd.fuse) w.fusion.together(this, w);
      else if (cmd.merge) w.fusion.mergeStart(this, w);
    } else this.updateAimHold(cmd, dt, w, 'wait');

    this.physics(dt, w.grid, false);
    // 강을 건너는 중에는 액체 위에 떠 있어도 밀어내지 않는다
    if (this.holeRun <= 0) this.unstick(w.grid, dt);
    const cx = Math.round(this.x), cz = Math.round(this.z);
    if (this.overHole(w.grid) && this.dodgeT <= 0 && this.dashT <= 0) {
      this.falling = 0.45;
      sfx('fall');
      if (w.grid.isLiquid(cx, cz)) w.particles.burst(this.x, 0, this.z, w.grid.liquid[w.grid.idx(cx, cz)] === 1 ? 0xff7a20 : 0x4ab0ff, 18, 3, 0.14, 0.6, 4);
    } else if (!w.grid.isLiquid(cx, cz) && canOccupy(w.grid, this.x, this.z, this.radius + 0.15, 0, 1000, false) && this.groundTop(w.grid) > HOLE_LIMIT) {
      this.lastSafe = { x: this.x, z: this.z };
    }
    this.aimMarker.visible = true;
    this.aimMarker.position.set(this.x, this.y + 0.05, this.z);
    this.aimMarker.rotation.y = this.aimAngle;
    this.pose(dt);
  }

  /** 강 건너기 규칙 (config.terrain.cross): 이 캐릭터의 대시·회피가 액체 위를 지나갈 수 있는가 */
  crossRule(mode: 'dash' | 'dodge' | 'blink') {
    const c = CONFIG.terrain.cross[this.def.id];
    return c && c.mode === mode ? c : null;
  }
  /** 이번 대시·회피에서 구멍(액체) 위를 지난 거리 */
  private holeRun = 0;
  /**
   * 대시·회피 중 액체 위: tiles칸까지는 떠서 지나간다. 끝날 때 아직 액체 위면 앞쪽 가장 가까운 땅까지 조금 더 간다(활공·도약).
   * 그래도 땅이 없으면 평소처럼 떨어진다.
   */
  private crossStep(w: World, tiles: number, speed: number, mode: 'dash' | 'dodge', dt: number) {
    const over = this.overHole(w.grid);
    this.holeRun = over ? this.holeRun + speed * dt : 0;
    const left = mode === 'dash' ? this.dashT : this.dodgeT;
    if (over && this.holeRun > tiles + 0.5) { this.stopCross(mode); return; }
    if (left > 0 || !over) { if (left <= 0) this.holeRun = 0; return; }
    // 끝났는데 액체 위: 앞쪽 땅을 찾는다
    const vx = mode === 'dash' ? this.dashVX : this.dodgeX, vz = mode === 'dash' ? this.dashVZ : this.dodgeZ;
    const n = Math.hypot(vx, vz) || 1;
    const room = tiles + 0.5 - this.holeRun;
    const cur = this.groundTop(w.grid);
    for (let d = 0.25; d <= room; d += 0.25) {
      const x = this.x + (vx / n) * d, z = this.z + (vz / n) * d;
      if (w.grid.topHeight(Math.round(x), Math.round(z)) >= BLOCKED) break;
      if (w.grid.isHole(Math.round(x), Math.round(z))) continue;
      if (!canOccupy(w.grid, x, z, this.radius, Math.max(cur, 0), CONFIG.world.stepUp, false)) continue;
      // 땅까지 이어서 간다
      if (mode === 'dash') this.dashT = (d + this.radius) / speed;
      else this.dodgeT = (d + this.radius) / speed;
      if (this.def.id === 'wind') w.particles.burst(this.x, this.y + 0.4, this.z, 0xc8ffe0, 6, 2, 0.1, 0.4, -0.5);
      return;
    }
    this.holeRun = 0;
  }
  private stopCross(mode: 'dash' | 'dodge') {
    if (mode === 'dash') { this.dashT = 0; this.onDashStep = null; } else this.dodgeT = 0;
    this.holeRun = 0;
  }

  /** 온라인 친구 화면: 방장이 보낸 상태로 모습만 움직인다 (게임 로직은 돌리지 않음) */
  puppet(dt: number) {
    this.animT += dt;
    this.swing = Math.max(0, this.swing - dt * 5);
    this.group.position.set(this.x, this.y, this.z);
    this.group.rotation.y = this.facing;
    this.aimMarker.visible = !this.downed;
    this.aimMarker.position.set(this.x, this.y + 0.05, this.z);
    this.aimMarker.rotation.y = this.aimAngle;
    this.pose(dt);
  }
  /** 캐릭터별 추가 동작 상태 (전사 회전 베기 등) — 온라인 동기화용 */
  netExtra(): number[] { return []; }
  /** 받는 피해 추가 배율 (도발·대지 갑옷 등 잠깐 켜지는 효과) */
  damageTakenMul() { return 1; }
  /** 도발 남은 시간: 0보다 크면 주변 적이 이 캐릭터만 노린다 */
  tauntT = 0;
  /** 🤝 합체체에 타고 있다 (몸에 붙어 숨고, 적의 목표에서 빠진다) · 합체가 쓰러져 풀린 뒤 어지러운 시간 */
  riding = false;
  stunT = 0;
  /** 😈 녹타르의 뒤집는 파동: 남은 시간 동안 공격이 통하지 않는다 (짝이 반응을 일으키면 풀림) */
  invertT = 0;
  /** 보호막 (토리의 대지 갑옷): 피해를 먼저 흡수한다 */
  shield = 0;
  shieldT = 0;
  /** 보호막 모양: 바위(토리·곰돌) / 불꽃(불멍의 불씨 방패) */
  shieldKind: 'rock' | 'ember' = 'rock';
  shieldBy: Player | null = null;
  /** 불씨 방패: 다음 화상 시각 */
  emberT = 0;
  private shellFx: THREE.Mesh | null = null;

  /** 보호막 시간 진행 + 바위 껍질 표시 (방장·친구 화면 공통) */
  updateShield(dt: number, scene: THREE.Scene) {
    if (this.shieldT > 0) { this.shieldT -= dt; if (this.shieldT <= 0) this.shield = 0; }
    const on = this.shield > 0 && this.alive();
    if (on && !this.shellFx) {
      this.shellFx = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.7, 1.1), new THREE.MeshLambertMaterial({ color: 0xb08850, emissive: 0x302010, transparent: true, opacity: 0.38, depthWrite: false }));
      this.shellFx.position.y = 0.85;
      this.group.add(this.shellFx);
    }
    if (this.shellFx) {
      this.shellFx.visible = on;
      if (!on) { this.shieldKind = 'rock'; this.shieldBy = null; }
      const m = this.shellFx.material as THREE.MeshLambertMaterial, ember = this.shieldKind === 'ember';
      if (on && m.userData.ember !== ember) { m.userData.ember = ember; m.color.setHex(ember ? 0xff9040 : 0xb08850); m.emissive.setHex(ember ? 0x803000 : 0x302010); }
      this.shellFx.rotation.y += dt * 0.6;
    }
    void scene;
  }
  setNetExtra(_a: number[]) {}

  /** 발사 위치 (지팡이 끝 근처) */
  muzzle() { return { x: this.x + Math.sin(this.aimAngle) * 0.45, z: this.z + Math.cos(this.aimAngle) * 0.45 }; }

  respawnFromFall(w: World) {
    let { x, z } = this.lastSafe;
    if (w.grid.isHole(Math.round(x), Math.round(z))) {
      const p = w.findSolidNear(x, z);
      x = p.x; z = p.z;
    }
    const lava = w.grid.isLiquid(Math.round(this.lastFallX), Math.round(this.lastFallZ)) && w.grid.liquid[w.grid.idx(Math.round(this.lastFallX), Math.round(this.lastFallZ))] === 1;
    this.setPosition(x, z, w);
    this.iframes = 1;
    w.damagePlayer(this, lava ? CONFIG.world.lavaDamage : CONFIG.world.fallDamage, x, z, true);
    w.particles.burst(x, this.y + 0.5, z, 0xffffff, 10, 2);
  }
  get lastFallX() { return this.x; }
  get lastFallZ() { return this.z; }

  goDown(w: World) {
    this.downed = true;
    this.hp = 0;
    this.lock = 0;
    this.dodgeT = 0;
    this.dashT = 0;
    w.ui.floatText('쓰러짐!', this.x, this.y + 1.8, this.z, 'down');
    w.shake(0.4);
    sfx('down');
  }

  revive(w: World, ratio: number) {
    this.downed = false;
    this.hp = Math.ceil(this.maxHp * ratio);
    this.iframes = 1.5;
    this.body.rotation.set(0, 0, 0);
    this.feel('happy', CONFIG.face.revive);
    w.particles.fx('heal', this.x, this.y + 0.2, this.z, 1.4);
    w.particles.pillar(this.x, this.y, this.z, 0.8, 3, 0x9affc0, 0.9);
    sfx('revive');
    w.ui.floatText('부활!', this.x, this.y + 1.8, this.z, 'heal');
  }

  heal(n: number, w: World) {
    if (!this.alive()) return;
    const before = this.hp;
    this.hp = Math.min(this.maxHp, this.hp + n);
    if (this.hp - before >= 1) w.ui.floatText(`+${Math.round(this.hp - before)}`, this.x, this.y + 1.6, this.z, 'heal');
  }

  protected pose(dt: number) {
    if (this.riding) { this.group.visible = false; return; } // 🤝 합체체에 타고 있다
    if (this.fx) { this.fx.rotation.y += dt * 1.6; this.fx.visible = !this.downed; }
    if (this.exprT > 0 && (this.exprT -= dt) <= 0) this.expr = 'normal';
    this.face?.update(dt, this.downed || this.dead ? 'down' : this.exprT > 0 ? this.expr : 'normal');
    if (this.downed) {
      this.body.rotation.x = -Math.PI / 2 * 0.95;
      this.body.position.y = 0.2;
      return;
    }
    this.body.rotation.x = 0;
    const t = this.animT * 11;
    const k = this.moving ? 0.7 : 0;
    this.legL.rotation.x = Math.sin(t) * k;
    this.legR.rotation.x = -Math.sin(t) * k;
    this.armL.rotation.x = -Math.sin(t) * k * 0.5;
    this.body.position.y = this.moving ? Math.abs(Math.sin(t)) * 0.05 : Math.sin(this.animT * 3) * 0.02;
    // 쏠 때 지팡이를 앞으로 내민다
    const firing = this.cmd?.fire || this.swing > 0;
    this.armR.rotation.x = firing ? -1.35 - this.swing * 0.3 : -0.25 + Math.sin(t) * k * 0.3;
    this.orb.scale.setScalar(1 + Math.sin(this.animT * 8) * 0.12 + this.swing * 0.4);
    this.group.visible = this.iframes <= 0 || this.dodgeT > 0 || Math.floor(this.animT * 20) % 2 === 0;
  }
}
