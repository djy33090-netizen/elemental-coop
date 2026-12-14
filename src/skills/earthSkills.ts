import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';

const T = CONFIG.terra;

/** 기본 공격 바위 던지기: 느리지만 묵직하다. 맞은 적은 밀려나고 압박 */
export const rockThrow: SkillDef = {
  id: 'rock', name: '바위 던지기', icon: '🪨', cooldown: T.rock.cooldown, lock: 0.12,
  execute(p, w) {
    const m = p.muzzle();
    const n = 1 + p.mods.multiShot;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * 0.22;
      w.projectiles.spawn('rock', m.x, m.z, a, T.rock.speed, T.rock.range, T.rock.damage * p.mods.damage, 'player', {
        by: p, element: 'earth', kind: 'rock', press: CONFIG.status.pressTime, knock: T.rock.knock, radius: 0.3,
      });
    }
    sfx('rock', 0.6);
    return true;
  },
};

/** 스킬1 바위 기둥: 조준한 칸에 기둥을 세운다 (최대 4개). 솟을 때 위의 적을 튕겨 낸다 */
export const rockPillar: SkillDef = {
  id: 'pillar', name: '바위 기둥', icon: '🗿', cooldown: T.pillar.cooldown, lock: 0.15,
  execute(p, w) {
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > T.pillar.range) { x = p.x + ((x - p.x) / d) * T.pillar.range; z = p.z + ((z - p.z) / d) * T.pillar.range; }
    const cx = Math.round(x), cz = Math.round(z);
    if (!w.iceWalls.placeRock(cx, cz, p, w)) return false;
    // 그 자리의 적은 튕겨 낸다
    for (const e of [...w.enemies]) {
      if (e.dead || e.untargetable || Math.hypot(e.x - cx, e.z - cz) > 1 + e.radius) continue;
      w.damageEnemy(e, T.pillar.damage * p.mods.damage, { by: p, element: 'earth', kind: 'pillar', press: CONFIG.status.pressTime, knock: T.pillar.knock, fromX: cx, fromZ: cz, big: true });
    }
    w.particles.burst(cx, 0.2, cz, 0x9a7a5a, 18, 4, 0.16, 0.6, 5);
    sfx('rock');
    w.shake(0.2);
    return true;
  },
};

/** 스킬2 대지 갑옷: 4초 동안 피해를 막아 주는 바위 껍질 */
export const earthArmor: SkillDef = {
  id: 'armor', name: '대지 갑옷', icon: '🛡️', cooldown: T.armor2.cooldown, lock: 0.2,
  execute(p, w) {
    p.shield = T.armor2.shield * (p.mods.areaMul > 1 ? 1.2 : 1);
    p.shieldT = T.armor2.duration;
    w.particles.burst(p.x, 0.8, p.z, 0xb08850, 24, 3, 0.16, 0.5, 2);
    w.ui.floatText('대지 갑옷', p.x, p.y + 2, p.z, 'earth');
    sfx('rock', 0.9);
    return true;
  },
};

/** 궁극기 대지 붕괴: 예고 뒤 넓은 땅이 무너지며 큰 피해 + 기절 + 압박 */
export const collapse: SkillDef = {
  id: 'collapse', name: '대지 붕괴', icon: '🏔️', cooldown: 0,
  execute(p, w) {
    const C = T.collapse;
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > C.range) { x = p.x + ((x - p.x) / d) * C.range; z = p.z + ((z - p.z) / d) * C.range; }
    const r = C.radius * p.mods.areaMul;
    w.telegraphs.circle(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, r, C.delay, 0xc08040);
    sfx('quake', 0.6);
    w.later(C.delay, () => {
      w.explode(x, z, r, C.damage, 'earth', p, { press: CONFIG.status.pressTime, stun: C.stun, knock: 3, kind: 'collapse' });
      for (let i = 0; i < 3; i++) w.particles.ring(x, 0.2 + i * 0.3, z, i === 1 ? 0xd0a060 : 0x8a6a4a, r * (0.5 + i * 0.25), 26);
      w.particles.burst(x, 0.3, z, 0x7a5a3a, 50, r * 2, 0.24, 1, 6);
      sfx('quake');
      sfx('bossSlam', 0.7);
      w.shake(1);
      w.hitstop(0.1);
    });
    return true;
  },
};
