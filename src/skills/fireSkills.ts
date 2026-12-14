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
      w.projectiles.spawn('bolt', m.x, m.z, a, F.bolt.speed, F.bolt.range, F.bolt.damage * p.mods.damage, 'player', { by: p, element: 'fire' });
    }
    sfx('fireBolt', 0.5);
    return true;
  },
};

/** 스킬1 화염구: 느리게 날아가 폭발 */
export const fireball: SkillDef = {
  id: 'fireball', name: '화염구', icon: '☄️', cooldown: F.fireball.cooldown, lock: 0.2,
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
  execute(p, w) {
    // 이동 입력이 있으면 그 방향, 없으면 조준 방향
    const c = p.cmd!;
    const S2 = Math.SQRT1_2;
    const mx = (c.moveX - c.moveY) * S2, mz = (-c.moveX - c.moveY) * S2;
    const a = Math.hypot(mx, mz) > 0.2 ? Math.atan2(mx, mz) : p.aimAngle;
    const sp = F.dash.distance / F.dash.time;
    p.dashT = F.dash.time;
    p.dashVX = Math.sin(a) * sp; p.dashVZ = Math.cos(a) * sp;
    p.facing = a;
    p.iframes = Math.max(p.iframes, F.dash.time + 0.1);
    p.onDashStep = (ww) => {
      ww.zones.addFlame(p.x, p.z, F.dash.trail, p, ww);
      ww.particles.burst(p.x, 0.4, p.z, 0xff8030, 3, 1.5, 0.14, 0.4, 1.5);
    };
    w.zones.addFlame(p.x, p.z, F.dash.trail, p, w);
    sfx('dash');
    return true;
  },
};

/** 궁극기 메테오: 예고 원 1초 뒤 운석 낙하 */
export const meteor: SkillDef = {
  id: 'meteor', name: '메테오', icon: '🌋', cooldown: 0,
  execute(p, w) {
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > F.meteor.range) { x = p.x + ((x - p.x) / d) * F.meteor.range; z = p.z + ((z - p.z) / d) * F.meteor.range; }
    w.zones.addMeteor(x, z, p, w);
    return true;
  },
};
