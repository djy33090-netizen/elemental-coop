// 🌳 스킬트리 효과 중 '스킬을 쓴 직후'에 붙는 것들. 스킬 자체가 바뀌는 효과(갈래·관통 등)는 각 스킬 파일이
// p.has('up1') 같은 표시를 보고 직접 처리한다. 수치는 config.tree.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import { owlOnMateSkill } from './owlSkills';

const T = CONFIG.tree;

export function treeAfterCast(p: Player, w: World, i: number) {
  if (p.echoing || i === 0) return;
  owlOnMateSkill(p, w); // 🦉 원소 깃: 짝이 스킬을 쓰면 부엉이 화살에 그 원소
  const s1 = i === p.treeSlot('s1');
  const k = p.kind;
  // 같은 스킬 한 번 더: 화염구 2연발 · 낙뢰 2줄기 · 돌풍 2연타
  if (s1 && p.has('up1') && (k === 'fire' || k === 'nova' || k === 'wind')) p.queueEcho(i, T.echoDelay, k === 'wind' ? 0 : T.echoAngle);
  // 두 번 쓰기: 돌진 2회 충전 · 이중 점멸
  // 🛤️ 빙냥 3a: 얼음벽 2개 (옆 방향으로 한 번 더)
  if (s1 && k === 'ice' && p.has('L3a') && p.slots[i].def.id === 'wall') p.queueEcho(i, T.echoDelay, Math.PI / 4);
  const id = p.slots[i].def.id;
  if (p.mods.charges > 0 || (k === 'warrior' && s1 && p.has('up1')) || (k === 'nova' && !s1 && p.has('v2b')) || (!s1 && p.has('L6a') && ((k === 'fire' && id === 'dash') || (k === 'ice' && id === 'leap') || (k === 'wind' && id === 'feather')))) {
    if (p.extraReady[i]) {
      p.slots[i].cd = T.chargeGap;
      p.extraReady[i] = false;
      p.extraT[i] = p.cooldownOf(i);
    }
  }
  if (s1) return;
  // ── 스킬2를 쓴 뒤 ──
  if (k === 'nova') {
    const N = T.nova, x0 = p.castX, z0 = p.castZ;
    // 전기 덫: 떠난 자리에 몇 번 더 감전
    if (p.has('up2')) {
      w.telegraphs.circle(x0, w.grid.levelAt(Math.round(x0), Math.round(z0)), z0, CONFIG.nova.blink.radius, N.trapTicks * N.trapEvery, 0xfff080);
      for (let j = 1; j <= N.trapTicks; j++) w.later(j * N.trapEvery, () => {
        w.particles.ring(x0, 0.3, z0, 0xfff080, CONFIG.nova.blink.radius, 14);
        w.explode(x0, z0, CONFIG.nova.blink.radius, CONFIG.nova.blink.damage * 0.5, 'lightning', p, { shock: CONFIG.status.shockTime, kind: 'trap', quiet: true });
        sfx('spark', 0.3);
      });
    }
    // 번개 꼬리: 점멸한 길 위의 적에게 피해
    if (p.has('v2a')) {
      const dx = p.x - x0, dz = p.z - z0, len = Math.hypot(dx, dz) || 1;
      for (const e of [...w.enemies]) {
        if (e.dead || e.untargetable) continue;
        const along = ((e.x - x0) * dx + (e.z - z0) * dz) / len;
        if (along < 0 || along > len) continue;
        if (Math.abs((e.x - x0) * dz - (e.z - z0) * dx) / len > 1 + e.radius) continue;
        w.damageEnemy(e, N.tailDamage * p.mods.damage, { by: p, element: 'lightning', kind: 'tail', shock: CONFIG.status.shockTime });
      }
    }
  } else if (k === 'warrior') {
    const W = T.warrior, r = CONFIG.warrior.taunt.radius * p.mods.areaMul;
    // 함성: 도발 범위의 적 기절
    if (p.has('v2a')) {
      for (const e of w.enemies) if (!e.dead && p.dist(e) <= r) e.stun = Math.max(e.stun, e.boss ? W.shoutStun * 0.25 : W.shoutStun);
      w.particles.ring(p.x, 1, p.z, 0xffffff, r, 30);
    }
    // 수호의 포효: 동료에게 보호막
    if (p.has('v2b')) for (const q of w.players) {
      if (q === p || !q.alive()) continue;
      q.shield = Math.max(q.shield, W.roarShield);
      q.shieldT = CONFIG.warrior.taunt.duration;
      w.bolt(p.x, p.y + 1, p.z, q.x, q.y + 1, q.z, 0xffd070);
    }
  } else if (k === 'terra') {
    const E = T.terra;
    // 바위 감옥: 가까운 적 기절
    if (p.has('v2a')) {
      for (const e of w.enemies) {
        if (e.dead || e.untargetable || p.dist(e) > E.prisonRadius + e.radius) continue;
        e.stun = Math.max(e.stun, e.boss ? E.prisonStun * 0.25 : E.prisonStun);
        w.particles.burst(e.x, 0.6, e.z, 0x8a6a4a, 10, 2, 0.18, 0.5, 2);
      }
    }
    // 갑옷 파편: 갑옷이 끝날 때 돌 파편
    if (p.has('up2')) w.later(CONFIG.terra.armor2.duration, () => {
      for (const q of w.players) {
        if (!q.alive() || (q !== p && !(q.shieldT > 0 || q.shield > 0) && q.dist(p) > CONFIG.terra.armor2.range * (p.has('v2b') ? E.shareRange : 1))) continue;
        w.explode(q.x, q.z, E.shardRadius, E.shardDamage, 'earth', p, { press: CONFIG.status.pressTime, knock: 3, kind: 'shard' });
        w.particles.burst(q.x, 0.8, q.z, 0x9a7a5a, 18, 4, 0.16, 0.5, 4);
      }
      sfx('rock', 0.7);
    });
  } else if (k === 'fire') {
    // 불새: 대시가 끝나는 자리에서 터진다
    if (p.has('v2b')) w.later(CONFIG.fire.dash.time + 0.02, () => {
      const F = T.fire;
      w.explode(p.x, p.z, F.phoenixRadius, F.phoenixDamage, 'fire', p, { burn: CONFIG.status.burnTime, knock: 4, kind: 'phoenix' });
      w.particles.burst(p.x, 1, p.z, 0xff9a30, 40, 6, 0.2, 0.7, -2);
      w.particles.ring(p.x, 0.3, p.z, 0xffc060, F.phoenixRadius, 26);
      sfx('explode', 0.6);
    });
  }
}

/** 합심 숙련: 합체 궁극기 가운데에서 한 번 더 */
export function treeFusion(x: number, z: number, w: World) {
  const by = w.players.find((p) => p.has('coop'));
  if (!by) return;
  const C = T.coop;
  w.later(0.35, () => {
    w.explode(x, z, C.radius, C.damage, by.element, by, { knock: 4, kind: 'mastery' });
    w.particles.ring(x, 0.4, z, 0xffffff, C.radius, 36);
    sfx('combo', 0.7);
  });
}
