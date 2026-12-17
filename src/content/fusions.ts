// 🤝 합체 궁극기: 협동 게이지가 가득 찼을 때 둘이 동시에 궁극기.
// 공통 효과(두 사람의 원소가 번갈아 터지는 큰 폭발 3번)에 짝마다 이름만 덮어쓴다.
// 고유 효과는 불멍+빙냥의 '극한의 소용돌이' 하나뿐.
import type { CharacterId } from './characters/types';
import type { ReactionId } from './reactions';

export interface FusionDef {
  pair: [CharacterId, CharacterId];
  name: string;
  /** 도감·통계에 기록되는 반응 */
  reaction: ReactionId;
  /** 고유 효과 (없으면 공통 폭발) */
  unique?: 'vortex';
}

export const FUSIONS: FusionDef[] = [
  { pair: ['fire', 'ice'], name: '극한의 소용돌이', reaction: 'fusion', unique: 'vortex' },
  { pair: ['fire', 'warrior'], name: '불꽃 검무', reaction: 'unison' },
  { pair: ['ice', 'warrior'], name: '빙하 분쇄', reaction: 'unison' },
  { pair: ['fire', 'nova'], name: '태양 폭풍', reaction: 'unison' },
  { pair: ['ice', 'nova'], name: '오로라 낙뢰', reaction: 'unison' },
  { pair: ['nova', 'warrior'], name: '천둥 망치', reaction: 'unison' },
  { pair: ['fire', 'terra'], name: '화산 분화', reaction: 'unison' },
  { pair: ['ice', 'terra'], name: '빙하기', reaction: 'unison' },
  { pair: ['terra', 'warrior'], name: '대지의 분노', reaction: 'unison' },
  { pair: ['nova', 'terra'], name: '자기 붕괴', reaction: 'unison' },
  { pair: ['fire', 'wind'], name: '화염 태풍', reaction: 'unison' },
  { pair: ['ice', 'wind'], name: '극지 폭풍', reaction: 'unison' },
  { pair: ['warrior', 'wind'], name: '폭풍 검무', reaction: 'unison' },
  { pair: ['nova', 'wind'], name: '뇌우', reaction: 'unison' },
  { pair: ['terra', 'wind'], name: '대사막의 바람', reaction: 'unison' },
  { pair: ['fire', 'owl'], name: '불새 화살', reaction: 'unison' },
  { pair: ['ice', 'owl'], name: '서리 깃 화살비', reaction: 'unison' },
  { pair: ['warrior', 'owl'], name: '하늘과 땅', reaction: 'unison' },
  { pair: ['nova', 'owl'], name: '번개 깃털', reaction: 'unison' },
  { pair: ['terra', 'owl'], name: '바위 꿰뚫기', reaction: 'unison' },
  { pair: ['wind', 'owl'], name: '깃털 폭풍', reaction: 'unison' },
  { pair: ['fire', 'octo'], name: '온천 폭발', reaction: 'unison' },
  { pair: ['ice', 'octo'], name: '빙하 해일', reaction: 'unison' },
  { pair: ['octo', 'warrior'], name: '파도 망치', reaction: 'unison' },
  { pair: ['nova', 'octo'], name: '번개 바다', reaction: 'unison' },
  { pair: ['octo', 'terra'], name: '대홍수', reaction: 'unison' },
  { pair: ['octo', 'wind'], name: '태풍', reaction: 'unison' },
  { pair: ['octo', 'owl'], name: '물방울 화살비', reaction: 'unison' },
  { pair: ['fire', 'turtle'], name: '따뜻한 온천', reaction: 'unison' },
  { pair: ['ice', 'turtle'], name: '얼음 등껍질', reaction: 'unison' },
  { pair: ['turtle', 'warrior'], name: '철벽 형제', reaction: 'unison' },
  { pair: ['nova', 'turtle'], name: '번개 샘물', reaction: 'unison' },
  { pair: ['terra', 'turtle'], name: '숲의 샘', reaction: 'unison' },
  { pair: ['turtle', 'wind'], name: '단비 바람', reaction: 'unison' },
  { pair: ['owl', 'turtle'], name: '등에 탄 사수', reaction: 'unison' },
  { pair: ['octo', 'turtle'], name: '바다 친구', reaction: 'unison' },
  { pair: ['fire', 'raccoon'], name: '불꽃 축제', reaction: 'unison' },
  { pair: ['ice', 'raccoon'], name: '눈꽃 폭죽', reaction: 'unison' },
  { pair: ['raccoon', 'warrior'], name: '쿵쾅 대소동', reaction: 'unison' },
  { pair: ['nova', 'raccoon'], name: '번쩍 폭죽', reaction: 'unison' },
  { pair: ['raccoon', 'terra'], name: '돌멩이 장난', reaction: 'unison' },
  { pair: ['raccoon', 'wind'], name: '바람개비 폭죽', reaction: 'unison' },
  { pair: ['owl', 'raccoon'], name: '한밤의 장난', reaction: 'unison' },
  { pair: ['octo', 'raccoon'], name: '물풍선 폭죽', reaction: 'unison' },
  { pair: ['raccoon', 'turtle'], name: '느림보와 까불이', reaction: 'unison' },
];

export function fusionFor(a: CharacterId, b: CharacterId): FusionDef {
  return FUSIONS.find((f) => (f.pair[0] === a && f.pair[1] === b) || (f.pair[0] === b && f.pair[1] === a))
    ?? { pair: [a, b], name: '합체 궁극기', reaction: 'unison' };
}
