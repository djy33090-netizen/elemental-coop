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
      w.projectiles.spawn('spark', m.x, m.z, a, N.spark.speed, N.spark.range, N.spark.damage * p.mods.damage, 'player', {
        by: p, element: 'lightning', kind: 'spark', shock: CONFIG.status.shockTime, bounces: N.spark.bounces, bounceRange: N.spark.bounceRange, hit: new Set(), knock: 0.3,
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
  for (const e of [...w.enemies]) {
    if (e.dead || e.untargetable || Math.hypot(e.x - x, e.z - z) > C.radius + e.radius) continue;
    w.damageEnemy(e, C.damage * p.mods.damage, { by: p, element: 'lightning', kind: 'blink', shock: CONFIG.status.shockTime, knock: 2, fromX: x, fromZ: z });
  }
}

/** 스킬1 번개 점멸: 순간이동하며 떠난 자리와 도착한 자리에 감전 폭발 */
export const blink: SkillDef = {
  id: 'blink', name: '번개 점멸', icon: '✨', cooldown: N.blink.cooldown,
  execute(p, w) {
    const c = p.cmd!;
    const S2 = Math.SQRT1_2;
    const mx = (c.moveX - c.moveY) * S2, mz = (-c.moveX - c.moveY) * S2;
    const a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : p.aimAngle;
    // 벽을 뚫지 않게 조금씩 가 보며 갈 수 있는 가장 먼 곳
    const cur = p.groundTop(w.grid);
    let tx = p.x, tz = p.z;
    for (let d = 0.25; d <= N.blink.distance * (p.mods.areaMul > 1 ? 1.15 : 1); d += 0.25) {
      const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (!canOccupy(w.grid, x, z, p.radius, cur, CONFIG.world.stepUp, false)) break;
      tx = x; tz = z;
    }
    shockBurst(p.x, p.z, p, w);
    w.bolt(p.x, 0.9, p.z, tx, 0.9, tz, 0xfff080);
    p.x = tx; p.z = tz;
    p.facing = a;
    p.iframes = Math.max(p.iframes, 0.25);
    shockBurst(tx, tz, p, w);
    sfx('thunder', 0.5);
    return true;
  },
};

/** 스킬2 뇌운: 조준한 곳 위에 먹구름. 아래 적에게 번개가 계속 떨어진다 */
export const thunderCloud: SkillDef = {
  id: 'cloud', name: '뇌운', icon: '🌩️', cooldown: N.cloud.cooldown, lock: 0.2,
  execute(p, w) {
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > N.cloud.range) { x = p.x + ((x - p.x) / d) * N.cloud.range; z = p.z + ((z - p.z) / d) * N.cloud.range; }
    w.zones.addCloud(x, z, p, w);
    sfx('thunder', 0.4);
    return true;
  },
};

/** 궁극기 연쇄 폭풍: 몇 초 동안 노바에게서 번개가 적들을 줄줄이 타고 넘는다 */
export const chainStorm: SkillDef = {
  id: 'storm', name: '연쇄 폭풍', icon: '🌀', cooldown: 0,
  execute(p, w) {
    const C = N.storm;
    const n = Math.round(C.duration * p.mods.ultTime / C.every);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => stormStrike(p, w));
    sfx('thunder');
    return true;
  },
};

function stormStrike(p: Player, w: World) {
  const C = N.storm;
  if (!p.alive()) return;
  let first: Enemy | null = null, bd = C.range;
  for (const e of w.enemies) {
    if (e.dead || e.untargetable) continue;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    if (d < bd && w.lineOfSight(p.x, p.z, e.x, e.z, 0.8)) { bd = d; first = e; }
  }
  if (!first) return;
  w.bolt(p.x, p.y + 1.2, p.z, first.x, first.y + first.height * 0.6, first.z, 0xfff080);
  w.damageEnemy(first, C.damage * p.mods.damage, { by: p, element: 'lightning', kind: 'storm', shock: CONFIG.status.shockTime, quiet: true });
  const seen = new Set<number>([first.id]);
  let cur: Enemy | null = first;
  for (let j = 0; j < C.jumps && cur; j++) {
    cur = w.chainLightning(cur, C.damage * 0.7 * p.mods.damage, p, seen);
    if (cur) seen.add(cur.id);
  }
  sfx('spark', 0.7);
  w.shake(0.12);
}
