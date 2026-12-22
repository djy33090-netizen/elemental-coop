// 🤝 합체체의 기술 틀 실행기. content/merges.ts의 데이터(틀 이름 + 배율)를 실제 공격으로 바꾼다.
// 모든 피해는 '합체체(몸)'가 낸 것으로 친다. 원소는 Merge.el()이 차례로 돌려 줘서 혼자서도 반응이 터진다.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import type { ProjType } from '../entities/Projectiles';
import type { MergeBasic, MergeMove } from '../content/merges';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';

/** 실행기가 Merge에서 빌려 쓰는 것 */
export interface MergeCtx {
  body: Player;
  /** 다음 원소 (차례로) */
  el(): Element;
  /** 기본 피해 × 합체 배율 */
  dmg(base: number): number;
  /** 원 안 적에게 원소 피해 (지형 반응 포함) */
  hit(x: number, z: number, r: number, dmg: number, o?: { el?: Element; stun?: number; knock?: number; quiet?: boolean }): void;
  heal(n: number): void;
  /** 오래 남는 장판·회오리 */
  zone(z: MZone): void;
  /** 다음 평타가 강타인가 (완벽한 막기) */
  takeStrong(): boolean;
  /** 받는 피해 배율·무적 (fort) */
  fortify(time: number, cut: number, invuln: boolean): void;
}

export interface MZone {
  x: number; z: number; r: number; t: number; tick: number; every: number; dmg: number;
  follow?: boolean; pull?: number; push?: boolean; stun?: number; heal?: number; strikes?: boolean;
  /** 움직이는 회오리 */
  vx?: number; vz?: number;
  color: number;
}

const COL = (el: Element) => (el === 'none' ? 0xffe0a0 : ELEMENT_COLOR[el]);
const PROJ: Record<Element, ProjType> = { fire: 'bolt', ice: 'shard', lightning: 'spark', earth: 'rock', wind: 'blade', water: 'bubble', none: 'orb' };

/** 원소별 상태이상 (투사체·폭발 공통) */
export function statusOf(el: Element) {
  const S = CONFIG.status;
  return {
    burn: el === 'fire' ? S.burnTime : undefined,
    chill: el === 'ice' ? CONFIG.chill.perHit * 2 : undefined,
    shock: el === 'lightning' ? S.shockTime : undefined,
    press: el === 'earth' ? S.pressTime : undefined,
    gust: el === 'wind' ? S.gustTime : undefined,
    wet: el === 'water' ? CONFIG.octo.shot.wet : undefined,
    heavy: el === 'none' ? true : undefined,
  };
}

const live = (w: World) => w.enemies.filter((e) => !e.dead && !e.untargetable);
const inR = (w: World, x: number, z: number, r: number) => live(w).filter((e) => Math.hypot(e.x - x, e.z - z) <= r + e.radius);

function aimAt(p: Player, range: number) {
  let { x, z } = p.aimPoint;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d > range || d < 0.5) { const a = p.aimAngle, k = d < 0.5 ? range * 0.6 : range; x = p.x + Math.sin(a) * k; z = p.z + Math.cos(a) * k; }
  return { x, z };
}

/** 적을 한 점으로 끌어당긴다 (보스는 조금만) */
function pullTo(w: World, x: number, z: number, r: number, force: number) {
  for (const e of inR(w, x, z, r)) {
    const d = Math.hypot(e.x - x, e.z - z);
    if (d < 0.4) continue;
    e.knock(x - e.x, z - e.z, (e.boss ? 0.25 : 1) * force);
  }
}

// ── 평타 ──

const B = () => CONFIG.merge.basic;

export function mergeBasic(c: MergeCtx, b: MergeBasic, w: World): number {
  const p = c.body, strong = c.takeStrong();
  const sMul = strong ? CONFIG.merge.block.strong : 1, stun = strong ? CONFIG.merge.block.stun : undefined;
  if (strong) { w.particles.ring(p.x, 0.2, p.z, 0xfff0a0, 1.6, 20); sfx('heavyHit', 0.8); }
  switch (b.t) {
    case 'shot': {
      const S = B().shot, n = b.n ?? 1, el = c.el(), m = p.muzzle();
      for (let i = 0; i < n; i++) {
        const a = p.aimAngle + (i - (n - 1) / 2) * (b.spread ?? 0.15);
        const pr = w.projectiles.spawn(PROJ[el], m.x, m.z, a, S.speed, S.range, c.dmg(S.damage) * sMul / n ** 0.4, 'player', {
          by: p, element: el, kind: 'merge', ...statusOf(el), stun, knock: 0.6, quiet: true, big: strong, radius: 0.24,
        });
        if (b.pierce) pr.pierce = new Set();
        if (b.bounce) { pr.bounces = b.bounce; pr.hit = new Set(); }
        if (b.pop || b.heal) pr.onHit = (e, ww) => {
          if (b.pop) c.hit(e.x, e.z, 1.1 * b.pop, c.dmg(S.damage) * 0.5, { el, quiet: true });
          if (b.heal) c.heal(CONFIG.turtle.shot.heal * CONFIG.merge.healMul);
          void ww;
        };
      }
      sfx(el === 'fire' ? 'fireBolt' : el === 'ice' ? 'iceShot' : el === 'lightning' ? 'spark' : 'octoShot', 0.35);
      return S.cd;
    }
    case 'lob': {
      const S = B().lob, el = c.el(), t = aimAt(p, S.range), d = Math.hypot(t.x - p.x, t.z - p.z), fly = d / S.speed;
      w.particles.beam(p.x, p.y + 0.9, p.z, p.aimAngle, d, 0.12, COL(el), fly);
      w.later(fly, () => {
        c.hit(t.x, t.z, S.radius * (b.pop ?? 1), c.dmg(S.damage) * sMul, { el, stun });
        if (b.heal) c.heal(CONFIG.turtle.shot.heal * CONFIG.merge.healMul);
      });
      sfx('racPop', 0.4);
      return S.cd;
    }
    case 'strike': {
      const S = B().lob, el = c.el();
      // 조준 근처에서 가장 가까운 적, 없으면 조준점
      const t0 = aimAt(p, S.range);
      let best: Enemy | null = null, bd = 2.5;
      for (const e of live(w)) { const d = Math.hypot(e.x - t0.x, e.z - t0.z); if (d < bd) { bd = d; best = e; } }
      const x = best?.x ?? t0.x, z = best?.z ?? t0.z;
      w.particles.pillar(x, 0, z, 0.35, 3.5, COL(el), 0.3);
      c.hit(x, z, 1, c.dmg(S.damage * 0.9) * sMul, { el, stun, quiet: true });
      sfx(el === 'lightning' ? 'thunder' : 'iceShot', 0.3);
      return S.cd * 0.8;
    }
    case 'melee': default: {
      const S = B().melee, n = b.n ?? 1, a0 = p.aimAngle;
      for (let i = 0; i < n; i++) w.later(i * 0.12, () => {
        const el = c.el(), r = S.radius * (b.pop ? 1.3 : 1);
        const cx = p.x + Math.sin(a0) * r * 0.55, cz = p.z + Math.cos(a0) * r * 0.55;
        w.particles.beam(p.x, p.y + 0.7, p.z, a0 + (i % 2 ? 0.5 : -0.5), r, 0.35, COL(el), 0.18);
        c.hit(cx, cz, r * 0.7, c.dmg(S.damage) * sMul / Math.sqrt(n), { el, stun, knock: b.push ? 5 : 1.5, quiet: i < n - 1 });
        if (b.finisher && i === n - 1) { w.particles.pillar(cx, 0, cz, 0.5, 1.6, COL(el), 0.4); c.hit(cx, cz, 1.4 * b.finisher, c.dmg(S.damage), { el }); }
      });
      p.swing = 1;
      sfx('heavyHit', 0.45);
      return S.cd * (n > 1 ? 1.4 : 1);
    }
  }
}

// ── 합체 스킬 · 합체 궁극기 (같은 틀을 크기만 달리 쓴다) ──

export function mergeMove(c: MergeCtx, m: MergeMove, w: World, ult: boolean) {
  const p = c.body, K = CONFIG.merge.skill, U = CONFIG.merge.ult;
  const pow = (m.pow ?? 1) * (ult ? U.damage / K.damage : 1);
  const D = (k = 1) => c.dmg(K.damage) * pow * k;
  const R = (ult ? U.radius : K.radius) * (m.r ?? 1);
  const T = (ult ? U.time : K.zoneTime) * (m.time ?? 1);
  const at = m.at === 'aim' || (!m.at && !ult && (m.t === 'burst' || m.t === 'zone' || m.t === 'pull')) ? aimAt(p, K.range) : { x: p.x, z: p.z };
  const a = p.aimAngle, ax = Math.sin(a), az = Math.cos(a);
  const el0 = c.el();
  w.particles.ring(p.x, 0.15, p.z, COL(el0), ult ? 2.4 : 1.2, ult ? 28 : 14);
  // ✨ 시전 연출: 몸에서 두 원소 색 빛기둥·보호막처럼 번쩍 (궁극기는 훨씬 크게)
  const elB = c.el();
  w.particles.pillar(p.x, p.y, p.z, ult ? 1.4 : 0.8, ult ? 9 : 4, COL(el0), ult ? 0.9 : 0.45);
  w.particles.dome(p.x, p.y, p.z, ult ? 3 : 1.6, COL(elB), ult ? 0.8 : 0.45);
  w.particles.shock(p.x, p.y, p.z, COL(elB), ult ? 7 : 3.2, ult ? 0.8 : 0.5);
  w.particles.fx(`${el0}_big`, p.x, p.y + 0.6, p.z, ult ? 2.4 : 1.2);
  // 🎯 떨어지는 자리도 크게 표시 (합체 기술이 어디에 쓰였는지 잘 보이게)
  if (Math.hypot(at.x - p.x, at.z - p.z) > 0.5) {
    const gy = w.grid.levelAt(Math.round(at.x), Math.round(at.z)) + 0.05;
    w.particles.flash(at.x, gy, at.z, COL(el0), R, 0.7);
    w.particles.shock(at.x, gy, at.z, 0xffffff, R * 1.15, 0.7);
    w.particles.pillar(at.x, gy, at.z, R * 0.45, ult ? 8 : 5, COL(elB), 0.6);
  } else if (m.t === 'line' || m.t === 'beam' || m.t === 'cone') {
    w.particles.beam(p.x, p.y + 0.06, p.z, a, K.range * (m.r ?? 1) * (ult ? 1.5 : 1), 1.4, COL(el0), 0.6);
    w.particles.beam(p.x, p.y + 0.08, p.z, a, K.range * (m.r ?? 1) * (ult ? 1.5 : 1), 0.45, 0xffffff, 0.45);
  } else {
    w.particles.flash(p.x, p.y + 0.05, p.z, COL(el0), R, 0.7);
    w.particles.shock(p.x, p.y + 0.05, p.z, 0xffffff, R * 1.15, 0.7);
  }
  if (ult) { w.shake(0.7); w.particles.fx(`${elB}_big`, p.x, p.y + 0.6, p.z, 2.4); }
  else w.shake(0.2);
  if (m.heal) c.heal(CONFIG.turtle.shot.heal * (ult ? 6 : 2.5) * CONFIG.merge.healMul);
  switch (m.t) {
    case 'burst': {
      const n = m.n ?? 1;
      for (let i = 0; i < n; i++) w.later(i * 0.15, () => {
        const el = i === 0 ? el0 : c.el();
        w.particles.ring(at.x, 0.2, at.z, COL(el), R, 26);
        c.hit(at.x, at.z, R, D(1 / Math.sqrt(n)), { el, stun: m.stun, knock: m.push ? 6 : 1.5 });
        if (m.heal) for (const e of inR(w, at.x, at.z, R)) { void e; c.heal(CONFIG.merge.healMul * 3); }
      });
      if (m.pull) pullTo(w, at.x, at.z, R * 1.5, 6);
      sfx('explode', 0.6);
      break;
    }
    case 'dash': case 'blink': {
      const dist = K.dashDist * (m.r ?? 1) * (ult ? 1.6 : 1);
      const x0 = p.x, z0 = p.z;
      if (m.t === 'dash') {
        const t = K.dashTime * (m.time ?? 1) * (ult ? 1.6 : 1);
        p.dashT = t; p.dashVX = ax * dist / t; p.dashVZ = az * dist / t;
        let step = 0;
        p.onDashStep = (ww) => {
          if ((step += 1) % 3) return;
          const el = c.el();
          c.hit(p.x, p.z, 1.3 * (m.r ?? 1), D(0.45), { el, knock: m.push ? 6 : 2, quiet: true });
          if (m.linger) c.zone({ x: p.x, z: p.z, r: 1.1, t: K.zoneTime, tick: 0, every: K.tick, dmg: D(0.12), color: COL(el) });
          void ww;
        };
      } else {
        // 점멸: 막히지 않은 곳까지 순간이동
        let k = dist;
        while (k > 0.5 && !w.grid.solid(Math.round(x0 + ax * k), Math.round(z0 + az * k))) k -= 0.5;
        p.setPosition(x0 + ax * k, z0 + az * k, w);
        c.hit(x0, z0, R * 0.7, D(0.7), { el: el0 });
        w.later(0.12, () => c.hit(p.x, p.z, R * 0.7, D(0.7), { el: c.el() }));
      }
      if (m.invuln) p.iframes = Math.max(p.iframes, 1);
      sfx('dash', 0.6);
      break;
    }
    case 'backleap': {
      const x0 = p.x, z0 = p.z;
      let k = K.dashDist * 0.7;
      while (k > 0.5 && !w.grid.solid(Math.round(x0 - ax * k), Math.round(z0 - az * k))) k -= 0.5;
      p.setPosition(x0 - ax * k, z0 - az * k, w);
      p.iframes = Math.max(p.iframes, 0.4);
      w.later(0.25, () => { c.hit(x0, z0, R, D(1.1), { el: el0 }); w.particles.ring(x0, 0.2, z0, COL(el0), R, 24); });
      sfx('dash', 0.5);
      break;
    }
    case 'leap': {
      const t = m.at === 'aim' ? aimAt(p, K.range) : { x: p.x, z: p.z };
      p.iframes = Math.max(p.iframes, 0.5);
      w.later(0.35, () => {
        c.hit(t.x, t.z, R, D(1.4), { el: el0, stun: 0.5, knock: 5 });
        w.particles.ring(t.x, 0.2, t.z, COL(el0), R, 30);
        w.shake(0.6); sfx('explode', 0.8);
      });
      break;
    }
    case 'line': case 'beam': {
      const n = m.t === 'beam' ? Math.round((ult ? 12 : 7) * (m.r ?? 1) ** 0.3) : (m.n ?? 3) * (ult ? 2 : 1);
      const len = m.t === 'beam' ? (ult ? 13 : 9) : (m.n ?? 3) * 1.6 * (ult ? 1.5 : 1);
      const width = (m.t === 'beam' ? 1.1 : 1) * (m.r ?? 1) * (ult ? 1.4 : 1);
      if (m.t === 'beam') w.particles.beam(p.x, p.y + 0.8, p.z, a, len, width * 0.8, COL(el0), 0.5);
      for (let i = 1; i <= n; i++) w.later((m.t === 'beam' ? 0.03 : 0.12) * i, () => {
        const el = c.el(), x = p.x + ax * (len * i / n), z = p.z + az * (len * i / n);
        if (m.t === 'line') w.particles.pillar(x, 0, z, width * 0.5, 2.2, COL(el), 0.5);
        c.hit(x, z, width, D(m.t === 'beam' ? 0.45 : 0.6), { el, stun: m.stun, knock: m.push ? 6 : 2, quiet: i % 3 !== 0 });
        if (m.heal) c.heal(CONFIG.merge.healMul * 2);
        if (m.linger) c.zone({ x, z, r: width, t: T, tick: 0, every: K.tick, dmg: D(0.1), color: COL(el), stun: m.stun ? 0.2 : undefined });
      });
      sfx(m.t === 'beam' ? 'thunder' : 'rock', 0.7);
      break;
    }
    case 'cone': {
      for (let i = 0; i < 5; i++) {
        const aa = a + (i - 2) * 0.28, el = c.el();
        const x = p.x + Math.sin(aa) * 2.4 * (ult ? 1.5 : 1), z = p.z + Math.cos(aa) * 2.4 * (ult ? 1.5 : 1);
        w.particles.beam(p.x, p.y + 0.7, p.z, aa, 3, 0.4, COL(el), 0.3);
        c.hit(x, z, 1.4, D(0.4), { el, stun: m.stun, quiet: i !== 2 });
      }
      sfx('steam', 0.6);
      break;
    }
    case 'zone': case 'storm': {
      const zt = m.t === 'storm' ? T : K.zoneTime * (m.time ?? 1);
      const zr = m.t === 'storm' ? R : K.radius * (m.r ?? 1);
      const origin = m.follow || m.t === 'storm' && !m.at ? { x: p.x, z: p.z } : at;
      c.zone({ x: origin.x, z: origin.z, r: zr, t: zt, tick: 0, every: m.t === 'storm' ? U.every : K.tick, dmg: D(m.t === 'storm' ? 0.35 : 0.3),
        follow: m.follow, strikes: true, stun: m.stun, push: m.push, heal: m.heal ? CONFIG.merge.healMul * 4 : undefined, color: COL(el0) });
      w.particles.ring(origin.x, 0.2, origin.z, COL(el0), zr, 30);
      sfx('charge', 0.6);
      break;
    }
    case 'chain': {
      const n = m.n ?? 5;
      const near = inR(w, p.x, p.z, 8).sort((e1, e2) => p.dist(e1) - p.dist(e2)).slice(0, n);
      let px = p.x, pz = p.z;
      near.forEach((e, i) => {
        const fx = px, fz = pz;
        w.later(i * 0.06, () => {
          const el = c.el();
          w.particles.beam(fx, 1, fz, Math.atan2(e.x - fx, e.z - fz), Math.hypot(e.x - fx, e.z - fz), 0.15, COL(el), 0.4);
          c.hit(e.x, e.z, 0.6, D(0.6), { el });
        });
        px = e.x; pz = e.z;
      });
      sfx('spark', 0.7);
      break;
    }
    case 'pull': {
      const ctr = m.at === 'aim' ? aimAt(p, K.range) : { x: p.x, z: p.z };
      pullTo(w, ctr.x, ctr.z, R * 1.6, 9);
      w.particles.ring(ctr.x, 0.3, ctr.z, COL(el0), R * 1.4, 30);
      w.later(0.45, () => { pullTo(w, ctr.x, ctr.z, R * 1.6, 7); });
      w.later(0.8, () => {
        c.hit(ctr.x, ctr.z, R, D(1.2), { el: c.el(), stun: m.stun ?? 0.3, knock: 3 });
        if (m.heal) for (const e of inR(w, ctr.x, ctr.z, R)) { void e; c.heal(CONFIG.merge.healMul * 4); }
        w.shake(0.5);
      });
      sfx('charge', 0.7);
      break;
    }
    case 'spin': {
      c.zone({ x: p.x, z: p.z, r: 1.9, t: 3 * (m.time ?? 1) * (ult ? 1.6 : 1), tick: 0, every: 0.25, dmg: D(0.18), follow: true, push: true, color: COL(el0) });
      sfx('whirl', 0.7);
      break;
    }
    case 'mines': {
      const n = (m.n ?? 4) * (ult ? 1 : 1);
      const ctr = m.at === 'aim' ? aimAt(p, K.range) : { x: p.x + ax * 2, z: p.z + az * 2 };
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + Math.random() * 0.4, rr = (ult ? 4 : 1.6) * (0.5 + Math.random() * 0.5);
        const x = ctr.x + Math.cos(ang) * rr, z = ctr.z + Math.sin(ang) * rr;
        w.particles.burst(x, 0.3, z, COL(el0), 4, 1, 0.12, 0.6, 2);
        w.later(ult ? 0.6 + i * 0.08 : 1.2 + i * 0.1, () => c.hit(x, z, 1.5, D(0.6), { el: c.el(), stun: 0.3 }));
      }
      sfx('racTrap', 0.6);
      break;
    }
    case 'boulder': {
      const el = c.el(), m0 = p.muzzle();
      const pr = w.projectiles.spawn(el === 'none' || el === 'earth' ? 'rock' : PROJ[el], m0.x, m0.z, a, 11, ult ? 16 : 11, D(0.8), 'player', {
        by: p, element: el, kind: 'merge', ...statusOf(el), knock: 5, big: true, radius: 0.6 * (ult ? 1.6 : 1),
      });
      pr.pierce = new Set();
      pr.mesh.scale.setScalar(ult ? 4 : 2.6);
      if (m.pop) pr.onHit = (e) => { if (!pr.hit) { pr.hit = new Set(); c.hit(e.x, e.z, 1.2 * (m.pop ?? 1), D(0.8), { el: c.el() }); } };
      sfx('rock', 0.8);
      break;
    }
    case 'rain': {
      const n = m.n ?? 12, ctr = { x: p.x + ax * 2, z: p.z + az * 2 };
      for (let i = 0; i < n; i++) w.later(0.15 + i * (1.6 / n), () => {
        // 적이 있으면 적 쪽으로 조금 치우쳐 떨어진다
        const es = inR(w, ctr.x, ctr.z, R);
        const tgt = es.length && Math.random() < 0.6 ? es[(Math.random() * es.length) | 0] : null;
        const ang = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * R;
        const x = tgt ? tgt.x : ctr.x + Math.cos(ang) * rr, z = tgt ? tgt.z : ctr.z + Math.sin(ang) * rr;
        const el = c.el();
        w.particles.pillar(x, 0, z, 0.45 * (m.r ?? 1), 5, COL(el), 0.35);
        c.hit(x, z, 1.6 * (m.r ?? 1) ** 0.5, D(0.5), { el, knock: m.push ? 4 : 2, quiet: i % 3 !== 0 });
        if (m.heal && i % 2 === 0) c.heal(CONFIG.merge.healMul * 4);
      });
      sfx('explode', 0.8);
      break;
    }
    case 'quake': {
      const n = m.n ?? 8;
      p.iframes = Math.max(p.iframes, 0.6);
      w.later(0.3, () => {
        c.hit(p.x, p.z, 2.4 * (m.r ?? 1), D(1), { el: el0, knock: 5, stun: 0.4 });
        for (let k = 0; k < n; k++) {
          const aa = (k / n) * Math.PI * 2;
          w.particles.beam(p.x, 0.4, p.z, aa, R, 0.35, COL(el0), 0.4);
          for (let s = 1; s <= 3; s++) w.later(s * 0.05, () => c.hit(p.x + Math.sin(aa) * R * s / 3, p.z + Math.cos(aa) * R * s / 3, 1, D(0.3), { el: c.el(), quiet: true }));
        }
        w.shake(0.8);
      });
      sfx('thunder', 0.9);
      break;
    }
    case 'fort': {
      const t = (m.invuln ? 6 : 8) * (m.time ?? 1) * (ult ? 1 : 0.35);
      c.fortify(t, m.cut ?? 0.5, !!m.invuln);
      w.particles.ring(p.x, 0.3, p.z, COL(el0), 2.2, 30);
      if (m.taunt) p.tauntT = Math.max(p.tauntT, t);
      if (m.heal) c.zone({ x: p.x, z: p.z, r: 2.5, t, tick: 0, every: 0.5, dmg: 0, follow: true, heal: CONFIG.merge.healMul * 6, color: 0x9affc0 });
      // 막는 동안 주변 적에게 원소 파동
      for (let k = 0; k < 3; k++) w.later(0.3 + k * Math.max(0.5, t / 3), () => c.hit(p.x, p.z, 3, D(0.5), { el: c.el(), knock: m.push ? 6 : 2, stun: m.invuln ? 0.6 : undefined }));
      sfx('rock', 0.7);
      break;
    }
    case 'vortex': {
      w.zones.startVortex(p.x, p.z);
      break;
    }
    case 'tornado': {
      const n = m.n ?? 1;
      for (let i = 0; i < n; i++) {
        const aa = a + (i - (n - 1) / 2) * 0.7;
        const st = m.at === 'aim' ? aimAt(p, K.range) : { x: p.x + Math.sin(aa) * 1.5, z: p.z + Math.cos(aa) * 1.5 };
        c.zone({ x: st.x, z: st.z, r: 1.8 * (ult ? 1.4 : 1), t: ult ? 5 : 3, tick: 0, every: 0.3, dmg: D(0.16), pull: 5, color: COL(c.el()),
          vx: m.at === 'aim' ? 0 : Math.sin(aa) * 2.2, vz: m.at === 'aim' ? 0 : Math.cos(aa) * 2.2 });
      }
      sfx('whirl', 0.8);
      break;
    }
  }
}
