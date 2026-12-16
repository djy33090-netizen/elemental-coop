import { CONFIG } from '../config';
import * as THREE from 'three';
import { sfx } from '../core/Audio';
import { applyChill } from '../status/Status';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { SkillDef } from './Skill';
import { streamShape } from './pathSkills';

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

// 냉기 줄기 원뿔: 빙냥 앞으로 뻗는 반투명 서리
const coneGeo = (() => {
  const g = new THREE.ConeGeometry(1, 1, 10, 1, true);
  g.rotateX(-Math.PI / 2); // 뾰족한 쪽이 지팡이, 넓은 쪽이 앞(+z)
  g.translate(0, 0, 0.5);
  return g;
})();
// 빛 번짐(블룸)으로 눈부시지 않게 밝기 1 이하, 옅게
const coneMat = new THREE.MeshBasicMaterial({ color: 0x7cc8e8, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });

/** 줄기가 벽에 막히는 거리 (지나가는 액체는 얼린다) */
function streamReach(p: Player, w: World, range: number) {
  const g = w.grid, sx = Math.sin(p.aimAngle), sz = Math.cos(p.aimAngle);
  for (let t = 0.5; t <= range; t += 0.5) {
    const cx = Math.round(p.x + sx * t), cz = Math.round(p.z + sz * t);
    g.freeze(cx, cz);
    if (!g.projectilePasses(cx, cz, 0.8 + g.levelAt(Math.round(p.x), Math.round(p.z)))) return t;
  }
  return range;
}

/**
 * 기본 공격 냉기 줄기: 누르고 있는 동안 앞쪽 원뿔에 냉기. 피해는 아주 낮고 역할은 '얼리기'.
 * 쓰면 냉기 자원이 줄고, 다 쓰면 과열(잠깐 못 씀).
 */
export const frostStream: SkillDef = {
  id: 'stream', name: '냉기 줄기', icon: '🌬️', cooldown: I.stream.overheat,
  execute: () => false,
  hold(p, w, dt, held) {
    const C = I.stream, f = p.frost, s0 = p.slots[0];
    if (f.over > 0) {
      f.over -= dt;
      s0.cd = Math.max(0, f.over);
      f.v = Math.min(C.resource, f.v + C.regen * dt);
      return;
    }
    if (!held) { f.v = Math.min(C.resource, f.v + C.regen * dt); return; }
    f.v -= C.drain * dt;
    if (f.v <= 0) {
      f.v = 0;
      f.over = C.overheat;
      s0.cd = C.overheat;
      sfx('melt', 0.6);
      w.ui.floatText('과열!', p.x, p.y + 1.9, p.z, 'fail');
      return;
    }
    f.on = true;
    p.swing = Math.max(p.swing, 0.5);
    if (!p.streamFx) {
      p.streamFx = new THREE.Mesh(coneGeo, coneMat);
      p.streamFx.renderOrder = 5;
      w.scene.add(p.streamFx);
    }
    const [wMul, rMul, cMul] = streamShape(p, w); // 🛤️ 7레벨: 서리 총알(좁게) · 서리 안개(넓게)
    const reach = streamReach(p, w, C.range * rMul);
    const m = p.muzzle();
    const fx = p.streamFx;
    fx.visible = true;
    fx.position.set(m.x, p.y + 0.85, m.z);
    fx.rotation.set(0, p.aimAngle, 0);
    const wide = (C.width + reach * C.spread) * wMul;
    fx.scale.set(wide, 0.5 + reach * 0.06, reach);
    // 흘러나가는 서리 파티클
    const sx = Math.sin(p.aimAngle), sz = Math.cos(p.aimAngle);
    const n = Math.random() < dt * 50 ? 2 : 0;
    for (let i = 0; i < n; i++) {
      const t = Math.random() * reach, side = (Math.random() - 0.5) * (C.width + t * C.spread) * wMul * 2;
      w.particles.burst(m.x + sx * t + sz * side, p.y + 0.7 + Math.random() * 0.3, m.z + sz * t - sx * side, Math.random() < 0.5 ? 0xd8f6ff : 0x8ad8ff, 1, 0.8, 0.08, 0.35, -0.5);
    }
    // 원뿔 안의 적: 냉기는 계속, 피해는 간격마다
    f.tick -= dt;
    const doDmg = f.tick <= 0;
    if (doDmg) f.tick = C.tick;
    const rate = C.chillPerSec * p.mods.attackSpeed * cMul;
    for (const e of [...w.enemies]) {
      if (e.dead || e.untargetable) continue;
      const dx = e.x - m.x, dz = e.z - m.z;
      const along = dx * sx + dz * sz;
      if (along < -e.radius || along > reach + e.radius) continue;
      const side = Math.abs(dx * sz - dz * sx);
      if (side > (C.width + Math.max(0, along) * C.spread) * wMul + e.radius) continue;
      applyChill(e, w, p, rate * dt);
      if (doDmg) w.damageEnemy(e, C.damage, { by: p, element: 'ice', kind: 'stream', quiet: true, knock: 0 });
    }
    if (doDmg) sfx('iceShot', 0.15);
  },
};

/** 스킬1 고드름 창: 멀리 있는 적에게 냉기를 한 번에 (지나가는 액체도 얼린다) */
export const iceSpear: SkillDef = {
  id: 'spear', name: '고드름 창', icon: '🗡️', cooldown: I.spear.cooldown, lock: 0.15,
  aim: { kind: 'line', range: I.spear.range, width: 0.5 },
  execute(p, w) {
    const m = p.muzzle(), T = CONFIG.tree.ice;
    // 🌳 고드름 3갈래 · 관통 얼음창(멀리·세게) · 얼음 감옥(맞으면 바로 빙결)
    const n = 1 + p.mods.multiShot + (p.has('up1') ? 2 : 0);
    const gap = p.has('up1') ? T.spread : 0.2;
    const range = I.spear.range * (p.has('v1a') ? T.longRange : 1), dmg = I.spear.damage * (p.has('v1a') ? T.longDamage : 1);
    const chill = p.has('v1b') ? T.prisonChill : I.spear.chill;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * gap;
      w.projectiles.spawn('iceArrow', m.x, m.z, a, I.spear.speed, range, dmg * p.mods.damage, 'player', { by: p, element: 'ice', chill });
    }
    sfx('iceSpear', 0.9);
    return true;
  },
};

/** (예전 스킬) 서리 폭발: 주변 원형 냉기 + 밀쳐내기. 불길 위면 수증기 장막 */
export const frostNova: SkillDef = {
  id: 'nova', name: '서리 폭발', icon: '💠', cooldown: I.nova.cooldown, lock: 0.25,
  aim: { kind: 'self', range: 0, radius: I.nova.radius },
  execute(p, w) {
    const r = I.nova.radius * p.mods.areaMul;
    sfx('nova');
    w.particles.ring(p.x, 0.15, p.z, 0xbff0ff, r, 40);
    w.particles.burst(p.x, 0.6, p.z, 0xe8f8ff, 30, r * 1.6, 0.14, 0.5, 2);
    w.explode(p.x, p.z, r, I.nova.damage, 'ice', p, { chill: CONFIG.chill.perHit, knock: I.nova.push, kind: 'nova', quiet: true });
    w.zones.frostMeetsFlames(p.x, p.z, r, w);
    w.shake(0.2);
    return true;
  },
};

/** 스킬2 얼음벽: 앞쪽에 3칸짜리 벽 (불에 맞으면 녹음) */
export const iceWall: SkillDef = {
  id: 'wall', name: '얼음벽', icon: '🧱', cooldown: I.wall.cooldown, lock: 0.2,
  aim: { kind: 'wall', range: 7, width: I.wall.width },
  execute(p, w) {
    // 조준 방향을 8방향 중 하나로 맞추고, 그와 수직으로 3칸
    const a = Math.round(p.aimAngle / (Math.PI / 4)) * (Math.PI / 4);
    const fx = Math.round(Math.sin(a)), fz = Math.round(Math.cos(a));
    const cx = Math.round(p.x) + fx * 2, cz = Math.round(p.z) + fz * 2;
    const px = -fz, pz = fx; // 수직
    const T = CONFIG.tree.ice;
    const half = Math.floor((I.wall.width + p.mods.multiShot + (p.has('up2') ? T.wallExtra : 0)) / 2);
    const cells: { x: number; z: number }[] = [];
    for (let i = -half; i <= half; i++) {
      cells.push({ x: cx + px * i, z: cz + pz * i });
      // 대각선이면 틈이 생기지 않게 한 칸 더
      if (fx !== 0 && fz !== 0 && i < half) cells.push({ x: cx + px * i + px, z: cz + pz * i });
    }
    const n = w.iceWalls.place(cells, I.wall.hp * (p.has('up2') ? T.wallHpMul : 1), I.wall.duration, w);
    if (!n) return false;
    // 🌳 가시 성벽: 벽 옆의 적에게 얼음 가시
    if (p.has('v2a')) {
      const ticks = Math.floor(I.wall.duration / T.spikeEvery);
      for (let k = 1; k <= ticks; k++) w.later(k * T.spikeEvery, () => {
        for (const e of [...w.enemies]) {
          if (e.dead || e.untargetable) continue;
          if (!cells.some((c) => Math.abs(c.x - e.x) < 1.3 + e.radius && Math.abs(c.z - e.z) < 1.3 + e.radius)) continue;
          w.damageEnemy(e, T.spikeDamage * p.mods.damage, { by: p, element: 'ice', kind: 'spike', chill: T.spikeChill, quiet: true, knock: 1 });
          w.particles.burst(e.x, 0.4, e.z, 0xd8f8ff, 5, 2, 0.1, 0.3, 3);
        }
      });
    }
    sfx('iceWall');
    return true;
  },
};

/** 궁극기 블리자드: 넓은 범위에 5초간 눈보라 */
export const blizzard: SkillDef = {
  id: 'blizzard', name: '블리자드', icon: '🌨️', cooldown: 0,
  aim: { kind: 'circle', range: I.blizzard.range, radius: I.blizzard.radius },
  execute(p, w) {
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > I.blizzard.range) { x = p.x + ((x - p.x) / d) * I.blizzard.range; z = p.z + ((z - p.z) / d) * I.blizzard.range; }
    w.zones.addBlizzard(x, z, p);
    // 🌳 전체 빙결: 눈보라가 끝날 때 안의 적이 모두 얼어붙는다
    if (p.has('ult+')) w.later(I.blizzard.duration * p.ultLen, () => {
      const r = I.blizzard.radius * p.mods.areaMul;
      for (const e of [...w.enemies]) if (!e.dead && !e.untargetable && Math.hypot(e.x - x, e.z - z) <= r + e.radius) applyChill(e, w, p, CONFIG.tree.ice.prisonChill);
      w.particles.ring(x, 0.3, z, 0xd8f8ff, r, 40);
      sfx('blizzardCall', 0.9);
    });
    return true;
  },
};
