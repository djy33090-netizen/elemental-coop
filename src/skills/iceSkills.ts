import { CONFIG } from '../config';
import * as THREE from 'three';
import { sfx } from '../core/Audio';
import { applyChill } from '../status/Status';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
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

// 냉기 줄기 원뿔: 시엘 앞으로 뻗는 반투명 서리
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
    const reach = streamReach(p, w, C.range);
    const m = p.muzzle();
    const fx = p.streamFx;
    fx.visible = true;
    fx.position.set(m.x, p.y + 0.85, m.z);
    fx.rotation.set(0, p.aimAngle, 0);
    const wide = C.width + reach * C.spread;
    fx.scale.set(wide, 0.5 + reach * 0.06, reach);
    // 흘러나가는 서리 파티클
    const sx = Math.sin(p.aimAngle), sz = Math.cos(p.aimAngle);
    const n = Math.random() < dt * 50 ? 2 : 0;
    for (let i = 0; i < n; i++) {
      const t = Math.random() * reach, side = (Math.random() - 0.5) * (C.width + t * C.spread) * 2;
      w.particles.burst(m.x + sx * t + sz * side, p.y + 0.7 + Math.random() * 0.3, m.z + sz * t - sx * side, Math.random() < 0.5 ? 0xd8f6ff : 0x8ad8ff, 1, 0.8, 0.08, 0.35, -0.5);
    }
    // 원뿔 안의 적: 냉기는 계속, 피해는 간격마다
    f.tick -= dt;
    const doDmg = f.tick <= 0;
    if (doDmg) f.tick = C.tick;
    const rate = C.chillPerSec * p.mods.attackSpeed;
    for (const e of [...w.enemies]) {
      if (e.dead || e.untargetable) continue;
      const dx = e.x - m.x, dz = e.z - m.z;
      const along = dx * sx + dz * sz;
      if (along < -e.radius || along > reach + e.radius) continue;
      const side = Math.abs(dx * sz - dz * sx);
      if (side > C.width + Math.max(0, along) * C.spread + e.radius) continue;
      applyChill(e, w, p, rate * dt);
      if (doDmg) w.damageEnemy(e, C.damage, { by: p, element: 'ice', kind: 'stream', quiet: true, knock: 0 });
    }
    if (doDmg) sfx('iceShot', 0.15);
  },
};

/** 스킬1 고드름 창: 멀리 있는 적에게 냉기를 한 번에 (지나가는 액체도 얼린다) */
export const iceSpear: SkillDef = {
  id: 'spear', name: '고드름 창', icon: '🗡️', cooldown: I.spear.cooldown, lock: 0.15,
  execute(p, w) {
    const m = p.muzzle();
    const n = 1 + p.mods.multiShot;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * 0.2;
      w.projectiles.spawn('iceArrow', m.x, m.z, a, I.spear.speed, I.spear.range, I.spear.damage * p.mods.damage, 'player', { by: p, element: 'ice', chill: I.spear.chill });
    }
    sfx('iceShot', 0.9);
    return true;
  },
};

/** (예전 스킬) 서리 폭발: 주변 원형 냉기 + 밀쳐내기. 불길 위면 수증기 장막 */
export const frostNova: SkillDef = {
  id: 'nova', name: '서리 폭발', icon: '💠', cooldown: I.nova.cooldown, lock: 0.25,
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
