import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import * as THREE from 'three';
import { Tile } from '../dungeon/Grid';
import type { SkillDef } from './Skill';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

const T = CONFIG.terra;

/** 기본 공격 바위 던지기: 느리지만 묵직하다. 맞은 적은 밀려나고 압박 */
export const rockThrow: SkillDef = {
  id: 'rock', name: '바위 던지기', icon: '🪨', cooldown: T.rock.cooldown, lock: 0.12,
  execute(p, w) {
    const m = p.muzzle();
    // 🛤️ 7a 바위 산탄(짧고 여러 개) · 7b 씨앗 탄(떨어진 자리 덩굴)
    const S7 = CONFIG.paths.terra.shotgun, shot = p.has('L7a'), seed = p.has('L7b');
    const n = (shot ? S7.count : 1) + p.mods.multiShot, gap = shot ? S7.spread : 0.22;
    for (let i = 0; i < n; i++) {
      const a = p.aimAngle + (i - (n - 1) / 2) * gap;
      w.projectiles.spawn('rock', m.x, m.z, a, T.rock.speed, T.rock.range * (shot ? S7.range : 1), T.rock.damage * (shot ? S7.damage : 1) * p.mods.damage, 'player', {
        by: p, element: 'earth', kind: seed ? 'seed' : 'rock', press: CONFIG.status.pressTime, knock: T.rock.knock, radius: 0.3,
      });
    }
    sfx('rock', 0.6);
    return true;
  },
};

/** 스킬1 땅 가르기: 조준한 방향으로 돌가시가 줄지어 솟아오른다. 맞은 적은 띄워지고 압박 */
const spikes: THREE.Mesh[] = [];
let spikeI = 0;
function spikeMesh(w: World) {
  if (spikes.length < 16) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.3, 0.5), new THREE.MeshLambertMaterial({ color: 0x8a6a4a }));
    m.castShadow = true;
    w.scene.add(m);
    spikes.push(m);
    return m;
  }
  const m = spikes[spikeI++ % spikes.length];
  if (!m.parent) w.scene.add(m);
  return m;
}
export const fissure: SkillDef = {
  id: 'fissure', name: '땅 가르기', icon: '⛰️', cooldown: T.fissure.cooldown, lock: 0.2,
  aim: { kind: 'line', range: T.fissure.count * T.fissure.gap, width: T.fissure.width },
  execute(p, w) {
    // 🌳 균열 2갈래
    const R = CONFIG.tree.terra;
    if (p.has('up1')) { fissureLine(p, w, p.aimAngle - R.forkAngle); fissureLine(p, w, p.aimAngle + R.forkAngle); }
    else fissureLine(p, w, p.aimAngle);
    w.shake(0.25);
    return true;
  },
};
function fissureLine(p: Player, w: World, a: number) {
    const C = T.fissure, R = CONFIG.tree.terra;
    const dx = Math.sin(a), dz = Math.cos(a);
    const big = p.has('v1b') ? R.bigSpike : 1; // 🌳 가시 바위
    const hitSet = new Set<number>();
    const n = Math.round(C.count * (p.mods.areaMul > 1 ? 1.3 : 1));
    for (let i = 0; i < n; i++) {
      const x = p.x + dx * (1.2 + i * C.gap), z = p.z + dz * (1.2 + i * C.gap);
      w.later(i * C.every, () => {
        if (w.grid.get(Math.round(x), Math.round(z)) === Tile.WALL) return;
        const y = w.grid.levelAt(Math.round(x), Math.round(z));
        // 돌가시: 솟았다가 가라앉는다
        const m = spikeMesh(w);
        m.visible = true;
        m.position.set(x, y - 0.6, z);
        m.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 3, (Math.random() - 0.5) * 0.4);
        const t0 = performance.now();
        const rise = () => {
          const t = (performance.now() - t0) / 1000;
          if (t > 0.7) { m.visible = false; return; }
          m.position.y = y - 0.6 + Math.min(1, t * 10) * 1.1 - Math.max(0, t - 0.4) * 3.5;
          requestAnimationFrame(rise);
        };
        rise();
        w.particles.burst(x, y + 0.2, z, 0x9a7a5a, 8, 3, 0.14, 0.5, 4);
        m.scale.setScalar(big);
        for (const e of [...w.enemies]) {
          if (e.dead || e.untargetable || hitSet.has(e.id) || Math.hypot(e.x - x, e.z - z) > C.width * (big > 1 ? 1.3 : 1) + e.radius) continue;
          hitSet.add(e.id);
          w.damageEnemy(e, C.damage * big * p.mods.damage, { by: p, element: 'earth', kind: 'fissure', press: CONFIG.status.pressTime, stun: C.stun, knock: C.knock, fromX: p.x, fromZ: p.z });
        }
        w.dungeon.features.hitCratesIn(x, z, C.width, C.damage, w);
        // 🛤️ 완전 각성 A: 균열 자리에 뜨거운 틈
        if (p.kind === 'terra' && p.fullA) w.zones.addFlame(Math.round(x), Math.round(z), CONFIG.paths.terra.fullFlame, p, w);
        w.dungeon.hazards.hitElement(x, z, C.width, 'earth', w, p);
        if (i % 2 === 0) sfx('rock', 0.5);
        // 🌳 지진 고리: 끝에서 둥근 지진
        if (i === n - 1 && p.has('v1a')) {
          w.explode(x, z, R.ringRadius, R.ringDamage, 'earth', p, { press: CONFIG.status.pressTime, stun: 0.4, knock: 3, kind: 'quakeRing' });
          w.particles.ring(x, y + 0.2, z, 0xd0a060, R.ringRadius, 26);
          sfx('quake', 0.5);
        }
      });
    }
}

/** 스킬2 대지 갑옷: 토리와 가까이 있는 동료에게 피해를 막아 주는 바위 껍질 */
export const earthArmor: SkillDef = {
  id: 'armor', name: '대지 갑옷', icon: '🛡️', cooldown: T.armor2.cooldown, lock: 0.2,
  aim: { kind: 'self', range: 0, radius: T.armor2.range },
  execute(p, w) {
    const amt = T.armor2.shield * (p.mods.areaMul > 1 ? 1.2 : 1);
    // 🌳 함께 쓰는 갑옷: 동료도 같은 크기, 더 멀리
    const share = p.has('v2b');
    for (const q of w.players) {
      if (!q.alive() || (q !== p && Math.hypot(q.x - p.x, q.z - p.z) > T.armor2.range * (share ? CONFIG.tree.terra.shareRange : 1))) continue;
      q.shield = Math.max(q.shield, q === p || share ? amt : amt * T.armor2.allyRatio);
      q.shieldT = T.armor2.duration;
      w.particles.burst(q.x, 0.8, q.z, 0xb08850, 24, 3, 0.16, 0.5, 2);
      w.ui.floatText(q === p ? '대지 갑옷' : `대지 갑옷 → ${q.displayName}`, q.x, q.y + 2, q.z, 'earth');
      if (q !== p) w.bolt(p.x, p.y + 1, p.z, q.x, q.y + 1, q.z, 0xd0a060);
    }
    sfx('rock', 0.9);
    return true;
  },
};

/** 궁극기 대지 붕괴: 예고 뒤 넓은 땅이 무너지며 큰 피해 + 기절 + 압박 */
export const collapse: SkillDef = {
  id: 'collapse', name: '대지 붕괴', icon: '🏔️', cooldown: 0,
  aim: { kind: 'circle', range: T.collapse.range, radius: T.collapse.radius },
  execute(p, w) {
    const C = T.collapse;
    let { x, z } = p.aimPoint;
    const d = Math.hypot(x - p.x, z - p.z);
    if (d > C.range) { x = p.x + ((x - p.x) / d) * C.range; z = p.z + ((z - p.z) / d) * C.range; }
    const r = C.radius * p.mods.areaMul;
    w.telegraphs.circle(x, w.grid.levelAt(Math.round(x), Math.round(z)), z, r, C.delay, 0xc08040);
    sfx('quake', 0.6);
    // 🌳 두 번 붕괴
    if (p.has('ult+')) w.later(C.delay + CONFIG.tree.terra.again, () => {
      w.explode(x, z, r, C.damage, 'earth', p, { press: CONFIG.status.pressTime, stun: C.stun, knock: 3, kind: 'collapse' });
      w.particles.burst(x, 0.3, z, 0x7a5a3a, 40, r * 2, 0.24, 1, 6);
      sfx('quake');
      w.shake(0.8);
    });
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
