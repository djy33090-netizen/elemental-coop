import type { Player } from '../players/Player';
import type { World } from '../core/World';

export interface Upgrade {
  id: string;
  name: string;
  desc: string;
  for: 'fire' | 'ice' | 'warrior' | 'both';
  coop?: boolean; // 협동 강화 (둘 다 혜택)
  once?: boolean;
  apply(p: Player, w: World): void;
}

const mulCd = (p: Player, id: string, k: number) => { p.mods.cd[id] = (p.mods.cd[id] ?? 1) * k; };

export const UPGRADES: Upgrade[] = [
  // 🔥 불 마법사
  { id: 'f_rate', name: '불꽃 연사', desc: '불꽃탄 연사 속도 +20%', for: 'fire', apply: (p) => { p.mods.attackSpeed *= 1.2; } },
  { id: 'f_burn', name: '꺼지지 않는 불', desc: '화상 피해 +50%', for: 'fire', apply: (p) => { p.mods.burnDmg *= 1.5; } },
  { id: 'f_multi', name: '세 갈래 불꽃', desc: '불꽃탄이 3갈래로 나간다', for: 'fire', once: true, apply: (p) => { p.mods.multiShot += 2; } },
  { id: 'f_ball', name: '대형 화염구', desc: '화염구·메테오 범위 +30%', for: 'fire', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 'f_dash', name: '불길 질주', desc: '불길 대시 쿨타임 -35%', for: 'fire', apply: (p) => mulCd(p, 'dash', 0.65) },
  { id: 'f_dmg', name: '타오르는 마력', desc: '피해 +25%', for: 'fire', apply: (p) => { p.mods.damage *= 1.25; } },
  { id: 'f_hp', name: '내열 로브', desc: '최대 HP +20', for: 'fire', apply: (p) => { p.maxHp += 20; p.hp += 20; } },
  // ❄️ 얼음 마법사
  { id: 'i_freeze', name: '깊은 동결', desc: '빙결 시간 +50%', for: 'ice', apply: (p) => { p.mods.freezeTime *= 1.5; } },
  { id: 'i_multi', name: '쌍둥이 화살', desc: '얼음 화살이 2갈래로 나간다 · 얼음벽 +1칸', for: 'ice', once: true, apply: (p) => { p.mods.multiShot += 1; } },
  { id: 'i_nova', name: '혹한의 파동', desc: '서리 폭발·블리자드 범위 +30%', for: 'ice', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 'i_wall', name: '빙하 성벽', desc: '얼음벽 쿨타임 -35%', for: 'ice', apply: (p) => mulCd(p, 'wall', 0.65) },
  { id: 'i_rate', name: '서리 활시위', desc: '얼음 화살 연사 속도 +25%', for: 'ice', apply: (p) => { p.mods.attackSpeed *= 1.25; } },
  { id: 'i_storm', name: '끝없는 겨울', desc: '블리자드 지속 +2초', for: 'ice', apply: (p) => { p.mods.ultTime *= 1.4; } },
  { id: 'i_hp', name: '얼음 갑옷', desc: '최대 HP +35, 초당 HP 1 회복', for: 'ice', apply: (p) => { p.maxHp += 35; p.hp += 35; p.mods.regen += 1; } },
  // ⚔️ 전사
  { id: 'w_dmg', name: '무거운 대검', desc: '피해 +25%', for: 'warrior', apply: (p) => { p.mods.damage *= 1.25; } },
  { id: 'w_speed', name: '숙련된 검술', desc: '베기 속도 +20%', for: 'warrior', apply: (p) => { p.mods.attackSpeed *= 1.2; } },
  { id: 'w_slam', name: '대지 분쇄', desc: '대지 강타 범위 +30%, 쿨타임 -20%', for: 'warrior', apply: (p) => { p.mods.areaMul *= 1.3; mulCd(p, 'slam', 0.8); } },
  { id: 'w_charge', name: '멈출 수 없는 돌진', desc: '돌진 쿨타임 -35%', for: 'warrior', apply: (p) => mulCd(p, 'charge', 0.65) },
  { id: 'w_armor', name: '강철 갑옷', desc: '최대 HP +40, 받는 피해 -10%', for: 'warrior', apply: (p) => { p.maxHp += 40; p.hp += 40; p.armor *= 0.9; } },
  { id: 'w_whirl', name: '폭풍 회전', desc: '회전 베기 지속 +40%', for: 'warrior', apply: (p) => { p.mods.ultTime *= 1.4; } },
  { id: 'w_life', name: '전투의 함성', desc: '초당 HP 1 회복', for: 'warrior', once: true, apply: (p) => { p.mods.regen += 1; } },
  // 공통
  { id: 'b_ult', name: '마나의 샘', desc: '궁극기 충전 +40%', for: 'both', apply: (p) => { p.mods.ultCharge *= 1.4; } },
  { id: 'b_speed', name: '바람의 장화', desc: '이동 속도 +12%', for: 'both', apply: (p) => { p.mods.speed *= 1.12; } },
  // 🤝 협동 강화
  { id: 'c_steam', name: '[협동] 고압 증기', desc: '증기 폭발 범위 +50%', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.steamRadius *= 1.5; } },
  { id: 'c_shard', name: '[협동] 날카로운 파편', desc: '산산조각 파편 2배', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.shardMult *= 2; } },
  { id: 'c_shatter', name: '[협동] 완전 분쇄', desc: '산산조각 피해 배율 +50%', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.shatterMult *= 1.5; } },
  { id: 'c_gauge', name: '[협동] 공명', desc: '협동 게이지 충전 +50%', for: 'both', coop: true, apply: (_p, w) => { w.coop.gaugeMult *= 1.5; } },
  { id: 'c_fusion', name: '[협동] 원소 융합', desc: '합체 궁극기 피해 +50%', for: 'both', coop: true, apply: (_p, w) => { w.coop.fusionMult *= 1.5; } },
  { id: 'c_status', name: '[협동] 오래 남는 원소', desc: '화상·냉기·빙결 지속 +30%', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.statusTime *= 1.3; } },
  { id: 'c_heal', name: '[협동] 원소 치유', desc: '원소 반응 때마다 둘 다 HP 3 회복', for: 'both', coop: true, apply: (_p, w) => { w.coop.reactionHeal += 3; } },
  { id: 'c_revive', name: '[협동] 응급 처치', desc: '부활 시간 50% 단축', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.reviveSpeed *= 2; } },
];

const taken = new Set<string>();
export function resetUpgrades() { taken.clear(); }

/** 캐릭터 하나에게 보여줄 선택지 3개 (협동 강화는 최대 1개) */
export function rollChoices(p: Player, exclude: Upgrade[] = []): Upgrade[] {
  const pool = UPGRADES.filter((u) => (u.for === p.kind || u.for === 'both') && !(u.once && taken.has(u.id)) && !exclude.includes(u));
  const own = pool.filter((u) => !u.coop).sort(() => Math.random() - 0.5);
  const coop = pool.filter((u) => u.coop).sort(() => Math.random() - 0.5);
  const out = own.slice(0, 2);
  if (coop.length && Math.random() < 0.75) out.push(coop[0]); else if (own[2]) out.push(own[2]);
  while (out.length < 3) {
    const next = [...own, ...coop].find((u) => !out.includes(u));
    if (!next) break;
    out.push(next);
  }
  return out.sort(() => Math.random() - 0.5);
}

export function applyUpgrade(u: Upgrade, p: Player, w: World) {
  if (u.once) taken.add(u.id);
  u.apply(p, w);
}
