// 🔥 불멍의 '데우는 불' 길 스킬과 길 효과 (docs/skilltree.md 불멍). 수치는 config.paths.fire.
// 화면 연출은 파티클·예고 원으로만 해서 온라인 친구 화면에도 저절로 보인다.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { applyBurn } from '../status/Status';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World } from '../core/World';

const F = () => CONFIG.paths.fire;

/** 가장 가까운 살아 있는 짝 (range 안) */
function mateOf(p: Player, w: World, range = 1e9): Player | null {
  let best: Player | null = null, bd = range;
  for (const q of w.players) {
    if (q === p || !q.alive()) continue;
    const d = p.dist(q);
    if (d <= bd) { bd = d; best = q; }
  }
  return best;
}

function giveShield(p: Player, q: Player, w: World) {
  const S = F().shield;
  q.shield = Math.max(q.shield, S.amount * p.mods.damage);
  q.shieldT = S.time;
  q.shieldKind = 'ember';
  q.shieldBy = p;
  w.particles.burst(q.x, q.y + 0.9, q.z, 0xff9a40, 18, 2.5, 0.14, 0.6, -1.5);
  w.particles.ring(q.x, q.y + 0.15, q.z, 0xffc070, 1.1, 18);
  if (q !== p) w.bolt(p.x, p.y + 1, p.z, q.x, q.y + 1, q.z, 0xffa040);
}

/** 1B 불씨 방패: 짝에게 불꽃 보호막 (짝이 없으면 나). 3레벨 '더 많이'면 둘 다 */
export const emberShield: SkillDef = {
  id: 'emberShield', name: '불씨 방패', icon: '🛡️', cooldown: CONFIG.paths.fire.shield.cooldown, lock: 0.15,
  aim: { kind: 'ally', range: CONFIG.paths.fire.shield.range },
  execute(p, w) {
    // 꾹 눌러 정한 자리에 가장 가까운 짝, 아니면 가장 가까운 짝
    let q = mateOf(p, w, F().shield.range);
    if (p.castAimed) {
      let bd = 1e9;
      for (const o of w.players) { if (!o.alive()) continue; const d = Math.hypot(o.x - p.aimPoint.x, o.z - p.aimPoint.z); if (d < bd) { bd = d; q = o; } }
    }
    giveShield(p, q ?? p, w);
    if (p.has('L3a') && q && q !== p) giveShield(p, p, w);
    sfx('charge', 0.6);
    return true;
  },
};

/** 불꽃 보호막이 피해를 막았다: 주변 적 화상 / 깨지면 폭발 (3b) */
export function emberShieldHit(q: Player, w: World, broke: boolean) {
  const by = q.shieldBy;
  if (q.shieldKind !== 'ember' || !by) return;
  const S = F().shield;
  if (w.stats.time >= q.emberT) {
    q.emberT = w.stats.time + S.burnEvery;
    w.explode(q.x, q.z, S.burnRadius, S.burnDamage, 'fire', by, { burn: CONFIG.status.burnTime, kind: 'ember', quiet: true });
  }
  if (broke && by.has('L3b')) {
    w.explode(q.x, q.z, S.breakRadius, S.breakDamage, 'fire', by, { burn: CONFIG.status.burnTime, knock: 6, kind: 'emberBreak' });
    w.particles.ring(q.x, 0.3, q.z, 0xffb050, S.breakRadius, 28);
    sfx('explode', 0.6);
  }
}

// ── 모닥불 (미리 만든 칸을 돌려 쓴다) ──
interface Fire { on: boolean; x: number; z: number; t: number; tick: number; by: Player | null; n: number }
const fires: Fire[] = Array.from({ length: 6 }, () => ({ on: false, x: 0, z: 0, t: 0, tick: 0, by: null, n: 0 }));
let fireGrid: unknown = null;
let fireSerial = 0;

/** 2B 모닥불: 놓은 자리에서 둘 다 천천히 회복, 들어온 적 화상. 6a면 두 개까지 */
export const bonfire: SkillDef = {
  id: 'bonfire', name: '모닥불', icon: '🏕️', cooldown: CONFIG.paths.fire.bonfire.cooldown, lock: 0.2,
  aim: { kind: 'circle', range: CONFIG.paths.fire.bonfire.range, radius: CONFIG.paths.fire.bonfire.radius },
  execute(p, w) {
    const B = F().bonfire;
    let { x, z } = p.castAimed ? p.aimPoint : { x: p.x + Math.sin(p.aimAngle) * 1.5, z: p.z + Math.cos(p.aimAngle) * 1.5 };
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > B.range) { x = p.x + ((x - p.x) / d) * B.range; z = p.z + ((z - p.z) / d) * B.range; }
    if (w.grid.isHole(Math.round(x), Math.round(z))) { x = p.x; z = p.z; }
    const max = p.has('L6a') ? 2 : 1;
    const mine = fires.filter((f) => f.on && f.by === p).sort((a, b) => a.n - b.n);
    while (mine.length >= max) mine.shift()!.on = false;
    const f = fires.find((o) => !o.on) ?? fires[0];
    Object.assign(f, { on: true, x, z, t: B.time, tick: 0, by: p, n: ++fireSerial });
    fireGrid = w.grid;
    w.telegraphs.circle(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, B.radius, B.time, 0xff9040);
    w.particles.burst(x, 0.4, z, 0xffa040, 24, 3, 0.18, 0.6, -2);
    sfx('fireball', 0.6);
    return true;
  },
};

// ── 불사조의 날개 ──
const phoenix = new Map<Player, { t: number; tick: number }>();

/** 5B 불사조의 날개: 둘 다 무적 + 지나간 길에 불길 */
export const phoenixWings: SkillDef = {
  id: 'phoenix', name: '불사조의 날개', icon: '🐦‍🔥', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: 2 },
  execute(p, w) {
    const P = F().phoenix;
    const t = P.time * (p.has('L10a') ? F().ultPow : 1);
    phoenix.set(p, { t, tick: 0 });
    for (const q of w.players) if (q.alive()) {
      q.invulnT = Math.max(q.invulnT, t);
      w.particles.burst(q.x, q.y + 1, q.z, 0xffb040, 40, 5, 0.2, 0.8, -3);
    }
    w.shake(0.4);
    sfx('meteor', 0.6);
    return true;
  },
};

/** 궁극기를 쓴 뒤: 10b 짝 게이지 채우기 · 완전 각성 B 쓰러진 짝 부활 */
export function fireAfterUlt(p: Player, w: World) {
  if (p.kind !== 'fire') return;
  if (p.has('L10b')) for (const q of w.players) if (q !== p && q.alive() && q.has('ult')) {
    q.ult = Math.min(CONFIG.ult.max, q.ult + CONFIG.ult.max * F().ultGift);
    w.bolt(p.x, p.y + 1.2, p.z, q.x, q.y + 1.2, q.z, 0xffc060);
    w.ui.floatText('데우는 마음', q.x, q.y + 2, q.z, 'fire');
  }
  if (p.fullB) reviveMates(p, w);
}
function reviveMates(p: Player, w: World) {
  for (const q of w.players) if (q !== p && q.downed && !q.dead) {
    q.revive(w, F().reviveHp);
    w.bolt(p.x, p.y + 1.2, p.z, q.x, q.y + 1.2, q.z, 0xffd070);
  }
}

/** 매 프레임 (방장·혼자): 모닥불·불사조 */
export function updateFireTree(w: World, dt: number) {
  const B = F().bonfire;
  if (fireGrid !== w.grid) for (const f of fires) f.on = false;
  for (const f of fires) {
    if (!f.on) continue;
    if ((f.t -= dt) <= 0) { f.on = false; continue; }
    if (Math.random() < dt * 14) w.particles.burst(f.x + (Math.random() - 0.5) * 0.5, 0.3, f.z + (Math.random() - 0.5) * 0.5, Math.random() < 0.5 ? 0xff7a20 : 0xffd060, 1, 0.6, 0.18, 0.6, -2.5);
    // 6b: 다가오는 적을 밀어낸다 (매 프레임)
    if (f.by?.has('L6b')) for (const e of w.enemies) {
      if (e.dead || e.untargetable || e.boss) continue;
      const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz);
      if (d > B.radius + e.radius || d < 0.05) continue;
      e.move(w.grid, (dx / d) * B.push * dt, (dz / d) * B.push * dt, e.floats);
    }
    if ((f.tick -= dt) > 0) continue;
    f.tick = B.every;
    for (const q of w.players) if (q.alive() && Math.hypot(q.x - f.x, q.z - f.z) <= B.radius) q.heal(B.heal, w);
    for (const e of w.enemies) {
      if (e.dead || e.untargetable || Math.hypot(e.x - f.x, e.z - f.z) > B.radius + e.radius) continue;
      w.damageEnemy(e, B.burnDamage * (f.by?.mods.damage ?? 1), { by: f.by ?? undefined, element: 'fire', kind: 'bonfire', quiet: true, noReact: true });
      if (!e.dead) applyBurn(e, w, f.by, CONFIG.status.burnTime);
    }
  }
  const P = F().phoenix;
  for (const [p, s] of phoenix) {
    if ((s.t -= dt) <= 0 || !w.grid) { phoenix.delete(p); continue; }
    if (p.fullB) reviveMates(p, w);
    if ((s.tick -= dt) > 0) continue;
    s.tick = P.every;
    const trail = P.trail * (p.fullA ? P.trailMul : 1);
    for (const q of w.players) {
      if (!q.alive()) continue;
      if (q.moving) w.zones.addFlame(q.x, q.z, trail, p, w);
      w.particles.burst(q.x - Math.cos(q.facing) * 0.5, q.y + 1.1, q.z + Math.sin(q.facing) * 0.5, 0xffa030, 2, 1.2, 0.2, 0.45, -1);
      w.particles.burst(q.x + Math.cos(q.facing) * 0.5, q.y + 1.1, q.z - Math.sin(q.facing) * 0.5, 0xffd060, 2, 1.2, 0.2, 0.45, -1);
    }
  }
}

/** 4b 온기: 내 근처의 짝이 받는 피해 배율 */
export function warmMul(q: Player, w: World) {
  const W = F().warm;
  for (const p of w.players) if (p !== q && p.kind === 'fire' && p.alive() && p.has('L4b') && p.dist(q) <= W.range) return W.mul;
  return 1;
}

/** 4a 점화: 화상 입은 적을 쓰러뜨리면 폭발 */
export function igniteOnKill(x: number, z: number, burning: boolean, w: World) {
  if (!burning) return;
  const I = F().ignite;
  for (const p of w.players) if (p.kind === 'fire' && p.alive() && p.has('L4a')) {
    w.later(0.05, () => w.explode(x, z, I.radius, I.damage, 'fire', p, { burn: CONFIG.status.burnTime, knock: 3, kind: 'ignite', quiet: true }));
    return;
  }
}

/** 판이 바뀔 때 (새로하기·이어하기) */
export function resetFireTree() { for (const f of fires) f.on = false; phoenix.clear(); }
