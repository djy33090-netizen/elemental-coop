// 원소 반응의 '효과'. 언제 터지는지·이름·색·소리는 content/reactions.ts 데이터에 있다.
import { pathReaction, reactionScale } from '../skills/pathSkills';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';
import { applyChill, applyBurn, applyShock, applyPress, applyWet, type Element } from '../status/Status';
import { REACTIONS, RULES, type ReactionId } from '../content/reactions';
import { codex } from '../progression/Codex';

export { REACTIONS, type ReactionId } from '../content/reactions';

type HitResult = { mult: number; consumed: boolean; flat?: number };

/** 반응이 터졌을 때 공통 처리: 통계, 협동 게이지, 이름 텍스트, 흔들림 */
export function trigger(id: ReactionId, x: number, y: number, z: number, w: World, gauge = 0) {
  w.stats.reactions[id] = (w.stats.reactions[id] ?? 0) + 1;
  const R = REACTIONS[id];
  for (const [n, v] of R.sfx) sfx(n, v);
  w.ui.reaction(R.name, R.kr, x, y, z, R.cls);
  codex.see(id);
  w.onReaction(id, x, y, z);
  w.dungeon?.gimmicks.reaction(id, x, z, w); // 🚪 반응 문 · 부수는 힘
  if (id !== 'fusion') w.onBark(id === 'shatter' ? 'shatter' : 'reaction');
  w.shake(R.shake);
  w.hitstop(R.hitstop);
  // 🌱 Lv8 반응 각성: 반응 이펙트가 한 단계 커진다
  if (w.team.level >= CONFIG.growth.reactLv && id !== 'fusion') {
    w.particles.ring(x, y * 0.2 + 0.2, z, R.color, 3.2, 30);
    w.particles.burst(x, y, z, R.color, 16, 5, 0.18, 0.6, 4);
  }
  // 반응: 이름을 크게 + 짧은 슬로모션 + 연계 횟수
  w.slowT = Math.max(w.slowT, CONFIG.feel.reactionSlow);
  w.countChain();
  if (gauge > 0) w.addCoopGauge(gauge);
  if (w.coop.reactionHeal > 0) for (const p of w.players) p.heal(w.coop.reactionHeal, w);
}

/** 반응마다 실제로 일어나는 일. 반환: mult = 이번 공격 피해 배율, consumed = 상태이상을 새로 걸지 않음, flat = 정해진 피해량 (즉사 등) */
const EFFECTS: Partial<Record<ReactionId, (e: Enemy, element: Element, w: World, by?: Player) => HitResult>> = {
  // 산산조각: 일반 적 즉사, 엘리트는 최대 체력의 40%, 보스는 큰 피해
  shatter: (e, _el, w, by) => {
    const s = e.status, C = CONFIG.reactions.shatter;
    s.frozen = 0;
    s.chill = 0;
    s.freezeImmune = CONFIG.chill.immuneTime;
    s.showFrozen(e, false);
    shatter(e, w, by);
    if (e.boss) return { mult: C.bossMult * w.coop.shatterMult, consumed: true };
    return { mult: 1, consumed: true, flat: e.elite ? Math.ceil(e.maxHp * C.eliteRatio * w.coop.shatterMult) : e.hp + 1 };
  },
  // ❄️ 냉기 + 곰돌 강타 = 서리 깨기: 냉기만큼 세게 + 서리 파편이 주변에 냉기
  frostbreak: (e, _el, w, by) => {
    const s = e.status, C = CONFIG.reactions.frostbreak;
    const k = s.chill / CONFIG.chill.max;
    s.chill = 0;
    w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xe8f8ff, 30, 5, 0.16, 0.7, 3);
    w.particles.ring(e.x, 0.15, e.z, 0xbff0ff, C.radius, 26);
    for (const o of near(e, w, C.radius)) {
      if (o === e) continue;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'frostbreak', noReact: true, knock: 3, fromX: e.x, fromZ: e.z });
      if (!o.dead) applyChill(o, w, null, C.chill);
    }
    trigger('frostbreak', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: C.minMult + (C.maxMult - C.minMult) * k, consumed: true };
  },
  // 화염 분쇄: 폭발하며 주변에 화상이 번진다
  crush: (e, _el, w, by) => {
    e.status.burn = 0;
    flameCrush(e, w, by);
    return { mult: 1.5, consumed: true };
  },
  // 증기 폭발: 냉기 게이지가 많을수록 넓게
  steam: (e, element, w, by) => {
    const s = e.status, C = CONFIG.reactions.steam;
    const scale = element === 'fire' ? C.minScale + (C.maxScale - C.minScale) * (s.chill / CONFIG.chill.max) : 1;
    s.burn = 0; s.chill = 0;
    steamBurst(e.x, e.z, w, by, e, scale);
    return { mult: 1, consumed: true };
  },
  // 🔥+⚡ 플라스마 연쇄: 불붙은 번개가 여러 적을 타고 넘으며 피해 + 화상
  plasma: (e, _el, w, by) => {
    const C = CONFIG.reactions.plasma, s = e.status;
    s.burn = 0; s.shock = 0;
    const dmg = C.damage * (by?.mods.damage ?? 1);
    w.damageEnemy(e, dmg, { by, element: 'none', kind: 'plasma', noReact: true, big: true });
    const seen = new Set<number>([e.id]);
    let cur: Enemy = e;
    for (let i = 0; i < C.jumps; i++) {
      let best: Enemy | null = null, bd = C.range;
      for (const o of w.enemies) { if (o.dead || seen.has(o.id)) continue; const d = Math.hypot(o.x - cur.x, o.z - cur.z); if (d < bd) { bd = d; best = o; } }
      if (!best) break;
      w.bolt(cur.x, cur.y + 0.8, cur.z, best.x, best.y + 0.8, best.z, 0xff70c0);
      w.damageEnemy(best, dmg, { by, element: 'none', kind: 'plasma', noReact: true, burn: C.burn });
      seen.add(best.id);
      cur = best;
    }
    trigger('plasma', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  // 🔥+🪨 용암화: 주변 바닥이 한동안 불길(용암)이 된다
  lava: (e, _el, w, by) => {
    const C = CONFIG.reactions.lava, s = e.status;
    s.burn = 0; s.press = 0;
    for (let dz = -Math.ceil(C.radius); dz <= Math.ceil(C.radius); dz++)
      for (let dx = -Math.ceil(C.radius); dx <= Math.ceil(C.radius); dx++)
        if (Math.hypot(dx, dz) <= C.radius) w.zones.addFlame(Math.round(e.x) + dx, Math.round(e.z) + dz, C.time, by ?? null, w);
    w.particles.burst(e.x, 0.3, e.z, 0xff5020, 30, 4, 0.18, 0.7, 3);
    w.damageEnemy(e, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'lava', noReact: true, big: true });
    trigger('lava', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  // ❄️+⚡ 전도: 근처의 차가운(냉기·빙결) 적 모두에게 전기 + 기절
  conduct: (e, _el, w, by) => {
    const C = CONFIG.reactions.conduct;
    const cold = w.enemies.filter((o) => !o.dead && (o === e || ((o.status.chill > 0 || o.status.frozen > 0) && Math.hypot(o.x - e.x, o.z - e.z) <= C.range)));
    for (const o of cold) {
      if (o !== e) w.bolt(e.x, e.y + 0.8, e.z, o.x, o.y + 0.8, o.z, 0x80e0ff);
      o.status.shock = 0;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'conduct', noReact: true, stun: C.stun });
    }
    trigger('conduct', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  // ❄️+🪨 영구 동토: 주변 땅이 얼고, 주변 적에게 큰 냉기 + 압박
  permafrost: (e, _el, w, by) => {
    const C = CONFIG.reactions.permafrost;
    e.status.press = 0;
    for (const o of [...w.enemies]) {
      if (o.dead || Math.hypot(o.x - e.x, o.z - e.z) > C.radius + o.radius) continue;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'permafrost', noReact: true, press: CONFIG.status.pressTime });
      if (!o.dead) applyChill(o, w, null, C.chill);
    }
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) if (Math.hypot(dx, dz) <= C.radius) w.grid.freeze(Math.round(e.x) + dx, Math.round(e.z) + dz);
    w.particles.ring(e.x, 0.15, e.z, 0xc8e8ff, C.radius, 30);
    w.particles.burst(e.x, 0.3, e.z, 0xa0c8e0, 26, 3, 0.16, 0.6, 2);
    trigger('permafrost', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  // ⚡+🪨 자기 폭풍: 적을 끌어모으는 자기장
  magnet: (e, _el, w, by) => {
    const s = e.status;
    s.shock = 0; s.press = 0;
    w.zones.addMagnet(e.x, e.z, by ?? null, w);
    trigger('magnet', e.x, e.y + e.height + 0.6, e.z, w, CONFIG.reactions.magnet.gauge);
    return { mult: 1, consumed: true };
  },
  // ⚡ 감전 + 곰돌 강타 = 과부하: 주변 폭발 + 기절
  overload: (e, _el, w, by) => {
    const C = CONFIG.reactions.overload;
    e.status.shock = 0;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; w.bolt(e.x, e.y + 1, e.z, e.x + Math.cos(a) * C.radius, 0.2, e.z + Math.sin(a) * C.radius, 0xfff060); }
    for (const o of [...w.enemies]) {
      if (o === e || o.dead || Math.hypot(o.x - e.x, o.z - e.z) > C.radius + o.radius) continue;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'overload', noReact: true, stun: C.stun });
    }
    e.stun = Math.max(e.stun, e.boss ? C.stun * 0.25 : C.stun);
    trigger('overload', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1.5, consumed: true };
  },
  // 🪨 압박 + 곰돌 강타 = 지각 파열: 땅이 터지며 크게 밀쳐 낸다
  rupture: (e, _el, w, by) => {
    const C = CONFIG.reactions.rupture;
    e.status.press = 0;
    for (const o of [...w.enemies]) {
      if (o === e || o.dead || Math.hypot(o.x - e.x, o.z - e.z) > C.radius + o.radius) continue;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'rupture', noReact: true, stun: C.stun, knock: C.knock, fromX: e.x, fromZ: e.z, big: true });
    }
    w.particles.ring(e.x, 0.15, e.z, 0xd09050, C.radius, 30);
    w.particles.burst(e.x, 0.2, e.z, 0x7a5a3a, 36, 5, 0.22, 0.8, 6);
    trigger('rupture', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1.5, consumed: true };
  },
  // 🌀 바람 반응: 휩쓸림과 다른 원소가 만나면 그 원소가 주변으로 퍼진다
  firewhirl: (e, _el, w, by) => {
    const C = CONFIG.reactions.firewhirl;
    e.status.gust = 0;
    swirl(e, w, 0xff8a30, C.radius);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'firewhirl', noReact: true, big: o === e });
      if (!o.dead) applyBurn(o, w, null, C.burn);
    }
    trigger('firewhirl', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  frostgale: (e, _el, w, by) => {
    const C = CONFIG.reactions.frostgale;
    e.status.gust = 0;
    swirl(e, w, 0xc8f4ff, C.radius);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'frostgale', noReact: true, big: o === e });
      if (!o.dead) applyChill(o, w, null, C.chill);
    }
    trigger('frostgale', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  thunderhead: (e, _el, w, by) => {
    const C = CONFIG.reactions.thunderhead;
    e.status.gust = 0;
    swirl(e, w, 0xfff080, C.radius);
    for (const o of near(e, w, C.radius)) {
      if (o !== e) w.bolt(e.x, e.y + 1.6, e.z, o.x, o.y + 0.8, o.z, 0xfff080);
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'thunderhead', noReact: true, stun: C.stun, big: o === e });
      if (!o.dead) applyShock(o, w, null);
    }
    trigger('thunderhead', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  sandstorm: (e, _el, w, by) => {
    const C = CONFIG.reactions.sandstorm;
    e.status.gust = 0;
    swirl(e, w, 0xe0c080, C.radius);
    w.particles.burst(e.x, 0.6, e.z, 0xd8b070, 30, 4, 0.2, 0.9, 1);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'sandstorm', noReact: true, big: o === e });
      if (!o.dead) { applyPress(o, w, null); o.status.blind = Math.max(o.status.blind, C.blind); }
    }
    trigger('sandstorm', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  // 🌀 휩쓸림 + 곰돌 강타 = 폭풍 강타: 돌풍이 터지며 멀리 날린다
  tempest: (e, _el, w, by) => {
    const C = CONFIG.reactions.tempest;
    e.status.gust = 0;
    swirl(e, w, 0xa0ffd0, C.radius);
    for (const o of near(e, w, C.radius)) {
      if (o === e) continue;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'tempest', noReact: true, stun: C.stun, knock: C.knock, fromX: e.x, fromZ: e.z, big: true });
    }
    trigger('tempest', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1.5, consumed: true };
  },
  // 💧 물 반응: 젖음을 쓰고 주변으로 번진다
  boil: (e, _el, w, by) => {
    const C = CONFIG.reactions.boil;
    e.status.wet = 0;
    w.particles.burst(e.x, 0.8, e.z, 0xf0f4ff, 30, 3.5, 0.28, 0.9, -1);
    w.particles.ring(e.x, 0.2, e.z, 0xffc0a0, C.radius * rScale, 26);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'boil', noReact: true, big: o === e });
      if (!o.dead) { o.status.blind = Math.max(o.status.blind, C.blind); applyBurn(o, w, null, C.burn); }
    }
    trigger('boil', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  flashfreeze: (e, _el, w, by) => {
    const C = CONFIG.reactions.flashfreeze;
    for (const o of near(e, w, C.radius)) {
      if (o !== e && o.status.wet <= 0) continue;
      o.status.wet = 0;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'flashfreeze', noReact: true, big: o === e });
      if (!o.dead) applyChill(o, w, null, C.chill);
      w.particles.burst(o.x, o.y + o.height * 0.5, o.z, 0xd8f8ff, 10, 2.5, 0.12, 0.5, 2);
    }
    w.particles.ring(e.x, 0.15, e.z, 0xa8e8ff, C.radius * rScale, 28);
    trigger('flashfreeze', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  surge: (e, _el, w, by) => {
    const C = CONFIG.reactions.surge;
    for (const o of near(e, w, C.radius)) {
      const wet = o.status.wet > 0 || o === e;
      if (o !== e) w.bolt(e.x, e.y + 0.6, e.z, o.x, o.y + 0.6, o.z, 0x70c8ff);
      o.status.wet = 0;
      w.damageEnemy(o, C.damage * (wet ? 2 : 1) * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'surge', noReact: true, big: o === e });
      if (!o.dead) applyShock(o, w, null, C.shock);
    }
    w.particles.ring(e.x, 0.15, e.z, 0x70c8ff, C.radius * rScale, 30);
    trigger('surge', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  mud: (e, _el, w, by) => {
    const C = CONFIG.reactions.mud;
    e.status.wet = 0;
    w.particles.ring(e.x, 0.1, e.z, 0x6a4a2a, C.radius * rScale, 26);
    w.particles.burst(e.x, 0.3, e.z, 0x7a5a3a, 24, 3, 0.18, 0.8, 8);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'mud', noReact: true, stun: C.stun, big: o === e });
      if (!o.dead) applyPress(o, w, null, C.press);
    }
    trigger('mud', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  squall: (e, _el, w, by) => {
    const C = CONFIG.reactions.squall;
    e.status.gust = 0;
    swirl(e, w, 0x9ad8f0, C.radius);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'squall', noReact: true, knock: o === e ? 0 : C.knock, fromX: e.x, fromZ: e.z, big: o === e });
      if (!o.dead) applyWet(o, w, by ?? null, C.wet);
    }
    trigger('squall', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1, consumed: true };
  },
  deluge: (e, _el, w, by) => {
    const C = CONFIG.reactions.deluge;
    w.particles.fx('water_big', e.x, 0.5, e.z, 1.6);
    w.particles.ring(e.x, 0.15, e.z, 0x3a88e8, C.radius * rScale, 28);
    for (const o of near(e, w, C.radius)) {
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'deluge', noReact: true, knock: o === e ? 0 : C.knock, fromX: e.x, fromZ: e.z, big: o === e });
      if (!o.dead) applyWet(o, w, by ?? null, C.wet);
    }
    trigger('deluge', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1.2, consumed: true };
  },
  splash: (e, _el, w, by) => {
    const C = CONFIG.reactions.splash;
    e.status.wet = 0;
    w.particles.fx('water_big', e.x, 0.5, e.z, 1.4);
    for (const o of near(e, w, C.radius)) {
      if (o === e) continue;
      w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'splash', noReact: true, stun: C.stun, knock: C.knock, fromX: e.x, fromZ: e.z, big: true });
    }
    trigger('splash', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
    return { mult: 1.4, consumed: true };
  },
};

/** 검사용: 반응표 규칙에 효과 함수가 있는가 */
export const reactionHasEffect = (id: ReactionId) => !!EFFECTS[id];

/** 반경 안의 살아 있는 적 (가운데 적 포함) */
/** 🛤️ 불멍 8b 기폭: 이번 반응의 범위 배율 (elementalHit이 잠깐 켠다) */
let rScale = 1;
function near(e: Enemy, w: World, r: number) {
  r *= rScale;
  return w.enemies.filter((o) => !o.dead && (o === e || Math.hypot(o.x - e.x, o.z - e.z) <= r + o.radius));
}

/** 회오리 모양 파티클: 바닥 고리 + 위로 감겨 올라가는 점들 */
function swirl(e: Enemy, w: World, color: number, r: number) {
  w.particles.ring(e.x, 0.15, e.z, color, r, 28);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 4, rr = r * (1 - i / 22);
    w.particles.burst(e.x + Math.cos(a) * rr, 0.3 + i * 0.12, e.z + Math.sin(a) * rr, i % 3 ? color : 0xe8fff4, 1, 1.5, 0.12, 0.5, -0.5);
  }
}

/**
 * 원소 공격이 적에게 닿기 직전에 부른다. RULES(반응표)를 위에서부터 보고 처음 맞는 반응 하나를 터뜨린다.
 */
export function elementalHit(e: Enemy, element: Element, w: World, by?: Player, heavy = false): HitResult {
  const s = e.status;
  if ((element === 'none' && !heavy) || s.lock > 0 || e.dead) return { mult: 1, consumed: false };
  // 같은 캐릭터 혼자서는 반응을 못 일으킨다: 상태이상을 건 쪽과 터뜨리는 쪽이 달라야 한다 (환경이 건 것은 누구나)
  // 🤝 합체체는 두 시전자로 친다: 혼자서도 반응
  const other = (src: Player | null) => !src || !by || src !== by || w.merge.body === by;
  const h = { s, element, heavy, other };
  for (const r of RULES) {
    const fx = EFFECTS[r.id];
    if (!fx || !r.when(h)) continue;
    s.lock = CONFIG.reactions.lockout;
    // 짝이 건 상태이상 위에 기폭 불멍의 불이 닿았다
    const mateStatus = (s.chill > 0 || s.shock > 0 || s.press > 0 || s.gust > 0 || s.frozen > 0);
    rScale = reactionScale(by, element, mateStatus);
    try { return fx(e, element, w, by); } finally { rScale = 1; pathReaction(e, element, by, w); }
  }
  return { mult: 1, consumed: false };
}

export function steamBurst(x: number, z: number, w: World, by?: Player, center?: Enemy, scale = 1) {
  const C = CONFIG.reactions.steam;
  const r = C.radius * w.coop.steamRadius * scale * rScale;
  for (let i = 0; i < 3; i++) w.particles.ring(x, 0.2 + i * 0.4, z, i === 1 ? 0xffb070 : 0xf0f4ff, r * 0.9, 26);
  w.particles.burst(x, 0.8, z, 0xf4f8ff, 40, 4, 0.3, 0.9, 3);
  w.particles.burst(x, 0.8, z, 0xffa060, 12, 3, 0.18, 0.5, 2);
  for (const o of [...w.enemies]) {
    if (o.dead || Math.hypot(o.x - x, o.z - z) > r + o.radius) continue;
    w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'none', kind: 'steam', knock: o === center ? 1 : C.knock, fromX: x, fromZ: z, noReact: true, big: true });
  }
  trigger('steam', x, 1.6, z, w, C.gauge);
}

function shatter(e: Enemy, w: World, by?: Player) {
  const C = CONFIG.reactions.shatter;
  w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0xd8f8ff, 50, 6, 0.2, 0.9, 4);
  w.particles.burst(e.x, e.y + e.height * 0.5, e.z, 0x6ad0ff, 20, 5, 0.14, 0.7, 3);
  const n = Math.round(8 * w.coop.shardMult);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    w.particles.burst(e.x + Math.sin(a) * 0.4, e.y + 0.6, e.z + Math.cos(a) * 0.4, 0xbff0ff, 2, 5, 0.16, 0.5, 1.5);
  }
  // 파편: 주변 2칸에 피해 + 냉기 → 근처 적이 얼면 다시 깰 수 있다 (연쇄)
  for (const o of [...w.enemies]) {
    if (o === e || o.dead || Math.hypot(o.x - e.x, o.z - e.z) > C.radius + o.radius) continue;
    w.damageEnemy(o, C.shardDamage * w.coop.shardMult, { by, element: 'none', kind: 'shard', knock: 3, fromX: e.x, fromZ: e.z, noReact: true });
    if (!o.dead) applyChill(o, w, null, C.shardChill * w.coop.shardMult);
  }
  // 연쇄 기록
  const st = w.stats;
  w.shatterChain = st.time - w.lastShatterT < C.chainWindow ? w.shatterChain + 1 : 1;
  w.lastShatterT = st.time;
  st.maxChain = Math.max(st.maxChain, w.shatterChain);
  if (w.shatterChain >= 2) w.ui.floatText(`연쇄 ×${w.shatterChain}`, e.x, e.y + e.height + 1.4, e.z, 'ice big');
  trigger('shatter', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
}

function flameCrush(e: Enemy, w: World, by?: Player) {
  const C = CONFIG.reactions.crush;
  w.particles.burst(e.x, e.y + 0.6, e.z, 0xff7a20, 45, 6, 0.22, 0.8, 4);
  w.particles.burst(e.x, e.y + 0.6, e.z, 0xffd060, 20, 4, 0.16, 0.6, 3);
  w.particles.ring(e.x, 0.15, e.z, 0xff8a30, C.radius, 32);
  for (const o of [...w.enemies]) {
    if (o === e || o.dead || Math.hypot(o.x - e.x, o.z - e.z) > C.radius + o.radius) continue;
    w.damageEnemy(o, C.damage * (by?.mods.damage ?? 1), { by, element: 'fire', kind: 'crush', knock: C.knock, fromX: e.x, fromZ: e.z, noReact: true, burn: C.burn, big: true });
  }
  w.zones.addFlame(e.x, e.z, 2, null, w);
  trigger('crush', e.x, e.y + e.height + 0.6, e.z, w, C.gauge);
}

/** 수증기 장막: 서리 폭발이 불길 위에서 터지면 Zones가 부른다 */
export function vaporVeil(x: number, z: number, w: World) {
  const C = CONFIG.reactions.vapor;
  w.zones.addVapor(x, z, C.radius * w.coop.steamRadius, C.duration);
  trigger('vapor', x, 1.8, z, w, C.gauge);
}
