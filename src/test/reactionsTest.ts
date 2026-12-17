// 🧪 자동 검사: 원소 반응이 실제로 터지는가 (더미 적 + 가짜 월드).
// - 모든 짝 각각: A가 상태이상을 걸고 B가 맞히는 경우와 그 반대 순서, 곰돌 강타와의 조합
// - 자기 혼자서는 반응이 안 터지는지
// - 상태이상 두 개가 걸린 적: 터진 반응이 '맞힌 원소'와 '걸린 상태이상' 짝의 반응인지 (규칙 순서 점검)
// - 반응표의 모든 규칙에 효과 함수가 있는지
import * as THREE from 'three';
import { CHARACTERS } from '../content/characters';
import { RULES, pairReactions, type IceHitter, type ReactionId } from '../content/reactions';
import { elementalHit, reactionHasEffect } from '../coop/reactions';
import { Status, applyBurn, applyChill, applyShock, applyPress, applyGust, applyWet, type Element } from '../status/Status';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';

/** 무엇을 불러도 아무 일도 안 하는 가짜 객체 */
function noop(): unknown {
  const f = () => noop();
  return new Proxy(f, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : noop()), apply: () => noop() });
}

function makeWorld(fired: ReactionId[]) {
  const base = {
    enemies: [] as Enemy[], players: [] as Player[], slowT: 0, shatterChain: 0, lastShatterT: 0,
    coop: { statusTime: 1, steamRadius: 1, shatterMult: 1, shardMult: 1, reactionHeal: 0, gaugeMult: 1 },
    stats: { reactions: {} as Record<string, number>, time: 0, maxChain: 0 },
    onReaction: (id: ReactionId) => { fired.push(id); },
    damageEnemy: () => {},
  };
  return new Proxy(base, { get: (t, k) => (k in t ? (t as Record<string | symbol, unknown>)[k] : noop()) }) as unknown as World;
}

let nextId = 1;
function dummy(w: World): Enemy {
  const e = {
    id: nextId++, x: 0, y: 0, z: 0, height: 1, radius: 0.4, hp: 99999, maxHp: 99999, dead: false, boss: false, elite: false, stun: 0,
    immune: null, statusImmune: null, status: new Status(), group: new THREE.Group(),
  } as unknown as Enemy;
  w.enemies.push(e);
  return e;
}

const fakePlayer = (id: string) => ({ kind: id, mods: { damage: 1, burnDmg: 1, freezeTime: 1 }, heal: () => {} }) as unknown as Player;

/** 원소별 '거는' 상태이상 (각 캐릭터 기본 공격이 거는 것) */
function applyOf(el: Element, e: Enemy, w: World, by: Player, amount = 34) {
  if (el === 'fire') applyBurn(e, w, by);
  else if (el === 'ice') applyChill(e, w, by, amount);
  else if (el === 'lightning') applyShock(e, w, by);
  else if (el === 'earth') applyPress(e, w, by);
  else if (el === 'wind') applyGust(e, w, by);
  else if (el === 'water') applyWet(e, w, by);
}

export function runReactionTest() {
  const fails: string[] = [];
  let checked = 0;
  const fired: ReactionId[] = [];
  const w = makeWorld(fired);
  const hit = (e: Enemy, el: Element, by: Player, heavy: boolean) => { fired.length = 0; e.status.lock = 0; elementalHit(e, el, w, by, heavy); return fired[0] ?? null; };

  // 캐릭터 → 원소(곰돌은 강타)
  // 부엉이도 원소 없이 강타처럼 맞힌다 (짝의 원소는 실어 나를 뿐)
  const chars = CHARACTERS.map((c) => ({ id: c.id, el: c.element as Element, heavy: c.id === 'warrior' || c.id === 'owl' || c.id === 'raccoon' }));
  const tag = (c: { el: Element; heavy: boolean }): IceHitter => (c.heavy ? 'heavy' : c.el);
  for (let i = 0; i < chars.length; i++) for (let j = 0; j < chars.length; j++) {
    if (i === j) continue;
    const A = chars[i], B = chars[j];
    if (A.heavy) continue; // 곰돌·부엉이는 상태이상을 걸지 않는다 (원소 입히기 없이) → B가 거는 경우에서 검사
    const want = pairReactions(tag(A), tag(B));
    const a = fakePlayer(A.id), b = fakePlayer(B.id);
    // A가 걸고 B가 맞힌다
    const e = dummy(w);
    applyOf(A.el, e, w, a);
    const got = hit(e, B.heavy ? 'none' : B.el, b, B.heavy);
    checked++;
    if (!got || !want.includes(got)) fails.push(`${A.id}가 걸고 ${B.id}가 맞힘: ${got ?? '반응 없음'} (기대: ${want.join('/')})`);
    // 같은 사람이 다시 맞히면 반응이 없어야 한다
    const e2 = dummy(w);
    applyOf(A.el, e2, w, a);
    const self = hit(e2, A.el === 'fire' ? 'lightning' : 'fire', a, false);
    checked++;
    if (self) fails.push(`${A.id} 혼자서 반응: ${self}`);
  }
  // 빙결: 얼린 적을 불·강타로 → 산산조각
  for (const [by, el, heavy] of [['fire', 'fire', false], ['warrior', 'none', true]] as const) {
    const e = dummy(w);
    applyOf('ice', e, w, fakePlayer('ice'), 100);
    const got = hit(e, el, fakePlayer(by), heavy);
    checked++;
    if (got !== 'shatter') fails.push(`빙결 + ${by}: ${got ?? '반응 없음'} (기대: shatter)`);
  }
  // 상태이상 두 개 + 세 번째 사람: 터진 반응이 맞힌 원소와 걸린 상태이상의 짝 반응이어야 한다
  const els: Element[] = ['fire', 'ice', 'lightning', 'earth', 'wind', 'water'];
  for (let x = 0; x < els.length; x++) for (let y = x + 1; y < els.length; y++) for (const H of [...els.map((el) => ({ el, heavy: false })), { el: 'none' as Element, heavy: true }]) {
    if (H.el === els[x] || H.el === els[y]) continue;
    const e = dummy(w);
    applyOf(els[x], e, w, fakePlayer('c'));
    applyOf(els[y], e, w, fakePlayer('d'));
    const got = hit(e, H.el, fakePlayer('h'), H.heavy);
    checked++;
    const ok = [...pairReactions(H.heavy ? 'heavy' : H.el, els[x]), ...pairReactions(H.heavy ? 'heavy' : H.el, els[y])];
    if (!got || !ok.includes(got)) fails.push(`${els[x]}+${els[y]}에 ${H.heavy ? '강타' : H.el}: ${got ?? '반응 없음'} (가능: ${ok.join('/')})`);
  }
  // 모든 규칙에 효과가 있는가 (효과 없는 규칙은 판정만 막는다)
  for (const r of RULES) {
    checked++;
    if (!reactionHasEffect(r.id)) fails.push(`규칙 ${r.id}에 효과 함수가 없다`);
  }
  return { checked, fails };
}
