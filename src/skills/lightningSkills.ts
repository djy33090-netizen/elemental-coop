import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { canOccupy } from '../entities/Actor';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';

const N = CONFIG.nova;

/** 기본 공격 번개 구슬: 적 사이를 3번 튕기며 감전 */
export const sparkOrb: SkillDef = {
  id: 'spark', name: '번개 구슬', icon: '⚡', cooldown: N.spark.cooldown,
  execute(p, w) {
    const m = p.muzzle();
    const n = 1 + p.mods.multiShot;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * 0.2;
      // 🛤️ 7a 튀는 스파크(+튕김) · 7b 돌아다니는 구슬(느리고 멀리, 관통)
      const P7 = CONFIG.paths.nova, orb = p.has('L7b');
      w.projectiles.spawn('spark', m.x, m.z, a, N.spark.speed * (orb ? P7.orb.speed : 1), N.spark.range * (orb ? P7.orb.range : 1), N.spark.damage * p.mods.damage, 'player', {
        by: p, element: 'lightning', kind: 'spark', shock: CONFIG.status.shockTime, bounces: N.spark.bounces + (p.has('L7a') ? P7.bounce : 0), bounceRange: N.spark.bounceRange, hit: new Set(), knock: 0.3,
        pierce: orb ? new Set() : undefined,
      });
    }
    sfx('spark', 0.5);
    return true;
  },
};

/** 감전 폭발: 반지름 안의 적에게 피해 + 감전 */
function shockBurst(x: number, z: number, p: Player, w: World) {
  const C = N.blink;
  w.particles.ring(x, 0.3, z, 0xfff080, C.radius, 18);
  w.particles.burst(x, 0.8, z, 0xffe860, 14, 4, 0.1, 0.3, 2);
  // 떠난 자리·도착한 자리 근처 횃불에도 불이 붙는다
  w.dungeon?.tryIgnite(x, z, w, C.radius);
  for (const e of [...w.enemies]) {
    if (e.dead || e.untargetable || Math.hypot(e.x - x, e.z - z) > C.radius + e.radius) continue;
    w.damageEnemy(e, C.damage * p.mods.damage, { by: p, element: 'lightning', kind: 'blink', shock: CONFIG.status.shockTime, knock: 2, fromX: x, fromZ: z });
  }
}

/** 스킬1 번개 점멸: 순간이동하며 떠난 자리와 도착한 자리에 감전 폭발 */
export const blink: SkillDef = {
  id: 'blink', name: '번개 점멸', icon: '✨', cooldown: N.blink.cooldown,
  aim: { kind: 'dash', range: N.blink.distance, radius: N.blink.radius },
  execute(p, w) {
    const c = p.cmd!;
    const S2 = Math.SQRT1_2;
    const mx = (c.moveX - c.moveY) * S2, mz = (-c.moveX - c.moveY) * S2;
    const a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : p.aimAngle;
    // 벽을 뚫지 않게 조금씩 가 보며 갈 수 있는 가장 먼 곳. 액체·구멍은 cross.tiles칸까지 건너뛴다 (도착은 땅 위)
    const cur = p.groundTop(w.grid);
    const cross = p.crossRule('blink') ?? p.crossRule('dodge');
    let tx = p.x, tz = p.z, gap = 0;
    const maxD = N.blink.distance * (p.mods.areaMul > 1 ? 1.15 : 1);
    // 🎯 꾹 눌러 정한 곳까지만
    for (let d = 0.25; d <= (p.castAimed ? Math.min(maxD, p.aimDistance()) : maxD); d += 0.25) {
      const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (canOccupy(w.grid, x, z, p.radius, cur, CONFIG.world.stepUp, false)) { tx = x; tz = z; gap = 0; continue; }
      if (!cross || !canOccupy(w.grid, x, z, p.radius, cur, CONFIG.world.stepUp, true)) break;
      gap += 0.25;
      if (gap > cross.tiles + 0.5) break;
    }
    shockBurst(p.x, p.z, p, w);
    w.particles.fx('blink', p.x, p.y + 0.3, p.z);
    w.bolt(p.x, 0.9, p.z, tx, 0.9, tz, 0xfff080);
    p.x = tx; p.z = tz;
    p.facing = a;
    p.iframes = Math.max(p.iframes, 0.25);
    shockBurst(tx, tz, p, w);
    w.particles.fx('blink', tx, p.y + 0.3, tz);
    sfx('blinkZap', 0.5);
    return true;
  },
};

/** 스킬2 낙뢰: 조준한 자리에 하늘에서 번개가 내리치고, 맞은 적에게서 옆 적들로 줄줄이 튄다 */
export const lightningStrike: SkillDef = {
  id: 'strike', name: '낙뢰', icon: '🌩️', cooldown: N.strike.cooldown, lock: 0.15,
  aim: { kind: 'circle', range: N.strike.range, radius: N.strike.radius },
  execute(p, w) {
    const C = N.strike;
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > C.range) { x = p.x + ((x - p.x) / d) * C.range; z = p.z + ((z - p.z) / d) * C.range; }
    const r = C.radius * p.mods.areaMul;
    w.telegraphs.circle(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, r, C.delay, 0xfff080);
    sfx('spark', 0.4);
    w.later(C.delay, () => {
      if (!p.alive()) return;
      const y = w.grid.levelAt(Math.round(x), Math.round(z));
      // 하늘에서 내리치는 번개 (지그재그 두 줄)
      w.bolt(x + 0.6, y + 9, z - 0.4, x, y + 0.2, z, 0xfff080);
      w.bolt(x - 0.3, y + 7, z + 0.3, x, y + 0.2, z, 0xffffff);
      w.particles.ring(x, y + 0.15, z, 0xfff080, r, 24);
      w.particles.burst(x, y + 0.4, z, 0xffe860, 22, 5, 0.12, 0.4, 4);
      const hit = w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - x, e.z - z) <= r + e.radius);
      w.explode(x, z, r, C.damage, 'lightning', p, { shock: CONFIG.status.shockTime, stun: C.stun, kind: 'strike' });
      // 맞은 적 중 가운데에 가장 가까운 적에서 연쇄
      hit.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
      const seen = new Set<number>(hit.map((e) => e.id));
      let cur: Enemy | null = hit.find((e) => !e.dead) ?? null;
      const jumps = C.jumps * (p.kind === 'nova' && p.has('L3b') ? 2 : 1); // 🛤️ 3b 낙뢰 연쇄 2배
      for (let j = 0; j < jumps && cur; j++) {
        cur = w.chainLightning(cur, C.damage * C.chainRatio * p.mods.damage, p, seen);
        if (cur) seen.add(cur.id);
      }
      sfx('thunder', 0.6);
      w.shake(0.3);
      const T = CONFIG.tree.nova;
      // 🌳 낙뢰 비: 주변에 작은 번개
      if (p.has('v1a') && !p.echoing) for (let k = 0; k < T.rainCount; k++) w.later(0.12 + k * 0.1, () => {
        const a = Math.random() * Math.PI * 2, dd = 0.8 + Math.random() * T.rainRadius;
        const rx = x + Math.cos(a) * dd, rz = z + Math.sin(a) * dd;
        w.bolt(rx + 0.3, y + 6, rz, rx, y + 0.2, rz, 0xfff080);
        w.explode(rx, rz, 1, T.rainDamage, 'lightning', p, { shock: CONFIG.status.shockTime, kind: 'rain', quiet: true });
      });
      // 🌳 천둥 기둥: 그 자리에 번개 기둥이 남아 계속 감전
      if (p.has('v1b') && !p.echoing) {
        w.telegraphs.circle(x, y, z, r * 0.8, T.pillarTicks * T.pillarEvery, 0xfff080);
        for (let k = 1; k <= T.pillarTicks; k++) w.later(k * T.pillarEvery, () => {
          w.bolt(x, y + 5, z, x, y + 0.2, z, 0xffffff);
          w.explode(x, z, r * 0.8, T.pillarDamage, 'lightning', p, { shock: CONFIG.status.shockTime, kind: 'pillar', quiet: true });
        });
      }
    });
    return true;
  },
};

/** 궁극기 번개 폭풍: 몇 초 동안 정한 자리(꾹 눌러 조준, 아니면 찌릿이 선 곳) 둘레에 번개가 무작위로 쏟아진다 (적이 있으면 적 쪽으로 잘 떨어진다) */
export const chainStorm: SkillDef = {
  id: 'storm', name: '번개 폭풍', icon: '⛈️', cooldown: 0,
  aim: { kind: 'circle', range: 9, radius: N.storm.radius },
  execute(p, w) {
    const C = N.storm;
    const dur = C.duration * p.ultLen;
    const n = Math.round(dur / C.every);
    const per = C.bolts * (p.has('ult+') ? CONFIG.tree.nova.ultBolts : 1); // 🌳 번개 2배
    // 🎯 꾹 눌러 정한 자리, 아니면 찌릿이 선 자리에 폭풍이 머문다
    const at = p.castAimed ? { x: p.aimPoint.x, z: p.aimPoint.z } : { x: p.x, z: p.z };
    // 폭풍이 닿는 넓은 원: 궁극기가 켜져 있는 동안 계속 보인다
    w.telegraphs.circle(at.x, w.grid.levelAt(Math.round(at.x), Math.round(at.z)), at.z, C.radius * p.mods.areaMul, dur, 0xb890ff);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => { for (let k = 0; k < per; k++) stormBolt(p, w, at); });
    sfx('stormCall');
    w.particles.burst(p.x, p.y + 1, p.z, 0xfff080, 30, 5, 0.18, 0.5, 0);
    w.shake(0.35);
    return true;
  },
};

/** 번개 하나: 둘레의 적을 노리거나(targetChance) 아무 데나 — 잠깐 표시 뒤 하늘에서 내리친다 */
function stormBolt(p: Player, w: World, at: { x: number; z: number }) {
  const C = N.storm;
  if (!p.alive()) return;
  const R = C.radius * p.mods.areaMul;
  const cx = at.x, cz = at.z;
  let x = cx, z = cz;
  const near = w.enemies.filter((e) => !e.dead && !e.untargetable && Math.hypot(e.x - cx, e.z - cz) <= R);
  if (near.length && Math.random() < C.targetChance) {
    const e = near[Math.floor(Math.random() * near.length)];
    x = e.x + (Math.random() - 0.5) * 0.6; z = e.z + (Math.random() - 0.5) * 0.6;
  } else {
    const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * R;
    x += Math.cos(a) * d; z += Math.sin(a) * d;
  }
  const y = w.grid.levelAt(Math.round(x), Math.round(z));
  w.telegraphs.circle(x, y, z, C.hitRadius, C.warn, 0xfff080);
  w.later(C.warn, () => {
    w.bolt(x + 0.5, y + 10, z - 0.3, x, y + 0.2, z, 0xfff080);
    w.bolt(x - 0.3, y + 8, z + 0.3, x, y + 0.2, z, 0xffffff);
    w.particles.burst(x, y + 0.4, z, 0xffe860, 14, 4, 0.12, 0.35, 4);
    w.explode(x, z, C.hitRadius, C.damage, 'lightning', p, { shock: CONFIG.status.shockTime, kind: 'storm', quiet: true });
    w.dungeon?.tryIgnite(x, z, w, C.hitRadius);
    sfx('spark', 0.5);
    w.shake(0.1);
  });
}
