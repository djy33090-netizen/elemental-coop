import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from './Enemy';

/** 정예 적의 특성 (데이터만 추가하면 새 특성을 만들 수 있게) */
export type Affix = 'swift' | 'armored' | 'frenzy';
export const AFFIXES: Affix[] = ['swift', 'armored', 'frenzy'];
export const AFFIX_INFO: Record<Affix, { name: string; color: number; css: string }> = {
  swift: { name: '질풍', color: 0x7affc8, css: 'swift' },
  armored: { name: '강철', color: 0xc8d0e0, css: 'armored' },
  frenzy: { name: '광폭', color: 0xff5a3a, css: 'frenzy' },
};

/** 발밑에 빛나는 고리 (정예 표시) */
function ring(color: number) {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.78, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.05;
  m.name = 'eliteRing';
  return m;
}

/** 겉모습만 (친구 화면에서도 쓴다) */
export function eliteLook(e: Enemy, affix: Affix) {
  e.elite = true;
  e.affix = affix;
  e.sizeMul = CONFIG.elite.size;
  if (!e.group.getObjectByName('eliteRing')) e.group.add(ring(AFFIX_INFO[affix].color));
}

/** 적을 정예로 만든다: 더 크고 단단하고 아프다 + 특성 하나 */
export function makeElite(e: Enemy, w: World, affix: Affix = AFFIXES[Math.floor(Math.random() * AFFIXES.length)]) {
  const C = CONFIG.elite;
  eliteLook(e, affix);
  e.hp = e.maxHp = Math.round(e.maxHp * C.hp);
  e.dmgMul *= C.damage;
  if (affix === 'swift') e.speedMul *= C.swiftSpeed;
  if (affix === 'armored') {
    e.heavy = true;
    for (const k of Object.keys(e.resist) as (keyof typeof e.resist)[]) e.resist[k] *= C.armorResist;
  }
  w.particles.burst(e.x, 0.3, e.z, AFFIX_INFO[affix].color, 20, 3, 0.14, 0.7, 3);
  sfx('roar', 0.35);
}

/** 매 프레임: 광폭은 체력이 절반 아래로 내려가면 폭주한다 */
export function eliteTick(e: Enemy, w: World) {
  if (e.affix === 'frenzy' && !e.enragedElite && e.hp < e.maxHp * CONFIG.elite.frenzyAt) {
    e.enragedElite = true;
    e.speedMul *= CONFIG.elite.frenzySpeed;
    e.dmgMul *= CONFIG.elite.frenzyDamage;
    w.ui.floatText('폭주!', e.x, e.y + e.height + 0.8, e.z, 'fail');
    w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xff3a20, 24, 4, 0.14, 0.6, 3);
    sfx('roar', 0.5);
  }
}

/** 정예 처치 보상 */
export function eliteReward(e: Enemy, w: World) {
  const C = CONFIG.elite;
  w.pickups.heart(e.x, e.y, e.z);
  w.addCoopGauge(C.gauge);
  w.ui.floatText(`정예 처치! 협동 게이지 +${C.gauge}`, e.x, e.y + e.height + 1.2, e.z, 'hint');
  sfx('chest', 0.6);
}
