import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';

export type Element = 'fire' | 'ice' | 'none';

/** 적 하나의 상태이상: 화상 · 냉기(스택) · 빙결 · 수증기(시야 차단) */
export class Status {
  burn = 0; // 남은 시간
  burnBy: Player | null = null;
  burnTick = 0;
  burnDps = CONFIG.status.burnDps;
  chill = 0; // 스택 (0..3)
  chillT = 0;
  frozen = 0; // 남은 시간
  blind = 0; // 수증기 장막 안 (Zones가 매 프레임 갱신)
  lock = 0; // 원소 반응 잠깐 잠금
  private cube: THREE.Mesh | null = null;

  get chilled() { return this.chill > 0 && this.frozen <= 0; }
  /** 이동/공격 속도 배율 */
  get speedMul() { return this.frozen > 0 ? 0 : 1 - this.chill * CONFIG.status.slowPerStack; }

  clearVisual(e: Enemy) {
    if (this.cube) { e.group.remove(this.cube); this.cube.geometry.dispose(); this.cube = null; }
  }

  showFrozen(e: Enemy, on: boolean) {
    if (on && !this.cube) {
      const s = e.radius * 2 + 0.35;
      this.cube = new THREE.Mesh(
        new THREE.BoxGeometry(s, e.height + 0.3, s),
        new THREE.MeshLambertMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.55, emissive: 0x2a6a8a, depthWrite: false }),
      );
      this.cube.position.y = (e.height + 0.3) / 2;
      e.group.add(this.cube);
    } else if (!on) this.clearVisual(e);
  }
}

export function applyBurn(e: Enemy, w: World, by: Player | null, t = CONFIG.status.burnTime, dps?: number) {
  if (e.immune === 'fire' || e.statusImmune === 'fire' || e.dead) return;
  const s = e.status;
  if (s.burn <= 0) s.burnTick = 0.5;
  s.burn = Math.max(s.burn, t * w.coop.statusTime);
  s.burnBy = by;
  s.burnDps = (dps ?? CONFIG.status.burnDps) * (by?.mods.burnDmg ?? 1);
}

export function applyChill(e: Enemy, w: World, by: Player | null, stacks = 1) {
  if (e.immune === 'ice' || e.statusImmune === 'ice' || e.dead) return;
  const s = e.status;
  if (s.frozen > 0) { s.frozen = Math.max(s.frozen, 0.3); return; }
  s.chill = Math.min(CONFIG.status.freezeStacks, s.chill + stacks);
  s.chillT = CONFIG.status.chillTime * w.coop.statusTime;
  if (s.chill >= CONFIG.status.freezeStacks) freeze(e, w, by);
}

export function freeze(e: Enemy, w: World, _by: Player | null) {
  const s = e.status;
  s.chill = 0;
  s.frozen = (e.boss ? CONFIG.status.bossFreezeTime : CONFIG.status.freezeTime) * w.coop.statusTime * (_by?.mods.freezeTime ?? 1);
  s.burn = 0; // 얼면 불이 꺼진다
  s.showFrozen(e, true);
  sfx('freeze', 0.7);
  w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xbff0ff, 14, 2.5, 0.12, 0.6, 2);
  w.ui.floatText('빙결!', e.x, e.y + e.height + 0.5, e.z, 'ice');
}

/** 매 프레임 상태이상 진행 (화상 피해, 냉기 감소, 빙결 해제) */
export function updateStatus(e: Enemy, dt: number, w: World) {
  const s = e.status;
  s.lock = Math.max(0, s.lock - dt);
  s.blind = Math.max(0, s.blind - dt);
  if (s.burn > 0) {
    s.burn -= dt;
    s.burnTick -= dt;
    if (Math.random() < dt * 14) w.particles.burst(e.x + (Math.random() - 0.5) * e.radius, e.y + e.height * (0.3 + Math.random() * 0.7), e.z + (Math.random() - 0.5) * e.radius, Math.random() < 0.5 ? 0xff7a20 : 0xffc040, 1, 0.5, 0.09, 0.45, 2.5);
    if (s.burnTick <= 0) {
      s.burnTick = 0.5;
      w.damageEnemy(e, s.burnDps * 0.5, { element: 'fire', kind: 'burn', by: s.burnBy ?? undefined, noReact: true, quiet: true });
    }
  }
  if (s.frozen > 0) {
    s.frozen -= dt;
    if (s.frozen <= 0) {
      s.showFrozen(e, false);
      w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xbff0ff, 8, 2, 0.1, 0.4, 2);
    }
  } else if (s.chill > 0) {
    s.chillT -= dt;
    if (Math.random() < dt * 3 * s.chill) w.particles.burst(e.x, e.y + e.height, e.z, 0xd8f4ff, 1, 0.4, 0.06, 0.5, 0.2);
    if (s.chillT <= 0) { s.chill--; s.chillT = s.chill > 0 ? 1.2 : 0; }
  }
}

/** 적 머리 위 아이콘 문자열 */
export function statusIcons(e: Enemy) {
  const s = e.status;
  let t = '';
  if (s.frozen > 0) t += '🧊';
  else if (s.chill > 0) t += '❄'.repeat(s.chill);
  if (s.burn > 0) t += '🔥';
  if (s.blind > 0) t += '💨';
  if (e.stun > 0 && s.frozen <= 0) t += '💫';
  return t;
}
