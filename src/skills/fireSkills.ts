import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';

const F = CONFIG.fire;

/** 기본 발사: 빠른 불꽃탄 (화상) */
export const fireBolt: SkillDef = {
  id: 'bolt', name: '불꽃탄', icon: '🔥', cooldown: F.bolt.cooldown,
  execute(p, w) {
    const m = p.muzzle();
    const n = 1 + p.mods.multiShot;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * 0.16 + (Math.random() - 0.5) * 0.05;
      // 🛤️ 7a 관통 화염탄 / 7b 따뜻한 불티(짝을 스치면 회복)
      w.projectiles.spawn('bolt', m.x, m.z, a, F.bolt.speed, F.bolt.range, F.bolt.damage * p.mods.damage, 'player', { by: p, element: 'fire', pierce: p.has('L7a') ? new Set() : undefined, healMate: p.has('L7b') ? CONFIG.paths.fire.spark.heal : 0 });
    }
    sfx('fireBolt', 0.5);
    return true;
  },
};

/** 스킬1 화염구: 느리게 날아가 폭발 */
export const fireball: SkillDef = {
  id: 'fireball', name: '화염구', icon: '☄️', cooldown: F.fireball.cooldown, lock: 0.2,
  aim: { kind: 'shot', range: F.fireball.range, radius: F.fireball.radius },
  execute(p, w) {
    const m = p.muzzle();
    w.projectiles.spawn('fireball', m.x, m.z, p.aimAngle, F.fireball.speed, F.fireball.range, F.fireball.damage * p.mods.damage, 'player', { by: p, element: 'fire' });
    sfx('fireball');
    return true;
  },
};

/** 스킬2 불길 대시: 지나간 자리에 3초간 불길 */
export const flameDash: SkillDef = {
  id: 'dash', name: '불길 대시', icon: '💨', cooldown: F.dash.cooldown,
  aim: { kind: 'dash', range: F.dash.distance },
  execute(p, w) {
    // 이동 입력이 있으면 그 방향, 없으면 조준 방향
    const c = p.cmd!;
    const S2 = Math.SQRT1_2;
    const mx = (c.moveX - c.moveY) * S2, mz = (-c.moveX - c.moveY) * S2;
    const a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : p.aimAngle;
    const sp = F.dash.distance / F.dash.time;
    // 🎯 꾹 눌러 정한 곳까지만 간다
    p.dashT = p.castAimed ? Math.max(F.dash.time * 0.25, Math.min(F.dash.time, p.aimDistance() / sp)) : F.dash.time;
    p.dashVX = Math.sin(a) * sp; p.dashVZ = Math.cos(a) * sp;
    p.facing = a;
    p.iframes = Math.max(p.iframes, F.dash.time + 0.1);
    // 🌳 오래 타는 잔불(불길 2배) · 점화 돌진(지나가는 적에게 피해 + 화상)
    const trail = F.dash.trail * (p.has('up2') ? CONFIG.tree.fire.trailMul : 1);
    const hit = p.has('v2a') ? new Set<number>() : null;
    p.onDashStep = (ww) => {
      ww.zones.addFlame(p.x, p.z, trail, p, ww);
      if (hit) for (const e of [...ww.enemies]) {
        if (e.dead || e.untargetable || hit.has(e.id) || Math.hypot(e.x - p.x, e.z - p.z) > 1 + e.radius) continue;
        hit.add(e.id);
        ww.damageEnemy(e, CONFIG.tree.fire.igniteDamage * p.mods.damage, { by: p, element: 'fire', kind: 'ignite', burn: CONFIG.status.burnTime, knock: 3, fromX: p.x, fromZ: p.z });
      }
      ww.particles.burst(p.x, 0.4, p.z, 0xff8030, 3, 1.5, 0.14, 0.4, 1.5);
    };
    w.zones.addFlame(p.x, p.z, trail, p, w);
    sfx('flameDash');
    return true;
  },
};

/** 궁극기 메테오: 예고 원 1초 뒤 운석 낙하 */
export const meteor: SkillDef = {
  id: 'meteor', name: '메테오', icon: '🌋', cooldown: 0,
  aim: { kind: 'circle', range: F.meteor.range, radius: F.meteor.radius },
  execute(p, w) {
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > F.meteor.range) { x = p.x + ((x - p.x) / d) * F.meteor.range; z = p.z + ((z - p.z) / d) * F.meteor.range; }
    w.zones.addMeteor(x, z, p, w);
    // 🌳 유성우: 메테오 뒤 작은 운석이 쏟아진다
    if (p.has('ult+')) {
      const R = CONFIG.tree.fire;
      for (let i = 0; i < R.rainCount; i++) w.later(F.meteor.delay + 0.25 + i * 0.18, () => {
        const a = Math.random() * Math.PI * 2, d = Math.random() * R.rainRadius;
        const rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d;
        w.bolt(rx + 2, 9, rz - 2, rx, 0.3, rz, 0xff7a20);
        w.explode(rx, rz, 1.4, R.rainDamage, 'fire', p, { burn: CONFIG.status.burnTime, knock: 2, kind: 'rain', quiet: true });
        w.particles.burst(rx, 0.4, rz, 0xff8a30, 12, 4, 0.16, 0.5, 3);
        sfx('fireball', 0.4);
      });
    }
    sfx('meteorCall');
    return true;
  },
};
