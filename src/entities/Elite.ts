import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from './Enemy';
import type { Element } from '../status/Status';
import type { EnemySpawn } from '../core/World';

const SPLITTABLE: EnemySpawn[] = ['slime', 'archer', 'spirit', 'golem', 'bomber', 'shaman', 'boar', 'shielder', 'warded'];
const ABSORB: Element[] = ['fire', 'ice', 'lightning', 'earth', 'wind'];
const EL_COLOR: Record<Element, number> = { fire: 0xff6020, ice: 0x80d8ff, lightning: 0xfff060, earth: 0xc09050, wind: 0x80ffc0, water: 0x4aa8ff, none: 0xffffff };
const EL_NAME: Record<Element, string> = { fire: '불', ice: '얼음', lightning: '번개', earth: '땅', wind: '바람', water: '물', none: '' };

/** 정예 적의 특성 (데이터만 추가하면 새 특성을 만들 수 있게) */
export type Affix = 'swift' | 'armored' | 'frenzy' | 'split' | 'healer' | 'absorb' | 'ghost' | 'blast' | 'blink' | 'mortar' | 'thorns';
export const AFFIXES: Affix[] = ['swift', 'armored', 'frenzy', 'split', 'healer', 'absorb', 'ghost', 'blast', 'blink', 'mortar', 'thorns'];
export const AFFIX_INFO: Record<Affix, { name: string; color: number; css: string }> = {
  swift: { name: '질풍', color: 0x7affc8, css: 'swift' },
  armored: { name: '강철', color: 0xc8d0e0, css: 'armored' },
  frenzy: { name: '광폭', color: 0xff5a3a, css: 'frenzy' },
  split: { name: '분열', color: 0xd070ff, css: 'split' },
  healer: { name: '치유사', color: 0x6aff7a, css: 'healer' },
  absorb: { name: '원소 흡수', color: 0xffb0f0, css: 'absorb' },
  ghost: { name: '유령', color: 0xb0b8ff, css: 'ghost' },
  blast: { name: '폭발', color: 0xff9020, css: 'blast' },
  blink: { name: '점멸', color: 0x9a7aff, css: 'blink' },
  mortar: { name: '포격', color: 0xff5040, css: 'mortar' },
  thorns: { name: '가시', color: 0x8ac040, css: 'thorns' },
};

/** 원소 흡수·유령: 받는 피해 배율 (Enemy.guard에서) */
export function eliteGuard(e: Enemy, w: World, el: Element, amount: number): number {
  if (e.affix === 'absorb' && el === e.absorbEl) {
    e.hp = Math.min(e.maxHp, e.hp + amount * CONFIG.elite.absorbHeal);
    if (e.showImmune(w)) { w.ui.floatText(`${EL_NAME[el]} 흡수!`, e.x, e.y + e.height + 0.5, e.z, 'fail'); sfx('immune', 0.5); }
    w.particles.burst(e.x, e.y + e.height * 0.6, e.z, EL_COLOR[el], 4, 1.5, 0.1, 0.4, -1);
    return 0;
  }
  // 가시: 맞으면 가까이 붙은 사람을 찌른다 (쿨타임마다 한 번)
  if (e.affix === 'thorns' && amount > 0 && e.ghostT <= 0) {
    const C = CONFIG.elite;
    e.ghostT = C.thornsEvery;
    w.particles.fx('upheave', e.x, 0.3, e.z, 0.4);
    sfx('blade', 0.4);
    for (const p of w.players) if (p.alive() && e.dist(p) < C.thornsR + p.radius) w.damagePlayer(p, C.thornsDamage * e.dmgMul, e.x, e.z);
  }
  return 1;
}

/** 폭발: 쓰러진 자리에 예고 원 → 터짐 (플레이어만 다친다) */
export function eliteBlast(e: Enemy, w: World) {
  const C = CONFIG.elite, x = e.x, z = e.z, dmg = C.blastDamage * e.dmgMul;
  w.telegraphs.circle(x, e.y, z, C.blastRadius, C.blastFuse, 0xff7020);
  w.later(C.blastFuse, () => {
    w.particles.burst(x, 0.5, z, 0xff8a30, 40, 6, 0.2, 0.7, 5);
    w.particles.ring(x, 0.1, z, 0xffc060, C.blastRadius, 22);
    sfx('explode', 0.9);
    w.shake(0.4);
    for (const p of w.players) if (p.alive() && Math.hypot(p.x - x, p.z - z) < C.blastRadius + p.radius) w.damagePlayer(p, dmg, x, z);
  });
}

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

/** 매 프레임: 광폭은 체력이 절반 아래로 내려가면 폭주하고, 치유사는 주변 동료를 회복시킨다 */
export function eliteTick(e: Enemy, w: World, dt: number) {
  const C0 = CONFIG.elite;
  if (e.affix === 'absorb') {
    e.ghostT -= dt; // 흡수 원소가 바뀔 때까지 (유령 시간 칸을 같이 쓴다)
    if (e.ghostT <= 0) {
      e.ghostT = C0.absorbEvery;
      e.absorbEl = ABSORB[(ABSORB.indexOf(e.absorbEl) + 1 + Math.floor(Math.random() * 4)) % ABSORB.length];
      w.ui.floatText(`${EL_NAME[e.absorbEl]} 흡수`, e.x, e.y + e.height + 0.7, e.z, 'small');
    }
    if (Math.random() < dt * 6) w.particles.burst(e.x, e.y + e.height * 0.5, e.z, EL_COLOR[e.absorbEl], 1, 1, 0.1, 0.5, -1);
  }
  if (e.affix === 'ghost') {
    if (e.ghostOn > 0) {
      e.ghostOn -= dt;
      if (e.ghostOn <= 0) { e.ghostOn = 0; e.dmgTaken = 1; e.ghostLook(false); }
    } else if ((e.ghostT -= dt) <= 0) {
      e.ghostT = C0.ghostEvery;
      e.ghostOn = C0.ghostPhase;
      e.dmgTaken = 0;
      e.ghostLook(true);
      w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xb0b8ff, 10, 2, 0.12, 0.5, -1);
      sfx('magic', 0.3);
    }
  }
  if (e.affix === 'thorns') e.ghostT -= dt;
  // 점멸: 예고 뒤 누군가의 옆으로 순간이동
  if (e.affix === 'blink' && e.ghostOn <= 0 && (e.ghostT -= dt) <= 0) {
    const C = CONFIG.elite;
    e.ghostT = C.blinkEvery;
    const live = w.players.filter((p) => p.alive());
    const t = live[Math.floor(Math.random() * live.length)];
    if (t) {
      const a = Math.random() * Math.PI * 2;
      const s = w.findSolidNear(t.x + Math.sin(a) * C.blinkDist, t.z + Math.cos(a) * C.blinkDist);
      if (w.grid.room(Math.round(s.x), Math.round(s.z)) === e.room) {
        w.telegraphs.circle(s.x, t.y, s.z, 0.8, C.blinkWarn, 0x9a7aff);
        w.particles.fx('blink', e.x, 0.6, e.z, 0.6);
        w.later(C.blinkWarn, () => {
          if (e.dead) return;
          e.x = s.x; e.z = s.z;
          w.particles.fx('blink', s.x, 0.6, s.z, 0.6);
          sfx('blinkZap', 0.4);
        });
      }
    }
  }
  // 포격: 두 사람 발밑에 불 원 → 쾅
  if (e.affix === 'mortar' && (e.ghostT -= dt) <= 0) {
    const C = CONFIG.elite;
    e.ghostT = C.mortarEvery;
    if (w.players.some((p) => p.alive() && e.dist(p) < C.mortarRange)) {
      for (const p of w.players) if (p.alive() && e.dist(p) < C.mortarRange) {
        const x = p.x, z = p.z, dmg = C.mortarDamage * e.dmgMul;
        w.telegraphs.circle(x, p.y, z, C.mortarR, C.mortarWarn, 0xff5040);
        w.later(C.mortarWarn, () => {
          w.particles.fx('fire_big', x, 0.4, z, C.mortarR * 0.5);
          sfx('explode', 0.4);
          for (const q of w.players) if (q.alive() && Math.hypot(q.x - x, q.z - z) < C.mortarR + q.radius) w.damagePlayer(q, dmg, x, z);
        });
      }
      sfx('fireball', 0.4);
    }
  }
  if (e.affix === 'healer') {
    const C = CONFIG.elite;
    for (const o of w.enemies) {
      if (o === e || o.dead || o.boss || o.hp >= o.maxHp || e.dist(o) > C.healRange) continue;
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * C.healRate * dt);
      if (Math.random() < dt * 3) {
        const k = Math.random();
        w.particles.burst(e.x + (o.x - e.x) * k, 1 + Math.sin(k * Math.PI) * 0.6, e.z + (o.z - e.z) * k, 0x6aff7a, 1, 0.3, 0.12, 0.4, 0.5);
      }
    }
  }
  if (e.affix === 'frenzy' && !e.enragedElite && e.hp < e.maxHp * CONFIG.elite.frenzyAt) {
    e.enragedElite = true;
    e.speedMul *= CONFIG.elite.frenzySpeed;
    e.dmgMul *= CONFIG.elite.frenzyDamage;
    w.ui.floatText('폭주!', e.x, e.y + e.height + 0.8, e.z, 'fail');
    w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xff3a20, 24, 4, 0.14, 0.6, 3);
    sfx('roar', 0.5);
  }
}

/** 분열: 쓰러지면 작은 몸 여럿으로 나뉜다 (나뉜 몸은 정예가 아니다) */
export function eliteSplit(e: Enemy, w: World) {
  const kind = e.kind as EnemySpawn;
  if (!SPLITTABLE.includes(kind)) return;
  const C = CONFIG.elite;
  for (let i = 0; i < C.splitCount; i++) {
    const a = (i / C.splitCount) * Math.PI * 2 + Math.random();
    const s = w.findSolidNear(e.x + Math.sin(a) * 0.9, e.z + Math.cos(a) * 0.9);
    const c = w.spawnEnemy(kind, s.x, s.z, e.room);
    c.hp = c.maxHp = Math.max(1, Math.round(e.maxHp * C.splitHp));
    c.sizeMul = C.splitSize;
    c.spawnT = 0.3;
  }
  w.ui.floatText('분열!', e.x, e.y + e.height + 0.6, e.z, 'fail');
  sfx('pick', 0.6);
}

/** 정예 처치 보상 (폭발 특성은 쓰러진 자리가 터진다) */
export function eliteReward(e: Enemy, w: World) {
  const C = CONFIG.elite;
  if (e.affix === 'blast') eliteBlast(e, w);
  w.pickups.heart(e.x, e.y, e.z);
  w.addCoopGauge(C.gauge);
  w.ui.floatText(`정예 처치! 협동 게이지 +${C.gauge}`, e.x, e.y + e.height + 1.2, e.z, 'hint');
  sfx('chest', 0.6);
  if (Math.random() < CONFIG.artifacts.drop.elite) w.onArtifact(e.x, e.y, e.z);
}
