// ✨ 캐릭터 패시브: 늘 켜져 있는 고유 능력. 이름·설명은 여기, 수치는 config.passives.
// 효과는 아래 훅 함수들이 World·Player의 정해진 자리에서 불린다.
import { CONFIG } from '../config';
import { applyBurn, applyChill } from '../status/Status';
import { igniteOnKill } from '../skills/fireTree';
import { pathOnKill } from '../skills/pathSkills';
import type { CharacterId } from './characters/types';
import type { Player } from '../players/Player';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';

export interface PassiveDef { name: string; icon: string; desc: string }

const P = CONFIG.passives;

export const PASSIVES: Record<CharacterId, PassiveDef> = {
  fire: { name: '불씨 번짐', icon: '🔥', desc: `화상 입은 적이 쓰러지면 주변 적에게 화상이 번진다` },
  ice: { name: '서리 피부', icon: '❄️', desc: `빙냥이 맞으면 주변 적에게 냉기가 퍼진다` },
  warrior: { name: '불굴', icon: '🛡️', desc: `HP ${Math.round(P.warrior.below * 100)}% 아래에서 받는 피해 -${Math.round((1 - P.warrior.mul) * 100)}%` },
  nova: { name: '과충전', icon: '⚡', desc: `감전된 적이 쓰러질 때마다 찌릿의 스킬 쿨타임 -${P.nova.cut}초` },
  terra: { name: '뿌리 내리기', icon: '🌱', desc: `${P.terra.still}초 동안 제자리에 있으면 받는 피해 -${Math.round((1 - P.terra.mul) * 100)}%` },
  wind: { name: '순풍', icon: '🍃', desc: `산들과 가까이 있는 동료도 함께 이동 속도 +${Math.round((P.wind.speed - 1) * 100)}%` },
  octo: { name: '촉촉함', icon: '💧', desc: `말랑이 적신 적은 짝에게 맞을 때 피해 +${Math.round((P.octo.mul - 1) * 100)}%` },
  turtle: { name: '느긋한 곁', icon: '🌿', desc: `토닥 ${P.turtle.range}칸 안 짝은 초당 ${P.turtle.heal}씩 체력이 찬다` },
  raccoon: { name: '약 올리기', icon: '😜', desc: `기절했거나 앞을 못 보는 적에게 까불 피해 +${Math.round((P.raccoon.mul - 1) * 100)}%` },
  owl: { name: '원소 깃', icon: '🪶', desc: `짝이 스킬을 쓰면 콕콕의 다음 화살 ${P.owl.charges}발에 짝의 원소가 실린다` },
};

/** 제자리에 있은 시간 (토리). 방장·친구 화면 모두 위치 변화로 잰다 */
const still = new WeakMap<Player, { x: number; z: number; t: number }>();

/** 매 프레임: 제자리 시간 재기 */
export function tickPassives(w: World, dt: number) {
  for (const p of w.players) {
    const s = still.get(p);
    if (!s || Math.hypot(p.x - s.x, p.z - s.z) > 0.02) still.set(p, { x: p.x, z: p.z, t: 0 });
    else s.t += dt;
  }
}

/** 패시브가 지금 켜져 있는가 (화면 표시용, 늘 켜진 것은 false) */
export function passiveActive(p: Player, w: World): boolean {
  if (!p.alive() || !p.has('passive') || p.variant) return false;
  if (p.kind === 'warrior') return p.hp < p.maxHp * P.warrior.below;
  if (p.kind === 'terra') return (still.get(p)?.t ?? 0) >= P.terra.still;
  if (p.kind === 'wind') return w.players.some((q) => q !== p && q.alive() && Math.hypot(q.x - p.x, q.z - p.z) <= P.wind.range);
  return false;
}

/** 받는 피해 배율 */
export function passiveDamageMul(p: Player, w: World): number {
  return (p.kind === 'warrior' || p.kind === 'terra') && passiveActive(p, w) ? (p.kind === 'warrior' ? P.warrior.mul : P.terra.mul) : 1;
}

/** 이동 속도 배율: 산들 본인 + 가까운 동료 */
export function passiveSpeedMul(p: Player, w: World): number {
  for (const q of w.players) {
    if (q.kind !== 'wind' || !q.alive() || !q.has('passive') || q.variant) continue;
    if (q === p ? passiveActive(q, w) : Math.hypot(q.x - p.x, q.z - p.z) <= P.wind.range) return P.wind.speed;
  }
  return 1;
}

/** 맞은 뒤 (빙냥: 주변 적에게 냉기) */
export function passiveOnHurt(p: Player, w: World) {
  if (p.kind !== 'ice' || !p.has('passive') || p.variant) return;
  let n = 0;
  for (const e of w.enemies) {
    if (e.dead || Math.hypot(e.x - p.x, e.z - p.z) > P.ice.radius + e.radius) continue;
    applyChill(e, w, p, P.ice.chill);
    n++;
  }
  if (n) w.particles.ring(p.x, p.y + 0.15, p.z, 0xbff0ff, P.ice.radius, 22);
}

/** 적이 쓰러질 때 (불멍: 화상 번짐 / 찌릿: 쿨타임 감소) */
export function passiveOnKill(e: Enemy, w: World) {
  const burning = e.status.burn > 0, shocked = e.status.shock > 0;
  igniteOnKill(e.x, e.z, burning, w);
  pathOnKill(w);
  for (const p of w.players) {
    if (!p.alive() || !p.has('passive') || p.variant) continue;
    if (p.kind === 'fire' && burning) {
      for (const o of w.enemies) {
        if (o === e || o.dead || Math.hypot(o.x - e.x, o.z - e.z) > P.fire.radius + o.radius) continue;
        applyBurn(o, w, p, P.fire.burn);
        w.bolt(e.x, e.y + 0.6, e.z, o.x, o.y + 0.6, o.z, 0xff8a30);
      }
    }
    if (p.kind === 'nova' && shocked) for (const s of p.slots) s.cd = Math.max(0, s.cd - P.nova.cut);
  }
}

/** 제자리에 있은 시간 (확인용) */
export const stillTime = (p: Player) => still.get(p)?.t ?? 0;
