// ✨ 스킬을 쓴 순간, 조준 모양(줄·부채꼴·원·내 주변)을 부드러운 빛으로 한 번 보여 준다.
// 모든 캐릭터·궁극기에 공통으로 붙어서 '무슨 스킬이 어디로 나갔는지' 알아보기 쉽게 한다. 수치는 config.softFx.cast.
import { CONFIG } from '../config';
import { ELEMENT_COLOR } from '../status/Status';
import type { SkillDef } from './Skill';
import type { Player } from '../players/Player';
import type { World } from '../core/World';

export function castShape(p: Player, def: SkillDef, w: World, ult = false) {
  const a = def.aim;
  if (!a || !CONFIG.softFx.soft) return;
  const C = CONFIG.softFx.cast;
  const col = p.element === 'none' ? p.def.ui.cursor : ELEMENT_COLOR[p.element];
  const y = p.y + 0.04;
  // 쓴 사람 발밑: 짧은 빛 솟구침 (누가 썼는지 바로 보이게)
  w.particles.pillar(p.x, p.y, p.z, C.burst * 0.6, 1.8, col, 0.35);
  w.particles.shock(p.x, y, p.z, col, C.burst * 1.4, 0.35);
  motes(p.element, p.x, p.y, p.z, col, w);
  if (ult) {
    // 🌟 궁극기: 화면 번쩍 + 겹겹이 퍼지는 고리 + 높은 빛기둥
    w.particles.screen(col, C.ultFlash, C.ultFlashLife);
    for (let k = 0; k < C.ultRings; k++) w.particles.shock(p.x, y, p.z, k % 2 ? 0xffffff : col, C.burst * (2.2 + k * 1.6), 0.45 + k * 0.15);
    w.particles.pillar(p.x, p.y, p.z, C.burst, C.ultPillar, col, 0.7);
  }
  switch (a.kind) {
    case 'line': {
      const wd = Math.max(0.5, (a.width ?? 0.6) * C.lineWidth);
      w.particles.beam(p.x, y, p.z, p.aimAngle, a.range, wd, col, C.life);
      w.particles.beam(p.x, y + 0.02, p.z, p.aimAngle, a.range, wd * C.core, 0xffffff, C.life * 0.7); // 흰 심
      break;
    }
    case 'dash': w.particles.beam(p.castX, y, p.castZ, p.aimAngle, a.range, C.dashWidth, col, C.life); break;
    case 'cone': w.particles.fan(p.x, y, p.z, p.aimAngle, a.arc ?? 0.6, a.range, col, C.life + 0.1); w.particles.fan(p.x, y + 0.02, p.z, p.aimAngle, (a.arc ?? 0.6) * 0.5, a.range * 0.8, 0xffffff, C.life * 0.6); break;
    case 'self': w.particles.shock(p.x, y, p.z, col, a.radius ?? 2, C.life); w.particles.flash(p.x, y, p.z, col, (a.radius ?? 2) * 0.9, C.life * 0.8); w.particles.mark(p.x, y, p.z, markColor(p.element, col), (a.radius ?? 2) * 0.8, C.mark, C.markLife); break;
    case 'circle': {
      let { x, z } = p.aimPoint;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > a.range) { x = p.x + ((x - p.x) / d) * a.range; z = p.z + ((z - p.z) / d) * a.range; }
      const gy = w.grid.levelAt(Math.round(x), Math.round(z)) + 0.04, R = (a.radius ?? 1.5) * C.circle;
      w.particles.flash(x, gy, z, col, R, C.life);
      w.particles.shock(x, gy, z, 0xffffff, R * 1.1, C.life); // 떨어질 자리 흰 테두리
      w.particles.mark(x, gy, z, markColor(p.element, col), R, C.mark, C.markLife); // 남는 자국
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

/** 자국 색: 불은 그을음, 얼음은 서리, 땅은 흙빛, 나머지는 원소 색 */
function markColor(el: string, col: number) {
  return el === 'fire' ? 0x3a1a10 : el === 'ice' ? 0xd8f4ff : el === 'earth' ? 0x6a4a28 : col;
}

/** 쓴 사람 둘레에 원소마다 다른 입자 꽃: 불씨는 솟고 · 눈은 흩날리고 · 전기는 튀고 · 돌가루는 떨어지고 · 바람은 돌고 · 물은 튄다 */
function motes(el: string, x: number, y: number, z: number, col: number, w: World) {
  const n = CONFIG.softFx.cast.motes, P = w.particles;
  switch (el) {
    case 'fire': P.burst(x, y + 0.3, z, 0xffa040, n, 2, 0.1, 0.9, 6); break;
    case 'ice': P.burst(x, y + 1.2, z, 0xe8fbff, n, 3, 0.09, 1.0, -0.5); break;
    case 'lightning': P.burst(x, y + 0.9, z, 0xfff080, n, 7, 0.07, 0.3, 2); break;
    case 'earth': P.burst(x, y + 1.4, z, 0x8a6a40, n, 2.5, 0.14, 0.7, -2); break;
    case 'wind': P.ring(x, y + 0.5, z, 0xb0ffd0, 1.4, n); P.ring(x, y + 1.1, z, 0xd8ffe8, 1.0, n); break;
    case 'water': P.burst(x, y + 0.4, z, 0x60c0ff, n, 4, 0.11, 0.6, 5); break;
    default: P.burst(x, y + 0.6, z, col, n, 3, 0.1, 0.6, 3);
  }
}
