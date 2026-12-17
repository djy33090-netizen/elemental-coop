// 🐙 문어 물 마법사의 스킬. 원소는 💧 물: 맞은 적이 '젖음'이 되고, 짝의 원소가 닿으면 물 반응이 터진다.
// 패시브(촉촉함): 말랑이 적신 적은 짝에게 맞을 때 더 아프다. 수치는 config.octo · config.paths.octo.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World, DamageOpts } from '../core/World';
import type { Enemy } from '../entities/Enemy';

const O = CONFIG.octo;
const PO = () => CONFIG.paths.octo;
const has = (p: Player, f: string) => p.tree.has(f as never);
const WATER = 0x4aa8ff, FOAM = 0xd8f4ff, INK = 0x2a2238;

/** 젖음 시간: 8b 깊은 물 · 변형(심해) */
const wetT = (p: Player, t: number) => t * (has(p, 'L8b') ? PO().wet8 : 1) * (p.variant ? CONFIG.variants.octo.wet : 1);

/** 조준점을 사거리 안으로 */
function aimAt(p: Player, range: number) {
  let { x, z } = p.aimPoint;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d > range) { x = p.x + ((x - p.x) / d) * range; z = p.z + ((z - p.z) / d) * range; }
  return { x, z, y: 0 };
}
/** 원 안의 적 */
const inCircle = (w: World, x: number, z: number, r: number) =>
  w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - x, e.z - z) <= r + e.radius);

/** 물방울 몇 번째인지 (4a 물보라) */
const shots = new WeakMap<Player, number>();

/** 기본 공격 물방울 (4a 물보라 · 7a 두 방울 · 7b 큰 방울 · 완전 각성 A 꿰뚫기) */
export const waterShot: SkillDef = {
  id: 'octoShot', name: '물방울', icon: '💧', cooldown: O.shot.cooldown,
  execute(p, w) {
    const S = O.shot, n = 1 + p.mods.multiShot + (has(p, 'L7a') ? 1 : 0);
    const k = (shots.get(p) ?? 0) + 1; shots.set(p, k);
    const spray = has(p, 'L4a') && k % PO().spray4.every === 0;
    const big = has(p, 'L7b') ? PO().big7 : 1;
    const m = p.muzzle();
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * PO().twin7;
      const pr = w.projectiles.spawn('bubble', m.x, m.z, a, S.speed, S.range, S.damage * big * p.mods.damage, 'player', {
        by: p, element: 'water', kind: 'octoShot', wet: wetT(p, S.wet), knock: 0.4, radius: 0.22 * big, quiet: !spray, big: spray,
      });
      pr.mesh.scale.setScalar(big);
      if (p.fullA) pr.pierce = new Set();
      if (spray) pr.onHit = (e, ww) => splashAt(p, ww, e.x, e.z, PO().spray4.radius, PO().spray4.damage, e);
    }
    sfx('octoShot', 0.4);
    return true;
  },
};

/** 작은 물보라 (맞은 자리 주변) */
function splashAt(p: Player, w: World, x: number, z: number, r: number, dmg: number, skip?: Enemy) {
  w.particles.fx('water_hit', x, 0.4, z, r);
  w.particles.ring(x, 0.15, z, WATER, r, 14);
  for (const e of inCircle(w, x, z, r)) if (e !== skip)
    w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'water', kind: 'octoSpray', wet: wetT(p, O.shot.wet), quiet: true, knock: 1, fromX: x, fromZ: z });
  sfx('splash', 0.35);
}

/** 물대포: 꿰뚫는 굵은 물줄기 (3a 피해 · 3b 한 줄 더) */
export const waterJet: SkillDef = {
  id: 'octoJet', name: '물대포', icon: '🌊', cooldown: O.jet.cooldown, lock: 0.18,
  aim: { kind: 'line', range: O.jet.range, width: O.jet.width },
  execute(p, w) {
    const C = O.jet, n = 1 + (has(p, 'L3b') ? PO().more3 : 0);
    const dmg = C.damage * (has(p, 'L3a') ? PO().power3 : 1);
    const m = p.muzzle();
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * C.spread;
      w.projectiles.spawn('jet', m.x, m.z, a, C.speed, C.range, dmg * p.mods.damage, 'player', {
        by: p, element: 'water', kind: 'octoJet', wet: wetT(p, C.wet), knock: C.knock, pierce: new Set(), big: true, radius: C.width / 2,
      });
    }
    w.particles.burst(m.x, p.y + 0.8, m.z, FOAM, 12, 3, 0.12, 0.4, 0);
    w.shake(0.12);
    sfx('octoWave', 0.7);
    return true;
  },
};

/** 거품 감옥: 원 안 적을 거품에 가둔다 (6a 범위 · 6b 피해·기절) */
export const bubbleTrap: SkillDef = {
  id: 'octoBubble', name: '거품 감옥', icon: '🫧', cooldown: O.bubble.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: O.bubble.range, radius: O.bubble.radius },
  execute(p, w) {
    const C = O.bubble, { x, z } = aimAt(p, C.range);
    const r = C.radius * p.mods.areaMul * (has(p, 'L6a') ? PO().area6 : 1);
    const k = has(p, 'L6b') ? PO().power6 : 1, dmg = C.damage * k, stun = C.stun * Math.sqrt(k);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, 0.4, WATER);
    w.later(0.25, () => {
      for (const e of inCircle(w, x, z, r)) {
        w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'water', kind: 'octoBubble', wet: wetT(p, C.wet), stun: e.boss ? stun * C.boss : stun, big: true });
        w.particles.burst(e.x, e.y + e.height * 0.6, e.z, FOAM, 8, 1.2, 0.16, stun, -0.5);
        w.particles.dome(e.x, e.y, e.z, e.radius + 0.5, FOAM, Math.min(1.2, stun));
      }
      w.particles.fx('water_big', x, y + 0.3, z, r * 0.7);
      w.particles.ring(x, y + 0.2, z, FOAM, r, 22);
      sfx('octoBubble');
    });
    return true;
  },
};

/** 부채꼴 안의 적 */
function inCone(p: Player, w: World, range: number, arc: number) {
  return w.enemies.filter((e) => {
    if (e.dead || e.untargetable) return false;
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
    if (d > range + e.radius) return false;
    let da = Math.atan2(dx, dz) - p.aimAngle;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    return Math.abs(da) <= arc || d < 0.8;
  });
}

/** 큰 물결: 부채꼴로 밀어내는 물결 (3a 피해 · 3b 거리) */
export const bigWave: SkillDef = {
  id: 'octoWave', name: '큰 물결', icon: '🌊', cooldown: O.wave.cooldown, lock: 0.2,
  aim: { kind: 'cone', range: O.wave.range, arc: O.wave.arc },
  execute(p, w) {
    const C = O.wave, range = C.range * p.mods.areaMul * (has(p, 'L3b') ? PO().far3 : 1);
    const dmg = C.damage * (has(p, 'L3a') ? PO().power3 : 1);
    for (const e of inCone(p, w, range, C.arc))
      w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'water', kind: 'octoWave', wet: wetT(p, C.wet), knock: C.knock, fromX: p.x, fromZ: p.z, big: true });
    // 물결 모양: 앞으로 퍼지는 물보라 줄
    for (let i = 1; i <= 4; i++) w.later(i * 0.05, () => {
      const d = (range * i) / 4;
      for (let j = -2; j <= 2; j++) {
        const a = p.aimAngle + (j / 2) * C.arc;
        w.particles.burst(p.x + Math.sin(a) * d, p.y + 0.3, p.z + Math.cos(a) * d, j % 2 ? FOAM : WATER, 3, 2, 0.14, 0.4, 3);
      }
    });
    w.shake(0.15);
    sfx('octoWave');
    return true;
  },
};

/** 먹물: 원 안 적이 앞을 못 보고 느려진다 (6a 범위 · 6b 시간·피해) */
export const inkCloud: SkillDef = {
  id: 'octoInk', name: '먹물', icon: '🦑', cooldown: O.ink.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: O.ink.range, radius: O.ink.radius },
  execute(p, w) {
    const C = O.ink, { x, z } = aimAt(p, C.range);
    const r = C.radius * p.mods.areaMul * (has(p, 'L6a') ? PO().area6 : 1);
    const k = has(p, 'L6b') ? PO().power6 : 1;
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.particles.burst(x, y + 0.6, z, INK, 26, r * 1.2, 0.32, 1.2, -0.3);
    w.particles.ring(x, y + 0.15, z, 0x5a4a7a, r, 22);
    for (const e of inCircle(w, x, z, r)) {
      w.damageEnemy(e, C.damage * k * p.mods.damage, { by: p, element: 'water', kind: 'octoInk', wet: wetT(p, C.wet) });
      if (!e.dead) e.status.blind = Math.max(e.status.blind, C.time * k);
    }
    sfx('octoInk');
    return true;
  },
};

/** 궁극기 해일: 큰 물벽이 앞으로 밀고 나간다 (10a 피해 · 10b 크기) */
export const tidalWave: SkillDef = {
  id: 'tide', name: '해일', icon: '🌊', cooldown: 0,
  aim: { kind: 'line', range: O.tide.range, width: O.tide.width },
  execute(p, w) {
    const C = O.tide, a = p.aimAngle, sx = Math.sin(a), cz = Math.cos(a);
    const half = (C.width * (has(p, 'L10b') ? PO().long10 : 1) * p.mods.areaMul) / 2;
    const dmg = C.damage * (has(p, 'L10a') ? PO().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    const x0 = p.x, z0 = p.z, y0 = p.y, step = 0.08, n = Math.ceil(C.range / (C.speed * step));
    const hit = new Set<Enemy>();
    for (let i = 0; i <= n; i++) w.later(i * step, () => {
      const d = Math.min(C.range, C.speed * step * i), cx = x0 + sx * d, czz = z0 + cz * d;
      for (let j = -2; j <= 2; j++) {
        const lx = cx + cz * (j / 2) * half, lz = czz - sx * (j / 2) * half;
        w.particles.burst(lx, y0 + 0.4, lz, j % 2 ? FOAM : WATER, 2, 2.5, 0.2, 0.45, 4);
      }
      if (i % 2 === 0) w.particles.beam(cx - cz * half, y0, czz + sx * half, a + Math.PI / 2, half * 2, 1.2, WATER, 0.3);
      for (const e of w.enemies) {
        if (e.dead || e.untargetable || hit.has(e)) continue;
        const dx = e.x - x0, dz = e.z - z0, along = dx * sx + dz * cz, side = Math.abs(dx * cz - dz * sx);
        if (along < d - 1 || along > d + 0.6 || side > half + e.radius) continue;
        hit.add(e);
        w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'water', kind: 'octoTide', wet: wetT(p, C.wet), knock: C.knock, fromX: e.x - sx, fromZ: e.z - cz, big: true });
      }
      if (i % 3 === 0) w.shake(0.12);
    });
    sfx('octoTide');
    sfx('ultBoomWater', 0.8);
    return true;
  },
};

/** 궁극기 소용돌이: 원 안 적을 가운데로 끌어당기며 계속 피해 (10a 피해 · 10b 지속) */
export const whirlpool: SkillDef = {
  id: 'whirl', name: '소용돌이', icon: '🌀', cooldown: 0,
  aim: { kind: 'circle', range: O.whirl.range, radius: O.whirl.radius },
  execute(p, w) {
    const C = O.whirl, { x, z } = aimAt(p, C.range);
    const dur = C.duration * p.ultLen * (has(p, 'L10b') ? PO().long10 : 1);
    const r = C.radius * p.mods.areaMul, dmg = C.damage * (has(p, 'L10a') ? PO().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, dur, WATER);
    const n = Math.round(dur / C.every);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      for (const e of inCircle(w, x, z, r)) {
        const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
        if (d > 0.3) { const k = (C.pull * C.every * (e.boss || e.heavy ? 0.25 : 1)) / d; e.move(w.grid, dx * k, dz * k, e.floats); }
        w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'water', kind: 'octoWhirl', wet: wetT(p, C.wet), quiet: true });
      }
      w.particles.ring(x, y + 0.15 + (i % 3) * 0.2, z, i % 2 ? FOAM : WATER, r * (1 - (i % 4) * 0.2), 18);
      if (i % 3 === 0) w.particles.burst(x, y + 0.3, z, FOAM, 6, 2, 0.12, 0.5, 2);
    });
    sfx('octoWhirl');
    w.later(0.2, () => sfx('ultBoomWater', 0.6));
    return true;
  },
};

/** 길 효과 (pathHit 안): 누가 때리든 — 패시브 촉촉함 · 9b. 말랑이 때리면 — 8a · 9a */
export function octoHit(e: Enemy, o: DamageOpts, by: Player, w: World): number {
  let m = 1;
  const s = e.status, wb = s.wet > 0 ? s.wetBy : null;
  if (wb && wb !== by && wb.kind === 'octo') {
    if (wb.has('passive') && !wb.variant) m *= CONFIG.passives.octo.mul;
    if (has(wb, 'L9b') || wb.fullB) wb.addUlt(PO().ult9 * (has(wb, 'L9b') && wb.fullB ? 2 : 1), w);
  }
  if (by.kind === 'octo' && o.kind !== undefined && String(o.kind).startsWith('octo')) {
    if (has(by, 'L8a') && ((s.burn > 0 && s.burnBy !== by) || (s.chill > 0 && s.chillBy !== by) || (s.shock > 0 && s.shockBy !== by) || (s.press > 0 && s.pressBy !== by) || (s.gust > 0 && s.gustBy !== by))) m *= PO().mate8;
    if (has(by, 'L9a') && s.wet > 0) m *= PO().wet9;
  }
  return m;
}
