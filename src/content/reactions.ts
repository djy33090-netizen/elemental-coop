// ⚗️ 원소 반응표. 두 원소(또는 곰돌의 강타)가 만나면 무엇이 일어나는지 전부 여기 데이터로 적는다.
// 새 반응 = DEFS에 항목 + RULES에 '언제 터지는가' 한 줄 + coop/reactions.ts EFFECTS에 효과 함수.
// 수치(피해·범위·게이지)는 config.reactions에 있다.
import type { Sfx } from '../core/Audio';
import type { Element, Status } from '../status/Status';
import type { Player } from '../players/Player';

export type ReactionId = 'steam' | 'shatter' | 'frostbreak' | 'vapor' | 'crush' | 'fusion'
  | 'plasma' | 'lava' | 'conduct' | 'permafrost' | 'magnet' | 'overload' | 'rupture' | 'unison'
  | 'firewhirl' | 'frostgale' | 'thunderhead' | 'sandstorm' | 'tempest'
  | 'boil' | 'flashfreeze' | 'surge' | 'mud' | 'squall' | 'splash' | 'deluge';

export interface ReactionDef {
  id: ReactionId;
  /** 화면에 크게 뜨는 이름 */
  name: string;
  kr: string;
  /** 도감: 무엇과 무엇이 만나나 */
  combo: string;
  desc: string;
  /** element: 두 원소 반응 / detonate: 곰돌의 강타가 터뜨림 / fusion: 합체 궁극기 */
  kind: 'element' | 'detonate' | 'fusion';
  color: number;
  /** 글자 스타일 (style.css) */
  cls: string;
  sfx: [Sfx, number][];
  shake: number;
  hitstop: number;
}

/** 도감·결과 화면에 나오는 순서 */
export const REACTION_DEFS: ReactionDef[] = [
  { id: 'steam', name: 'STEAM BURST!', kr: '증기 폭발', combo: '🔥 + ❄️', kind: 'element', color: 0xf0f0f0, cls: 'r-steam', sfx: [['steam', 1]], shake: 0.55, hitstop: 0.07,
    desc: '화상 입은 적에게 얼음, 또는 냉기가 쌓인 적에게 불. 주변을 날려 버린다. 냉기가 많을수록 넓게 터진다' },
  { id: 'shatter', name: 'SHATTER!', kr: '산산조각', combo: '🧊 + 🔥 / 🛡️', kind: 'element', color: 0xbff0ff, cls: 'r-shatter', sfx: [['shatter', 1]], shake: 1, hitstop: 0.12,
    desc: '빙결된 적을 불이나 곰돌의 강타로 깨뜨린다. 일반 적은 즉사, 파편이 옆 적을 얼려 연쇄된다' },
  { id: 'frostbreak', name: 'FROST BREAK!', kr: '서리 깨기', combo: '❄️ 냉기 + 🛡️ 강타', kind: 'detonate', color: 0xd8f4ff, cls: 'r-frostbreak', sfx: [['frostBreak', 1]], shake: 0.5, hitstop: 0.07,
    desc: '동료가 건 냉기(얼기 전)를 곰돌이 강타로 깨뜨린다. 서리 파편이 튀어 주변 적에게 큰 냉기를 퍼뜨리고, 냉기가 많을수록 세게 맞는다' },
  { id: 'vapor', name: 'VAPOR VEIL!', kr: '수증기 장막', combo: '🔥 바닥 + ❄️ 폭발', kind: 'element', color: 0xd0d8e0, cls: 'r-vapor', sfx: [['steam', 0.7]], shake: 0.4, hitstop: 0.05,
    desc: '불길이 깔린 바닥에서 냉기가 터지면 수증기가 피어오른다. 안에 있는 적은 앞을 보지 못한다' },
  { id: 'crush', name: 'FLAME CRUSH!', kr: '화염 분쇄', combo: '🔥 화상 + 🛡️ 강타', kind: 'detonate', color: 0xffa040, cls: 'r-crush', sfx: [['explode', 0.8], ['ignite', 0.7]], shake: 0.55, hitstop: 0.07,
    desc: '동료가 건 화상을 곰돌이 강타로 터뜨린다. 폭발하며 주변 적에게 화상이 번진다' },
  { id: 'plasma', name: 'PLASMA CHAIN!', kr: '플라스마 연쇄', combo: '🔥 + ⚡', kind: 'element', color: 0xff70c0, cls: 'r-plasma', sfx: [['thunder', 0.7], ['ignite', 0.6]], shake: 0.5, hitstop: 0.06,
    desc: '화상 입은 적에게 번개, 또는 감전된 적에게 불. 불붙은 번개가 적 여러 마리를 줄줄이 타고 넘는다' },
  { id: 'lava', name: 'MOLTEN GROUND!', kr: '용암화', combo: '🔥 + 🪨', kind: 'element', color: 0xff5020, cls: 'r-lava', sfx: [['explode', 0.6], ['rock', 0.8]], shake: 0.5, hitstop: 0.06,
    desc: '화상 입은 적에게 바위, 또는 압박받는 적에게 불. 주변 바닥이 녹아 한동안 불타는 용암이 된다' },
  { id: 'conduct', name: 'CONDUCTION!', kr: '전도', combo: '❄️ + ⚡', kind: 'element', color: 0x80e0ff, cls: 'r-conduct', sfx: [['thunder', 0.6], ['freeze', 0.5]], shake: 0.5, hitstop: 0.06,
    desc: '냉기가 쌓이거나 얼어 있는 적에게 번개. 젖은 얼음을 타고 근처의 차가운 적 모두에게 전기가 흘러 기절시킨다' },
  { id: 'permafrost', name: 'PERMAFROST!', kr: '영구 동토', combo: '❄️ + 🪨', kind: 'element', color: 0xa0c8e0, cls: 'r-permafrost', sfx: [['freeze', 0.8], ['rock', 0.7]], shake: 0.45, hitstop: 0.05,
    desc: '냉기 걸린 적에게 바위, 또는 압박받는 적에게 얼음. 땅이 얼어붙어 주변 적이 한꺼번에 얼고 짓눌린다' },
  { id: 'magnet', name: 'MAGNETIC STORM!', kr: '자기 폭풍', combo: '⚡ + 🪨', kind: 'element', color: 0xc080ff, cls: 'r-magnet', sfx: [['thunder', 0.5], ['quake', 0.4]], shake: 0.45, hitstop: 0.05,
    desc: '압박받는 적에게 번개, 또는 감전된 적에게 바위. 자기장이 생겨 주변 적을 가운데로 끌어모은다' },
  { id: 'overload', name: 'OVERLOAD!', kr: '과부하', combo: '⚡ 감전 + 🛡️ 강타', kind: 'detonate', color: 0xfff060, cls: 'r-overload', sfx: [['thunder', 1]], shake: 0.6, hitstop: 0.08,
    desc: '동료가 건 감전을 곰돌이 강타로 터뜨린다. 쌓인 전기가 한꺼번에 터져 주변 적을 기절시킨다' },
  { id: 'rupture', name: 'RUPTURE!', kr: '지각 파열', combo: '🪨 압박 + 🛡️ 강타', kind: 'detonate', color: 0xd09050, cls: 'r-rupture', sfx: [['quake', 0.9], ['bossSlam', 0.5]], shake: 0.7, hitstop: 0.08,
    desc: '동료가 건 압박을 곰돌이 강타로 터뜨린다. 땅이 터지며 주변 적을 크게 밀쳐 낸다' },
  { id: 'firewhirl', name: 'FIRE WHIRL!', kr: '화염 회오리', combo: '🌀 + 🔥', kind: 'element', color: 0xff9050, cls: 'r-firewhirl', sfx: [['gust', 0.8], ['ignite', 0.7]], shake: 0.45, hitstop: 0.05,
    desc: '휩쓸린 적에게 불, 또는 화상 입은 적에게 바람. 불이 회오리를 타고 주변 적 모두에게 번진다' },
  { id: 'frostgale', name: 'FROST GALE!', kr: '서리 돌풍', combo: '🌀 + ❄️', kind: 'element', color: 0xc0f0ff, cls: 'r-frostgale', sfx: [['gust', 0.8], ['freeze', 0.7]], shake: 0.45, hitstop: 0.05,
    desc: '휩쓸린 적에게 얼음, 또는 냉기 걸린 적에게 바람. 차가운 바람이 주변 적 모두에게 큰 냉기를 퍼뜨린다' },
  { id: 'thunderhead', name: 'THUNDERHEAD!', kr: '뇌운', combo: '🌀 + ⚡', kind: 'element', color: 0xe8f080, cls: 'r-thunderhead', sfx: [['gust', 0.7], ['thunder', 0.7]], shake: 0.5, hitstop: 0.06,
    desc: '휩쓸린 적에게 번개, 또는 감전된 적에게 바람. 번개 구름이 퍼져 주변 적 모두를 감전시키고 잠깐 멈춘다' },
  { id: 'sandstorm', name: 'SANDSTORM!', kr: '모래 폭풍', combo: '🌀 + 🪨', kind: 'element', color: 0xe0c080, cls: 'r-sandstorm', sfx: [['gust', 0.8], ['rock', 0.7]], shake: 0.45, hitstop: 0.05,
    desc: '휩쓸린 적에게 바위, 또는 압박받는 적에게 바람. 모래바람이 주변 적을 짓누르고 앞을 못 보게 한다' },
  { id: 'tempest', name: 'TEMPEST!', kr: '폭풍 강타', combo: '🌀 휩쓸림 + 🛡️ 강타', kind: 'detonate', color: 0xa0ffd0, cls: 'r-tempest', sfx: [['gust', 1], ['heavyHit', 0.8]], shake: 0.6, hitstop: 0.08,
    desc: '동료가 건 휩쓸림을 곰돌이 강타로 터뜨린다. 돌풍이 터지며 주변 적을 멀리 날려 버린다' },
  { id: 'boil', name: 'BOILING MIST!', kr: '끓는 안개', combo: '💧 + 🔥', kind: 'element', color: 0xe8f0ff, cls: 'r-boil', sfx: [['steam', 0.9], ['splash', 0.6]], shake: 0.45, hitstop: 0.05,
    desc: '젖은 적에게 불, 또는 화상 입은 적에게 물. 뜨거운 안개가 터져 주변 적을 데우고 앞을 못 보게 한다' },
  { id: 'flashfreeze', name: 'FLASH FREEZE!', kr: '순간 빙결', combo: '💧 + ❄️', kind: 'element', color: 0xa8e8ff, cls: 'r-flashfreeze', sfx: [['freeze', 1], ['splash', 0.5]], shake: 0.5, hitstop: 0.07,
    desc: '젖은 적에게 얼음, 또는 냉기 걸린 적에게 물. 물이 그대로 얼어 주변의 젖은 적까지 한 번에 얼어붙는다' },
  { id: 'surge', name: 'WATER SURGE!', kr: '물결 감전', combo: '💧 + ⚡', kind: 'element', color: 0x70c8ff, cls: 'r-surge', sfx: [['thunder', 0.8], ['splash', 0.5]], shake: 0.5, hitstop: 0.06,
    desc: '젖은 적에게 번개, 또는 감전된 적에게 물. 물을 타고 넓게 번진 전기가 주변 적 모두를 감전시킨다' },
  { id: 'mud', name: 'MUDSLIDE!', kr: '진흙탕', combo: '💧 + 🪨', kind: 'element', color: 0x8a6a4a, cls: 'r-mud', sfx: [['rock', 0.8], ['splash', 0.7]], shake: 0.45, hitstop: 0.05,
    desc: '젖은 적에게 바위, 또는 압박받는 적에게 물. 주변 땅이 진흙탕이 되어 적이 거의 움직이지 못한다' },
  { id: 'squall', name: 'SQUALL!', kr: '소나기 폭풍', combo: '💧 + 🌀', kind: 'element', color: 0x9ad8f0, cls: 'r-squall', sfx: [['gust', 0.8], ['splash', 0.7]], shake: 0.45, hitstop: 0.05,
    desc: '젖은 적에게 바람, 또는 휩쓸린 적에게 물. 비바람이 몰아쳐 주변 적을 모두 적시고 밀어낸다' },
  { id: 'splash', name: 'BIG SPLASH!', kr: '물보라 강타', combo: '💧 젖음 + 🛡️ 강타', kind: 'detonate', color: 0x6ab8ff, cls: 'r-splash', sfx: [['splash', 1], ['heavyHit', 0.6]], shake: 0.55, hitstop: 0.07,
    desc: '동료가 적신 적을 강타로 터뜨린다. 물보라가 튀며 주변 적을 넘어뜨린다' },
  { id: 'deluge', name: 'DELUGE!', kr: '큰 물난리', combo: '💧 + 💧', kind: 'element', color: 0x3a88e8, cls: 'r-deluge', sfx: [['splash', 1], ['octoWave', 0.6]], shake: 0.5, hitstop: 0.05,
    desc: '짝이 적신 적에게 또 물. 물이 넘쳐 주변 적을 모두 쓸어내고 흠뻑 적신다' },
  { id: 'unison', name: 'UNISON BURST!', kr: '합체 궁극기', combo: '아무 두 동료 궁극기', kind: 'fusion', color: 0xffffff, cls: 'r-unison', sfx: [['explode', 1], ['charge', 0.6]], shake: 1, hitstop: 0.1,
    desc: '협동 게이지가 가득 찼을 때 붙어서 둘이 동시에 궁극기. 두 사람의 원소가 섞인 큰 폭발이 세 번 터진다' },
  { id: 'fusion', name: 'ABSOLUTE VORTEX!', kr: '극한의 소용돌이', combo: '🔥 불멍 + ❄️ 빙냥 궁극기', kind: 'fusion', color: 0xff80ff, cls: 'r-fusion', sfx: [], shake: 1, hitstop: 0.12,
    desc: '협동 게이지가 가득 찼을 때 붙어서 둘이 동시에 궁극기. 불과 얼음의 소용돌이가 모든 것을 빨아들인다' },
];

export const REACTIONS = Object.fromEntries(REACTION_DEFS.map((d) => [d.id, d])) as Record<ReactionId, ReactionDef>;
export const REACTION_IDS = REACTION_DEFS.map((d) => d.id);

/** 공격 한 번이 적에게 닿을 때 반응 판정에 쓰는 정보 */
export interface HitInfo {
  s: Status;
  element: Element;
  /** 곰돌의 강타 */
  heavy: boolean;
  /** 상태이상을 건 쪽이 이번 공격자와 다른가 (같은 캐릭터 혼자서는 반응 X) */
  other(src: Player | null): boolean;
}

/** 공격이 닿을 때 위에서부터 차례로 보고, 처음 맞는 반응 하나만 터진다 */
export const RULES: { id: ReactionId; when(h: HitInfo): boolean }[] = [
  // 빙결 + 불(또는 강타)
  { id: 'shatter', when: (h) => (h.element === 'fire' || h.heavy) && h.s.frozen > 0 && h.other(h.s.frozenBy) },
  // 화상 + 강타 (얼음 입힌 강타는 증기 폭발 쪽)
  { id: 'crush', when: (h) => h.heavy && h.element !== 'ice' && h.s.burn > 0 && h.other(h.s.burnBy) },
  // 감전 + 강타 / 압박 + 강타 (곰돌)
  { id: 'overload', when: (h) => h.heavy && h.s.shock > 0 && h.other(h.s.shockBy) },
  { id: 'rupture', when: (h) => h.heavy && h.s.press > 0 && h.other(h.s.pressBy) },
  { id: 'tempest', when: (h) => h.heavy && h.s.gust > 0 && h.other(h.s.gustBy) },
  // 냉기(얼기 전) + 강타 = 서리 깨기 (다른 강타 반응이 없을 때)
  { id: 'frostbreak', when: (h) => h.heavy && h.element !== 'fire' && h.s.chilled && h.other(h.s.chillBy) },
  // 화상 + 얼음 / 냉기 + 불
  { id: 'steam', when: (h) => (h.element === 'ice' && h.s.burn > 0 && h.other(h.s.burnBy)) || (h.element === 'fire' && h.s.chilled && h.other(h.s.chillBy)) },
  // 화상 + 번개 / 감전 + 불
  { id: 'plasma', when: (h) => (h.element === 'lightning' && h.s.burn > 0 && h.other(h.s.burnBy)) || (h.element === 'fire' && h.s.shock > 0 && h.other(h.s.shockBy)) },
  // 화상 + 바위 / 압박 + 불
  { id: 'lava', when: (h) => (h.element === 'earth' && h.s.burn > 0 && h.other(h.s.burnBy)) || (h.element === 'fire' && h.s.press > 0 && h.other(h.s.pressBy)) },
  // 냉기·빙결 + 번개 / 감전 + 얼음
  { id: 'conduct', when: (h) => (h.element === 'lightning' && (h.s.chilled || h.s.frozen > 0) && h.other(h.s.frozen > 0 ? h.s.frozenBy : h.s.chillBy)) || (h.element === 'ice' && h.s.shock > 0 && h.other(h.s.shockBy)) },
  // 냉기·빙결 + 바위 / 압박 + 얼음
  { id: 'permafrost', when: (h) => (h.element === 'earth' && (h.s.chilled || h.s.frozen > 0) && h.other(h.s.frozen > 0 ? h.s.frozenBy : h.s.chillBy)) || (h.element === 'ice' && h.s.press > 0 && h.other(h.s.pressBy)) },
  // 압박 + 번개 / 감전 + 바위
  { id: 'magnet', when: (h) => (h.element === 'lightning' && h.s.press > 0 && h.other(h.s.pressBy)) || (h.element === 'earth' && h.s.shock > 0 && h.other(h.s.shockBy)) },
  // 🌀 바람: 휩쓸린 적에게 다른 원소 / 다른 상태이상 걸린 적에게 바람 → 주변으로 퍼진다
  { id: 'firewhirl', when: (h) => (h.element === 'fire' && h.s.gust > 0 && h.other(h.s.gustBy)) || (h.element === 'wind' && h.s.burn > 0 && h.other(h.s.burnBy)) },
  { id: 'frostgale', when: (h) => (h.element === 'ice' && h.s.gust > 0 && h.other(h.s.gustBy)) || (h.element === 'wind' && (h.s.chilled || h.s.frozen > 0) && h.other(h.s.frozen > 0 ? h.s.frozenBy : h.s.chillBy)) },
  { id: 'thunderhead', when: (h) => (h.element === 'lightning' && h.s.gust > 0 && h.other(h.s.gustBy)) || (h.element === 'wind' && h.s.shock > 0 && h.other(h.s.shockBy)) },
  { id: 'sandstorm', when: (h) => (h.element === 'earth' && h.s.gust > 0 && h.other(h.s.gustBy)) || (h.element === 'wind' && h.s.press > 0 && h.other(h.s.pressBy)) },
  // 💧 물: 젖은 적에게 다른 원소 / 다른 상태이상 걸린 적에게 물 · 젖음 + 강타
  { id: 'splash', when: (h) => h.heavy && h.s.wet > 0 && h.other(h.s.wetBy) },
  { id: 'boil', when: (h) => (h.element === 'fire' && h.s.wet > 0 && h.other(h.s.wetBy)) || (h.element === 'water' && h.s.burn > 0 && h.other(h.s.burnBy)) },
  { id: 'flashfreeze', when: (h) => (h.element === 'ice' && h.s.wet > 0 && h.other(h.s.wetBy)) || (h.element === 'water' && h.s.chilled && h.other(h.s.chillBy)) },
  { id: 'surge', when: (h) => (h.element === 'lightning' && h.s.wet > 0 && h.other(h.s.wetBy)) || (h.element === 'water' && h.s.shock > 0 && h.other(h.s.shockBy)) },
  { id: 'mud', when: (h) => (h.element === 'earth' && h.s.wet > 0 && h.other(h.s.wetBy)) || (h.element === 'water' && h.s.press > 0 && h.other(h.s.pressBy)) },
  { id: 'deluge', when: (h) => h.element === 'water' && h.s.wet > 0 && h.other(h.s.wetBy) },
  { id: 'squall', when: (h) => (h.element === 'wind' && h.s.wet > 0 && h.other(h.s.wetBy)) || (h.element === 'water' && h.s.gust > 0 && h.other(h.s.gustBy)) },
];

/** 반응을 일으키는 쪽: 원소 또는 곰돌의 강타 */
export type IceHitter = Element | 'heavy';

/** 두 시전자의 원소(또는 강타)가 만나면 어떤 반응들이 나는가 (첫 번째가 대표). 짝 안내 카드·얼음 공명에 쓴다 */
export const PAIR_REACTIONS: Record<string, ReactionId[]> = {
  'fire+ice': ['steam', 'shatter', 'vapor'], 'fire+lightning': ['plasma'], 'earth+fire': ['lava'], 'ice+lightning': ['conduct'], 'earth+ice': ['permafrost'], 'earth+lightning': ['magnet'],
  'fire+wind': ['firewhirl'], 'ice+wind': ['frostgale'], 'lightning+wind': ['thunderhead'], 'earth+wind': ['sandstorm'],
  'fire+heavy': ['crush'], 'heavy+ice': ['shatter', 'frostbreak'], 'heavy+lightning': ['overload'], 'earth+heavy': ['rupture'], 'heavy+wind': ['tempest'],
  'fire+water': ['boil'], 'ice+water': ['flashfreeze'], 'lightning+water': ['surge'], 'earth+water': ['mud'], 'water+wind': ['squall'], 'heavy+water': ['splash'], 'water+water': ['deluge'],
};
const pairKey = (a: IceHitter, b: IceHitter) => [a, b].sort().join('+');
export function pairReactions(a: IceHitter, b: IceHitter): ReactionId[] { return PAIR_REACTIONS[pairKey(a, b)] ?? []; }
export function pairReaction(a: IceHitter, b: IceHitter): ReactionId | null { return pairReactions(a, b)[0] ?? null; }
