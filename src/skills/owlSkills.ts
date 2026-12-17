// 🦉 부엉이 궁수의 스킬. 부엉이는 원소가 없다.
// 화살이 짝 곁을 스쳐 지나가면 짝의 원소(불·얼음·번개·대지·바람)를 싣고 날아가 반응을 터뜨린다.
// 패시브(원소 깃): 짝이 스킬을 쓰면 다음 화살 몇 발에 짝의 원소가 실린다. 수치는 config.owl · config.paths.owl.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World, DamageOpts } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Proj } from '../entities/Projectiles';

const O = CONFIG.owl;
const PO = () => CONFIG.paths.owl;
const has = (p: Player, f: string) => p.tree.has(f as never);

/** 원소 → 화살에 붙는 상태이상 */
export function statusOf(el: Element, mul = 1): Partial<Proj> {
  const S = CONFIG.status, k = O.carry.status * mul;
  switch (el) {
    case 'fire': return { burn: S.burnTime * k };
    case 'ice': return { chill: CONFIG.chill.perHit * k };
    case 'lightning': return { shock: S.shockTime * k };
    case 'earth': return { press: S.pressTime * k };
    case 'wind': return { gust: S.gustTime * k };
    case 'water': return { wet: S.wetTime * k };
    default: return {};
  }
}

/** 부엉이의 짝들 (원소가 있는 살아 있는 동료) */
const mates = (p: Player, w: World) => w.players.filter((q) => q !== p && q.alive() && q.element !== 'none');
/** 가장 가까운 원소 짝 */
function nearestMate(p: Player, w: World) {
  let best: Player | null = null, bd = Infinity;
  for (const q of mates(p, w)) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = q; } }
  return best;
}

/** 부엉이별 상태: 원소 깃 남은 발수·원소, 정조준 세기 */
const st = new WeakMap<Player, { n: number; el: Element; from: Player | null; shots: number }>();
const stOf = (p: Player) => { let s = st.get(p); if (!s) { s = { n: 0, el: 'none', from: null, shots: 0 }; st.set(p, s); } return s; };

/** 화살 하나에 원소를 싣는다 (모양: 빛나는 화살 + 원소 고리). 상태이상은 그 원소의 주인(짝)이 건 것으로 친다 */
export function imbue(pr: Proj, el: Element, w: World, owner?: Player | null) {
  if (el === 'none' || pr.carried) return;
  pr.carried = true;
  pr.element = el;
  pr.heavy = false;
  pr.statusBy = owner ?? undefined;
  Object.assign(pr, statusOf(el));
  const by = pr.by;
  pr.dmg *= O.carry.bonus * (by && has(by, 'L8b') ? PO().carry8.damage : 1);
  w.projectiles.retype(pr, pr.big ? 'moonArrow' : 'featherG');
  w.particles.ring(pr.x, pr.y, pr.z, ELEMENT_COLOR[el], 0.6, 10);
  w.particles.burst(pr.x, pr.y, pr.z, ELEMENT_COLOR[el], 6, 2.5, 0.1, 0.35, 0);
  sfx('owlCarry', 0.35);
}

/** 날아가는 화살: 짝 곁을 지나면 원소를 싣는다 (Projectiles.update가 부른다, 방장만) */
export function carryTick(pr: Proj, w: World) {
  if (pr.carried || !pr.by) return;
  const R = (pr.carry ?? O.carry.radius) * (has(pr.by, 'L8b') ? PO().carry8.radius : 1);
  for (const q of mates(pr.by, w)) if (Math.hypot(q.x - pr.x, q.z - pr.z) <= R) { imbue(pr, q.element, w, q); return; }
}

/** 쏘는 순간: 원소 깃(패시브)·완전 각성 B로 처음부터 원소가 실린 화살 */
function armArrow(p: Player, pr: Proj, w: World) {
  pr.carry = O.carry.radius;
  const s = stOf(p);
  if (p.fullB) { const m = nearestMate(p, w); if (m) imbue(pr, m.element, w, m); return; }
  if (s.n > 0 && s.el !== 'none') { s.n--; imbue(pr, s.el, w, s.from); }
}

/** 짝이 스킬을 썼다 (treeAfterCast): 원소 깃이 있는 부엉이의 다음 화살에 그 원소 */
export function owlOnMateSkill(q: Player, w: World) {
  if (q.kind === 'owl' || q.element === 'none') return;
  for (const p of w.players) {
    if (p.kind !== 'owl' || !p.alive() || !p.has('passive') || p.variant) continue;
    const s = stOf(p);
    s.n = CONFIG.passives.owl.charges; s.el = q.element; s.from = q;
    w.particles.burst(p.x, p.y + 1.1, p.z, ELEMENT_COLOR[q.element], 8, 2, 0.1, 0.4, -1);
  }
}

/** 날개에 실린 원소 깃이 남아 있나 (화면 표시용) */
export const owlCharges = (p: Player) => st.get(p)?.n ?? 0;

/** 화살 쏘기 (공통) */
function shoot(p: Player, w: World, type: 'feather' | 'moonArrow', a: number, speed: number, range: number, dmg: number, o: Partial<Proj> = {}) {
  const m = p.muzzle();
  // 원소가 없는 화살은 강타처럼 맞혀 짝이 건 상태이상을 터뜨린다
  const pr = w.projectiles.spawn(type, m.x, m.z, a, speed, range, dmg * p.mods.damage, 'player', { by: p, element: 'none', kind: 'owlArrow', knock: 0.5, radius: 0.22, heavy: true, ...o });
  armArrow(p, pr, w);
  return pr;
}

// ── 🎯 올빼미 눈 표식: 원 안 적이 time초 동안 모두에게 더 아프게 맞는다 ──
const marks = new WeakMap<Enemy, { until: number; mul: number }>();
export function owlMarkMul(e: Enemy, w: World) {
  const m = marks.get(e);
  return m && m.until > w.stats.time ? m.mul : 1;
}

/** 길 효과 (pathHit 안): 8a 짝이 상태이상을 건 적 */
export function owlHit(e: Enemy, o: DamageOpts, by: Player): number {
  let m = 1;
  const s = e.status;
  if (has(by, 'L8a') && o.kind !== undefined && String(o.kind).startsWith('owl')
    && ((s.burn > 0 && s.burnBy !== by) || (s.chill > 0 && s.chillBy !== by) || (s.shock > 0 && s.shockBy !== by) || (s.press > 0 && s.pressBy !== by) || (s.gust > 0 && s.gustBy !== by) || (s.wet > 0 && s.wetBy !== by))) m *= PO().mate8;
  return m;
}

/** 실린 화살이 적을 맞혔다: 9a 작은 원소 폭발 · 9b 짝 궁극기 게이지 */
export function owlAfterHit(pr: Proj, e: Enemy, w: World) {
  const by = pr.by;
  if (!by || !pr.carried) return;
  if (has(by, 'L9a')) {
    const B = PO().burst9, el = pr.element;
    w.later(0.05, () => {
      w.explode(e.x, e.z, B.radius, B.damage * by.mods.damage, el, by, { ...statusOf(el, 0.5), kind: 'owlBurst', quiet: true, statusBy: pr.statusBy });
      w.particles.ring(e.x, e.y + 0.3, e.z, ELEMENT_COLOR[el], B.radius, 16);
    });
  }
  if (has(by, 'L9b')) for (const q of mates(by, w)) if (q.element === pr.element) q.addUlt(PO().ult9, w);
}

/** 기본 공격 깃털 화살 (4a 정조준 · 7a 한 발 더 · 7b 튕김 · 완전 각성 A 관통) */
export const featherArrow: SkillDef = {
  id: 'owlShot', name: '깃털 화살', icon: '🪶', cooldown: O.arrow.cooldown,
  execute(p, w) {
    const A = O.arrow, s = stOf(p);
    const n = 1 + p.mods.multiShot + (has(p, 'L7a') ? 1 : 0);
    s.shots++;
    const crit = has(p, 'L4a') && s.shots % PO().aim4.every === 0;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * (has(p, 'L7a') ? PO().twin7 : 0.16);
      const pr = shoot(p, w, 'feather', a, A.speed, A.range, A.damage * (crit ? PO().aim4.crit : 1), { big: crit, quiet: !crit });
      if (has(p, 'L7b')) { pr.bounces = PO().bounce7; pr.hit = new Set(); }
      if (p.fullA) pr.pierce = new Set();
    }
    if (crit) w.particles.burst(p.x, p.y + 1, p.z, 0xfff0b0, 6, 2, 0.1, 0.3, 0);
    sfx(crit ? 'owlPierce' : 'owlShot', crit ? 0.5 : 0.45);
    return true;
  },
};

/** 꿰뚫는 화살: 줄 위의 적을 모두 꿰뚫는다 (3a 피해 · 3b 두 발 더) */
export const pierceShot: SkillDef = {
  id: 'owlPierce', name: '꿰뚫는 화살', icon: '🏹', cooldown: O.pierce.cooldown, lock: 0.18,
  aim: { kind: 'line', range: O.pierce.range, width: O.pierce.width },
  execute(p, w) {
    const C = O.pierce, n = 1 + (has(p, 'L3b') ? PO().more3 : 0);
    const dmg = C.damage * (has(p, 'L3a') ? PO().power3 : 1);
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * C.spread;
      shoot(p, w, 'moonArrow', a, C.speed, C.range, dmg, { kind: 'owlPierce', pierce: new Set(), knock: 2, big: true, radius: 0.32 });
    }
    w.particles.burst(p.x, p.y + 0.9, p.z, 0xfff0c0, 10, 3, 0.1, 0.35, 0);
    w.shake(0.12);
    sfx('owlPierce');
    return true;
  },
};

/** 세 갈래 화살: 부채꼴로 여러 발 (3a 피해 · 3b 두 발 더) */
export const tripleVolley: SkillDef = {
  id: 'owlVolley', name: '세 갈래 화살', icon: '🎯', cooldown: O.volley.cooldown, lock: 0.12,
  aim: { kind: 'cone', range: O.volley.range, arc: O.volley.spread * (O.volley.count + PO().more3) / 2 },
  execute(p, w) {
    const C = O.volley, n = C.count + (has(p, 'L3b') ? PO().more3 : 0);
    const dmg = C.damage * (has(p, 'L3a') ? PO().power3 : 1);
    for (let i = 0; i < n; i++) shoot(p, w, 'feather', p.aimAngle + (i - (n - 1) / 2) * C.spread, C.speed, C.range, dmg, { kind: 'owlVolley' });
    sfx('owlVolley');
    return true;
  },
};

/** 올빼미 눈: 조준한 원 안 적에게 표식. 모두의 공격에 더 아프다 (6a 범위 · 6b 효과) */
export const owlEye: SkillDef = {
  id: 'owlEye', name: '올빼미 눈', icon: '👁️', cooldown: O.mark.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: O.mark.range, radius: O.mark.radius },
  execute(p, w) {
    const C = O.mark;
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > C.range) { x = p.x + ((x - p.x) / d) * C.range; z = p.z + ((z - p.z) / d) * C.range; }
    const r = C.radius * p.mods.areaMul * (has(p, 'L6a') ? PO().area6 : 1);
    const mul = 1 + (C.taken - 1) * (has(p, 'L6b') ? PO().power6 : 1);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, 0.6, 0xffe080);
    w.particles.ring(x, y + 0.2, z, 0xffe080, r, 26);
    let n = 0;
    for (const e of w.enemies) {
      if (e.dead || e.untargetable || Math.hypot(e.x - x, e.z - z) > r + e.radius) continue;
      marks.set(e, { until: w.stats.time + C.time, mul });
      w.particles.ring(e.x, e.y + e.height + 0.4, e.z, 0xffe080, 0.45, 10);
      n++;
    }
    if (n) w.later(0.1, () => w.particles.burst(x, y + 1, z, 0xfff0b0, 12, 3, 0.12, 0.5, -1));
    sfx('owlHoot');
    return true;
  },
};

/** 날개 도약: 조준 반대쪽으로 뛰어오르고, 떠난 자리에 깃털이 꽂혀 잠시 뒤 터진다 (6a 범위 · 6b 피해) */
export const wingLeap: SkillDef = {
  id: 'owlLeap', name: '날개 도약', icon: '🪽', cooldown: O.leap.cooldown, lock: 0.05,
  aim: { kind: 'self', range: 0, radius: O.leap.radius },
  execute(p, w) {
    const C = O.leap, a = p.aimAngle + Math.PI, sp = C.dist / C.time;
    const x0 = p.x, z0 = p.z, y0 = p.y;
    p.dashT = C.time; p.dashVX = Math.sin(a) * sp; p.dashVZ = Math.cos(a) * sp;
    p.iframes = Math.max(p.iframes, C.time + 0.1);
    const r = C.radius * p.mods.areaMul * (has(p, 'L6a') ? PO().area6 : 1);
    const dmg = C.damage * (has(p, 'L6b') ? PO().power6 : 1);
    const m = nearestMate(p, w), el: Element = m ? m.element : 'none';
    for (let k = 0; k < C.feathers; k++) {
      const fa = p.aimAngle + (k - (C.feathers - 1) / 2) * 0.7, fx = x0 + Math.sin(fa) * 0.9, fz = z0 + Math.cos(fa) * 0.9;
      w.particles.burst(fx, y0 + 0.3, fz, 0xfff0d0, 3, 1, 0.12, C.delay, 0);
      w.later(C.delay, () => {
        w.explode(fx, fz, r, dmg * p.mods.damage, el, p, { ...statusOf(el), knock: 2, kind: 'owlLeap', statusBy: m ?? undefined, heavy: el === 'none' });
        w.particles.ring(fx, y0 + 0.2, fz, el === 'none' ? 0xfff0d0 : ELEMENT_COLOR[el], r, 16);
      });
    }
    w.particles.burst(x0, y0 + 0.5, z0, 0xfff0d0, 14, 3, 0.12, 0.5, -2);
    sfx('owlLeap');
    w.later(C.delay, () => sfx('owlBurst', 0.6));
    return true;
  },
};

/** 궁극기 달빛 저격: 아주 센 관통 화살을 몇 발 (10a 피해 · 10b 발수) */
export const moonShot: SkillDef = {
  id: 'moon', name: '달빛 저격', icon: '🌙', cooldown: 0,
  aim: { kind: 'line', range: O.moon.range, width: O.moon.width },
  execute(p, w) {
    const C = O.moon;
    const shots = Math.round(C.shots * (has(p, 'L10b') ? PO().long10 : 1) * Math.max(1, p.ultLen));
    const dmg = C.damage * (has(p, 'L10a') ? PO().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    for (let i = 0; i < shots; i++) w.later(i * C.gap, () => {
      if (!p.alive()) return;
      const pr = shoot(p, w, 'moonArrow', p.aimAngle, C.speed, C.range, dmg, { kind: 'owlMoon', pierce: new Set(), knock: 3, big: true, radius: 0.4 });
      // 달빛은 늘 가까운 짝의 원소를 싣는다
      const m = nearestMate(p, w); if (m) imbue(pr, m.element, w, m);
      w.particles.ring(p.x, p.y + 1, p.z, 0xe8f0ff, 1.2, 14);
      w.shake(0.2);
      sfx('owlMoon');
    });
    return true;
  },
};

/** 궁극기 화살비: 조준한 원 안에 화살이 쏟아진다. 두 발에 한 발은 짝의 원소 (10a 피해 · 10b 지속) */
export const arrowRain: SkillDef = {
  id: 'arrowRain', name: '화살비', icon: '🌧️', cooldown: 0,
  aim: { kind: 'circle', range: O.rain.range, radius: O.rain.radius },
  execute(p, w) {
    const C = O.rain;
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > C.range) { x = p.x + ((x - p.x) / d) * C.range; z = p.z + ((z - p.z) / d) * C.range; }
    const dur = C.duration * p.ultLen * (has(p, 'L10b') ? PO().long10 : 1);
    const r = C.radius * p.mods.areaMul, dmg = C.damage * (has(p, 'L10a') ? PO().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, dur, 0xfff0c0);
    const n = Math.round(dur / C.every);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r, ax = x + Math.cos(a) * rr, az = z + Math.sin(a) * rr;
      const m = i % 2 ? nearestMate(p, w) : null, el: Element = m ? m.element : 'none';
      const col = el === 'none' ? 0xfff0c0 : ELEMENT_COLOR[el];
      w.particles.stream(ax, y + 5, az, 0, -22, 0, col, 0.22, 0.12);
      w.later(0.2, () => {
        w.explode(ax, az, C.hit, dmg * p.mods.damage, el, p, { ...statusOf(el, 0.6), kind: 'owlRain', quiet: true, statusBy: m ?? undefined, heavy: el === 'none' });
        w.particles.burst(ax, y + 0.1, az, col, 3, 2, 0.08, 0.25, 1);
      });
      if (i % 4 === 0) sfx('owlShot', 0.25);
    });
    sfx('owlRain');
    w.shake(0.25);
    return true;
  },
};
