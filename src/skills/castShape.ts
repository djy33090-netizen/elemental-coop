// ✨ 스킬을 쓴 순간, 조준 모양(줄·부채꼴·원·내 주변)을 부드러운 빛으로 한 번 보여 준다.
// 모든 캐릭터·궁극기에 공통으로 붙어서 '무슨 스킬이 어디로 나갔는지' 알아보기 쉽게 한다. 수치는 config.softFx.cast.
import { CONFIG } from '../config';
import { ELEMENT_COLOR } from '../status/Status';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World } from '../core/World';

export function castShape(p: Player, def: SkillDef, w: World) {
  const a = def.aim;
  if (!a || !CONFIG.softFx.soft) return;
  const C = CONFIG.softFx.cast;
  const col = p.element === 'none' ? p.def.ui.cursor : ELEMENT_COLOR[p.element];
  const y = p.y + 0.04;
  switch (a.kind) {
    case 'line': w.particles.beam(p.x, y, p.z, p.aimAngle, a.range, Math.max(0.5, (a.width ?? 0.6) * C.lineWidth), col, C.life); break;
    case 'dash': w.particles.beam(p.castX, y, p.castZ, p.aimAngle, a.range, C.dashWidth, col, C.life); break;
    case 'cone': w.particles.fan(p.x, y, p.z, p.aimAngle, a.arc ?? 0.6, a.range, col, C.life + 0.1); break;
    case 'self': w.particles.shock(p.x, y, p.z, col, a.radius ?? 2); break;
    case 'circle': {
      let { x, z } = p.aimPoint;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > a.range) { x = p.x + ((x - p.x) / d) * a.range; z = p.z + ((z - p.z) / d) * a.range; }
      w.particles.flash(x, w.grid.levelAt(Math.round(x), Math.round(z)) + 0.04, z, col, (a.radius ?? 1.5) * C.circle, C.life);
      break;
    }
    case 'ally': {
      let best: Player | null = null, bd = Infinity;
      for (const q of w.players) if (q !== p && q.alive()) { const dd = Math.hypot(q.x - p.x, q.z - p.z); if (dd < bd) { bd = dd; best = q; } }
      if (best) w.particles.pillar(best.x, best.y, best.z, 0.7, 2.4, col, 0.6);
      w.particles.pillar(p.x, p.y, p.z, 0.7, 2.4, col, 0.6);
      break;
    }
    default: break;
  }
}
