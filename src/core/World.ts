import { pathHit, pathHurtMul, isFireStarter } from '../skills/pathSkills';
import type { Rarity } from '../content/types';
import { Healed } from '../render/Healed';
import { MAX_LEVEL } from '../content/skilltree';
import type { BarkEvent } from '../content/story/types';
import * as THREE from 'three';
import { audio, sfx, sfxAt, type Sfx } from './Audio';
import { warmMul, emberShieldHit } from '../skills/fireTree';
import { passiveDamageMul, passiveOnHurt, passiveOnKill } from '../content/passives';

/** 원소별로 기본 타격음 위에 겹치는 소리 */
const HIT_LAYER: Partial<Record<string, Sfx>> = { fire: 'hitFire', ice: 'hitIce', lightning: 'hitBolt', earth: 'hitEarth', wind: 'hitWind', water: 'splash' };
import { eliteReward, eliteSplit } from '../entities/Elite';
import { CONFIG } from '../config';
import { Bridge, Tile, type Grid } from '../dungeon/Grid';
import type { Dungeon } from '../dungeon/Dungeon';
import type { Room } from '../dungeon/Generator';
import { IceWalls } from '../dungeon/IceWalls';
import type { Player } from '../players/Player';
import type { Enemy } from '../entities/Enemy';
import { Slime, Archer, FlameSpirit, FrostGolem } from '../entities/enemies';
import { Bomber, Shaman } from '../entities/enemies2';
import { makeFoe } from '../entities/foes';
import { bossSeenKey, type NativeKind } from '../content/foes';
import { worldSave } from '../progression/RunSave';
import { Projectiles } from '../entities/Projectiles';
import { Zones } from '../entities/Zones';
import { Pickups } from '../entities/Pickups';
import { Particles } from './Particles';
import { Telegraphs } from './Telegraphs';
import { Resonance, resElOf } from '../coop/Resonance';
import { Allies } from '../coop/Allies';
import { Artifacts } from '../coop/Artifacts';
import type { ArtifactId } from '../content/artifacts';
import { War } from '../war/War';
import { Fusion } from '../coop/Fusion';
import { Merge } from '../coop/Merge';
import { elementalHit, type ReactionId } from '../coop/reactions';
import { isPerfect, type CoopMech } from '../coop/CoopMech';
import { REACTION_IDS } from '../content/reactions';
import { applyBurn, applyChill, applyShock, applyPress, applyGust, applyWet, ELEMENT_COLOR, type Element } from '../status/Status';
import type { Hud } from '../ui/Hud';
import { townSave } from '../progression/TownSave';

export type EnemySpawn = 'slime' | 'archer' | 'spirit' | 'golem' | 'bomber' | 'shaman' | 'warded' | 'twin' | 'linker' | 'boar' | 'summoner' | 'shielder' | 'bat' | 'raccoon' | 'mimic' | NativeKind;

export interface Stats {
  floor: number;
  kills: number;
  revives: [number, number]; // [P1이 부활시킨 횟수, P2가 부활시킨 횟수]
  time: number;
  reactions: Record<ReactionId, number>;
  /** ✨ 삼중 공명 횟수 */
  triples: number;
  maxChain: number; // 가장 길게 이어진 산산조각 연쇄
  /** 둘이 함께 쓰는 동전 */
  coins: number;
  /** 가장 길게 이어진 연속 처치 */
  maxStreak: number;
  /** 이번 판에 모은 동전 (쓴 것 포함) */
  coinsEarned: number;
  /** 🏅 칭호용 (사람별): 준 피해 · 받은 피해 · 일으킨 반응 · 퍼펙트 공명 */
  dmg?: number[]; hurt?: number[]; rx?: number[]; pf?: number[];
  /** 이번 층을 시작한 시각 / 가장 빨리 보스를 쓰러뜨린 층의 걸린 시간(초) */
  floorT0: number;
  bestFloorTime: number;
  /** 원소의 왕을 쓰러뜨렸다 */
  cleared?: boolean;
}

/** 협동 강화 (두 사람이 공유) */
export interface CoopMods {
  reviveSpeed: number;
  statusTime: number;
  steamRadius: number;
  shatterMult: number;
  shardMult: number;
  gaugeMult: number;
  fusionMult: number;
  reactionHeal: number;
}

export interface DamageOpts {
  by?: Player;
  /** 공명에서 누구의 원소인가 (없으면 by의 캐릭터) */
  src?: string;
  element: Element;
  kind: string;
  knock?: number;
  fromX?: number;
  fromZ?: number;
  burn?: number; // 화상 시간
  chill?: number; // 냉기 스택
  shock?: number; // ⚡ 감전 시간
  press?: number; // 🪨 압박 시간
  gust?: number; // 🌀 휩쓸림 시간
  wet?: number; // 💧 젖음 시간
  noReact?: boolean; // 원소 반응 판정 안 함 (반응 자체의 피해 등)
  quiet?: boolean; // 작은 소리/연출
  big?: boolean; // 큰 숫자
  heavy?: boolean; // 전사의 강타: 빙결 → 산산조각, 화상 → 화염 분쇄
  /** 🦉 상태이상을 건 사람 (부엉이가 실어 나른 짝의 원소 → 짝이 건 것으로) */
  statusBy?: Player;
  stun?: number; // 기절 시간
}

export const newStats = (): Stats => ({ floor: 1, kills: 0, revives: [0, 0], time: 0, reactions: Object.fromEntries(REACTION_IDS.map((id) => [id, 0])) as Record<ReactionId, number>, maxChain: 0, triples: 0, coins: 0, maxStreak: 0, coinsEarned: 0, floorT0: 0, bestFloorTime: 0 });
export const newCoop = (): CoopMods => ({ reviveSpeed: 1, statusTime: 1, steamRadius: 1, shatterMult: 1, shardMult: 1, gaugeMult: 1, fusionMult: 1, reactionHeal: 0 });

/** 게임 한 판의 모든 상태를 묶는 컨텍스트. 시스템들은 이것만 받아서 일한다. */
export class World {
  grid!: Grid;
  /** 지금 방의 카메라 줌 배율 (두 캐릭터 최대 거리도 같이 늘어난다) */
  viewZoom = 1;
  dungeon!: Dungeon;
  players: Player[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectiles;
  particles: Particles;
  telegraphs: Telegraphs;
  zones: Zones;
  iceWalls: IceWalls;
  pickups: Pickups;
  fusion = new Fusion();
  /** 🤝 합체 변신 */
  merge = new Merge();
  /** 🤝 처음 해 본 합체 조합 → 합체 도감 */
  mergeSeen(key: string) { if (worldSave.add('merges', key)) this.ui.banner(`📖 합체 도감에 새로 등록!`, 2.5); }
  /** ✨ 삼중 공명 */
  resonance = new Resonance();
  /** 🎒 아티팩트 효과 (샘·토템·정령 등) */
  artifacts = new Artifacts();
  /** 🤝 동료 NPC */
  allies: Allies;
  /** ⚔️ 전황·지역 이벤트·습격 */
  war: War;
  /** 🌈 최종전: 다음 합체 궁극기가 여섯 공명이 된다 */
  sixReady = false;
  /** 사중 합심기·여섯 공명 (친구 화면 연출) */
  onQuad: (name: string, x: number, z: number) => void = () => {};
  ui!: Hud;
  floor = 1;
  stats = newStats();
  coop = newCoop();
  coopGauge = 0;
  /** 🌳 팀 레벨: 경험치는 둘이 함께 모으고 레벨도 같다 */
  team = { level: 1, xp: 0 };
  /** 친구 화면에 보낼 레벨 정보가 바뀌었는가 */
  teamDirty = false;
  onLevelUp: (level: number) => void = () => {};
  /** 다음 레벨까지 필요한 경험치 (최고 레벨이면 0) */
  xpNeed() {
    const L = this.team.level, M = CONFIG.mastery;
    if (L >= M.max) return 0;
    // ⭐ Lv10 뒤는 숙련 레벨
    return L >= MAX_LEVEL ? M.need + (L - MAX_LEVEL) * M.step : CONFIG.tree.need[L - 1] ?? 0;
  }
  gainXp(n: number) {
    if (this.team.level >= CONFIG.mastery.max || n <= 0) return;
    this.team.xp += n;
    this.teamDirty = true;
    this.checkLevel();
  }
  /** 🚪 보스를 만나기 전 최고 레벨 (없으면 제한 없음) */
  levelCap() {
    const c = CONFIG.tree.preBossCap[this.floor - 1];
    return c && !this.dungeon?.bossMet ? c : CONFIG.mastery.max;
  }
  /** 모인 경험치로 레벨을 올린다 (보스 전 제한에 걸리면 막대를 가득 채운 채로 기다린다) */
  checkLevel() {
    const cap = this.levelCap();
    while (this.team.level < CONFIG.mastery.max && this.team.xp >= this.xpNeed()) {
      if (this.team.level >= cap) {
        this.team.xp = this.xpNeed();
        if (this.dungeon && !this.dungeon.capHinted) { this.dungeon.capHinted = true; this.ui.banner(`경험치 가득! 보스방에 들어가면 Lv${cap + 1}`, 3); }
        break;
      }
      this.team.xp -= this.xpNeed();
      this.team.level++;
      this.teamDirty = true;
      this.onLevelUp(this.team.level);
    }
    if (this.team.level >= CONFIG.mastery.max) this.team.xp = 0;
  }
  hitstopT = 0;
  private hitCombo = 0;
  private hitComboT = -9;
  /** 느린 화면 남은 시간 (실제 시간) */
  slowT = 0;
  /** 화면 당김 요청 (게임이 카메라에 전달) */
  punch = 0;
  /** 마지막 적 연출이 났을 때 (온라인: 친구 화면에도) */
  onFinisher: (big: boolean) => void = () => {};
  onStreak: (n: number, chain: number) => void = () => {};
  /** 연속 처치 */
  streak = { n: 0, t: 0 };
  /** 연계: 원소 반응이 이어진 횟수 (연속 처치 표시와 함께 보인다) */
  chain = { n: 0, t: 0 };
  shakeT = 0;
  shatterChain = 0;
  lastShatterT = -99;
  private timers: { t: number; fn: () => void }[] = [];
  private hitSfxT = 0;
  onRoomCleared: (r: Room) => void = () => {};
  /** 특별한 방 보상: 강화 카드 (최소 등급) */
  onReward: (minRarity: Rarity) => void = () => {};
  /** 마지막 보스를 쓰러뜨렸다 (엔딩) */
  onVictory: () => void = () => {};
  /** 제단을 썼다 (온라인: 친구 화면에도 표시) */
  onAltar: (i: number) => void = () => {};
  /** 저주: 이 층에서 받는 피해 배율 (다음 층에서 풀린다) */
  curse = 1;
  /** 😈 저주 제단: 다음 갈래 고르기에서 A·B 둘 다 받는다 */
  curseBoth = false;
  /** ↩️ 야영에서 쓸 수 있는 갈래 되돌리기 횟수 */
  undoLeft = 0;
  /** 어려움 모드 · 영구 강화 하트 배율 (방장 기준) */
  hard = false;
  heartMul = 1;
  /** 🐥 삐약이: 하트를 더 멀리서 */
  magnetMul = 1;
  /** 원소 반응이 터질 때 (온라인: 친구 화면에도 보낸다) */
  onReaction: (id: ReactionId, x: number, y: number, z: number) => void = () => {};
  /** 층 보스를 쓰러뜨렸을 때 (캐릭터 해금) */
  onBossCleared: (floor: number) => void = () => {};
  /** 🎒 아티팩트 떨어뜨리기 (보관함에 들어간다) */
  /** id를 주면 그 아티팩트 (중간보스 전용), 없으면 무작위 */
  onArtifact: (x: number, y: number, z: number, id?: ArtifactId) => void = () => {};
  /** 이야기 장면을 띄울 때 (보스 등장 등) */
  /** 보스가 나타났다 (이야기 장면) */
  onStory: (t: 'bossIntro') => void = () => {};
  /** 전투 말풍선 (who: 말하는 캐릭터, 없으면 아무나) */
  onBark: (ev: BarkEvent, who?: Player, force?: boolean) => void = () => {};
  /** 관계 점수가 오르는 일 (부활·합체 등) */
  onBond: (kind: 'revive' | 'fusion' | 'highFive') => void = () => {};
  /** 💥 궁극기가 실제로 발동한 순간 (방장: 이벤트로 두 화면에 같은 연출) */
  onUlt: (p: Player) => void = () => {};
  /** 🤝 협동 장치 (Game이 만든다) */
  mech: CoopMech | null = null;
  /** 🍃 이번 판의 바람의 축복 ('' = 없음) · 🔁 교체 보너스 남은 방 */
  bless = '';
  swapBonus = false;
  /** 🌠 야영 별똥별: 다음 지역에 힘 (starBuff: 받기로 함, starOn: 지금 켜짐) */
  starBuff = false;
  starOn = false;
  /** 퍼펙트 공명이 터졌을 때 (기록) */
  onPerfect: () => void = () => {};
  onFusionUlt: (x: number, z: number) => void = () => {};
  nextFloor: () => void = () => {};

  constructor(readonly scene: THREE.Scene) {
    this.projectiles = new Projectiles(scene);
    this.projectiles.levelAt = (x, z) => (this.grid ? this.grid.levelAt(Math.round(x), Math.round(z)) : 0);
    this.particles = new Particles(scene);
    this.telegraphs = new Telegraphs(scene);
    this.zones = new Zones(scene);
    this.iceWalls = new IceWalls(scene);
    this.pickups = new Pickups(scene);
    this.healed = new Healed(scene, this.particles);
    this.allies = new Allies(this);
    this.war = new War(this);
  }
  /** 💚 치유 연출 */
  healed: Healed;

  hitstop(t: number) { if (CONFIG.feel.freeze) this.hitstopT = Math.max(this.hitstopT, t); }
  shake(a: number) { this.shakeT = Math.min(1, Math.max(this.shakeT, a)); }

  /** t초 뒤에 fn 실행 (예고 공격 등) */
  /** 친구 화면: 방장이 넘긴 효과 하나 */
  replayFx(a: number[]) {
    if (a[0] === 2) this.boltFx(a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
    else this.particles.replay(a);
  }

  later(t: number, fn: () => void) { this.timers.push({ t, fn }); }
  updateTimers(dt: number) {
    const due = this.timers.filter((x) => (x.t -= dt) <= 0);
    if (due.length) { this.timers = this.timers.filter((x) => x.t > 0); due.forEach((x) => x.fn()); }
    this.hitSfxT -= dt;
    if (this.streak.t > 0) {
      this.streak.t -= dt;
      if (this.streak.t <= 0) { this.streak.n = 0; this.showStreak(); }
    }
    if (this.chain.t > 0) {
      this.chain.t -= dt;
      if (this.chain.t <= 0) { this.chain.n = 0; this.showStreak(); }
    }
  }
  clearTimers() { this.timers = []; }

  addCoopGauge(n: number) {
    if (this.merge.on || this.merge.cool > 0) return; // 🤝 합체 중·해제 뒤 잠깐은 안 찬다
    const max = CONFIG.fusion.gaugeMax;
    const was = this.coopGauge >= max;
    this.coopGauge = Math.min(max, this.coopGauge + n * this.coop.gaugeMult);
    if (!was && this.coopGauge >= max) {
      sfx('charge');
      this.ui.banner('협동 게이지 가득! 가까이 붙어서 둘이 동시에 궁극기 → 합체 궁극기', 3.5);
    }
  }

  /** 투사체 높이 y로 두 점 사이가 막혀 있는지 */
  lineOfSight(x0: number, z0: number, x1: number, z1: number, y: number) {
    y += this.grid.levelAt(Math.round(x0), Math.round(z0)); // 쏘는 자리 바닥 기준 높이
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.ceil(d / 0.3);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (!this.grid.projectilePasses(Math.round(x0 + (x1 - x0) * t), Math.round(z0 + (z1 - z0) * t), y)) return false;
    }
    return true;
  }

  actorOnCell(x: number, z: number) {
    const hit = (a: { x: number; z: number; radius: number }) => {
      const nx = Math.max(x - 0.5, Math.min(a.x, x + 0.5)), nz = Math.max(z - 0.5, Math.min(a.z, z + 0.5));
      return Math.hypot(nx - a.x, nz - a.z) < a.radius - 0.02;
    };
    return this.players.some(hit) || this.enemies.some((e) => !e.dead && hit(e));
  }

  findSolidNear(x: number, z: number) {
    const cx = Math.round(x), cz = Math.round(z);
    for (let r = 0; r < 12; r++)
      for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        if (this.grid.get(cx + dx, cz + dz) === Tile.FLOOR && this.grid.solid(cx + dx, cz + dz) && !this.grid.rail[this.grid.idx(cx + dx, cz + dz)]) return { x: cx + dx, z: cz + dz };
      }
    return { x, z };
  }

  spawnEnemy(kind: EnemySpawn, x: number, z: number, room: number) {
    const e = kind === 'slime' ? new Slime() : kind === 'archer' ? new Archer() : kind === 'spirit' ? new FlameSpirit() : kind === 'bomber' ? new Bomber() : kind === 'shaman' ? new Shaman() : kind === 'golem' ? new FrostGolem() : makeFoe(kind);
    this.addEnemy(e, x, z, room);
    if (!worldSave.has('foes', kind)) worldSave.add('foes', kind);
    this.particles.burst(x, 0.2, z, kind === 'spirit' ? 0xff7a20 : kind === 'golem' ? 0x8ae8ff : 0x9050ff, 14, 2, 0.12, 0.6, 3);
    return e;
  }

  addEnemy(e: Enemy, x: number, z: number, room: number) {
    e.setup(x, z, this, room);
    this.enemies.push(e);
    this.scene.add(e.group);
    if (e.boss) { const k = bossSeenKey(e.kind); if (!worldSave.has('foes', k)) worldSave.add('foes', k); }
  }

  /** 모든 피해는 여기를 지난다: 원소 반응 → 면역/저항 → 피해 → 상태이상 → 궁극기 충전 */
  damageEnemy(e: Enemy, amount: number, o: DamageOpts): number {
    if (e.dead || e.spawnT > 0 || e.dmgTaken <= 0) return 0;
    // 😈 원소가 뒤집힌 사람의 공격은 통하지 않는다
    // 🙌 하이파이브 힘
    if (o.by && o.by.hfT > 0) amount *= CONFIG.together.hfDamage;
    if (o.by && o.by.batonT > 0) amount *= CONFIG.coopMech.baton.mult; // 🤝 바통 터치 궁극기
    if (o.by && this.merge.soak && this.merge.body === o.by && e.status.wet > 0) amount *= 1 + CONFIG.merge.soak; // 🤝 물+물 합체 '흠뻑'
    if (e.boss && o.by && this.merge.body === o.by) amount *= CONFIG.merge.bossTaken; // 🤝 합체체가 보스를 너무 쉽게 잡지 않게
    if (o.by && this.bless === 'close') { const C = CONFIG.bless.v.close, by = o.by, q = this.players.find((x) => x !== by); if (q && q.alive()) { const d = by.dist(q); amount *= d <= C.near ? C.up : d >= C.far ? C.down : 1; } }
    // ⚔️ 갈래 '곁에 있는 힘': 짝이 가까이 있으면
    if (o.by?.has('bond')) { const B = CONFIG.tree.duel.bond, by = o.by; if (this.players.some((q) => q !== by && q.alive() && by.dist(q) <= B.range)) amount *= B.damage; }
    if (o.by && o.by.invertT > 0) {
      if (this.hitSfxT <= 0) { this.ui.floatText('뒤집힘!', e.x, e.y + e.height + 0.3, e.z, 'fail'); this.hitSfxT = 0.25; }
      return 0;
    }
    const el = o.element;
    let mult = 1, consumed = false, flat: number | undefined;
    // ✨ 삼중 공명: 서로 다른 셋의 원소 셋이 겹치면 보통 반응 대신 터진다
    const rel = o.noReact ? null : resElOf(el, o);
    const resonated = !!rel && this.resonance.hit(e, rel, o.src ?? o.by?.kind, this, o.by);
    if (resonated && e.dead) return 0;
    if (!o.noReact && !resonated && (el !== 'none' || o.heavy)) {
      // 🛤️ 불멍 8a 시동: 내가 불을 건 적에게 짝이 반응을 일으키면 더 아프다
      const burner = e.status.burn > 0 ? e.status.burnBy : null;
      const perfectNow = CONFIG.coopMech.ring.on && isPerfect(e, o.by);
      const r = elementalHit(e, el, this, o.by, o.heavy);
      mult = r.mult; consumed = r.consumed; flat = r.flat;
      if (burner && burner !== o.by && isFireStarter(burner) && (consumed || flat !== undefined || mult > 1)) {
        const k = CONFIG.paths.fire.starter;
        mult *= k; if (flat !== undefined) flat *= k;
      }
      if (o.by && (consumed || flat !== undefined || mult > 1)) { const a = (this.stats.rx ??= [0, 0]); a[o.by.index] = (a[o.by.index] ?? 0) + 1; if (this.merge.body === o.by) this.merge.onReact(); }
      // 🌱 Lv8 반응 각성: 반응 피해 +25%
      if (this.team.level >= CONFIG.growth.reactLv && (consumed || flat !== undefined || mult > 1)) { mult *= CONFIG.growth.reactDmg; if (flat !== undefined) flat *= CONFIG.growth.reactDmg; }
      // 🤝 퍼펙트 공명: 짝이 건 링이 끝나기 직전에 반응
      if ((consumed || flat !== undefined || mult > 1) && perfectNow) {
        const R = CONFIG.coopMech.ring;
        mult *= R.mult; if (flat !== undefined) flat *= R.mult;
        this.addCoopGauge(R.gauge);
        const col = ELEMENT_COLOR[e.status.markEl];
        this.particles.ring(e.x, e.y + 0.15, e.z, 0xffffff, 3.6, 32);
        this.particles.ring(e.x, e.y + 0.15, e.z, col, 2.6, 28);
        this.particles.burst(e.x, e.y + e.height * 0.6, e.z, 0xffffff, 20, 6, 0.16, 0.6, 3);
        this.punch = Math.max(this.punch, 0.5);
        sfx('perfect');
        if (o.by) { const a = (this.stats.pf ??= [0, 0]); a[o.by.index] = (a[o.by.index] ?? 0) + 1; }
        this.onPerfect();
      }
      if (perfectNow) { e.status.markT = 0; e.status.markBy = null; }
      // 🔁 캐릭터 교체 직후 첫 방: 반응 피해 +30%
      if (this.swapBonus && (consumed || flat !== undefined || mult > 1)) { const k = CONFIG.swapBonus.mult; mult *= k; if (flat !== undefined) flat *= k; }
      if (e.dead) return 0;
    }
    // 짝이 원소 반응을 일으키면 뒤집힌 원소가 돌아온다
    if (o.by && (resonated || consumed || flat !== undefined)) for (const p of this.players) if (p !== o.by && p.invertT > 0) {
      p.invertT = 0;
      this.ui.floatText('원소가 돌아왔다!', p.x, p.y + 2, p.z, 'hint');
      this.particles.burst(p.x, p.y + 1, p.z, 0xffffff, 20, 3, 0.12, 0.6, -1);
    }
    // 🛤️ 길 효과 (치명타·시동·맹수 등)
    { const k = pathHit(e, o, this, resonated || consumed || flat !== undefined); mult *= k; if (flat !== undefined) flat *= k; }
    // 보스의 얼어붙은 약점: 불 피해 증가
    if (el === 'fire' && e.status.weak > 0) mult *= CONFIG.chill.bossWeakFireMult;
    // 압박: 받는 피해 증가
    if (e.status.press > 0) mult *= CONFIG.status.pressDamage;
    const wasShocked = e.status.shock > 0;
    if (el !== 'none' && e.immune === el && flat === undefined) {
      if (e.showImmune(this)) sfx('immune', 0.5);
      this.particles.burst(e.x, e.y + e.height * 0.6, e.z, ELEMENT_COLOR[el], 2, 1.5, 0.08, 0.25, 1);
      return 0;
    }
    const fx = o.fromX ?? o.by?.x ?? e.x, fz = o.fromZ ?? o.by?.z ?? e.z;
    // 👾 마물마다 막는 방식 (보호막병·방패병·연결 수호병·정예 흡수 등)
    const g = e.guard(this, el, amount * mult, resonated || consumed || flat !== undefined, fx, fz, o);
    if (g <= 0) {
      e.flash = CONFIG.feel.flashTime * 0.4;
      // 음수: 피해는 막혔지만 원소는 묻는다 (보호막병: 다음 원소로 반응을 일으키게)
      if (g < 0 && !consumed) this.applyHitStatus(e, o);
      return 0;
    }
    const res = e.resist[el] * e.dmgTaken * g;
    let dmg = flat !== undefined ? Math.max(1, Math.round(flat * Math.min(1, g))) : Math.max(1, Math.round(amount * mult * res));
    if (e.barrier > 0) {
      // 보호막이 먼저 받아 낸다
      const a = Math.min(e.barrier, dmg);
      e.barrier -= a; dmg -= a;
      if (e.barrier <= 0) { this.ui.floatText('보호막 파괴!', e.x, e.y + e.height + 0.5, e.z, 'hint'); sfx('shatter', 0.4); }
      if (dmg <= 0) {
        e.flash = CONFIG.feel.flashTime * 0.5;
        this.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0x60f0c0, 3, 2, 0.08, 0.3, 1);
        return 0;
      }
    }
    e.hp -= dmg;
    if (o.by) { const a = (this.stats.dmg ??= [0, 0]); a[o.by.index] = (a[o.by.index] ?? 0) + Math.min(dmg, Math.max(0, e.hp + dmg)); }
    e.flash = CONFIG.feel.flashTime;
    if (o.knock && !e.heavy) e.knock(e.x - fx, e.z - fz, o.knock);
    if (this.hitSfxT <= 0) {
      // ✋ 연타할수록 맞는 소리가 반음씩 올라간다
      const CP = CONFIG.feel.comboPitch;
      this.hitCombo = this.stats.time - this.hitComboT <= CP.window ? Math.min(CP.max, this.hitCombo + 1) : 0;
      this.hitComboT = this.stats.time;
      audio.pitch = Math.pow(2, this.hitCombo / 12);
      sfxAt(o.big ? 'heavyHit' : 'hit', e.x, e.z, o.quiet ? 0.3 : 0.55);
      audio.pitch = 1;
      const layer = HIT_LAYER[el];
      if (layer) sfxAt(layer, e.x, e.z, o.quiet ? 0.5 : o.big ? 1 : 0.75);
      this.hitSfxT = 0.05;
    }
    if (!o.quiet) { this.hitstop(o.big ? CONFIG.feel.hitstop * 2 : CONFIG.feel.hitstop * 0.5); this.shake(o.big ? 0.3 : 0.05); }
    // ✋ 맞은 적만 잠깐 멈춤 (세상은 그대로) + 살짝 밀림
    if (!o.quiet || o.big) e.stopT = Math.max(e.stopT, o.big ? CONFIG.feel.stop.big : CONFIG.feel.stop.basic);
    if (!o.quiet && !o.knock && !e.heavy && !e.boss && o.by) e.knock(e.x - fx, e.z - fz, CONFIG.feel.nudge);
    if (o.by) o.by.hitTarget = e;
    // ✨ 맞은 자리: 원소마다 다른 입자 (불씨·얼음 조각·전기 줄무늬·돌가루·바람) + 몸 색 조각 조금
    this.particles.fx(`${el}_hit`, e.x, e.y + e.height * 0.55, e.z, o.big ? 1.6 : 1);
    if (!o.quiet) this.particles.burst(e.x, e.y + e.height * 0.5, e.z, e.color, o.big ? 3 : 1, 3, 0.1, 0.35, 2);
    const cls = (o.big ? 'big ' : '') + (res < 0.5 ? 'resist' : res > 1.2 ? 'weak' : el === 'none' ? 'dmg' : `dmg-${el}`);
    if (!o.quiet || dmg >= 5 || Math.random() < 0.35) this.ui.floatText(String(dmg), e.x + (Math.random() - 0.5) * 0.5, e.y + e.height + 0.3, e.z, cls);
    if (o.by && o.by.ultLockT <= 0) o.by.addUlt(dmg * o.by.ultPerDamage, this);
    if (e.hp <= 0) { this.killEnemy(e, o.by); return dmg; }
    if (o.stun && !e.dead) e.stun = Math.max(e.stun, e.boss ? o.stun * 0.25 : o.stun);
    if (!consumed) {
      this.applyHitStatus(e, o);
      // 감전된 적이 번개를 또 맞으면 옆 적 하나에게 튄다
      if (el === 'lightning' && wasShocked && o.kind !== 'chain' && !o.noReact) this.chainLightning(e, dmg * CONFIG.status.shockChain.ratio, o.by);
    }
    return dmg;
  }

  private applyHitStatus(e: Enemy, o: DamageOpts) {
    const by = o.statusBy ?? o.by ?? null;
    if (o.burn) applyBurn(e, this, by, o.burn);
    if (o.chill) applyChill(e, this, by, o.chill);
    if (o.shock) applyShock(e, this, by, o.shock);
    if (o.press) applyPress(e, this, by, o.press);
    if (o.gust) applyGust(e, this, by, o.gust);
    if (o.wet) applyWet(e, this, by, o.wet);
  }

  /** 번개 한 줄기가 from에서 가장 가까운 다른 적에게 튄다 */
  chainLightning(from: Enemy, dmg: number, by?: Player, skip?: Set<number>) {
    let best: Enemy | null = null, bd = CONFIG.status.shockChain.range;
    for (const o of this.enemies) {
      if (o === from || o.dead || o.untargetable || skip?.has(o.id)) continue;
      const d = Math.hypot(o.x - from.x, o.z - from.z);
      if (d < bd) { bd = d; best = o; }
    }
    if (!best) return null;
    this.bolt(from.x, from.y + from.height * 0.6, from.z, best.x, best.y + best.height * 0.6, best.z, 0xfff080);
    this.damageEnemy(best, dmg, { by, element: 'lightning', kind: 'chain', shock: CONFIG.status.shockTime, quiet: true });
    return best;
  }

  /** 번개 줄기 모양 (지그재그 파티클) */
  bolt(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) {
    // 친구 화면에는 줄기 하나로 넘긴다 (작은 점 수십 개를 따로 보내지 않게)
    const relay = this.particles.relay;
    if (relay) { relay([2, x0, y0, z0, x1, y1, z1, color].map((v, i) => (i === 7 ? v : Math.round(v * 100) / 100))); this.particles.relay = null; }
    try { this.boltFx(x0, y0, z0, x1, y1, z1, color); } finally { this.particles.relay = relay; }
  }

  private boltFx(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number) {
    const n = Math.max(3, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4));
    for (let i = 0; i <= n; i++) {
      const t = i / n, j = i === 0 || i === n ? 0 : 0.25;
      // 번개 줄기: 굵고 조금 오래 남게 (작고 짧으면 화면에서 거의 안 보인다)
      this.particles.burst(x0 + (x1 - x0) * t + (Math.random() - 0.5) * j, y0 + (y1 - y0) * t + (Math.random() - 0.5) * j, z0 + (z1 - z0) * t + (Math.random() - 0.5) * j, color, 1, 0.2, 0.17, 0.28, 0);
      if (i % 2 === 0) this.particles.burst(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t, 0xffffff, 1, 0.1, 0.09, 0.2, 0);
    }
  }

  /** 적을 장면에서 치우고, 그 적이 쓰던 모양(지오메트리)의 그래픽 메모리도 돌려준다.
   *  (안 돌려주면 적을 잡을수록 메모리가 계속 쌓여 오래 하면 느려진다. 재질은 셰이더를 다시 만들지 않게 그대로 둔다) */
  dropEnemy(e: Enemy) {
    this.scene.remove(e.group);
    e.group.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) g.dispose(); });
  }

  /** 💥 날아가는 적 (그래픽만, 판정 없음). 개수가 넘치면 가장 오래된 것부터 바로 치운다 */
  private corpses: { e: Enemy; vx: number; vy: number; vz: number; sx: number; sz: number; t: number }[] = [];
  fling(e: Enemy, fromX?: number, fromZ?: number) {
    const F = CONFIG.feel.fling;
    if (this.corpses.length >= F.max) this.endCorpse(this.corpses.shift()!);
    let dx = fromX === undefined ? Math.random() - 0.5 : e.x - fromX, dz = fromZ === undefined ? Math.random() - 0.5 : e.z - (fromZ ?? 0);
    const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const sp = F.speed * (e.heavy ? 0.5 : 1);
    this.corpses.push({ e, vx: dx * sp, vy: F.up * (e.heavy ? 0.6 : 1), vz: dz * sp, sx: dz * F.spin, sz: -dx * F.spin, t: 0 });
    e.mat.emissive.setRGB(1, 1, 1);
  }
  private endCorpse(c: { e: Enemy }) {
    const e = c.e;
    e.mat.emissive.setRGB(0, 0, 0);
    e.group.scale.setScalar(1);
    this.dropEnemy(e);
  }
  /** 매 프레임 (방장·친구 모두, 그리기 쪽에서) */
  updateCorpses(dt: number) {
    if (!this.corpses.length) return;
    const F = CONFIG.feel.fling;
    for (const c of this.corpses) {
      c.t += dt;
      const g = c.e.group, k = Math.min(1, c.t / F.time);
      c.vy -= F.gravity * dt;
      g.position.x += c.vx * dt; g.position.y += c.vy * dt; g.position.z += c.vz * dt;
      g.rotation.x += c.sx * dt; g.rotation.z += c.sz * dt;
      g.scale.setScalar(Math.max(0.05, 1 - k * k * 0.85));
      c.e.mat.emissive.setRGB(1, 1, 1).multiplyScalar(0.9 * (1 - k * 0.5));
      if (k >= 1) this.particles.burst(g.position.x, g.position.y + c.e.height * 0.3, g.position.z, c.e.color, 10, 3, 0.14, 0.4, 2);
    }
    const done = this.corpses.filter((c) => c.t >= F.time);
    if (done.length) { this.corpses = this.corpses.filter((c) => c.t < F.time); done.forEach((c) => this.endCorpse(c)); }
  }
  clearCorpses() { this.corpses.forEach((c) => this.endCorpse(c)); this.corpses = []; }

  killEnemy(e: Enemy, _by?: Player) {
    if (e.dead) return;
    if (e.beforeDeath(this)) return;
    e.dead = true;
    // 부술 수 있는 물건 (잔해·기둥): 부서지는 연출만
    if (e.prop) {
      this.dropEnemy(e);
      e.status.clearVisual(e);
      sfx('crumble', 1);
      this.particles.burst(e.x, e.y + e.height * 0.5, e.z, e.color, 30, 4, 0.18, 0.8, 4);
      this.shake(0.3);
      e.onDeath(this);
      return;
    }
    this.stats.kills++;
    sfxAt('killThud', e.x, e.z, e.boss ? 1 : 0.55); // ✋ 처치: 낮은 '퍽' 한 겹
    // 🍃 축복 '마지막 숨결': 쓰러진 자리에 작은 회오리
    if (this.bless === 'gust') {
      const G = CONFIG.bless.v.gust;
      this.particles.ring(e.x, e.y + 0.2, e.z, 0x9ef0c0, G.radius, 18);
      for (const o of this.enemies) if (o !== e && !o.dead && !o.prop && Math.hypot(o.x - e.x, o.z - e.z) <= G.radius + o.radius) this.damageEnemy(o, G.damage * (_by?.mods.damage ?? 1), { by: _by, element: 'wind', kind: 'gust', noReact: true, quiet: true, knock: 2, fromX: e.x, fromZ: e.z });
    }
    const big = e.boss;
    if (big) this.dropEnemy(e); else this.fling(e, _by?.x, _by?.z);
    const frozen = e.status.frozen > 0;
    // 🌳 경험치: 보스 > 정예 > 보통, 원소 반응이 이어지는 중이면 덤
    const X = CONFIG.tree.xp;
    this.gainXp((big ? X.boss : e.elite ? X.elite : X.normal) + (this.chain.t > 0 && this.chain.n > 0 ? X.reaction : 0));
    passiveOnKill(e, this);
    e.status.clearVisual(e);
    sfxAt(big ? 'explode' : frozen ? 'shatter' : 'enemyDie', e.x, e.z, frozen ? 0.5 : 1);
    if (!big) { sfxAt('thump', e.x, e.z, e.heavy ? 1 : 0.6); this.hitstop(CONFIG.feel.killStop); }
    // 빙결 상태에서 죽으면 얼음 조각으로 깨진다
    this.particles.burst(e.x, e.y + e.height * 0.5, e.z, frozen ? 0xd8f8ff : e.color, big ? 120 : 26, big ? 7 : 4, big ? 0.3 : 0.16, big ? 1.5 : 0.8, 4);
    if (frozen) this.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0x8ad8ff, 14, 5, 0.2, 0.7, 3);
    if (big) this.shake(1);
    e.onDeath(this);
    this.healed.spawn(e.x, e.y, e.z, e.color, big);
    if (e.elite) { eliteReward(e, this); if (e.affix === 'split') eliteSplit(e, this); }
    // 동전
    const C = CONFIG.coins;
    const coins = big ? C.boss : e.elite ? C.elite : Math.random() < C.chance ? 1 : 0;
    if (coins) this.addCoins(coins, e.x, e.y + e.height, e.z);
    else if (!big && Math.random() < CONFIG.drops.heartChance * this.heartMul) this.pickups.heart(e.x, e.y, e.z);
    this.dungeon.onEnemyKilled(e, this);
    this.countStreak(e);
    // 방의 마지막 적: 느린 화면 + 화면 당김 + 큰 소리
    if (this.dungeon.isFinalKill(e, this)) {
      const F = CONFIG.feel.finisher;
      this.slowT = big ? F.bossTime : F.time;
      this.punch = big ? 1.5 : 1;
      this.onFinisher(big);
      this.shake(big ? 1.2 : 0.6);
      sfx('finale', big ? 1.2 : 0.9);
      this.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xffffff, big ? 60 : 30, big ? 9 : 6, 0.12, 0.9, 2);
    }
  }

  addCoins(n: number, x: number, y: number, z: number) {
    this.stats.coins += n;
    this.stats.coinsEarned += n;
    this.particles.burst(x, y, z, 0xffd040, Math.min(20, 3 + n), 2.5, 0.1, 0.5, 3);
    if (n > 1) this.ui.floatText(`+${n} 동전`, x, y + 0.4, z, 'coin');
  }

  /** 연속 처치·연계 표시 (오른쪽 숫자). 친구 화면에도 보낸다 */
  showStreak() {
    const n = this.streak.n >= CONFIG.feel.streak.show ? this.streak.n : 0;
    const c = this.chain.n >= 2 ? this.chain.n : 0;
    this.ui.streak(n, c);
    this.onStreak(n, c);
  }

  /** 원소 반응이 터졌다: 연계 횟수 */
  countChain() {
    const k = this.chain;
    k.n = k.t > 0 ? k.n + 1 : 1;
    k.t = CONFIG.feel.chain.window;
    this.showStreak();
  }

  /** 연속 처치: 이어질수록 소리가 높아지고, 일정 수마다 협동 게이지 보상 */
  private countStreak(e: Enemy) {
    const S = CONFIG.feel.streak, k = this.streak;
    k.n = k.t > 0 ? k.n + 1 : 1;
    this.stats.maxStreak = Math.max(this.stats.maxStreak, k.n);
    k.t = S.window;
    if (k.n >= S.show) audio.streak(k.n);
    this.showStreak();
    if (k.n % S.every === 0) {
      this.addCoopGauge(S.gauge);
      this.ui.floatText(`${k.n} 연속! 협동 게이지 +${S.gauge}`, e.x, e.y + e.height + 1, e.z, 'hint');
      sfx('combo', 0.7);
    }
  }

  /** ✋ 저스트 회피: 회피 직후 무적 중에 공격을 피하면 잔상 + 반짝 소리 (회피 한 번에 한 번) */
  justDodge(p: Player) {
    if (p.justT <= 0 || p.justUsed) return;
    p.justUsed = true;
    const c = p.color;
    for (let k = 0; k < 3; k++) this.particles.burst(p.x - p.dodgeX * k * 0.5, p.y + 0.6, p.z - p.dodgeZ * k * 0.5, c, 6, 0.6, 0.2, 0.35, 0.5);
    this.particles.ring(p.x, p.y + 0.1, p.z, 0xffffff, 1.4, 20);
    sfx('justDodge');
    this.punch = Math.max(this.punch, 0.6);
  }

  damagePlayer(p: Player, amount: number, fromX: number, fromZ: number, ignoreIframes = false) {
    if (p.riding) return; // 🤝 합체체에 탄 사람은 맞지 않는다 (몸이 대신 맞는다)
    if (p.alive() && p.iframes > 0 && !ignoreIframes) this.justDodge(p);
    if (!p.alive() || ((p.iframes > 0 || p.invulnT > 0) && !ignoreIframes)) return;
    const pm = pathHurtMul(p, fromX, fromZ, this);
    if (pm <= 0) { sfx('blocked', 0.5); this.ui.floatText('막음', p.x, p.y + 1.6, p.z, 'block'); return; }
    amount *= pm;
    amount *= p.armor * p.damageTakenMul() * this.curse * passiveDamageMul(p, this) * (p.has('guard') ? CONFIG.tree.duel.guard : 1) * warmMul(p, this) * (this.mech?.takenMul(p) ?? 1);
    // 🤝 합체체: 막기·요새
    const merged = this.merge.body === p;
    if (merged) { amount = this.merge.hurt(amount, this); if (amount <= 0) return; }
    // 보호막이 먼저 막는다
    if (p.shield > 0) {
      const absorb = Math.min(p.shield, amount);
      p.shield -= absorb;
      amount -= absorb;
      this.particles.burst(p.x, p.y + 0.9, p.z, 0xb08850, 6, 2.5, 0.12, 0.4, 2);
      if (p.shield <= 0) { p.shieldT = 0; sfx('rock', 0.7); }
      emberShieldHit(p, this, p.shield <= 0);
      if (amount <= 0) { sfx('blocked', 0.5); this.ui.floatText('막음', p.x, p.y + 1.6, p.z, 'block'); return; }
    }
    const before = p.hp;
    { const a = (this.stats.hurt ??= [0, 0]); a[p.index] = (a[p.index] ?? 0) + Math.round(amount); }
    p.hp -= Math.round(amount);
    p.feel('hurt', CONFIG.face.hurt);
    // 🍧 꽁꽁 빙수: 위험할 때 저절로 한 그릇 (학교 마을에서 산 것)
    const IC = CONFIG.town.ice;
    if (p.hp > 0 && p.hp < p.maxHp * IC.at && townSave.data.ice > 0) {
      townSave.data.ice--;
      townSave.save();
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * IC.heal);
      sfx('heal');
      this.ui.floatText('🍧 빙수!', p.x, p.y + 2.2, p.z, 'hint');
    }
    if (p.hp > 0 && before > p.maxHp * CONFIG.story.lowHp && p.hp <= p.maxHp * CONFIG.story.lowHp) this.onBark('lowHp', p);
    sfx('hurt');
    p.flash = CONFIG.feel.flashTime * 1.5;
    p.iframes = Math.max(p.iframes, 0.35);
    if ((fromX !== p.x || fromZ !== p.z) && !(merged && amount < CONFIG.merge.flinchUnder)) p.knock(p.x - fromX, p.z - fromZ, p.armor < 1 ? 2.5 : 5);
    this.shake(0.3);
    this.particles.burst(p.x, p.y + 0.6, p.z, 0xff4040, 8, 3, 0.1, 0.4, 2);
    this.ui.floatText(`-${Math.round(amount)}`, p.x, p.y + 1.6, p.z, 'hurt');
    passiveOnHurt(p, this);
    if (p.hp <= 0 && merged) { this.merge.ko(this); return; }
    if (p.hp <= 0) {
      p.goDown(this);
      const mate = this.players.find((q) => q !== p && q.alive());
      if (mate) this.onBark('partnerDown', mate, true);
    }
  }

  /**
   * 원소가 액체 칸에 닿았다: 얼음 = 얼려서 다리 / 불 = 물은 증발시켜 얕은 바닥, 용암 위 얼음은 녹인다 / 대지 = 징검돌.
   * 반환: 건널 수 있게 바뀌었는지
   */
  liquidHit(cx: number, cz: number, element: Element | 'heavy') {
    const g = this.grid, T = CONFIG.terrain;
    if (!g.isLiquid(cx, cz)) return false;
    const i = g.idx(cx, cz);
    if (element === 'ice') return g.freeze(cx, cz);
    if (element === 'earth') {
      const fresh = g.freeze(cx, cz, T.stoneTime, Bridge.STONE);
      if (fresh) this.particles.burst(cx, 0, cz, 0x9a8060, 6, 2, 0.14, 0.5, 3);
      return fresh;
    }
    if (element !== 'fire') return false;
    if (g.isWater(cx, cz)) {
      if (g.frozen[i] > 0 && (g.bridge[i] === Bridge.LOG || g.bridge[i] === Bridge.VINE)) return false;
      const fresh = g.frozen[i] <= 0 || g.bridge[i] !== Bridge.DRY;
      g.frozen[i] = Math.max(g.frozen[i], T.dryTime);
      g.bridge[i] = Bridge.DRY;
      if (fresh) { this.particles.burst(cx, 0.2, cz, 0xf4f8ff, 6, 2, 0.2, 0.7, 3); sfx('evaporate', 0.5); }
      return fresh;
    }
    if (g.melt(cx, cz)) this.particles.burst(cx, 0.2, cz, 0xf0f8ff, 5, 2, 0.15, 0.5, 2);
    return false;
  }

  /** 범위 공격: 적 피해 + 지형 반응 (불: 얼음 녹이기·횃불 점화 / 얼음: 액체 얼리기) */
  explode(x: number, z: number, r: number, dmg: number, element: Element, by: Player | undefined, o: { burn?: number; chill?: number; shock?: number; press?: number; gust?: number; wet?: number; stun?: number; knock?: number; kind: string; quiet?: boolean; statusBy?: Player; heavy?: boolean }) {
    // ✨ 원소마다 다른 폭발 모양 (content/fx.ts)
    this.particles.fx(o.quiet ? `${element}_hit` : `${element}_big`, x, 0.5, z, o.quiet ? 1 : r * 0.6);
    if (element === 'fire' && !o.quiet) this.shake(0.35);
    for (const e of [...this.enemies]) {
      if (e.dead || Math.hypot(e.x - x, e.z - z) > r + e.radius) continue;
      this.damageEnemy(e, dmg * (by?.mods.damage ?? 1), { by, element, kind: o.kind, burn: o.burn, chill: o.chill, shock: o.shock, press: o.press, gust: o.gust, wet: o.wet, stun: o.stun, knock: o.knock, fromX: x, fromZ: z, quiet: o.quiet, big: !o.quiet, statusBy: o.statusBy, heavy: o.heavy });
    }
    const g = this.grid;
    for (let cz = Math.round(z - r); cz <= Math.round(z + r); cz++)
      for (let cx = Math.round(x - r); cx <= Math.round(x + r); cx++) {
        if (Math.hypot(cx - x, cz - z) > r + 0.3) continue;
        this.liquidHit(cx, cz, element);
        if ((by || element === 'fire') && g.get(cx, cz) === Tile.ICE) this.dungeon.damageIce(cx, cz, dmg, this, element);
      }
    this.dungeon.features.hitCratesIn(x, z, r, dmg, this);
    if (by) this.dungeon.hazards.hitElement(x, z, r, element, this, by);
    if (element === 'fire') this.iceWalls.meltRadius(x, z, r, this);
    // 횃불: 불·번개가 붙인다
    if (by && (element === 'fire' || element === 'lightning')) this.dungeon.tryIgnite(x, z, this, r);
    // 🌿 기믹: 원소 + 부수는 힘 (곰돌의 강타 폭발은 'heavy')
    this.dungeon.gimmicks.touch(x, z, r, o.heavy && element === 'none' ? 'heavy' : element, CONFIG.props.breakPower.kind[o.kind] ?? 0, this);
  }
}
