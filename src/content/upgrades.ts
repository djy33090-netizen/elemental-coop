// ⬆️ 강화 카드 (방을 깰 때마다 고른다). 새 강화 = 항목 추가
import type { Player } from '../players/Player';
import type { UpgradeDef } from './types';

const mulCd = (p: Player, id: string, k: number) => { p.mods.cd[id] = (p.mods.cd[id] ?? 1) * k; };

export const UPGRADES: UpgradeDef[] = [
  // 🔥 불 마법사
  { id: 'f_rate', set: 'power', name: '불꽃 연사', desc: '기본 공격 속도 +20%', for: 'fire', apply: (p) => { p.mods.attackSpeed *= 1.2; } },
  { id: 'f_burn', set: 'elem', name: '꺼지지 않는 불', desc: '화상 피해 +50%', for: 'fire', apply: (p) => { p.mods.burnDmg *= 1.5; } },
  { id: 'f_multi', set: 'power', name: '세 갈래 불꽃', desc: '불꽃탄이 3갈래로 나간다', for: 'fire', once: true, staff: 'f_rapid', apply: (p) => { p.mods.multiShot += 2; } },
  { id: 'f_ball', set: 'elem', name: '대형 화염구', desc: '화염구·메테오 범위 +30%', for: 'fire', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 'f_dash', set: 'swift', name: '불길 질주', desc: '불길 대시 쿨타임 -35%', for: 'fire', apply: (p) => mulCd(p, 'dash', 0.65) },
  { id: 'f_dmg', set: 'power', name: '타오르는 마력', desc: '피해 +25%', for: 'fire', apply: (p) => { p.mods.damage *= 1.25; } },
  { id: 'f_hp', set: 'guard', name: '내열 로브', desc: '최대 HP +20', for: 'fire', apply: (p) => { p.maxHp += 20; p.hp += 20; } },
  // ❄️ 얼음 마법사
  { id: 'i_freeze', set: 'elem', name: '깊은 동결', desc: '빙결 시간 +50%', for: 'ice', apply: (p) => { p.mods.freezeTime *= 1.5; } },
  { id: 'i_multi', set: 'power', name: '쌍둥이 고드름', desc: '고드름 창이 2갈래로 나간다 · 얼음벽 +1칸', for: 'ice', once: true, apply: (p) => { p.mods.multiShot += 1; } },
  { id: 'i_nova', set: 'elem', name: '혹한의 파동', desc: '블리자드·빙판 범위 +30%', for: 'ice', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 'i_wall', set: 'swift', name: '빙하 성벽', desc: '얼음벽 쿨타임 -35%', for: 'ice', apply: (p) => mulCd(p, 'wall', 0.65) },
  { id: 'i_rate', set: 'power', name: '서리 활시위', desc: '기본 공격 속도 · 냉기 줄기 냉기 +25%', for: 'ice', apply: (p) => { p.mods.attackSpeed *= 1.25; } },
  { id: 'i_storm', set: 'elem', name: '끝없는 겨울', desc: '블리자드 지속 +2초', for: 'ice', apply: (p) => { p.mods.ultTime *= 1.4; } },
  { id: 'i_hp', set: 'guard', name: '얼음 갑옷', desc: '최대 HP +35, 초당 HP 1 회복', for: 'ice', apply: (p) => { p.maxHp += 35; p.hp += 35; p.mods.regen += 1; } },
  // 🛡️ 곰돌 (전사)
  { id: 'w_dmg', set: 'power', name: '무거운 대검', desc: '피해 +25%', for: 'warrior', apply: (p) => { p.mods.damage *= 1.25; } },
  { id: 'w_speed', set: 'power', name: '숙련된 검술', desc: '베기 속도 +20%', for: 'warrior', apply: (p) => { p.mods.attackSpeed *= 1.2; } },
  { id: 'w_taunt', set: 'guard', name: '철벽', desc: '도발 범위 +30%, 쿨타임 -20%', for: 'warrior', apply: (p) => { p.mods.areaMul *= 1.3; mulCd(p, 'taunt', 0.8); } },
  { id: 'w_charge', set: 'swift', name: '멈출 수 없는 돌진', desc: '방패 돌진 쿨타임 -35%', for: 'warrior', apply: (p) => mulCd(p, 'charge', 0.65) },
  { id: 'w_armor', set: 'guard', name: '강철 갑옷', desc: '최대 HP +40, 받는 피해 -10%', for: 'warrior', apply: (p) => { p.maxHp += 40; p.hp += 40; p.armor *= 0.9; } },
  { id: 'w_split', set: 'elem', name: '깊은 균열', desc: '대지 가르기 길이 +40%', for: 'warrior', apply: (p) => { p.mods.ultTime *= 1.4; } },
  { id: 'w_life', set: 'guard', name: '전투의 함성', desc: '초당 HP 1 회복', for: 'warrior', once: true, apply: (p) => { p.mods.regen += 1; } },
  // ⚡ 찌릿
  { id: 'n_rate', set: 'power', name: '빠른 손끝', desc: '번개 구슬 속도 +20%', for: 'nova', apply: (p) => { p.mods.attackSpeed *= 1.2; } },
  { id: 'n_multi', set: 'power', name: '쌍둥이 구슬', desc: '번개 구슬이 2개씩 나간다', for: 'nova', once: true, apply: (p) => { p.mods.multiShot += 1; } },
  { id: 'n_blink', set: 'swift', name: '번개 걸음', desc: '번개 점멸 쿨타임 -35%', for: 'nova', apply: (p) => mulCd(p, 'blink', 0.65) },
  { id: 'n_cloud', set: 'elem', name: '큰 벼락', desc: '낙뢰 범위 +30%', for: 'nova', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 'n_storm', set: 'elem', name: '끝없는 폭풍', desc: '연쇄 폭풍 지속 +40%', for: 'nova', apply: (p) => { p.mods.ultTime *= 1.4; } },
  { id: 'n_hp', set: 'guard', name: '절연 망토', desc: '최대 HP +20', for: 'nova', apply: (p) => { p.maxHp += 20; p.hp += 20; } },
  // 🪨 토리
  { id: 't_dmg', set: 'power', name: '무거운 바위', desc: '피해 +25%', for: 'terra', apply: (p) => { p.mods.damage *= 1.25; } },
  { id: 't_multi', set: 'power', name: '돌 세례', desc: '바위가 2개씩 나간다', for: 'terra', once: true, apply: (p) => { p.mods.multiShot += 1; } },
  { id: 't_pillar', set: 'swift', name: '빠른 땅 가르기', desc: '땅 가르기 쿨타임 -35%', for: 'terra', apply: (p) => mulCd(p, 'fissure', 0.65) },
  { id: 't_armor', set: 'guard', name: '두꺼운 껍질', desc: '대지 갑옷 쿨타임 -30%', for: 'terra', apply: (p) => mulCd(p, 'armor', 0.7) },
  { id: 't_area', set: 'elem', name: '넓은 붕괴', desc: '대지 붕괴 범위 +30%', for: 'terra', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 't_hp', set: 'guard', name: '바위 피부', desc: '최대 HP +35, 초당 HP 1 회복', for: 'terra', apply: (p) => { p.maxHp += 35; p.hp += 35; p.mods.regen += 1; } },
  { id: 'w_rate', set: 'power', name: '가벼운 손끝', desc: '바람 칼날 속도 +20%', for: 'wind', apply: (p) => { p.mods.attackSpeed *= 1.2; } },
  { id: 'w_multi', set: 'power', name: '세 갈래 바람', desc: '바람 칼날이 2개씩 나간다', for: 'wind', once: true, apply: (p) => { p.mods.multiShot += 1; } },
  { id: 'w_gale', set: 'swift', name: '순풍', desc: '돌풍 쿨타임 -35%', for: 'wind', apply: (p) => mulCd(p, 'gale', 0.65) },
  { id: 'w_area', set: 'elem', name: '큰 회오리', desc: '회오리·폭풍의 눈 범위 +30%', for: 'wind', apply: (p) => { p.mods.areaMul *= 1.3; } },
  { id: 'w_eye', set: 'elem', name: '긴 폭풍', desc: '폭풍의 눈 지속 +40%', for: 'wind', apply: (p) => { p.mods.ultTime *= 1.4; } },
  { id: 'w_hp', set: 'guard', name: '깃털 망토', desc: '최대 HP +25', for: 'wind', apply: (p) => { p.maxHp += 25; p.hp += 25; } },
  // 공통
  { id: 'b_ult', set: 'swift', name: '마나의 샘', desc: '궁극기 충전 +40%', for: 'both', apply: (p) => { p.mods.ultCharge *= 1.4; } },
  { id: 'b_speed', set: 'swift', name: '바람의 장화', desc: '이동 속도 +12%', for: 'both', apply: (p) => { p.mods.speed *= 1.12; } },
  // 🤝 협동 강화
  { id: 'c_steam', set: 'coop', name: '[협동] 고압 증기', desc: '증기 폭발 범위 +50%', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.steamRadius *= 1.5; } },
  { id: 'c_shard', set: 'coop', name: '[협동] 날카로운 파편', desc: '산산조각 파편 피해·냉기 2배', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.shardMult *= 2; } },
  { id: 'c_shatter', set: 'coop', name: '[협동] 완전 분쇄', desc: '산산조각이 엘리트·보스에게 주는 피해 +50%', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.shatterMult *= 1.5; } },
  { id: 'c_gauge', set: 'coop', name: '[협동] 공명', desc: '협동 게이지 충전 +50%', for: 'both', coop: true, apply: (_p, w) => { w.coop.gaugeMult *= 1.5; } },
  { id: 'c_fusion', set: 'coop', name: '[협동] 원소 융합', desc: '합체 궁극기 피해 +50%', for: 'both', coop: true, apply: (_p, w) => { w.coop.fusionMult *= 1.5; } },
  { id: 'c_status', set: 'coop', name: '[협동] 오래 남는 원소', desc: '화상·빙결·감전·압박 지속 +30%', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.statusTime *= 1.3; } },
  { id: 'c_heal', set: 'coop', name: '[협동] 원소 치유', desc: '원소 반응 때마다 둘 다 HP 3 회복', for: 'both', coop: true, apply: (_p, w) => { w.coop.reactionHeal += 3; } },
  { id: 'c_revive', set: 'coop', name: '[협동] 응급 처치', desc: '부활 시간 50% 단축', for: 'both', coop: true, once: true, apply: (_p, w) => { w.coop.reviveSpeed *= 2; } },
];

