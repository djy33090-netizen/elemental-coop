// 🛤️ 빙냥·곰돌·찌릿·토리·산들의 두 갈래 길 스킬과 길 효과 (docs/skilltree.md). 수치는 config.paths.<캐릭터>.
// 스킬은 화면에 예고 원·번개·파티클로만 보여서 온라인 친구 화면에도 저절로 보인다.
// 길 효과는 World·Projectiles·reactions·Resonance·Fusion의 정해진 자리에서 아래 path* 함수로 불린다 (방장·혼자만).
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { ELEMENT_COLOR, applyChill, applyShock, applyPress, freeze } from '../status/Status';
import { stillTime } from '../content/passives';
import { iceSpear } from './iceSkills';
import { fireAfterUlt } from './fireTree';
import { owlMarkMul, owlHit } from './owlSkills';
import { octoHit } from './octoSkills';
import { turtleHit } from './turtleSkills';
import { raccoonHit } from './raccoonSkills';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World, DamageOpts } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Proj } from '../entities/Projectiles';
import type { CharacterId } from '../content/characters/types';
import type { TreeFlag } from '../content/skilltree';

const C = () => CONFIG.paths;

/** 이 캐릭터이고 이것을 골랐는가 */
const pk = (p: Player | null | undefined, kind: CharacterId, f: string) => !!p && p.kind === kind && !!p.has?.(f as TreeFlag);
/** 살아 있는 플레이어 중 이 캐릭터·선택을 가진 사람 */
function holder(w: World, kind: CharacterId, f: string): Player | null {
  for (const p of w.players) if (p.alive() && pk(p, kind, f)) return p;
  return null;
}
function mateOf(p: Player, w: World): Player | null {
  let best: Player | null = null, bd = 1e9;
  for (const q of w.players) { if (q === p || !q.alive()) continue; const d = p.dist(q); if (d < bd) { bd = d; best = q; } }
  return best;
}
/** 꾹 눌러 정한 자리(사거리 안), 아니면 앞쪽 ahead칸 */
function target(p: Player, range: number, ahead: number) {
  let x: number, z: number;
  if (p.castAimed) { x = p.aimPoint.x; z = p.aimPoint.z; } else { x = p.x + Math.sin(p.aimAngle) * ahead; z = p.z + Math.cos(p.aimAngle) * ahead; }
  const d = Math.hypot(x - p.x, z - p.z);
  if (d > range) { x = p.x + ((x - p.x) / d) * range; z = p.z + ((z - p.z) / d) * range; }
  return { x, z };
}
const lv = (w: World, x: number, z: number) => w.grid.levelAt(Math.round(x), Math.round(z));
const live = (e: Enemy) => !e.dead && !e.untargetable;
/** 두 사람(살아 있는 플레이어)의 가운데 */
function center(w: World, p: Player) {
  let x = 0, z = 0, n = 0;
  for (const q of w.players) if (q.alive()) { x += q.x; z += q.z; n++; }
  return n ? { x: x / n, z: z / n } : { x: p.x, z: p.z };
}
/** 가운데를 둘러싼 고리 칸 */
function ringCells(cx: number, cz: number, r: number) {
  const out: { x: number; z: number }[] = [];
  const n = Math.ceil(r * Math.PI * 2 * 1.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.round(cx + Math.cos(a) * r), z = Math.round(cz + Math.sin(a) * r);
    if (!out.some((c) => c.x === x && c.z === z)) out.push({ x, z });
  }
  return out;
}

// ── 사람마다의 길 상태 (처음 쓸 때 한 번 만든다) ──
interface PState { guard: number; roar: number; song: number; fence: number; fort: number; fortX: number; fortZ: number; buff: number; heal: number; healTick: number; fenceTick: number; fortTick: number; lx: number; lz: number; run: number; charged: boolean; spend: number; iceGuard: number }
const states = new Map<Player, PState>();
function st(p: Player): PState {
  let s = states.get(p);
  if (!s) { s = { guard: 0, roar: 0, song: 0, fence: 0, fort: 0, fortX: 0, fortZ: 0, buff: 0, heal: 0, healTick: 0, fenceTick: 0, fortTick: 0, lx: p.x, lz: p.z, run: 0, charged: false, spend: 0, iceGuard: 0 }; states.set(p, s); }
  return s;
}

// ── 설치물 (미리 만든 칸을 돌려 쓴다) ──
interface Spot { on: boolean; x: number; z: number; t: number; tick: number; by: Player | null; n: number; a: number }
const mk = (n: number): Spot[] => Array.from({ length: n }, () => ({ on: false, x: 0, z: 0, t: 0, tick: 0, by: null, n: 0, a: 0 }));
const traps = mk(24), rods = mk(8), lanes = mk(4), seeds = mk(16);
let serial = 0;
function put(pool: Spot[], by: Player, max: number, x: number, z: number, t: number, a = 0) {
  const mine = pool.filter((s) => s.on && s.by === by).sort((u, v) => u.n - v.n);
  while (mine.length >= max) mine.shift()!.on = false;
  const s = pool.find((o) => !o.on) ?? pool[0];
  Object.assign(s, { on: true, x, z, t, tick: 0, by, n: ++serial, a });
  return s;
}
/** 갇힌 적 (얼음 감옥) */
interface Jail { e: Enemy | null; t: number; by: Player | null }
const jails: Jail[] = Array.from({ length: 8 }, () => ({ e: null, t: 0, by: null }));
let pathGrid: unknown = null;

// ═════════════ ❄️ 빙냥 ═════════════
const CI = CONFIG.paths.ice;

/** 2a 서리 도약: 뒤로 물러나며 발밑 빙판 (꾹 눌러 정하면 그쪽으로) */
export const frostLeap: SkillDef = {
  id: 'leap', name: '서리 도약', icon: '🐾', cooldown: CI.leap.cooldown, lock: 0.1,
  aim: { kind: 'dash', range: CI.leap.distance },
  execute(p, w) {
    const L = C().ice.leap;
    const a = p.castAimed ? Math.atan2(p.aimPoint.x - p.x, p.aimPoint.z - p.z) : p.aimAngle + Math.PI;
    w.zones.addFrostPatch(p.x, p.z, L.patchR, L.patchT, p, w);
    const sp = L.distance / L.time;
    p.dashT = L.time; p.dashVX = Math.sin(a) * sp; p.dashVZ = Math.cos(a) * sp;
    p.iframes = Math.max(p.iframes, L.time + 0.1);
    w.particles.burst(p.x, 0.4, p.z, 0xd8f8ff, 16, 3, 0.12, 0.5, 2);
    // 6b: 도약 뒤 얼음창 하나 공짜
    if (p.has('L6b')) w.later(L.time + 0.05, () => { if (p.alive()) iceSpear.execute(p, w); });
    sfx('frostLeap', 0.7);
    return true;
  },
};

/** 2b 얼음 감옥: 한 적(6a 둘)을 가둔다. 갇힌 적은 반응에 약하다 */
export const icePrison: SkillDef = {
  id: 'prison', name: '얼음 감옥', icon: '🧊', cooldown: CI.prison.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: CI.prison.range, radius: 1.2 },
  execute(p, w) {
    const P = C().ice.prison, at = target(p, P.range, 4);
    const list = w.enemies.filter((e) => live(e) && Math.hypot(e.x - p.x, e.z - p.z) <= P.range + e.radius)
      .sort((u, v) => Math.hypot(u.x - at.x, u.z - at.z) - Math.hypot(v.x - at.x, v.z - at.z));
    const n = Math.min(list.length, p.has('L6a') ? 2 : 1);
    if (!n) return false;
    for (let i = 0; i < n; i++) {
      const e = list[i];
      if (e.boss) applyChill(e, w, p, P.bossChill); else freeze(e, w, p);
      const j = jails.find((q) => !q.e) ?? jails[0];
      j.e = e; j.t = P.time; j.by = p;
      w.telegraphs.circle(e.x, e.y, e.z, e.radius + 0.6, P.time, 0x9ae0ff);
      w.particles.burst(e.x, e.y + 0.8, e.z, 0xd8f8ff, 18, 2.5, 0.14, 0.6, 2);
    }
    sfx('icePrison', 0.8);
    return true;
  },
};

/** 5b 얼음 성채: 둘을 둘러싼 얼음 성벽 (안에서 쏘는 얼음·번개·바람은 지나간다) */
export const iceFort: SkillDef = {
  id: 'fort', name: '얼음 성채', icon: '🏰', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: CI.fort.radius },
  execute(p, w) {
    const F = C().ice.fort, c = center(w, p), t = F.time * p.ultLen;
    w.iceWalls.place(ringCells(c.x, c.z, F.radius), F.hp, t, w);
    w.telegraphs.circle(c.x, lv(w, c.x, c.z), c.z, F.radius, t, 0x9ae0ff);
    w.explode(c.x, c.z, F.radius, F.burst, 'ice', p, { chill: 40, knock: 3, kind: 'fort' });
    // 10a 절대영도: 성채가 끝날 때 둘레의 적 모두 빙결
    if (p.has('L10a')) w.later(t, () => {
      for (const e of w.enemies) if (live(e) && Math.hypot(e.x - c.x, e.z - c.z) <= F.radius * 1.8) applyChill(e, w, p, CONFIG.chill.max);
      w.particles.ring(c.x, 0.3, c.z, 0xd8f8ff, F.radius * 1.8, 40);
      sfx('freeze', 0.9);
    });
    sfx('iceFort'); w.shake(0.3);
    return true;
  },
};

// ═════════════ 🐻 곰돌 ═════════════
const CW = CONFIG.paths.warrior;

/** 1b 방패 들기: 잠깐 앞쪽 공격을 막는다. 막을 때마다 다음 베기가 강타 */
export const shieldUp: SkillDef = {
  id: 'guard', name: '방패 들기', icon: '🛡️', cooldown: CW.guard.cooldown, lock: 0.1,
  aim: { kind: 'cone', range: 2, arc: CW.guard.arc / 2 },
  execute(p, w) {
    st(p).guard = C().warrior.guard.time;
    p.facing = p.aimAngle;
    w.particles.fx('guard', p.x, p.y + 0.1, p.z);
    sfx('shieldUp');
    return true;
  },
};

/** 곰돌의 내려찍기 한 번 */
function slamHit(p: Player, w: World, x: number, z: number) {
  const S = C().warrior.slam;
  for (const e of [...w.enemies]) {
    if (!live(e) || Math.hypot(e.x - x, e.z - z) > S.radius + e.radius) continue;
    w.damageEnemy(e, S.damage * p.mods.damage, { by: p, element: 'none', kind: 'slam', heavy: true, big: true, stun: S.stun, knock: 4, fromX: x, fromZ: z });
  }
  w.particles.ring(x, 0.2, z, 0xffd080, S.radius, 28);
  w.particles.burst(x, 0.2, z, 0x8a7a6a, 22, 5, 0.18, 0.6, 6);
  sfx('bossSlam', 0.6); w.shake(0.5); w.hitstop(0.06);
}
/** 2a 내려찍기: 정한 곳으로 뛰어올랐다 내려찍는다 (6a 한 번 더, 6b 균열) */
export const slam: SkillDef = {
  id: 'slam', name: '내려찍기', icon: '🔨', cooldown: CW.slam.cooldown, lock: 0.3,
  aim: { kind: 'circle', range: CW.slam.range, radius: CW.slam.radius },
  execute(p, w) {
    const S = C().warrior.slam, at = target(p, S.range, 2.5), T = 0.32;
    const d = Math.hypot(at.x - p.x, at.z - p.z), a = Math.atan2(at.x - p.x, at.z - p.z);
    p.dashT = T; p.dashVX = Math.sin(a) * d / T; p.dashVZ = Math.cos(a) * d / T;
    p.facing = a;
    p.iframes = Math.max(p.iframes, T + 0.1);
    w.telegraphs.circle(at.x, lv(w, at.x, at.z), at.z, S.radius, T, 0xffd070);
    w.later(T, () => {
      if (!p.alive()) return;
      slamHit(p, w, p.x, p.z);
      const x = p.x, z = p.z;
      if (p.has('L6a')) w.later(S.again, () => { if (p.alive()) slamHit(p, w, x, z); });
      if (p.has('L6b')) {
        w.telegraphs.circle(x, lv(w, x, z), z, S.radius, S.crackT, 0xc08040);
        for (let k = 1; k <= Math.round(S.crackT / S.crackEvery); k++) w.later(k * S.crackEvery, () => {
          w.explode(x, z, S.radius, S.crackDamage, 'none', p, { press: CONFIG.status.pressTime, kind: 'crack', quiet: true });
        });
      }
    });
    sfx('leapSlam', 0.6);
    return true;
  },
};

/** 5b 수호의 포효: 둘 다 받는 피해 절반, 주변 적 기절 */
export const guardRoar: SkillDef = {
  id: 'roar', name: '수호의 포효', icon: '🦁', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: CW.roar.radius },
  execute(p, w) {
    const R = C().warrior.roar;
    st(p).roar = R.time * p.ultLen;
    for (const e of w.enemies) if (live(e) && p.dist(e) <= R.radius + e.radius) e.stun = Math.max(e.stun, e.boss ? R.stun * 0.3 : R.stun);
    w.explode(p.x, p.z, R.radius, R.burst, 'none', p, { knock: 4, kind: 'roar', quiet: true });
    for (const q of w.players) if (q.alive()) w.particles.fx('guard', q.x, q.y + 0.1, q.z);
    w.particles.fx('shout', p.x, 0.3, p.z, R.radius / 2);
    sfx('guardRoar'); w.shake(0.6);
    return true;
  },
};

// ═════════════ ⚡ 찌릿 ═════════════
const CN = CONFIG.paths.nova;
const trapMax = (p: Player) => (p.has('L3a') ? C().nova.trap.max3a : C().nova.trap.max) * (p.fullB ? 2 : 1);
const rodMax = (p: Player) => (p.has('L6a') ? 2 : 1) * (p.fullB ? 2 : 1);

/** 1b 전기 덫: 밟으면 터지는 덫 (최대 3개, 3a 5개) */
export const shockTrap: SkillDef = {
  id: 'trap', name: '전기 덫', icon: '🪤', cooldown: CN.trap.cooldown, lock: 0.1,
  aim: { kind: 'circle', range: CN.trap.range, radius: CN.trap.trigger },
  execute(p, w) {
    const T = C().nova.trap, at = target(p, T.range, 2);
    if (w.grid.isHole(Math.round(at.x), Math.round(at.z))) return false;
    put(traps, p, trapMax(p), at.x, at.z, T.life);
    w.particles.burst(at.x, 0.3, at.z, 0xfff080, 10, 2, 0.1, 0.4, 1);
    sfx('spark', 0.5);
    sfx('trapSet');
    return true;
  },
};
function placeRod(p: Player, w: World, x: number, z: number) {
  put(rods, p, rodMax(p), x, z, C().nova.rod.time);
  w.bolt(x, lv(w, x, z) + 6, z, x, lv(w, x, z) + 0.1, z, 0xfff080);
  w.particles.burst(x, 1, z, 0xfff080, 16, 3, 0.12, 0.5, 2);
}
/** 2b 피뢰침: 꽂아 두면 주변에 번개가 주기적으로 떨어짐 (6a 두 개) */
export const lightningRod: SkillDef = {
  id: 'rod', name: '피뢰침', icon: '📍', cooldown: CN.rod.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: CN.rod.range, radius: CN.rod.radius },
  execute(p, w) {
    const R = C().nova.rod, at = target(p, R.range, 2);
    if (w.grid.isHole(Math.round(at.x), Math.round(at.z))) return false;
    placeRod(p, w, at.x, at.z);
    sfx('rodSet', 0.4);
    return true;
  },
};
/** 5b 뇌운 기둥: 설치물(덫·피뢰침)과 찌릿을 번개 울타리로 잇는다 */
export const stormFence: SkillDef = {
  id: 'fence', name: '뇌운 기둥', icon: '🌩️', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: CN.field },
  execute(p, w) {
    st(p).fence = C().nova.fence.time * p.ultLen;
    // 설치물이 하나도 없으면 발밑에 피뢰침 하나
    if (!traps.some((s) => s.on && s.by === p) && !rods.some((s) => s.on && s.by === p)) placeRod(p, w, p.x, p.z);
    sfx('fenceBuzz'); w.shake(0.35);
    return true;
  },
};

// ═════════════ 🌰 토리 ═════════════
const CT = CONFIG.paths.terra;

/** 1b 바위 기둥: 원하는 곳에 바위 (벽·디딤돌). 강·용암이면 징검돌 */
export const stonePillar: SkillDef = {
  id: 'pillar', name: '바위 기둥', icon: '🗿', cooldown: CONFIG.terra.pillar.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: CONFIG.terra.pillar.range, radius: 0.6 },
  execute(p, w) {
    const at = target(p, CONFIG.terra.pillar.range, 2.5), cx = Math.round(at.x), cz = Math.round(at.z);
    // 액체: 십자 모양 징검돌
    if (w.grid.isLiquid(cx, cz)) {
      let n = 0;
      for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (w.liquidHit(cx + dx, cz + dz, 'earth')) n++;
      sfx('pillarRise', 0.7);
      return n > 0;
    }
    const a = p.aimAngle, px = Math.round(Math.cos(a)), pz = -Math.round(Math.sin(a));
    const cells = p.has('L3a') ? [[cx, cz], [cx + px, cz + pz]] : [[cx, cz]];
    let ok = 0;
    for (const [x, z] of cells) if (w.iceWalls.placeRock(x, z, p, w)) {
      ok++;
      w.particles.fx('upheave', x, 0.3, z, 0.6);
      // 3b: 솟을 때 적을 띄움
      if (p.has('L3b')) {
        const L = C().terra.launch;
        for (const e of [...w.enemies]) if (live(e) && Math.hypot(e.x - x, e.z - z) <= L.radius + e.radius)
          w.damageEnemy(e, L.damage * p.mods.damage, { by: p, element: 'earth', kind: 'launch', press: CONFIG.status.pressTime, stun: L.stun, knock: 5, fromX: x, fromZ: z });
      }
    }
    if (ok) sfx('rock', 0.8);
    return ok > 0;
  },
};

/** 바위 하나가 떨어진다 (6b면 앞으로 굴러간다) */
function dropRock(p: Player, w: World, x: number, z: number, dir: number) {
  const R = C().terra.rockfall, y = lv(w, x, z);
  w.telegraphs.circle(x, y, z, R.radius, R.delay, 0xc08040);
  w.later(R.delay, () => {
    w.particles.burst(x, y + 3, z, 0x8a6a4a, 10, 2, 0.3, 0.6, 8);
    w.explode(x, z, R.radius, R.damage, 'earth', p, { press: CONFIG.status.pressTime, stun: 0.4, knock: 4, kind: 'rockfall' });
    w.particles.ring(x, y + 0.2, z, 0xd0a060, R.radius, 24);
    sfx('quake', 0.6); w.shake(0.4);
    if (p.has('L6b')) for (let k = 1; k <= R.roll; k++) w.later(k * R.rollEvery, () => {
      const rx = x + Math.sin(dir) * k, rz = z + Math.cos(dir) * k;
      if (!w.grid.projectilePasses(Math.round(rx), Math.round(rz), y + 0.5)) return;
      w.particles.burst(rx, y + 0.4, rz, 0x9a7a5a, 6, 2, 0.16, 0.4, 3);
      w.explode(rx, rz, 1.2, R.damage * 0.35, 'earth', p, { press: CONFIG.status.pressTime, knock: 3, kind: 'roll', quiet: true });
    });
  });
}
/** 2a 바위 낙하: 하늘에서 큰 바위 (6a 세 개) */
export const rockfall: SkillDef = {
  id: 'rockfall', name: '바위 낙하', icon: '☄️', cooldown: CT.rockfall.cooldown, lock: 0.2,
  aim: { kind: 'circle', range: CT.rockfall.range, radius: CT.rockfall.radius },
  execute(p, w) {
    const R = C().terra.rockfall, at = target(p, R.range, 4), a = p.aimAngle;
    dropRock(p, w, at.x, at.z, a);
    if (p.has('L6a')) for (const s of [-1, 1]) {
      const sx = at.x + Math.cos(a) * R.spread * s, sz = at.z - Math.sin(a) * R.spread * s;
      w.later(0.15, () => dropRock(p, w, sx, sz, a));
    }
    sfx('rockfallCall', 0.6);
    return true;
  },
};

/** 5b 돌의 요새: 둘을 감싸는 바위벽 고리, 안의 적 기절 */
export const stoneFortress: SkillDef = {
  id: 'fortress', name: '돌의 요새', icon: '🏯', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: CT.fortress.radius },
  execute(p, w) {
    const F = C().terra.fortress, c = center(w, p), s = st(p);
    s.fort = F.time * p.ultLen; s.fortX = c.x; s.fortZ = c.z; s.fortTick = 0;
    w.iceWalls.place(ringCells(c.x, c.z, F.radius), F.hp, s.fort, w, true);
    w.explode(c.x, c.z, F.radius, F.burst, 'earth', p, { press: CONFIG.status.pressTime, kind: 'fortress' });
    w.telegraphs.circle(c.x, lv(w, c.x, c.z), c.z, F.radius, s.fort, 0xc08040);
    w.particles.fx('upheave', c.x, 0.3, c.z, F.radius / 2);
    sfx('stoneFort'); w.shake(0.6);
    return true;
  },
};

// ═════════════ 🍃 산들 ═════════════
const CA = CONFIG.paths.wind;

/** 1b 순풍의 길: 바람 길을 깔아 지나가는 짝이 빨라짐 (3a 두 개, 3b 적 투사체를 흘림) */
export const windPath: SkillDef = {
  id: 'windpath', name: '순풍의 길', icon: '🎐', cooldown: CA.path.cooldown, lock: 0.1,
  aim: { kind: 'line', range: CA.path.length, width: CA.path.width },
  execute(p, w) {
    const P = C().wind.path;
    put(lanes, p, p.has('L3a') ? 2 : 1, p.x, p.z, P.time, p.aimAngle);
    for (let d = 0; d < P.length; d += 0.8) w.particles.burst(p.x + Math.sin(p.aimAngle) * d, 0.3, p.z + Math.cos(p.aimAngle) * d, 0xc8ffe0, 2, 1.5, 0.1, 0.5, 0);
    sfx('windPath');
    return true;
  },
};
/** 바람 길 안인가 */
function inLane(l: Spot, x: number, z: number) {
  const P = C().wind.path, dx = x - l.x, dz = z - l.z, sx = Math.sin(l.a), sz = Math.cos(l.a);
  const along = dx * sx + dz * sz;
  return along >= -0.5 && along <= P.length + 0.5 && Math.abs(dx * sz - dz * sx) <= P.width;
}

/** 2b 깃털 도약: 둘 다 잠깐 떠올라 피해 무시 (6a 두 번, 6b 착지 충격파) */
export const featherJump: SkillDef = {
  id: 'feather', name: '깃털 도약', icon: '🪶', cooldown: CA.feather.cooldown, lock: 0.1,
  aim: { kind: 'self', range: 0, radius: CA.feather.radius },
  execute(p, w) {
    const F = C().wind.feather;
    for (const q of w.players) if (q.alive()) {
      q.invulnT = Math.max(q.invulnT, F.time);
      w.particles.burst(q.x, q.y + 0.4, q.z, 0xffffff, 14, 2.5, 0.12, 0.6, -4);
    }
    if (p.has('L6b')) w.later(F.time, () => {
      for (const q of w.players) if (q.alive()) {
        w.explode(q.x, q.z, F.radius, F.damage, 'wind', p, { gust: CONFIG.status.gustTime, knock: F.knock, kind: 'feather' });
        w.particles.ring(q.x, 0.2, q.z, 0xc8ffe0, F.radius, 22);
      }
      sfx('gust', 0.6);
    });
    sfx('featherUp');
    return true;
  },
};

/** 5b 바람의 노래: 둘 다 재사용 대기 절반 + 빠름 */
export const songOfWind: SkillDef = {
  id: 'song', name: '바람의 노래', icon: '🎶', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: 3 },
  execute(p, w) {
    const S = C().wind.song;
    st(p).song = S.time * p.ultLen;
    w.explode(p.x, p.z, S.radius, S.burst, 'wind', p, { gust: CONFIG.status.gustTime, knock: 5, kind: 'song' });
    for (const q of w.players) if (q.alive()) {
      for (const s of q.slots) s.cd *= C().wind.song.cd;
      w.particles.burst(q.x, q.y + 1, q.z, 0xa8ffd0, 24, 3, 0.14, 0.7, -1.5);
    }
    sfx('windSong');
    return true;
  },
};

// ═════════════ 길 효과 훅 ═════════════

/** 냉기 줄기 모양 (빙냥 7레벨): [폭, 거리, 냉기] 배율 */
export function streamShape(p: Player, w: World): [number, number, number] {
  const S = C().ice.stream, narrow = p.has('L7a'), wide = p.has('L7b');
  return [narrow ? S.narrow : wide ? S.wide : 1, wide ? S.wideRange : 1, (narrow ? S.narrowChill : 1) * iceChillMul(p, w)];
}
/** 빙냥 4b: 짝이 가까우면 냉기가 빨리 쌓인다 */
export function iceChillMul(p: Player, w: World) {
  if (!pk(p, 'ice', 'L4b')) return 1;
  const T = C().ice.together, m = mateOf(p, w);
  return m && p.dist(m) <= T.range ? T.chill : 1;
}

/** 플레이어가 받는 피해 배율 (0이면 막음): 방패·포효·든든한 등·뿌리 */
export function pathHurtMul(p: Player, fx: number, fz: number, w: World): number {
  let m = 1;
  const G = C().warrior.guard;
  for (const q of w.players) {
    if (!q.alive()) continue;
    const s = states.get(q);
    if (q.kind === 'warrior') {
      if (s && s.guard > 0) {
        if (q === p) {
          let da = Math.atan2(fx - p.x, fz - p.z) - p.facing;
          da = Math.atan2(Math.sin(da), Math.cos(da));
          if ((fx !== p.x || fz !== p.z) && Math.abs(da) <= G.arc) {
            (p as unknown as { combo: number }).combo = 2; // 강타 충전
            w.particles.burst(p.x + Math.sin(p.facing) * 0.6, p.y + 1, p.z + Math.cos(p.facing) * 0.6, 0xffd070, 8, 3, 0.1, 0.3, 1);
            return 0;
          }
        } else if (q.has('L3a') && q.dist(p) <= G.mateRange) m *= G.mateMul;
      }
      if (s && s.roar > 0) m *= C().warrior.roar.mul;
      if (q !== p && q.has('L4b') && q.dist(p) <= C().warrior.back.range) m *= C().warrior.back.mul;
    }
    if (q.kind === 'terra' && q !== p && q.has('L4b') && q.dist(p) <= C().terra.root.range && stillTime(q) >= CONFIG.passives.terra.still) m *= CONFIG.passives.terra.mul;
  }
  return m;
}

/** 적에게 주는 피해 배율 (반응 뒤). reacted: 이번 공격이 반응을 일으켰는가. 상태이상 양(o)도 여기서 바꾼다 */
export function pathHit(e: Enemy, o: DamageOpts, w: World, reacted: boolean): number {
  const by = o.by;
  let m = by?.pathDmg ?? 1;
  const s = e.status;
  // 얼음 감옥에 갇힌 적
  if (jails.some((j) => j.e === e)) m *= C().ice.prison.mul;
  // 🦉 올빼미 눈 표식: 누구의 공격이든 더 아프다
  m *= owlMarkMul(e, w);
  if (!by) return m;
  const k = by.kind;
  if (k === 'owl') m *= owlHit(e, o, by);
  m *= octoHit(e, o, by, w);
  m *= turtleHit(e, o, by, w);
  m *= raccoonHit(e, o, by, w, reacted);
  if (k === 'ice') {
    if (by.has('L4a') && (s.chill > 0 || s.frozen > 0)) m *= C().ice.crit;
    if (o.chill) o.chill *= iceChillMul(by, w);
    if (by.fullA && o.kind === 'arrow' && s.frozen > 0) for (const sl of by.slots) if (sl.def.id === 'spear') sl.cd = 0;
  }
  // 8a 빙냥 시동: 내가 얼린 적은 짝에게 더 아프다
  if (s.frozen > 0 && s.frozenBy && s.frozenBy !== by && pk(s.frozenBy, 'ice', 'L8a')) m *= C().ice.frozenMul;
  if (k === 'warrior') {
    if (o.heavy && by.has('L4a')) m *= 1 + C().warrior.beast * (1 - by.hp / by.maxHp);
    if (o.heavy && reacted && by.has('L8a')) m *= C().warrior.heavy8;
  } else if (e.stun > 0 && holder(w, 'warrior', 'L8b')) {
    const d = C().warrior.stunned8;
    if (o.chill) o.chill *= d; if (o.burn) o.burn *= d; if (o.shock) o.shock *= d; if (o.press) o.press *= d; if (o.gust) o.gust *= d;
  }
  if (k === 'nova' && by.has('L4a')) {
    const ps = st(by);
    if (ps.charged) {
      m *= C().nova.overcharge.mul;
      if (!ps.spend) ps.spend = w.stats.time + 0.15;
    }
  }
  if (k !== 'nova') {
    // 4b 정전기장 · 6b 피뢰침: 설치물 근처의 적에게 짝의 공격이 감전
    const field = C().nova.field, rod = C().nova.rod.radius;
    if (traps.some((t) => t.on && pk(t.by, 'nova', 'L4b') && Math.hypot(e.x - t.x, e.z - t.z) <= field)
      || rods.some((t) => t.on && (pk(t.by, 'nova', 'L4b') || pk(t.by, 'nova', 'L6b')) && Math.hypot(e.x - t.x, e.z - t.z) <= (pk(t.by, 'nova', 'L6b') ? rod : field))) {
      const nb = traps.find((t) => t.on)?.by ?? rods.find((t) => t.on)?.by ?? null;
      applyShock(e, w, nb);
    }
  }
  if (k === 'terra') {
    if (by.has('L4a')) {
      const Q = C().terra.quake;
      let n = 0;
      for (const o2 of w.enemies) if (!o2.dead && o2.status.press > 0 && Math.hypot(o2.x - by.x, o2.z - by.z) <= Q.range) n++;
      m *= Math.min(Q.max, 1 + n * Q.per);
    }
    if (reacted && by.has('L8a')) m *= C().terra.react8;
  } else if (s.press > 0 && holder(w, 'terra', 'L8b')) m *= C().terra.press8;
  if (k === 'wind') {
    // 4a 칼날 바람: 밀려난 적이 벽에 부딪히면 추가 피해
    if (by.has('L4a') && o.knock && o.knock > 1.5 && !e.heavy) {
      const fx = o.fromX ?? by.x, fz = o.fromZ ?? by.z, d = Math.hypot(e.x - fx, e.z - fz) || 1;
      const nx = (e.x - fx) / d, nz = (e.z - fz) / d;
      w.later(0.2, () => {
        if (e.dead || w.grid.projectilePasses(Math.round(e.x + nx * 0.9), Math.round(e.z + nz * 0.9), e.y + 0.5)) return;
        w.damageEnemy(e, C().wind.slam * by.mods.damage, { by, element: 'none', kind: 'wallSlam', knock: 0, noReact: true });
        w.particles.burst(e.x, e.y + 0.6, e.z, 0xffffff, 8, 3, 0.1, 0.3, 1);
      });
    }
    // 7b 느슨한 바람: 맞은 적을 짝 쪽으로
    if (o.kind === 'blade' && by.has('L7b')) {
      const mt = mateOf(by, w);
      if (mt) { o.fromX = e.x - (mt.x - e.x); o.fromZ = e.z - (mt.z - e.z); o.knock = C().wind.nudge; }
    }
  } else if (s.gust > 0 && holder(w, 'wind', 'L8b')) m *= C().wind.crit8;
  return m;
}

/** 반응이 터졌다 (elementalHit 안): 빙냥 8b · 찌릿 8a·8b */
export function pathReaction(e: Enemy, element: string, by: Player | undefined, w: World) {
  if (!by) return;
  if (pk(by, 'ice', 'L8b') && element === 'ice' && !e.boss && !e.dead) w.later(0, () => { if (!e.dead) freeze(e, w, by); });
  if (pk(by, 'nova', 'L8a') && element === 'lightning') {
    const S = C().nova.spread8;
    w.later(0.1, () => { if (!e.dead) w.chainLightning(e, 30 * S.ratio * by.mods.damage, by); });
  }
  if (by.kind !== 'nova') {
    const E = C().nova.echo8;
    for (const pool of [traps, rods]) for (const t of pool) {
      if (!t.on || !pk(t.by, 'nova', 'L8b') || Math.hypot(e.x - t.x, e.z - t.z) > E.range) continue;
      const nb = t.by!, x = e.x, z = e.z;
      w.later(0.25, () => {
        w.explode(x, z, E.radius, E.damage, 'none', nb, { shock: CONFIG.status.shockTime, kind: 'echo', knock: 2 });
        w.particles.ring(x, 0.4, z, 0xfff080, E.radius, 20);
        sfx('thunder', 0.4);
      });
      return;
    }
  }
}
/** 8a 산들 기폭 · 8b 불멍 기폭: 이번 반응의 범위 배율 */
export function reactionScale(by: Player | undefined, element: string, mateStatus: boolean) {
  if (!mateStatus || !by) return 1;
  if (pk(by, 'fire', 'L8b') && element === 'fire') return C().fire.detonator;
  if (pk(by, 'wind', 'L8a') && element === 'wind') return C().wind.spread8;
  return 1;
}
/** 불멍 8a 시동 (World.damageEnemy가 쓴다) */
export const isFireStarter = (p: Player | null) => pk(p, 'fire', 'L8a');

/** 삼중 공명 9레벨: 끌어모으는 힘·피해 배율 */
export function pathResonance(w: World): { pull: number; mul: number } {
  let pull = 0, mul = 1;
  if (holder(w, 'fire', 'L9a')) pull = C().fire.resonance.pull;
  if (holder(w, 'fire', 'L9b')) mul *= C().fire.resonance.damage;
  return { pull, mul };
}
/** 삼중 공명이 터진 뒤 9레벨 효과 */
export function pathAfterResonance(e: Enemy, x: number, z: number, w: World) {
  const near = (r: number) => w.enemies.filter((o) => live(o) && Math.hypot(o.x - x, o.z - z) <= r + o.radius);
  let p: Player | null;
  if ((p = holder(w, 'ice', 'L9a'))) { const S = C().ice.shatter, q = p; w.later(0.4, () => { w.explode(x, z, S.radius, S.damage, 'ice', q, { chill: CONFIG.chill.perHit, knock: 4, kind: 'shatter9' }); w.particles.burst(x, 1, z, 0xd8f8ff, 40, 6, 0.16, 0.7, 3); sfx('shatter', 0.8); }); }
  if ((p = holder(w, 'ice', 'L9b'))) for (const o of near(CONFIG.resonance.radius)) if (!o.boss) freeze(o, w, p);
  if ((p = holder(w, 'warrior', 'L9a'))) { const R = C().warrior.res9, q = p; w.later(0.3, () => { for (const o of near(R.radius)) w.damageEnemy(o, R.damage * q.mods.damage, { by: q, element: 'none', kind: 'finale', heavy: true, big: true, knock: 3, fromX: x, fromZ: z }); }); }
  if ((p = holder(w, 'nova', 'L9a'))) { const q = p; for (let i = 0; i < C().nova.chain9; i++) w.later(0.1 * (i + 1), () => { if (!e.dead) w.chainLightning(e, CONFIG.resonance.chainDamage * q.mods.damage, q); }); }
  if ((p = holder(w, 'terra', 'L9a'))) { const R = C().terra.crater, q = p; w.later(0.35, () => { w.explode(x, z, R.radius, R.damage, 'earth', q, { press: CONFIG.status.pressTime, knock: 0, kind: 'crater' }); w.particles.ring(x, 0.1, z, 0x7a5a3a, R.radius, 32); sfx('quake', 0.7); }); }
  if ((p = holder(w, 'terra', 'L9b'))) { for (const o of near(CONFIG.resonance.radius * 1.3)) o.stun = Math.max(o.stun, o.boss ? 0.4 : C().terra.ring9.stun); w.particles.ring(x, 0.5, z, 0x9a7a5a, CONFIG.resonance.radius * 1.3, 36); }
  if ((p = holder(w, 'wind', 'L9a'))) { const R = C().wind.wave9, q = p; w.later(0.3, () => { w.explode(x, z, R.radius, R.damage, 'wind', q, { gust: CONFIG.status.gustTime, burn: e.status.burn > 0 ? CONFIG.status.burnTime : undefined, chill: e.status.chill > 0 ? CONFIG.chill.perHit : undefined, shock: e.status.shock > 0 ? CONFIG.status.shockTime : undefined, knock: 2, kind: 'wave9' }); w.particles.ring(x, 0.6, z, 0xc8ffe0, R.radius, 30); }); }
}

/** 합심기를 누를 때: 산들 9b 동료 끌어오기 */
export function pathOnFusionRequest(w: World) {
  const p = holder(w, 'wind', 'L9b');
  if (!p) return;
  for (const q of w.players) if (q !== p && q.alive() && p.dist(q) > CONFIG.fusion.range * 0.5 && p.dist(q) <= C().wind.pull9) {
    const a = Math.atan2(q.x - p.x, q.z - p.z);
    q.setPosition(p.x + Math.sin(a) * 1.2, p.z + Math.cos(a) * 1.2, w);
    w.bolt(p.x, p.y + 1, p.z, q.x, q.y + 1, q.z, 0xc8ffe0);
  }
}
/** 합심기가 터질 때: 곰돌 9b 무적 · 찌릿 9b 피뢰침 */
export function pathOnFusion(x: number, z: number, w: World) {
  if (holder(w, 'warrior', 'L9b')) for (const q of w.players) if (q.alive()) q.invulnT = Math.max(q.invulnT, C().warrior.fusionGuard);
  const n = holder(w, 'nova', 'L9b');
  if (n) placeRod(n, w, x, z);
}

/** 궁극기를 쓴 뒤 */
export function pathAfterUlt(p: Player, w: World) {
  fireAfterUlt(p, w);
  const s = st(p);
  if (pk(p, 'warrior', 'L10b')) {
    const t = p.ultDef.id === 'roar' ? C().warrior.roar.time * p.ultLen : 1.6;
    w.later(t, () => { for (const q of w.players) if (q.alive()) { q.heal(C().warrior.ultHeal, w); w.particles.burst(q.x, q.y + 1, q.z, 0x7dff9a, 14, 2, 0.1, 0.5, -1); } });
  }
  if (pk(p, 'terra', 'L10b')) { s.heal = C().terra.heal10.time * p.ultLen; s.healTick = 0; }
  if (pk(p, 'wind', 'L10b')) s.buff = p.ultDef.id === 'song' ? C().wind.song.time * p.ultLen : CONFIG.wind.eye.duration * p.ultLen;
}

/** 적이 쓰러질 때: 찌릿 완전 각성 A */
export function pathOnKill(w: World) {
  for (const p of w.players) if (p.kind === 'nova' && p.alive() && p.fullA) for (const sl of p.slots) if (sl.def.id === 'blink') sl.cd *= 0.5;
}

/** 투사체가 사라질 때: 산들 7a 부메랑 · 토리 7b 씨앗 */
export function pathProjEnd(p: Proj, w: World) {
  const by = p.by;
  if (!by) return;
  if (p.kind === 'blade' && pk(by, 'wind', 'L7a') && by.alive()) {
    const a = Math.atan2(by.x - p.x, by.z - p.z), d = Math.hypot(by.x - p.x, by.z - p.z);
    w.projectiles.spawn('blade', p.x, p.z, a, CONFIG.wind.blade.speed, Math.min(CONFIG.wind.blade.range, d + 0.5), p.dmg * C().wind.boomerang, 'player', {
      by, element: 'wind', kind: 'bladeBack', gust: CONFIG.status.gustTime, pierce: new Set(), radius: 0.3, knock: 0.8,
    });
  }
  if (p.kind === 'seed') {
    const S = C().terra.seed;
    put(seeds, by, 6, p.x, p.z, S.time);
    w.particles.burst(p.x, 0.3, p.z, 0x6ac040, 8, 2, 0.12, 0.4, 2);
  }
}
/** 토리 완전 각성 B: 바위 기둥 곁에 서 있으면 적의 투사체가 닿지 않는다 */
export function pathProjImmune(q: Player, w: World) {
  for (const p of w.players) if (p.kind === 'terra' && p.fullB && w.iceWalls.list.some((b) => b.rock === p && Math.hypot(b.x - q.x, b.z - q.z) <= 1.3)) return true;
  return false;
}

/** 매 프레임 (방장·혼자) */
export function updatePathFx(w: World, dt: number) {
  if (pathGrid !== w.grid) { pathGrid = w.grid; resetPathFx(); }
  const now = w.stats.time, pulse = Math.floor(now) !== Math.floor(now - dt);
  for (const p of w.players) { p.pathCd = 1; p.pathSpd = 1; p.pathDmg = 1; }
  for (const p of w.players) {
    const s = states.get(p);
    if (p.alive() && p.kind === 'nova' && p.has('L4a')) {
      const q = st(p), O = C().nova.overcharge;
      if (q.spend && now >= q.spend) { q.spend = 0; q.charged = false; q.run = 0; }
      if (!q.charged) {
        q.run += Math.hypot(p.x - q.lx, p.z - q.lz);
        if (q.run >= O.dist) { q.charged = true; w.particles.ring(p.x, p.y + 0.2, p.z, 0xfff080, 0.9, 14); w.particles.burst(p.x, p.y + 1, p.z, 0xfff080, 12, 2, 0.1, 0.4, 0); }
      }
      q.lx = p.x; q.lz = p.z;
    }
    // 산들 4b 순풍: 곁의 짝 공격 속도
    if (p.alive() && p.kind === 'wind' && p.has('L4b')) {
      const B = C().wind.breeze;
      for (const q of w.players) if (q !== p && q.alive() && p.dist(q) <= B.range) q.pathCd /= B.atk;
    }
    // 곰돌 완전 각성 B: 곁의 짝은 원소 뒤집힘(역공명)에서 보호
    if (p.alive() && p.kind === 'warrior' && p.fullB) for (const q of w.players) if (q !== p && q.invertT > 0 && p.dist(q) <= 4) q.invertT = 0;
    // 빙냥 완전 각성 B: 짝이 위험하면 얼음 보호막
    if (p.alive() && p.kind === 'ice' && p.fullB) {
      const q = st(p), G = C().ice.guard;
      q.iceGuard = Math.max(0, q.iceGuard - dt);
      if (!q.iceGuard) for (const m of w.players) if (m !== p && m.alive() && m.hp < m.maxHp * G.at) {
        m.shield = Math.max(m.shield, G.shield); m.shieldT = G.time; q.iceGuard = G.cooldown;
        w.particles.burst(m.x, m.y + 1, m.z, 0xbff0ff, 24, 3, 0.14, 0.6, 0);
        sfx('iceWall', 0.6);
        break;
      }
    }
    if (!s) continue;
    s.guard = Math.max(0, s.guard - dt);
    // 곰돌 3b: 방패를 든 동안 앞쪽 적 투사체를 되돌려 보낸다
    if (s.guard > 0 && p.alive() && pk(p, 'warrior', 'L3b')) for (const pr of w.projectiles.list) {
      if (pr.owner !== 'enemy' || pr.life <= 0 || Math.hypot(pr.x - p.x, pr.z - p.z) > 1.5) continue;
      let da = Math.atan2(pr.x - p.x, pr.z - p.z) - p.facing;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) > C().warrior.guard.arc) continue;
      pr.owner = 'player'; pr.by = p; pr.kind = pr.kind ?? 'reflect'; pr.vx = -pr.vx; pr.vz = -pr.vz;
      pr.mesh.rotation.y += Math.PI; pr.life = Math.max(pr.life, 1.2);
      w.particles.burst(pr.x, pr.y, pr.z, 0xffd070, 8, 3, 0.1, 0.3, 1);
      sfx('blocked', 0.4);
    }
    s.roar = Math.max(0, s.roar - dt);
    if (s.song > 0) {
      s.song -= dt;
      for (const q of w.players) if (q.alive()) { q.pathCd *= C().wind.song.cd; q.pathSpd = Math.max(q.pathSpd, C().wind.song.speed); }
      if (Math.random() < dt * 10) for (const q of w.players) if (q.alive()) w.particles.burst(q.x, q.y + 1.5, q.z, 0xa8ffd0, 1, 1, 0.1, 0.5, -1);
    }
    if (s.buff > 0) { s.buff -= dt; for (const q of w.players) if (q.alive()) q.pathDmg *= C().wind.dmg10; }
    if (s.heal > 0) {
      s.heal -= dt;
      if ((s.healTick -= dt) <= 0) { s.healTick = C().terra.heal10.every; for (const q of w.players) if (q.alive()) q.heal(C().terra.heal10.heal, w); }
    }
    if (s.fort > 0) {
      s.fort -= dt;
      const F = C().terra.fortress;
      if ((s.fortTick -= dt) <= 0) {
        s.fortTick = F.every;
        const stun = F.stun * (p.has('L10a') ? 2 : 1);
        for (const e of w.enemies) if (live(e) && Math.hypot(e.x - s.fortX, e.z - s.fortZ) <= F.radius - 0.4 && e.stun < 0.2) {
          e.stun = e.boss ? stun * 0.3 : stun;
          w.particles.burst(e.x, e.y + e.height + 0.2, e.z, 0xffe070, 6, 1.5, 0.08, 0.4, 0);
        }
      }
    }
    if (s.fence > 0) {
      s.fence -= dt;
      const F = C().nova.fence;
      if ((s.fenceTick -= dt) <= 0 && p.alive()) {
        s.fenceTick = F.every;
        const nodes: { x: number; z: number }[] = [{ x: p.x, z: p.z }];
        for (const pool of [traps, rods]) for (const t of pool) if (t.on && t.by === p) nodes.push(t);
        if (nodes.length < 2) for (const q of w.players) if (q !== p && q.alive()) nodes.push(q);
        const dmg = F.damage * (p.has('L10a') ? 2 : 1) * p.mods.damage;
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i], b = nodes[(i + 1) % nodes.length];
          if (nodes.length === 2 && i === 1) break;
          w.bolt(a.x, 1, a.z, b.x, 1, b.z, i % 2 ? 0xffffff : 0xfff080);
          const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
          for (const e of [...w.enemies]) {
            if (!live(e)) continue;
            const along = ((e.x - a.x) * dx + (e.z - a.z) * dz) / len;
            if (along < 0 || along > len || Math.abs((e.x - a.x) * dz - (e.z - a.z) * dx) / len > F.width + e.radius) continue;
            w.damageEnemy(e, dmg, { by: p, element: 'lightning', kind: 'fence', shock: CONFIG.status.shockTime, quiet: true });
          }
        }
        if (Math.random() < 0.3) sfx('spark', 0.3);
      }
    }
  }
  // 얼음 감옥
  for (const j of jails) {
    if (!j.e) continue;
    if ((j.t -= dt) > 0 && !j.e.dead) continue;
    const e = j.e, by = j.by;
    j.e = null;
    if (by && pk(by, 'ice', 'L6b')) {
      const P = C().ice.prison;
      w.explode(e.x, e.z, P.shardR, P.shardDamage, 'ice', by, { chill: CONFIG.chill.perHit, knock: 3, kind: 'shard' });
      w.particles.burst(e.x, e.y + 0.8, e.z, 0xd8f8ff, 24, 5, 0.14, 0.5, 3);
      sfx('shatter', 0.6);
    }
  }
  // 전기 덫
  const T = C().nova.trap;
  for (const t of traps) {
    if (!t.on) continue;
    if ((t.t -= dt) <= 0) { t.on = false; continue; }
    if (pulse) w.telegraphs.circle(t.x, lv(w, t.x, t.z), t.z, T.trigger, 1.05, 0xfff080);
    const hit = w.enemies.find((e) => live(e) && Math.hypot(e.x - t.x, e.z - t.z) <= T.trigger + e.radius);
    if (!hit || !t.by) continue;
    t.on = false;
    const by = t.by;
    if (by.has('L3b')) for (const e of w.enemies) if (live(e) && !e.heavy && Math.hypot(e.x - t.x, e.z - t.z) <= T.pullR) e.knock(t.x - e.x, t.z - e.z, T.pull);
    w.explode(t.x, t.z, T.radius, T.damage, 'lightning', by, { shock: CONFIG.status.shockTime, stun: 0.3, kind: 'trap' });
    w.bolt(t.x, 3, t.z, t.x, 0.1, t.z, 0xfff080);
    w.particles.ring(t.x, 0.3, t.z, 0xfff080, T.radius, 20);
    sfx('thunder', 0.5);
  }
  // 피뢰침
  const R = C().nova.rod;
  for (const r of rods) {
    if (!r.on) continue;
    if ((r.t -= dt) <= 0) { r.on = false; continue; }
    if (pulse) w.telegraphs.circle(r.x, lv(w, r.x, r.z), r.z, R.radius, 1.05, 0xc8a0ff);
    if (Math.random() < dt * 6) w.particles.burst(r.x, lv(w, r.x, r.z) + 1.6, r.z, 0xfff080, 1, 1, 0.08, 0.3, 0);
    if ((r.tick -= dt) > 0 || !r.by) continue;
    r.tick = R.every;
    let best: Enemy | null = null, bd = R.radius;
    for (const e of w.enemies) { if (!live(e)) continue; const d = Math.hypot(e.x - r.x, e.z - r.z) - e.radius; if (d < bd) { bd = d; best = e; } }
    if (!best) continue;
    const y = lv(w, r.x, r.z);
    w.bolt(r.x, y + 1.8, r.z, best.x, best.y + 0.6, best.z, 0xfff080);
    w.damageEnemy(best, R.damage * r.by.mods.damage, { by: r.by, element: 'lightning', kind: 'rod', shock: CONFIG.status.shockTime, quiet: true });
    sfx('spark', 0.35);
  }
  // 순풍의 길
  const P = C().wind.path;
  for (const l of lanes) {
    if (!l.on) continue;
    if ((l.t -= dt) <= 0) { l.on = false; continue; }
    if (pulse) for (let d = 0.6; d < P.length; d += 1.6) { const x = l.x + Math.sin(l.a) * d, z = l.z + Math.cos(l.a) * d; w.telegraphs.circle(x, lv(w, x, z), z, P.width * 0.7, 1.05, 0x9ef0c0); }
    if (Math.random() < dt * 12) { const d = Math.random() * P.length; w.particles.burst(l.x + Math.sin(l.a) * d, 0.3, l.z + Math.cos(l.a) * d, 0xe0fff4, 1, 2, 0.08, 0.4, 0); }
    for (const q of w.players) if (q.alive() && inLane(l, q.x, q.z)) q.pathSpd = Math.max(q.pathSpd, P.speed);
    if (l.by?.has('L3b')) for (const pr of w.projectiles.list) if (pr.owner === 'enemy' && pr.life > 0 && inLane(l, pr.x, pr.z)) {
      pr.life = 0;
      w.particles.burst(pr.x, pr.y, pr.z, 0xc8ffe0, 4, 2, 0.08, 0.3, 0);
    }
  }
  // 씨앗 덩굴
  const S = C().terra.seed;
  for (const sd of seeds) {
    if (!sd.on) continue;
    if ((sd.t -= dt) <= 0) { sd.on = false; continue; }
    if ((sd.tick -= dt) > 0) continue;
    sd.tick = S.every;
    w.telegraphs.circle(sd.x, lv(w, sd.x, sd.z), sd.z, S.radius, S.every + 0.05, 0x6ac040);
    for (const e of w.enemies) if (live(e) && Math.hypot(e.x - sd.x, e.z - sd.z) <= S.radius + e.radius) applyPress(e, w, sd.by, S.every * 2);
  }
  // 회오리: 6b 칼바람 자국 · 완전 각성 A 상태이상 빨아들이기
  for (const pr of w.projectiles.list) {
    if (pr.kind !== 'tornado' || pr.life <= 0 || !pr.by) continue;
    const by = pr.by;
    if (by.has('L6b')) {
      const Tr = C().wind.trail;
      if (Math.floor(pr.life / Tr.every) !== Math.floor((pr.life + dt) / Tr.every))
        w.explode(pr.x, pr.z, Tr.radius, Tr.damage, 'wind', by, { gust: CONFIG.status.gustTime, kind: 'trail', quiet: true });
    }
    if (by.fullA && pr.element === 'wind') for (const e of w.enemies) {
      if (!live(e) || Math.hypot(e.x - pr.x, e.z - pr.z) > (pr.pullR ?? 2)) continue;
      const s = e.status;
      if (s.burn > 0) { pr.element = 'fire'; pr.burn = CONFIG.status.burnTime; }
      else if (s.chill > 0 || s.frozen > 0) { pr.element = 'ice'; pr.chill = CONFIG.chill.perHit; }
      else if (s.shock > 0) { pr.element = 'lightning'; pr.shock = CONFIG.status.shockTime; }
      else if (s.press > 0) { pr.element = 'earth'; pr.press = CONFIG.status.pressTime; }
      if (pr.element !== 'wind') { w.particles.burst(pr.x, 1, pr.z, ELEMENT_COLOR[pr.element], 18, 3, 0.14, 0.5, -1); break; }
    }
  }
}

/** 판이 바뀔 때 (새로하기·이어하기·층 이동) */
export function resetPathFx() {
  states.clear();
  for (const pool of [traps, rods, lanes, seeds]) for (const s of pool) s.on = false;
  for (const j of jails) j.e = null;
}

/** 산들 완전 각성 B: 쓰러진 사람 곁에 있으면 부활 속도 배율 */
export function reviveMul(helper: Player) { return helper.kind === 'wind' && helper.fullB ? C().wind.revive : 1; }
