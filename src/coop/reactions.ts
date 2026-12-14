// 원소 반응: 불과 얼음이 만나면 일어나는 협동공격을 전부 이 파일에서 판정한다.
// 새 반응을 추가하려면 REACTIONS에 항목을 넣고 elementalHit(또는 원하는 시점)에서 trigger를 부르면 된다.
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../players/Player';
import { applyChill, type Element } from '../status/Status';

export type ReactionId = 'steam' | 'shatter' | 'vapor' | 'crush' | 'fusion';

/** 반응 데이터: 이름·색·화면 흔들림·히트스톱 */
export const REACTIONS: Record<ReactionId, { name: string; kr: string; color: number; cls: string; shake: number; hitstop: number }> = {
  steam: { name: 'STEAM BURST!', kr: '증기 폭발', color: 0xf0f0f0, cls: 'r-steam', shake: 0.55, hitstop: 0.07 },
  shatter: { name: 'SHATTER!', kr: '산산조각', color: 0xbff0ff, cls: 'r-shatter', shake: 1, hitstop: 0.12 },
  vapor: { name: 'VAPOR VEIL!', kr: '수증기 장막', color: 0xd0d8e0, cls: 'r-vapor', shake: 0.4, hitstop: 0.05 },
  crush: { name: 'FLAME CRUSH!', kr: '화염 분쇄', color: 0xffa040, cls: 'r-crush', shake: 0.55, hitstop: 0.07 },
  fusion: { name: 'ABSOLUTE VORTEX!', kr: '극한의 소용돌이', color: 0xff80ff, cls: 'r-fusion', shake: 1, hitstop: 0.12 },
};

/** 반응이 터졌을 때 공통 처리: 통계, 협동 게이지, 이름 텍스트, 흔들림 */
export function trigger(id: ReactionId, x: number, y: number, z: number, w: World, gauge = 0) {
  w.stats.reactions[id]++;
  const R = REACTIONS[id];
  w.ui.reaction(R.name, R.kr, x, y, z, R.cls);
  w.shake(R.shake);
  w.hitstop(R.hitstop);
  if (gauge > 0) w.addCoopGauge(gauge);
  if (w.coop.reactionHeal > 0) for (const p of w.players) p.heal(w.coop.reactionHeal, w);
}

/**
 * 원소 공격이 적에게 닿기 직전에 부른다.
 * 반환: mult = 이번 공격 피해 배율, consumed = 상태이상을 새로 걸지 않음, flat = 정해진 피해량 (즉사 등)
 */
export function elementalHit(e: Enemy, element: Element, w: World, by?: Player, heavy = false): { mult: number; consumed: boolean; flat?: number } {
  const s = e.status;
  if ((element === 'none' && !heavy) || s.lock > 0 || e.dead) return { mult: 1, consumed: false };
  // 같은 캐릭터 혼자서는 반응을 못 일으킨다: 상태이상을 건 쪽과 터뜨리는 쪽이 달라야 한다 (환경이 건 것은 누구나)
  const other = (src: Player | null) => !src || !by || src !== by;
  // 산산조각: 빙결된 적을 불(또는 전사의 강타)로 → 일반 적 즉사, 엘리트는 최대 체력의 40%
  if ((element === 'fire' || heavy) && s.frozen > 0 && other(s.frozenBy)) {
    const C = CONFIG.reactions.shatter;
    s.frozen = 0;
    s.chill = 0;
    s.freezeImmune = CONFIG.chill.immuneTime;
    s.showFrozen(e, false);
    s.lock = CONFIG.reactions.lockout;
    shatter(e, w, by);
    if (e.boss) return { mult: C.bossMult * w.coop.shatterMult, consumed: true };
    return { mult: 1, consumed: true, flat: e.elite ? Math.ceil(e.maxHp * C.eliteRatio * w.coop.shatterMult) : e.hp + 1 };
  }
  // 화염 분쇄: 화상인 적을 브론이 강타 → 폭발하며 주변에 화상이 번진다
  if (heavy && element !== 'ice' && s.burn > 0 && other(s.burnBy)) {
    s.burn = 0;
    s.lock = CONFIG.reactions.lockout;
    flameCrush(e, w, by);
    return { mult: 1.5, consumed: true };
  }
  // 증기 폭발: 화상인 적에게 얼음 / 냉기 게이지가 있는 적에게 불 (게이지가 많을수록 넓게)
  if ((element === 'ice' && s.burn > 0 && other(s.burnBy)) || (element === 'fire' && s.chilled && other(s.chillBy))) {
    const C = CONFIG.reactions.steam;
    const scale = element === 'fire' ? C.minScale + (C.maxScale - C.minScale) * (s.chill / CONFIG.chill.max) : 1;
    s.burn = 0; s.chill = 0;
    s.lock = CONFIG.reactions.lockout;
    steamBurst(e.x, e.z, w, by, e, scale);
    return { mult: 1, consumed: true };
  }
  return { mult: 1, consumed: false };
}

export function steamBurst(x: number, z: number, w: World, by?: Player, center?: Enemy, scale = 1) {
  const C = CONFIG.reactions.steam;
  const r = C.radius * w.coop.steamRadius * scale;
  sfx('steam');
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
  sfx('shatter');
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
  sfx('explode', 0.8);
  sfx('ignite', 0.7);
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
  sfx('steam', 0.7);
  w.zones.addVapor(x, z, C.radius * w.coop.steamRadius, C.duration);
  trigger('vapor', x, 1.8, z, w, C.gauge);
}
