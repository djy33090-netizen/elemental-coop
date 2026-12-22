// 🆕 세 번째 스킬 (롤의 Q·W·E처럼 스킬 셋 + 궁극기). 캐릭터마다 하나, Lv3에 열린다. 수치는 config.skill3.
// 역할: 마법사(불·얼음·번개·물·바람)는 크게 한 방 · 탱커(곰돌·토리)는 도발·버티기 · 치유사(토닥)는 회복·보호
//       궁수(콕콕)는 관통 저격 · 장난꾼(까불)은 기절 폭죽
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { applyPress, applyShock, applyWet } from '../status/Status';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';

const S = () => CONFIG.skill3;

function aimAt(p: Player, range: number) {
  let { x, z } = p.aimPoint;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d > range) { x = p.x + ((x - p.x) / d) * range; z = p.z + ((z - p.z) / d) * range; }
  return { x, z };
}
const inCircle = (w: World, x: number, z: number, r: number) =>
  w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - x, e.z - z) <= r + e.radius);
const yAt = (w: World, x: number, z: number) => w.grid.levelAt(Math.round(x), Math.round(z));
const dmgOf = (p: Player, n: number) => n * p.mods.damage;

/** 🔥 불멍: 불기둥 — 고른 자리에 잠깐 뒤 거대한 불기둥이 솟는다 */
export const flamePillar: SkillDef = {
  id: 's3fire', name: '불기둥', icon: '☀️', cooldown: S().fire.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: S().fire.range, radius: S().fire.radius },
  execute(p, w) {
    const C = S().fire, { x, z } = aimAt(p, C.range), r = C.radius * p.mods.areaMul, y = yAt(w, x, z);
    w.telegraphs.circle(x, y, z, r, C.delay, 0xff6a20);
    w.particles.flash(x, y + 0.05, z, 0xff8030, r, C.delay);
    sfx('fireball', 0.6);
    w.later(C.delay, () => {
      w.explode(x, z, r, C.damage, 'fire', p, { kind: 's3fire', burn: C.burn });
      w.particles.pillar(x, y, z, r * 0.7, 7, 0xff6a20, 0.8);
      w.particles.pillar(x, y, z, r * 0.4, 9, 0xffd060, 0.7);
      w.particles.shock(x, y + 0.1, z, 0xffa040, r * 1.3, 0.5);
      w.shake(0.35);
      sfx('ultBoomFire', 0.7);
    });
    return true;
  },
};

/** ❄️ 빙냥: 서리 폭발 — 내 둘레를 한꺼번에 얼린다 */
export const frostNova: SkillDef = {
  id: 's3ice', name: '서리 폭발', icon: '💠', cooldown: S().ice.cooldown, lock: 0.2,
  aim: { kind: 'self', range: 0, radius: S().ice.radius },
  execute(p, w) {
    const C = S().ice, r = C.radius * p.mods.areaMul;
    w.explode(p.x, p.z, r, C.damage, 'ice', p, { kind: 's3ice', chill: C.chill, knock: 2 });
    w.particles.shock(p.x, p.y + 0.1, p.z, 0xbff0ff, r, 0.6);
    w.particles.flash(p.x, p.y + 0.05, p.z, 0x8ad8ff, r, 0.6);
    w.particles.dome(p.x, p.y, p.z, r * 0.8, 0xd8f8ff, 0.5);
    sfx('freeze', 0.8);
    return true;
  },
};

/** ⚡ 찌릿: 뇌운 — 먹구름이 몇 초 동안 아래 적에게 번개를 내리친다 */
export const thunderCloud: SkillDef = {
  id: 's3nova', name: '뇌운', icon: '🌩️', cooldown: S().nova.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: S().nova.range, radius: S().nova.radius },
  execute(p, w) {
    const C = S().nova, { x, z } = aimAt(p, C.range), r = C.radius * p.mods.areaMul, y = yAt(w, x, z);
    const n = Math.round(C.time / C.every);
    w.particles.flash(x, y + 3.2, z, 0x6a6aa0, r, C.time);
    sfx('stormCall', 0.6);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      w.particles.burst(x, y + 3.2, z, 0x8888c0, 6, 1.5, 0.3, 0.5, 0);
      const list = inCircle(w, x, z, r);
      if (!list.length) return;
      const e = list[Math.floor(Math.random() * list.length)];
      w.particles.pillar(e.x, e.y, e.z, 0.25, 3.4, 0xfff27a, 0.25);
      w.particles.flash(e.x, e.y + 0.05, e.z, 0xfff27a, 0.9, 0.25);
      w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: 'lightning', kind: 's3nova', shock: CONFIG.status.shockTime, quiet: true });
      if (!e.dead) applyShock(e, w, p);
      sfx('spark', 0.35);
    });
    return true;
  },
};

/** 💧 말랑: 소용돌이 — 적을 가운데로 빨아들이며 적신다 */
export const whirlpool: SkillDef = {
  id: 's3octo', name: '소용돌이', icon: '🌀', cooldown: S().octo.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: S().octo.range, radius: S().octo.radius },
  execute(p, w) {
    const C = S().octo, { x, z } = aimAt(p, C.range), r = C.radius * p.mods.areaMul, y = yAt(w, x, z);
    const n = Math.round(C.time / C.every);
    sfx('octoWhirl', 0.7);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      w.particles.ring(x, y + 0.15, z, 0x4ab0ff, r * (1 - (i % 3) * 0.25), 18);
      w.particles.flash(x, y + 0.05, z, 0x3a90e0, r, C.every + 0.05);
      for (const e of inCircle(w, x, z, r)) {
        const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz);
        if (d > 0.4) { const k = Math.min(1, C.pull / d) * (e.boss || e.heavy ? 0.25 : 1); e.move(w.grid, dx * k, dz * k, e.floats); }
        w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: 'water', kind: 's3octo', wet: C.wet, quiet: true });
        if (!e.dead) applyWet(e, w, p, C.wet);
      }
    });
    return true;
  },
};

/** 🍃 산들: 칼바람 부채 — 앞쪽 부채꼴을 크게 베고 날려 버린다 */
export const bladeFan: SkillDef = {
  id: 's3wind', name: '칼바람 부채', icon: '🪭', cooldown: S().wind.cooldown, lock: 0.18,
  aim: { kind: 'cone', range: S().wind.range, arc: S().wind.arc },
  execute(p, w) {
    const C = S().wind, R = C.range * p.mods.areaMul, a0 = p.aimAngle;
    w.particles.fan(p.x, p.y + 0.4, p.z, a0, C.arc, R, 0xb8ffd8, 0.45);
    w.particles.fan(p.x, p.y + 0.9, p.z, a0, C.arc * 0.7, R * 0.85, 0xffffff, 0.35);
    for (const e of [...w.enemies]) {
      if (e.dead || e.untargetable) continue;
      const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz);
      if (d > R + e.radius) continue;
      let da = Math.atan2(dx, dz) - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > C.arc) continue;
      w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: 'wind', kind: 's3wind', gust: CONFIG.status.gustTime, knock: C.knock, fromX: p.x, fromZ: p.z, big: true });
    }
    sfx('gust', 0.8);
    return true;
  },
};

/** 🪨 토리: 바위 함성 — 둘레 적을 도발하고 기절시키며, 나는 바위 보호막을 두른다 */
export const rockRoar: SkillDef = {
  id: 's3terra', name: '바위 함성', icon: '🗿', cooldown: S().terra.cooldown, lock: 0.25,
  aim: { kind: 'self', range: 0, radius: S().terra.radius },
  execute(p, w) {
    const C = S().terra, r = C.radius * p.mods.areaMul;
    p.tauntT = Math.max(p.tauntT, C.time);
    p.shield = Math.max(p.shield, C.shield); p.shieldT = Math.max(p.shieldT, C.time); p.shieldKind = 'rock';
    for (const e of inCircle(w, p.x, p.z, r)) {
      e.target = p;
      w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: 'earth', kind: 's3terra', stun: C.stun, quiet: true });
      if (!e.dead) applyPress(e, w, p);
    }
    w.particles.shock(p.x, p.y + 0.1, p.z, 0xc89a5a, r, 0.6);
    w.particles.dome(p.x, p.y, p.z, 1.2, 0xc8a070, 0.6);
    w.shake(0.25);
    sfx('tauntShout', 0.8);
    return true;
  },
};

/** 🐻 곰돌: 회오리 베기 — 빙글빙글 세 바퀴, 맞힌 만큼 체력 회복 */
export const whirlCleave: SkillDef = {
  id: 's3warrior', name: '회오리 베기', icon: '🌪️', cooldown: S().warrior.cooldown, lock: 0.3,
  aim: { kind: 'self', range: 0, radius: S().warrior.radius },
  execute(p, w) {
    const C = S().warrior, r = C.radius * p.mods.areaMul;
    for (let i = 0; i < C.spins; i++) w.later(i * C.gap, () => {
      if (!p.alive()) return;
      p.swing = 1;
      w.particles.ring(p.x, p.y + 0.6, p.z, 0xffffff, r, 22);
      w.particles.shock(p.x, p.y + 0.2, p.z, 0xffe0a0, r, 0.3);
      let got = 0;
      for (const e of inCircle(w, p.x, p.z, r)) {
        got += w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: p.element, kind: 's3warrior', heavy: true, knock: 2, fromX: p.x, fromZ: p.z, quiet: i < C.spins - 1 }) || 0;
      }
      if (got > 0) p.heal(got * C.lifesteal, w);
      sfx('swing', 0.7);
    });
    return true;
  },
};

/** 🐢 토닥: 거북 껍질 축복 — 둘레 동료 모두 회복 + 보호막 */
export const shellBlessing: SkillDef = {
  id: 's3turtle', name: '껍질 축복', icon: '💚', cooldown: S().turtle.cooldown, lock: 0.2,
  aim: { kind: 'self', range: 0, radius: S().turtle.radius },
  execute(p, w) {
    const C = S().turtle, r = C.radius * p.mods.areaMul;
    for (const q of w.players) {
      if (!q.alive() || Math.hypot(q.x - p.x, q.z - p.z) > r) continue;
      q.heal(C.heal * p.mods.damage, w);
      q.shield = Math.max(q.shield, C.shield); q.shieldT = Math.max(q.shieldT, C.time); q.shieldBy = p;
      w.particles.pillar(q.x, q.y, q.z, 0.6, 2.4, 0x7aff9a, 0.6);
      w.particles.burst(q.x, q.y + 1, q.z, 0xb0ffc0, 12, 2, 0.12, 0.7, 2);
    }
    w.particles.shock(p.x, p.y + 0.1, p.z, 0x7aff9a, r, 0.7);
    sfx('heal', 0.9);
    return true;
  },
};

/** 🦉 콕콕: 관통 저격 — 잠깐 겨눈 뒤 일직선으로 모두 꿰뚫는 한 발 */
export const pierceSnipe: SkillDef = {
  id: 's3owl', name: '관통 저격', icon: '🎯', cooldown: S().owl.cooldown, lock: 0.4,
  aim: { kind: 'line', range: S().owl.range, width: S().owl.width },
  execute(p, w) {
    const C = S().owl, a = p.aimAngle, x0 = p.x, z0 = p.z, y = p.y + 0.8;
    const sx = Math.sin(a), sz = Math.cos(a);
    w.particles.beam(x0, y, z0, a, C.range, 0.08, 0xffe070, C.delay);
    sfx('owlHoot', 0.5);
    w.later(C.delay, () => {
      w.particles.beam(x0, y, z0, a, C.range, C.width, 0xfff6c0, 0.35);
      w.particles.beam(x0, y, z0, a, C.range, C.width * 0.35, 0xffffff, 0.25);
      for (const e of [...w.enemies]) {
        if (e.dead || e.untargetable) continue;
        const dx = e.x - x0, dz = e.z - z0, along = dx * sx + dz * sz;
        if (along < 0 || along > C.range) continue;
        if (Math.abs(dx * sz - dz * sx) > C.width + e.radius) continue;
        w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: 'none', kind: 's3owl', heavy: true, knock: 3, fromX: x0, fromZ: z0, big: true });
      }
      sfx('owlPierce', 0.9);
      w.shake(0.15);
    });
    return true;
  },
};

/** 🦝 까불: 빙글 폭죽 — 고른 자리에서 폭죽이 몇 초 동안 펑펑 터지며 기절시킨다 */
export const spinFireworks: SkillDef = {
  id: 's3raccoon', name: '빙글 폭죽', icon: '🎠', cooldown: S().raccoon.cooldown, lock: 0.12,
  aim: { kind: 'circle', range: S().raccoon.range, radius: S().raccoon.radius },
  execute(p, w) {
    const C = S().raccoon, { x, z } = aimAt(p, C.range), r = C.radius * p.mods.areaMul, y = yAt(w, x, z);
    const n = Math.round(C.time / C.every), cols = [0xff6ab0, 0xffe060, 0x6ae0ff, 0x9aff6a, 0xffa040];
    sfx('racBox', 0.6);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      const c = cols[i % cols.length];
      w.particles.ring(x, y + 0.2, z, c, r, 16);
      w.particles.burst(x, y + 1.2, z, c, 14, 4, 0.14, 0.6, 3);
      for (const e of inCircle(w, x, z, r) as Enemy[]) {
        w.damageEnemy(e, dmgOf(p, C.damage), { by: p, element: 'none', kind: 's3raccoon', heavy: true, stun: C.stun, quiet: true });
      }
      sfx('racPop', 0.4);
    });
    return true;
  },
};
