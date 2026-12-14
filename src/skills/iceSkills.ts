import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';

const I = CONFIG.ice;

/** 기본 발사: 관통하는 얼음 화살 (냉기) */
export const iceArrow: SkillDef = {
  id: 'arrow', name: '얼음 화살', icon: '❄', cooldown: I.arrow.cooldown,
  execute(p, w) {
    const m = p.muzzle();
    const n = 1 + p.mods.multiShot;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * 0.2;
      w.projectiles.spawn('iceArrow', m.x, m.z, a, I.arrow.speed, I.arrow.range, I.arrow.damage * p.mods.damage, 'player', { by: p, element: 'ice' });
    }
    sfx('iceShot', 0.6);
    return true;
  },
};

/** 스킬1 서리 폭발: 주변 원형 냉기 + 밀쳐내기. 불길 위면 수증기 장막 */
export const frostNova: SkillDef = {
  id: 'nova', name: '서리 폭발', icon: '💠', cooldown: I.nova.cooldown, lock: 0.25,
  execute(p, w) {
    const r = I.nova.radius * p.mods.areaMul;
    sfx('nova');
    w.particles.ring(p.x, 0.15, p.z, 0xbff0ff, r, 40);
    w.particles.burst(p.x, 0.6, p.z, 0xe8f8ff, 30, r * 1.6, 0.14, 0.5, 2);
    w.explode(p.x, p.z, r, I.nova.damage, 'ice', p, { chill: 1, knock: I.nova.push, kind: 'nova', quiet: true });
    w.zones.frostMeetsFlames(p.x, p.z, r, w);
    w.shake(0.2);
    return true;
  },
};

/** 스킬2 얼음벽: 앞쪽에 3칸짜리 벽 (불에 맞으면 녹음) */
export const iceWall: SkillDef = {
  id: 'wall', name: '얼음벽', icon: '🧱', cooldown: I.wall.cooldown, lock: 0.2,
  execute(p, w) {
    // 조준 방향을 8방향 중 하나로 맞추고, 그와 수직으로 3칸
    const a = Math.round(p.aimAngle / (Math.PI / 4)) * (Math.PI / 4);
    const fx = Math.round(Math.sin(a)), fz = Math.round(Math.cos(a));
    const cx = Math.round(p.x) + fx * 2, cz = Math.round(p.z) + fz * 2;
    const px = -fz, pz = fx; // 수직
    const half = Math.floor((I.wall.width + p.mods.multiShot) / 2);
    const cells = [];
    for (let i = -half; i <= half; i++) {
      cells.push({ x: cx + px * i, z: cz + pz * i });
      // 대각선이면 틈이 생기지 않게 한 칸 더
      if (fx !== 0 && fz !== 0 && i < half) cells.push({ x: cx + px * i + px, z: cz + pz * i });
    }
    const n = w.iceWalls.place(cells, I.wall.hp, I.wall.duration + (p.mods.cd.wall ? 0 : 0), w);
    if (!n) return false;
    sfx('iceWall');
    return true;
  },
};

/** 궁극기 블리자드: 넓은 범위에 5초간 눈보라 */
export const blizzard: SkillDef = {
  id: 'blizzard', name: '블리자드', icon: '🌨️', cooldown: 0,
  execute(p, w) {
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > I.blizzard.range) { x = p.x + ((x - p.x) / d) * I.blizzard.range; z = p.z + ((z - p.z) / d) * I.blizzard.range; }
    w.zones.addBlizzard(x, z, p);
    return true;
  },
};
