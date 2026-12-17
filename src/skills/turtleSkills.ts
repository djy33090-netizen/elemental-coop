// 🐢 거북이 치유사의 스킬. 원소는 💧 물: 적은 적시고, 짝은 낫게 하고 지켜 준다.
// 패시브(느긋한 곁): 토닥 가까이 있는 짝은 조금씩 체력이 찬다. 수치는 config.turtle · config.paths.turtle.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World, DamageOpts } from '../core/World';
import type { Enemy } from '../entities/Enemy';

const T = CONFIG.turtle;
const PT = () => CONFIG.paths.turtle;
const has = (p: Player, f: string) => p.tree.has(f as never);
const WATER = 0x4aa8ff, HEAL = 0x8af0b0, SHELL = 0x6ac08a;

/** 조준점을 사거리 안으로 */
function aimAt(p: Player, range: number) {
  let { x, z } = p.aimPoint;
  const d = Math.hypot(x - p.x, z - p.z);
  if (d > range) { x = p.x + ((x - p.x) / d) * range; z = p.z + ((z - p.z) / d) * range; }
  return { x, z };
}
const inCircle = (w: World, x: number, z: number, r: number) =>
  w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - x, e.z - z) <= r + e.radius);
const mates = (p: Player, w: World) => w.players.filter((q) => q !== p && q.alive());

/** 8b 응원: 토닥에게 회복받은 짝은 잠깐 더 세게 때린다 */
const cheer = new WeakMap<Player, number>();

/** 회복 (9b 궁극기 게이지 · 8b 응원) */
export function turtleHeal(p: Player, q: Player, n: number, w: World) {
  if (!q.alive() || n <= 0) return;
  const before = q.hp;
  q.heal(n, w);
  const got = q.hp - before;
  if (q !== p && got > 0) {
    if (has(p, 'L9b')) p.addUlt(got * PT().ult9, w);
    if (has(p, 'L8b')) cheer.set(q, w.stats.time + PT().cheer8.time);
  }
}

/** 매 틱 (Player.update, 방장): 패시브 느긋한 곁 — 가까운 짝 회복 */
export function turtleTick(p: Player, w: World, dt: number) {
  if (p.kind !== 'turtle' || !p.has('passive') || p.variant || !p.alive()) return;
  const P = CONFIG.passives.turtle;
  for (const q of mates(p, w)) if (q.hp < q.maxHp && Math.hypot(q.x - p.x, q.z - p.z) <= P.range) turtleHeal(p, q, P.heal * dt, w);
}

/** 기본 공격 치유 방울: 적은 적시고, 짝을 스치면 회복 (4a 회복량 · 7a 두 방울 · 7b 스치는 거리 · 완전 각성 A 꿰뚫기) */
export const healShot: SkillDef = {
  id: 'turtleShot', name: '치유 방울', icon: '💧', cooldown: T.shot.cooldown,
  execute(p, w) {
    const S = T.shot, n = 1 + p.mods.multiShot + (has(p, 'L7a') ? 1 : 0);
    const heal = S.heal * (has(p, 'L4a') ? PT().heal4 : 1) * (p.fullB ? 2 : 1);
    const reach = S.radius * (has(p, 'L7b') ? PT().reach7 : 1);
    const m = p.muzzle();
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * PT().twin7;
      const pr = w.projectiles.spawn('bubble', m.x, m.z, a, S.speed, S.range, S.damage * p.mods.damage, 'player', {
        by: p, element: 'water', kind: 'turtleShot', wet: S.wet, knock: 0.4, radius: 0.22, quiet: true,
      });
      if (p.fullA) pr.pierce = new Set();
      // 짝을 스치면 한 번 회복 (지나가는 동안 확인)
      let used = false;
      const tick = () => {
        if (used || !w.projectiles.list.includes(pr)) return;
        for (const q of mates(p, w)) if (Math.hypot(q.x - pr.x, q.z - pr.z) <= reach) {
          used = true;
          turtleHeal(p, q, heal, w);
          w.particles.burst(q.x, q.y + 1, q.z, HEAL, 6, 1.5, 0.1, 0.45, -1);
          return;
        }
        w.later(0.05, tick);
      };
      w.later(0.05, tick);
    }
    sfx('octoShot', 0.35);
    return true;
  },
};

/** 치유의 샘: 원 안 동료는 회복, 적은 피해·젖음 (3a 회복·피해 · 3b 반지름) */
export const healingSpring: SkillDef = {
  id: 'turtleSpring', name: '치유의 샘', icon: '⛲', cooldown: T.spring.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: T.spring.range, radius: T.spring.radius },
  execute(p, w) {
    const C = T.spring, { x, z } = aimAt(p, C.range);
    const r = C.radius * p.mods.areaMul * (has(p, 'L3b') ? PT().big3 : 1), k = has(p, 'L3a') ? PT().power3 : 1;
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    w.telegraphs.circle(x, y, z, r, C.time, HEAL);
    const n = Math.round(C.time / C.every);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      for (const q of w.players) if (q.alive() && Math.hypot(q.x - x, q.z - z) <= r) turtleHeal(p, q, C.heal * C.every * k, w);
      for (const e of inCircle(w, x, z, r)) w.damageEnemy(e, C.damage * k * p.mods.damage, { by: p, element: 'water', kind: 'turtleSpring', wet: C.wet, quiet: true });
      w.particles.burst(x, y + 0.2, z, i % 2 ? HEAL : WATER, 5, r * 0.8, 0.12, 0.6, -2.5);
    });
    w.particles.fx('heal', x, y + 0.2, z, r * 0.6);
    w.particles.pillar(x, y, z, r * 0.8, 2, HEAL, 0.9);
    sfx('heal');
    return true;
  },
};

/** 등껍질 굴리기: 앞으로 굴러가며 부딪힌 적 피해·밀기 (3a 피해 · 3b 거리) */
export const shellRoll: SkillDef = {
  id: 'turtleRoll', name: '등껍질 굴리기', icon: '🐢', cooldown: T.roll.cooldown, lock: 0.05,
  aim: { kind: 'dash', range: T.roll.dist * PT().big3 },
  execute(p, w) {
    const C = T.roll, dist = C.dist * (has(p, 'L3b') ? PT().big3 : 1), sp = dist / C.time, a = p.aimAngle;
    const dmg = C.damage * (has(p, 'L3a') ? PT().power3 : 1);
    p.dashT = C.time; p.dashVX = Math.sin(a) * sp; p.dashVZ = Math.cos(a) * sp;
    p.iframes = Math.max(p.iframes, C.time + 0.1);
    const hit = new Set<Enemy>(), steps = 6;
    for (let i = 1; i <= steps; i++) w.later((C.time * i) / steps, () => {
      for (const e of inCircle(w, p.x, p.z, C.radius)) {
        if (hit.has(e)) continue;
        hit.add(e);
        w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'water', kind: 'turtleRoll', wet: C.wet, knock: C.knock, fromX: p.x, fromZ: p.z, big: true });
      }
      w.particles.burst(p.x, p.y + 0.3, p.z, i % 2 ? SHELL : WATER, 4, 2, 0.12, 0.35, 2);
    });
    w.shake(0.12);
    sfx('toss', 0.7);
    return true;
  },
};

/** 보호막 씌우기 */
function giveShield(q: Player, amt: number, time: number, w: World) {
  q.shield = Math.max(q.shield, amt); q.shieldT = Math.max(q.shieldT, time); q.shieldKind = 'rock';
  w.particles.dome(q.x, q.y, q.z, 1, WATER, 0.6);
  w.particles.ring(q.x, q.y + 0.2, q.z, WATER, 0.9, 16);
  w.particles.burst(q.x, q.y + 0.9, q.z, 0xd8f4ff, 8, 1.5, 0.12, 0.5, -1);
}

/** 물 방패: 나와 가까운 짝에게 보호막 (6a 양 · 6b 시간) */
export const waterGuard: SkillDef = {
  id: 'turtleGuard', name: '물 방패', icon: '🛡️', cooldown: T.guard.cooldown, lock: 0.12,
  aim: { kind: 'ally', range: T.guard.range },
  execute(p, w) {
    const C = T.guard, amt = C.shield * (has(p, 'L6a') ? PT().shield6 : 1), time = C.time * (has(p, 'L6b') ? PT().power6 : 1);
    giveShield(p, amt, time, w);
    for (const q of mates(p, w)) if (Math.hypot(q.x - p.x, q.z - p.z) <= C.range) {
      giveShield(q, amt, time, w);
      w.particles.stream(p.x, p.y + 1, p.z, (q.x - p.x) * 3, 0, (q.z - p.z) * 3, WATER, 0.16, 0.3);
    }
    sfx('shieldUp');
    return true;
  },
};

/** 등껍질 숨기: 나에게 큰 보호막 + 주변 적 밀어내기 (6a 양 · 6b 밀어내기 피해) */
export const shellHide: SkillDef = {
  id: 'turtleHide', name: '등껍질 숨기', icon: '🐚', cooldown: T.hide.cooldown, lock: 0.1,
  aim: { kind: 'self', range: 0, radius: T.hide.radius },
  execute(p, w) {
    const C = T.hide;
    giveShield(p, C.shield * (has(p, 'L6a') ? PT().shield6 : 1), C.time, w);
    const r = C.radius * p.mods.areaMul;
    for (const e of inCircle(w, p.x, p.z, r))
      w.damageEnemy(e, C.damage * (has(p, 'L6b') ? PT().power6 : 1) * p.mods.damage, { by: p, element: 'water', kind: 'turtleHide', wet: C.wet, knock: C.knock, fromX: p.x, fromZ: p.z, big: true });
    w.particles.ring(p.x, p.y + 0.15, p.z, SHELL, r, 22);
    w.shake(0.15);
    sfx('stoneArmor');
    return true;
  },
};

/** 궁극기 생명의 비: 원 안 동료 크게 회복, 쓰러진 동료는 일으킨다. 적은 젖고 피해 (10a 효과 · 10b 크기) */
export const lifeRain: SkillDef = {
  id: 'lifeRain', name: '생명의 비', icon: '🌧️', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: T.rain.radius },
  execute(p, w) {
    const C = T.rain, r = C.radius * p.mods.areaMul * (has(p, 'L10b') ? PT().long10 : 1);
    const k = (has(p, 'L10a') ? PT().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    for (let i = 0; i < 24; i++) w.later(i * 0.04, () => {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random()) * r;
      w.particles.stream(p.x + Math.cos(a) * rr, p.y + 5, p.z + Math.sin(a) * rr, 0, -18, 0, i % 2 ? HEAL : WATER, 0.18, 0.25);
    });
    w.later(0.5, () => {
      for (const q of w.players) {
        if (Math.hypot(q.x - p.x, q.z - p.z) > r) continue;
        if (q.downed) q.revive(w, C.revive);
        turtleHeal(p, q, C.heal * k, w);
      }
      for (const e of inCircle(w, p.x, p.z, r)) w.damageEnemy(e, C.damage * k * p.mods.damage, { by: p, element: 'water', kind: 'lifeRain', wet: C.wet, quiet: true });
      w.particles.fx('heal', p.x, p.y + 0.2, p.z, r * 0.6);
      w.particles.ring(p.x, p.y + 0.15, p.z, HEAL, r, 30);
      for (const q of w.players) if (q.alive() && Math.hypot(q.x - p.x, q.z - p.z) <= r) w.particles.pillar(q.x, q.y, q.z, 0.7, 2.8, HEAL, 0.8);
      sfx('revive');
    });
    sfx('ultBoomWater', 0.7);
    return true;
  },
};

/** 궁극기 거북 요새: 모든 동료 보호막 + 주변 적 밀어내기·기절 (10a 효과 · 10b 지속) */
export const turtleFort: SkillDef = {
  id: 'tFort', name: '거북 요새', icon: '🏯', cooldown: 0,
  aim: { kind: 'self', range: 0, radius: T.fort.radius },
  execute(p, w) {
    const C = T.fort, k = (has(p, 'L10a') ? PT().ult10 : 1) * (p.has('ult+') ? 1.25 : 1);
    const time = C.time * p.ultLen * (has(p, 'L10b') ? PT().long10 : 1), r = C.radius * p.mods.areaMul;
    for (const q of w.players) if (q.alive()) giveShield(q, C.shield * k, time, w);
    for (const e of inCircle(w, p.x, p.z, r))
      w.damageEnemy(e, C.damage * k * p.mods.damage, { by: p, element: 'water', kind: 'tFort', wet: C.wet, knock: C.knock, stun: e.boss ? C.stun * C.boss : C.stun, fromX: p.x, fromZ: p.z, big: true });
    w.particles.ring(p.x, p.y + 0.2, p.z, SHELL, r, 30);
    w.particles.ring(p.x, p.y + 0.8, p.z, WATER, r * 0.8, 24);
    w.particles.dome(p.x, p.y, p.z, r, SHELL, 0.9);
    w.shake(0.3);
    sfx('stoneFort');
    sfx('ultBoomWater', 0.6);
    return true;
  },
};

/** 길 효과 (pathHit 안): 8b 응원받은 짝 · 토닥이 때리면 8a · 9a */
export function turtleHit(e: Enemy, o: DamageOpts, by: Player, w: World): number {
  let m = 1;
  const c = cheer.get(by);
  if (c && c > w.stats.time) m *= PT().cheer8.mul;
  if (by.kind === 'turtle' && o.kind !== undefined && String(o.kind).startsWith('turtle')) {
    const s = e.status;
    if (has(by, 'L8a') && ((s.burn > 0 && s.burnBy !== by) || (s.chill > 0 && s.chillBy !== by) || (s.shock > 0 && s.shockBy !== by) || (s.press > 0 && s.pressBy !== by) || (s.gust > 0 && s.gustBy !== by) || (s.wet > 0 && s.wetBy !== by))) m *= PT().mate8;
    if (has(by, 'L9a') && s.wet > 0) m *= PT().wet9;
  }
  return m;
}
