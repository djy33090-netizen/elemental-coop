// 🦝 너구리 장난꾼의 스킬. 까불은 원소가 없다: 폭죽이 강타처럼 맞아 짝이 건 상태이상을 터뜨린다.
// 함정·연막·깜짝 상자로 적을 골탕 먹이고, 패시브(약 올리기)로 기절·앞을 못 보는 적을 더 아프게 때린다.
// 수치는 config.raccoon · config.paths.raccoon.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World, DamageOpts } from '../core/World';
import type { Enemy } from '../entities/Enemy';

const R = CONFIG.raccoon;
const PR = () => CONFIG.paths.raccoon;
const has = (p: Player, f: string) => p.tree.has(f as never);
const COLORS = [0xff6ab0, 0xffe060, 0x6ae0ff, 0x9aff6a, 0xffa040];
const col = (i: number) => COLORS[i % COLORS.length];

function aimAt(p: Player, range: number) {
  let { x, z } = p.aimPoint;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d > range) { x = p.x + ((x - p.x) / d) * range; z = p.z + ((z - p.z) / d) * range; }
  return { x, z };
}
const inCircle = (w: World, x: number, z: number, r: number) =>
  w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - x, e.z - z) <= r + e.radius);
const stunT = (p: Player, t: number) => t * (has(p, 'L8b') ? PR().stun8 : 1);

/** 알록달록 폭죽 터짐 (강타: 짝이 건 상태이상을 터뜨린다) */
function pop(p: Player, w: World, x: number, z: number, r: number, dmg: number, kind: string, o: Partial<DamageOpts> = {}, seed = 0) {
  const y = w.grid.levelAt(Math.round(x), Math.round(z));
  w.explode(x, z, r, dmg * p.mods.damage, 'none', p, { kind, quiet: true, heavy: true, knock: o.knock ?? 1.5, stun: o.stun });
  w.particles.burst(x, y + 0.6, z, col(seed), 8, 3, 0.12, 0.4, 1);
  w.particles.burst(x, y + 0.6, z, col(seed + 2), 6, 2.5, 0.1, 0.35, 1);
  w.particles.ring(x, y + 0.2, z, col(seed + 1), r, 12);
  sfx('racPop', 0.45);
}

const shots = new WeakMap<Player, number>();

/** 기본 공격 폭죽: 맞은 자리에서 작게 터진다 (4a 큰 폭죽 · 7a 두 발 · 7b 튕김 · 9a 불꽃 · 완전 각성 A 두 번 터짐) */
export const crackerShot: SkillDef = {
  id: 'racShot', name: '폭죽', icon: '🎉', cooldown: R.cracker.cooldown,
  execute(p, w) {
    const C = R.cracker, n = 1 + p.mods.multiShot + (has(p, 'L7a') ? 1 : 0);
    const k = (shots.get(p) ?? 0) + 1; shots.set(p, k);
    const big = has(p, 'L4a') && k % PR().big4.every === 0;
    const m = p.muzzle();
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * PR().twin7;
      const pr = w.projectiles.spawn('cracker', m.x, m.z, a, C.speed, C.range, C.damage * p.mods.damage, 'player', {
        by: p, element: 'none', kind: 'racShot', heavy: true, knock: 0.5, radius: 0.2, quiet: !big, big,
      });
      if (has(p, 'L7b')) { pr.bounces = PR().bounce7; pr.hit = new Set(); }
      pr.onHit = (e, ww) => {
        const r = big ? PR().big4.radius : C.radius, dmg = C.pop * (big ? PR().big4.mul : 1) + (has(p, 'L9a') ? PR().spark9 : 0);
        ww.later(0.04, () => pop(p, ww, e.x, e.z, r, dmg, 'racPop', {}, k));
        if (p.fullA) ww.later(0.3, () => pop(p, ww, e.x, e.z, r, dmg, 'racPop', {}, k + 1));
      };
    }
    sfx('racPop', 0.3);
    return true;
  },
};

/** 바나나 함정: 밟은 적이 미끄러져 기절 + 폭죽 (3a 피해 · 3b 하나 더) */
export const bananaTrap: SkillDef = {
  id: 'racTrap', name: '바나나 함정', icon: '🍌', cooldown: R.trap.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: R.trap.range, radius: R.trap.radius },
  execute(p, w) {
    const C = R.trap, n = 1 + (has(p, 'L3b') ? PR().more3 : 0), { x, z } = aimAt(p, C.range);
    const dmg = C.damage * (has(p, 'L3a') ? PR().power3 : 1);
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * C.gap, tx = x + off * Math.cos(p.aimAngle), tz = z - off * Math.sin(p.aimAngle);
      const y = w.grid.levelAt(Math.round(tx), Math.round(tz));
      let t = 0, done = false;
      const tick = () => {
        if (done) return;
        t += 0.1;
        if (t >= C.time) return;
        const e = inCircle(w, tx, tz, C.radius)[0];
        if (e) {
          done = true;
          w.particles.burst(tx, y + 0.3, tz, 0xffe060, 10, 2, 0.12, 0.4, 2);
          pop(p, w, tx, tz, C.blast, dmg, 'racTrap', { stun: stunT(p, e.boss ? C.stun * C.boss : C.stun), knock: 0.5 }, i);
          sfx('racTrap');
          return;
        }
        if (Math.round(t * 10) % 4 === 0) w.particles.ring(tx, y + 0.08, tz, 0xffe060, C.radius, 8);
        w.later(0.1, tick);
      };
      w.particles.burst(tx, y + 0.2, tz, 0xffe060, 6, 1.2, 0.1, 0.3, 1);
      w.later(0.1, tick);
    }
    sfx('racTrap', 0.6);
    return true;
  },
};

/** 연막탄: 원 안 적이 앞을 못 본다 (3a 피해 · 3b 범위) */
export const smokeBomb: SkillDef = {
  id: 'racSmoke', name: '연막탄', icon: '💨', cooldown: R.smoke.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: R.smoke.range, radius: R.smoke.radius },
  execute(p, w) {
    const C = R.smoke, { x, z } = aimAt(p, C.range);
    const r = C.radius * p.mods.areaMul * (has(p, 'L3b') ? PR().area3 : 1);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.particles.burst(x, y + 0.6, z, 0xc8c0d0, 28, r * 1.2, 0.34, 1.4, -0.3);
    w.particles.ring(x, y + 0.15, z, 0x9a90a8, r, 22);
    for (const e of inCircle(w, x, z, r)) {
      w.damageEnemy(e, C.damage * (has(p, 'L3a') ? PR().power3 : 1) * p.mods.damage, { by: p, element: 'none', kind: 'racSmoke', heavy: true, quiet: true });
      if (!e.dead) e.status.blind = Math.max(e.status.blind, C.time);
    }
    sfx('racSmoke');
    return true;
  },
};

/** 깜짝 상자: 잠시 뒤 열리며 주변 적을 끌어당기고 터진다 (6a 범위 · 6b 피해) */
export const surpriseBox: SkillDef = {
  id: 'racBox', name: '깜짝 상자', icon: '🎁', cooldown: R.box.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: R.box.range, radius: R.box.radius },
  execute(p, w) {
    const C = R.box, { x, z } = aimAt(p, C.range);
    const r = C.radius * p.mods.areaMul * (has(p, 'L6a') ? PR().area6 : 1);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, C.delay, 0xff6ab0);
    w.particles.burst(x, y + 0.4, z, 0xff6ab0, 8, 1, 0.16, C.delay, 0);
    w.later(C.delay, () => {
      for (const e of inCircle(w, x, z, r)) {
        const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
        if (d > 0.4) { const k = Math.min(1, C.pull / d) * (e.boss || e.heavy ? 0.3 : 1); e.move(w.grid, dx * k, dz * k, e.floats); }
      }
      w.later(0.12, () => {
        pop(p, w, x, z, r * 0.8, C.damage * (has(p, 'L6b') ? PR().power6 : 1), 'racBox', { knock: C.knock }, 3);
        for (let i = 0; i < 5; i++) w.particles.stream(x, y + 0.5, z, Math.cos(i * 1.26) * 4, 6, Math.sin(i * 1.26) * 4, col(i), 0.16, 0.5);
      });
      sfx('racBox');
    });
    return true;
  },
};

/** 재주넘기: 뒤로 넘고, 떠난 자리에 폭죽 (6a 개수 · 6b 피해) */
export const flipFlop: SkillDef = {
  id: 'racFlip', name: '재주넘기', icon: '🤸', cooldown: R.flip.cooldown, lock: 0.05,
  aim: { kind: 'self', range: 0, radius: R.flip.radius },
  execute(p, w) {
    const C = R.flip, a = p.aimAngle + Math.PI, sp = C.dist / C.time;
    const x0 = p.x, z0 = p.z, y0 = p.y;
    p.dashT = C.time; p.dashVX = Math.sin(a) * sp; p.dashVZ = Math.cos(a) * sp;
    p.iframes = Math.max(p.iframes, C.time + 0.1);
    const n = Math.round(C.count * (has(p, 'L6a') ? PR().area6 : 1)), dmg = C.damage * (has(p, 'L6b') ? PR().power6 : 1);
    for (let k = 0; k < n; k++) {
      const fa = p.aimAngle + (k - (n - 1) / 2) * 0.7, fx = x0 + Math.sin(fa) * 0.9, fz = z0 + Math.cos(fa) * 0.9;
      w.particles.burst(fx, y0 + 0.3, fz, col(k), 3, 1, 0.1, C.delay, 0);
      w.later(C.delay + k * 0.06, () => pop(p, w, fx, fz, C.radius, dmg, 'racFlip', { knock: 2 }, k));
    }
    sfx('racFlip');
    return true;
  },
};

/** 궁극기 불꽃놀이: 원 안에 폭죽이 쏟아져 터진다 (10a 피해 · 10b 발수) */
export const fireworks: SkillDef = {
  id: 'fireworks', name: '불꽃놀이', icon: '🎆', cooldown: 0,
  aim: { kind: 'circle', range: R.fireworks.range, radius: R.fireworks.radius },
  execute(p, w) {
    const C = R.fireworks, { x, z } = aimAt(p, C.range);
    const n = Math.round(C.rockets * p.ultLen * (has(p, 'L10b') ? PR().long10 : 1));
    const r = C.radius * p.mods.areaMul, dmg = C.damage * (has(p, 'L10a') ? PR().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, n * C.every + 0.4, 0xff6ab0);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r, ax = x + Math.cos(a) * rr, az = z + Math.sin(a) * rr;
      w.particles.stream(p.x, p.y + 1, p.z, (ax - p.x) * 2.5, 10, (az - p.z) * 2.5, col(i), 0.18, 0.35);
      if (i % 3 === 0) sfx('racRocket', 0.35);
      w.later(0.35, () => {
        pop(p, w, ax, az, C.blast, dmg, 'fireworks', { knock: 2 }, i);
        w.particles.burst(ax, y + 2.5, az, col(i + 1), 10, 4, 0.12, 0.6, -2);
      });
    });
    w.shake(0.2);
    sfx('racParade');
    return true;
  },
};

/** 궁극기 폭죽 행진: 한동안 가까운 적에게 폭죽을 계속 던진다 (10a 피해 · 10b 지속) */
export const parade: SkillDef = {
  id: 'parade', name: '폭죽 행진', icon: '🎊', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: R.parade.range },
  execute(p, w) {
    const C = R.parade, dur = C.duration * p.ultLen * (has(p, 'L10b') ? PR().long10 : 1);
    const dmg = C.damage * (has(p, 'L10a') ? PR().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    const n = Math.round(dur / C.every);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      if (!p.alive()) return;
      const near = inCircle(w, p.x, p.z, C.range);
      if (!near.length) return;
      const e = near[i % near.length];
      w.particles.stream(p.x, p.y + 1, p.z, (e.x - p.x) * 3, 4, (e.z - p.z) * 3, col(i), 0.16, 0.25);
      w.later(0.2, () => { if (!e.dead) pop(p, w, e.x, e.z, 1.2, dmg, 'parade', { knock: 1 }, i); });
      if (i % 4 === 0) w.particles.burst(p.x, p.y + 1.6, p.z, col(i + 2), 4, 2, 0.1, 0.4, -2);
    });
    sfx('racParade');
    return true;
  },
};

/** 길 효과 (pathHit 안): 패시브 약 올리기 · 8a · 9b */
export function raccoonHit(e: Enemy, o: DamageOpts, by: Player, w: World, reacted: boolean): number {
  if (by.kind !== 'raccoon' || o.kind === undefined || !(String(o.kind).startsWith('rac') || o.kind === 'fireworks' || o.kind === 'parade')) return 1;
  let m = 1;
  const s = e.status;
  if (by.has('passive') && !by.variant && (e.stun > 0 || s.blind > 0)) m *= CONFIG.passives.raccoon.mul;
  if (has(by, 'L8a') && ((s.burn > 0 && s.burnBy !== by) || (s.chill > 0 && s.chillBy !== by) || (s.shock > 0 && s.shockBy !== by) || (s.press > 0 && s.pressBy !== by) || (s.gust > 0 && s.gustBy !== by) || (s.wet > 0 && s.wetBy !== by))) m *= PR().mate8;
  if (reacted && (has(by, 'L9b') || by.fullB)) by.addUlt(PR().ult9, w);
  return m;
}
