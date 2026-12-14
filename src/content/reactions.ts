// ⚗️ 원소 반응표. 두 원소(또는 브론의 강타)가 만나면 무엇이 일어나는지 전부 여기 데이터로 적는다.
// 새 반응 = DEFS에 항목 + RULES에 '언제 터지는가' 한 줄 + coop/reactions.ts EFFECTS에 효과 함수.
// 수치(피해·범위·게이지)는 config.reactions에 있다.
import type { Sfx } from '../core/Audio';
import type { Element, Status } from '../status/Status';
import type { Player } from '../players/Player';

export type ReactionId = 'steam' | 'shatter' | 'vapor' | 'crush' | 'fusion';

export interface ReactionDef {
  id: ReactionId;
  /** 화면에 크게 뜨는 이름 */
  name: string;
  kr: string;
  /** 도감: 무엇과 무엇이 만나나 */
  combo: string;
  desc: string;
  /** element: 두 원소 반응 / detonate: 브론의 강타가 터뜨림 / fusion: 합체 궁극기 */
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
    desc: '빙결된 적을 불이나 브론의 강타로 깨뜨린다. 일반 적은 즉사, 파편이 옆 적을 얼려 연쇄된다' },
  { id: 'vapor', name: 'VAPOR VEIL!', kr: '수증기 장막', combo: '🔥 바닥 + ❄️ 폭발', kind: 'element', color: 0xd0d8e0, cls: 'r-vapor', sfx: [['steam', 0.7]], shake: 0.4, hitstop: 0.05,
    desc: '불길이 깔린 바닥에서 냉기가 터지면 수증기가 피어오른다. 안에 있는 적은 앞을 보지 못한다' },
  { id: 'crush', name: 'FLAME CRUSH!', kr: '화염 분쇄', combo: '🔥 화상 + 🛡️ 강타', kind: 'detonate', color: 0xffa040, cls: 'r-crush', sfx: [['explode', 0.8], ['ignite', 0.7]], shake: 0.55, hitstop: 0.07,
    desc: '동료가 건 화상을 브론이 강타로 터뜨린다. 폭발하며 주변 적에게 화상이 번진다' },
  { id: 'fusion', name: 'ABSOLUTE VORTEX!', kr: '극한의 소용돌이', combo: '🔥 루카 + ❄️ 시엘 궁극기', kind: 'fusion', color: 0xff80ff, cls: 'r-fusion', sfx: [], shake: 1, hitstop: 0.12,
    desc: '협동 게이지가 가득 찼을 때 붙어서 둘이 동시에 궁극기. 불과 얼음의 소용돌이가 모든 것을 빨아들인다' },
];

export const REACTIONS = Object.fromEntries(REACTION_DEFS.map((d) => [d.id, d])) as Record<ReactionId, ReactionDef>;
export const REACTION_IDS = REACTION_DEFS.map((d) => d.id);

/** 공격 한 번이 적에게 닿을 때 반응 판정에 쓰는 정보 */
export interface HitInfo {
  s: Status;
  element: Element;
  /** 브론의 강타 */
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
  // 화상 + 얼음 / 냉기 + 불
  { id: 'steam', when: (h) => (h.element === 'ice' && h.s.burn > 0 && h.other(h.s.burnBy)) || (h.element === 'fire' && h.s.chilled && h.other(h.s.chillBy)) },
];
