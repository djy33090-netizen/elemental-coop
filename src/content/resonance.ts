// ✨ 공명: 셋 이상의 시전자가 원소를 겹칠 때 터지는 합심기 (데이터)
// 원소 여섯 = 다섯 원소 + 곰돌의 강타. 삼중 공명은 6개 중 3개 조합 = 20가지.
import type { CharacterId } from './characters/types';
import type { RegionId } from './regions';

export type ResEl = 'fire' | 'ice' | 'lightning' | 'earth' | 'wind' | 'strike';
export const RES_ELS: ResEl[] = ['fire', 'ice', 'lightning', 'earth', 'wind', 'strike'];
export const RES_EL_NAME: Record<ResEl, string> = { fire: '불', ice: '얼음', lightning: '번개', earth: '대지', wind: '바람', strike: '강타' };
export const RES_EL_COLOR: Record<ResEl, number> = { fire: 0xff8a30, ice: 0xbff0ff, lightning: 0xffe860, earth: 0xc09060, wind: 0x9ef0c0, strike: 0xffe0a0 };

/**
 * 효과 묶음 (코드는 coop/Resonance.ts가 이 표시만 보고 조합한다)
 * field: 남는 장판 (초) · pull: 한곳으로 끌어모음 · freeze: 넓게 얼림 · chain: 연쇄 번개 횟수
 * scatter: 흩뿌리는 불길 수 · whirl: 불·얼음 번갈아 도는 장판 · detonate: 걸린 원소를 한 번에 폭발 (합심 강타)
 */
export interface TripleDef {
  id: string;
  els: [ResEl, ResEl, ResEl];
  name: string;
  desc: string;
  field?: number; pull?: boolean; freeze?: boolean; chain?: number; scatter?: number; whirl?: boolean; detonate?: boolean; quake?: boolean;
}

const T = (a: ResEl, b: ResEl, c: ResEl, name: string, desc: string, fx: Partial<TripleDef> = {}): TripleDef =>
  ({ id: tripleKey([a, b, c]), els: [a, b, c], name, desc, ...fx });

export const tripleKey = (els: ResEl[]) => [...els].sort((x, y) => RES_ELS.indexOf(x) - RES_ELS.indexOf(y)).join('+');

export const TRIPLES: TripleDef[] = [
  T('fire', 'ice', 'lightning', '폭뢰 증기', '증기 구름 안에 번개가 갇혀 계속 감전시킨다', { field: 4 }),
  T('fire', 'ice', 'earth', '온천 분출', '땅속에서 끓는 물기둥이 솟아 적을 날려 버린다', { quake: true }),
  T('fire', 'ice', 'wind', '서리불 회오리', '불과 얼음이 번갈아 도는 회오리', { whirl: true, field: 4 }),
  T('fire', 'lightning', 'earth', '용암 낙뢰', '번개가 땅을 갈라 용암을 흩뿌린다', { scatter: 6, chain: 3 }),
  T('fire', 'lightning', 'wind', '불꽃 뇌운', '불타는 구름이 번개를 쏟는다', { field: 4, chain: 2 }),
  T('fire', 'earth', 'wind', '화산 폭풍', '용암 덩어리가 회오리를 타고 흩뿌려진다', { scatter: 9 }),
  T('ice', 'lightning', 'earth', '자기 빙하', '적을 한곳으로 끌어모아 통째로 얼린다', { pull: true, freeze: true }),
  T('ice', 'lightning', 'wind', '빙뢰 폭설', '넓은 범위를 얼리고 번개가 연쇄로 튄다', { freeze: true, chain: 4 }),
  T('ice', 'earth', 'wind', '눈사태', '눈과 바위가 쏟아져 적을 짓누른다', { quake: true, freeze: true }),
  T('lightning', 'earth', 'wind', '모래 뇌폭풍', '모래 폭풍 속에서 번개가 끝없이 친다', { field: 5, chain: 2 }),
  T('fire', 'ice', 'strike', '합심 강타 · 증기 망치', '걸린 불과 얼음을 한 번에 터뜨린다', { detonate: true }),
  T('fire', 'lightning', 'strike', '합심 강타 · 플라스마 망치', '걸린 불과 번개를 한 번에 터뜨린다', { detonate: true, chain: 2 }),
  T('fire', 'earth', 'strike', '합심 강타 · 용암 망치', '걸린 불과 대지를 한 번에 터뜨린다', { detonate: true, scatter: 4 }),
  T('fire', 'wind', 'strike', '합심 강타 · 불꽃 망치', '걸린 불과 바람을 한 번에 터뜨린다', { detonate: true, whirl: true, field: 2 }),
  T('ice', 'lightning', 'strike', '합심 강타 · 초전도 망치', '걸린 얼음과 번개를 한 번에 터뜨린다', { detonate: true, freeze: true }),
  T('ice', 'earth', 'strike', '합심 강타 · 빙하 망치', '걸린 얼음과 대지를 한 번에 터뜨린다', { detonate: true, quake: true }),
  T('ice', 'wind', 'strike', '합심 강타 · 눈보라 망치', '걸린 얼음과 바람을 한 번에 터뜨린다', { detonate: true, freeze: true }),
  T('lightning', 'earth', 'strike', '합심 강타 · 자석 망치', '걸린 번개와 대지를 한 번에 터뜨린다', { detonate: true, pull: true }),
  T('lightning', 'wind', 'strike', '합심 강타 · 천둥 망치', '걸린 번개와 바람을 한 번에 터뜨린다', { detonate: true, chain: 3 }),
  T('earth', 'wind', 'strike', '합심 강타 · 모래 망치', '걸린 대지와 바람을 한 번에 터뜨린다', { detonate: true, quake: true }),
];
export const tripleById = (id: string) => TRIPLES.find((t) => t.id === id);

/** 🌟 사중 합심기: 두 플레이어 짝(15가지)마다 이름과 색 */
export interface QuadDef { pair: [CharacterId, CharacterId]; name: string; desc: string }
const Q = (a: CharacterId, b: CharacterId, name: string, desc: string): QuadDef => ({ pair: [a, b], name, desc });
export const QUADS: QuadDef[] = [
  Q('fire', 'ice', '사계의 원무', '넷이 원을 그리면 불과 얼음이 사계절처럼 번갈아 휩쓴다'),
  Q('fire', 'nova', '태양 폭풍', '작은 태양이 떠올라 번개 불꽃을 쏟는다'),
  Q('fire', 'terra', '대지의 심장', '땅속 용암이 원 모양으로 솟구친다'),
  Q('fire', 'wind', '불새의 춤', '불새가 원을 돌며 날개로 휩쓴다'),
  Q('fire', 'warrior', '용사의 횃불', '불붙은 망치가 땅을 내리쳐 사방이 타오른다'),
  Q('ice', 'nova', '오로라 장막', '하늘에서 오로라가 내려와 모두 얼리고 감전시킨다'),
  Q('ice', 'terra', '빙하기', '얼음 산이 솟아 적을 가둔다'),
  Q('ice', 'wind', '은빛 겨울', '눈보라가 원을 그리며 모든 것을 멈춘다'),
  Q('ice', 'warrior', '서리 방패진', '얼음 방패가 원을 그리며 밀려 나간다'),
  Q('nova', 'terra', '천둥 산맥', '바위 봉우리마다 번개가 떨어진다'),
  Q('nova', 'wind', '폭풍의 눈', '폭풍의 눈 안으로 적을 빨아들여 번개를 친다'),
  Q('nova', 'warrior', '벼락 함성', '함성과 함께 벼락이 원을 따라 떨어진다'),
  Q('terra', 'wind', '모래 성벽', '모래 성벽이 원을 그리며 솟았다가 무너진다'),
  Q('terra', 'warrior', '거인의 발걸음', '땅이 크게 울리며 적을 날려 버린다'),
  Q('wind', 'warrior', '하늘 가르기', '바람을 탄 망치가 하늘을 가르며 떨어진다'),
];
export const quadFor = (a: CharacterId, b: CharacterId) => QUADS.find((q) => (q.pair[0] === a && q.pair[1] === b) || (q.pair[0] === b && q.pair[1] === a))!;

/** 지역마다 먼저 와서 싸우고 있는 새싹반 친구 (앞쪽이 우선, 짝이면 건너뛴다) · 의용대 */
export interface AllyPlan { mates: CharacterId[]; max: number; militia: { name: string; color: number }[] }
export const ALLY_PLAN: Record<RegionId, AllyPlan> = {
  rabbit: { mates: ['wind', 'terra'], max: 1, militia: [{ name: '의용대 다람쥐', color: 0xc08a50 }, { name: '의용대 토끼', color: 0xf0ece4 }, { name: '의용대 고슴도치', color: 0x8a6a50 }] },
  icehouse: { mates: ['ice', 'fire', 'warrior'], max: 1, militia: [{ name: '의용대 물개', color: 0x8a9aa8 }, { name: '의용대 펭귄', color: 0x30343c }] },
  forge: { mates: ['warrior', 'fire'], max: 1, militia: [{ name: '의용대 두더지', color: 0x5a4a44 }, { name: '대장간 제자', color: 0xa07050 }] },
  temple: { mates: ['fire', 'ice', 'nova'], max: 1, militia: [{ name: '신전 너구리', color: 0x7a6a5a }, { name: '의용대 수달', color: 0x8a6040 }] },
  crane: { mates: ['terra', 'wind'], max: 1, militia: [{ name: '의용대 학', color: 0xf4f4f0 }, { name: '의용대 참새', color: 0xa08060 }] },
  oasis: { mates: ['nova', 'wind'], max: 1, militia: [{ name: '미어캣 대상', color: 0xd0b080 }, { name: '의용대 낙타', color: 0xc09a60 }, { name: '미어캣 꼬마', color: 0xe0c090 }] },
  crystal: { mates: ['terra', 'warrior'], max: 1, militia: [{ name: '세공 제자 까치', color: 0x303848 }, { name: '의용대 족제비', color: 0xc8a070 }] },
  crow: { mates: ['nova', 'terra'], max: 1, militia: [{ name: '우체국 부엉이', color: 0x8a7050 }, { name: '의용대 까마귀', color: 0x2a2a34 }] },
  school: { mates: ['fire', 'ice', 'warrior', 'nova', 'terra', 'wind', 'owl', 'octo', 'turtle', 'raccoon'], max: 2, militia: [{ name: '학교 경비 거북', color: 0x6a8a5a }] },
  gate: { mates: [], max: 0, militia: [] },
};
