import { Tile } from '../dungeon/Grid';
// 🌀 산들(바람 마법사)의 스킬. 바람은 적을 '휩쓸림' 상태로 만들고,
// 휩쓸린 적이 다른 원소를 맞으면(또는 다른 상태이상 걸린 적이 바람을 맞으면) 그 원소가 주변으로 퍼진다.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { SkillDef } from './Skill';

const W = CONFIG.wind;

/** 기본 공격 바람 칼날: 적을 꿰뚫고 날아가며 휩쓸림 */
export const windBlade: SkillDef = {
  id: 'blade', name: '바람 칼날', icon: '🍃', cooldown: W.blade.cooldown,
  execute(p, w) {
    const m = p.muzzle();
    const n = 1 + p.mods.multiShot;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * 0.22;
      w.projectiles.spawn('blade', m.x, m.z, a, W.blade.speed, W.blade.range, W.blade.damage * p.mods.damage, 'player', {
        by: p, element: 'wind', kind: 'blade', gust: CONFIG.status.gustTime, pierce: new Set(), radius: 0.3, knock: 0.8,
      });
    }
    sfx('blade', 0.5);
    return true;
  },
};

/** 스킬1 돌풍: 앞쪽 부채꼴의 적을 밀쳐 내고, 날아오는 적 투사체를 날려 버린다 */
export const gale: SkillDef = {
  id: 'gale', name: '돌풍', icon: '💨', cooldown: W.gale.cooldown, lock: 0.2,
  aim: { kind: 'cone', range: W.gale.range, arc: W.gale.arc },
  execute(p, w) {
    const C = W.gale, R = C.range * (p.mods.areaMul > 1 ? 1.15 : 1), TW = CONFIG.tree.wind;
    // 🌳 끌어당기는 돌풍 · 칼바람(피해 2배, 좁게)
    const arc = C.arc * (p.has('v1b') ? TW.bladeArc : 1);
    const knock = p.has('v1a') ? TW.pull : C.knock, dmg = C.damage * (p.has('v1b') ? TW.bladeDamage : 1);
    const inCone = (x: number, z: number, extra = 0) => {
      const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
      if (d > R + extra) return false;
      let da = Math.atan2(dx, dz) - p.aimAngle;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      return d < 0.8 || Math.abs(da) <= arc;
    };
    for (const e of [...w.enemies]) {
      if (e.dead || e.untargetable || !inCone(e.x, e.z, e.radius)) continue;
      w.damageEnemy(e, dmg * p.mods.damage, { by: p, element: 'wind', kind: 'gale', gust: CONFIG.status.gustTime, knock, fromX: p.x, fromZ: p.z });
    }
    // 지형: 얼음 타일을 바람으로 깎고, 횃불에는 불씨를 실어 나른다
    for (let cz = Math.round(p.z - R); cz <= Math.round(p.z + R); cz++)
      for (let cx = Math.round(p.x - R); cx <= Math.round(p.x + R); cx++)
        if (w.grid.get(cx, cz) === Tile.ICE && inCone(cx, cz)) w.dungeon.damageIce(cx, cz, C.damage, w, 'wind');
    if (w.dungeon.igniteWhere((x, z) => inCone(x, z), w)) w.ui.floatText('불씨를 날랐다!', p.x, p.y + 2, p.z, 'wind');
    // 적 투사체 날려 버리기
    let blown = 0;
    for (const q of w.projectiles.list) if (q.owner === 'enemy' && q.life > 0 && inCone(q.x, q.z)) { q.life = 0; blown++; }
    if (blown) w.ui.floatText(`막아 냄 ×${blown}`, p.x, p.y + 2, p.z, 'wind');
    // 모양: 부채꼴로 퍼지는 바람 줄기
    for (let i = 0; i < 26; i++) {
      const a = p.aimAngle + (Math.random() * 2 - 1) * arc, d = 0.8 + Math.random() * R;
      w.particles.burst(p.x + Math.sin(a) * d, 0.5 + Math.random() * 0.8, p.z + Math.cos(a) * d, i % 3 ? 0xc8ffe0 : 0xffffff, 1, 3, 0.1, 0.35, 0);
    }
    w.shake(0.15);
    sfx('gust');
    return true;
  },
};

/** 스킬2 회오리: 천천히 나아가며 주변 적을 끌어당기고 계속 피해 + 휩쓸림 */
export const tornado: SkillDef = {
  id: 'tornado', name: '회오리', icon: '🌪️', cooldown: W.tornado.cooldown, lock: 0.2,
  aim: { kind: 'line', range: W.tornado.range, width: W.tornado.pullRange },
  execute(p, w) {
    const C = W.tornado, m = p.muzzle(), TW = CONFIG.tree.wind;
    // 🌳 회오리 둘 · 회오리 길(멀리) · 날개 회오리(크고 세게)
    const angles = p.has('up2') ? [p.aimAngle - TW.twinAngle, p.aimAngle + TW.twinAngle] : [p.aimAngle];
    const range = C.range * (p.has('v2a') ? TW.pathRange : 1);
    const big = p.has('v2b') ? TW.wingRadius : 1, pull = C.pull * (p.has('v2b') ? TW.wingPull : 1);
    for (const a of angles) w.projectiles.spawn('cyclone', m.x, m.z, a, C.speed, range, C.damage * p.mods.damage, 'player', {
      by: p, element: 'wind', kind: 'tornado', gust: CONFIG.status.gustTime, pierce: new Set(), radius: C.radius * big * p.mods.areaMul,
      tickT: C.tick, tick: C.tick, quiet: true, knock: 0, pull, pullR: C.pullRange * big * p.mods.areaMul,
    });
    sfx('whirl', 0.8);
    return true;
  },
};

/** 궁극기 폭풍의 눈: 조준한 자리에 큰 소용돌이. 몇 초 동안 적을 끌어모으며 피해 */
export const stormEye: SkillDef = {
  id: 'eye', name: '폭풍의 눈', icon: '🌀', cooldown: 0,
  aim: { kind: 'circle', range: W.eye.range, radius: W.eye.radius },
  execute(p, w) {
    const C = W.eye;
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > C.range) { x = p.x + ((x - p.x) / d) * C.range; z = p.z + ((z - p.z) / d) * C.range; }
    const dur = C.duration * p.ultLen * (p.has('ult+') ? CONFIG.tree.wind.eyeMul : 1), r = C.radius * p.mods.areaMul * (p.kind === 'wind' && p.has('L10a') ? CONFIG.paths.wind.area10 : 1); // 🌳 긴 폭풍의 눈
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    // 친구 화면에도 보이게: 바닥 표시 + 가운데 회오리 (투사체로 동기화된다)
    w.telegraphs.circle(x, y, z, r, dur, 0x9ef0c0);
    w.projectiles.spawn('cyclone', x, z, 0, 0.001, 0.001 * dur, 0, 'player', { by: p, element: 'wind', kind: 'eye', radius: 0.1, pierce: new Set(), quiet: true, pull: C.pull, pullR: r });
    const n = Math.round(dur / C.every);
    for (let i = 0; i < n; i++) w.later(i * C.every, () => {
      for (let k = 0; k < 3; k++) {
        const a = Math.random() * Math.PI * 2, rr = r * Math.random();
        w.particles.burst(x + Math.cos(a) * rr, y + 0.3 + Math.random() * 1.5, z + Math.sin(a) * rr, k ? 0xc8ffe0 : 0xffffff, 1, 2.5, 0.1, 0.5, -0.8);
      }
      for (const e of [...w.enemies]) {
        if (e.dead || e.untargetable || Math.hypot(e.x - x, e.z - z) > r + e.radius) continue;
        w.damageEnemy(e, C.damage * p.mods.damage, { by: p, element: 'wind', kind: 'eye', gust: CONFIG.status.gustTime, quiet: true });
      }
    });
    sfx('whirl');
    sfx('gust', 0.7);
    w.shake(0.3);
    return true;
  },
};
