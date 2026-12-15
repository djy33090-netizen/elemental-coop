// 🏠 마을과 건물 (데이터). 배치는 dungeon/Generator.ts, 모습·조사는 dungeon/Buildings.ts
import type { RegionId } from './regions';

export type Furniture = 'bed' | 'table' | 'shelf' | 'hearth' | 'kongbed' | 'hammer' | 'desk' | 'letters' | 'workbench' | 'scope' | 'barrel' | 'blackboard' | 'pews';
export type BoxKind = 'drawer' | 'chest' | 'bookshelf';
/** 조사해서 나오는 것: 회복약 · 동전 · 쪽지(단서·일기·이야기 조각) */
export type Loot = 'potion' | 'coins' | `note:${string}`;

export interface BuildingPlan {
  name: string;
  items: Furniture[];
  /** 이 건물 서랍·상자에서 꼭 나오는 쪽지 */
  note?: string;
}

/** 지역마다 이름 붙은 건물 (앞쪽부터 놓고, 모자라면 이름 없는 집) */
export const BUILDINGS: Record<RegionId, BuildingPlan[]> = {
  rabbit: [
    { name: '굴 입구 집', items: ['table', 'shelf'], note: 'rabbit_door' },
    { name: '보름의 집', items: ['kongbed', 'bed', 'hearth'], note: 'rabbit_kong' },
  ],
  icehouse: [{ name: '얼음창고', items: ['barrel', 'barrel', 'shelf'], note: 'ice_ledger' }, { name: '선원 숙소', items: ['bed', 'table'] }],
  forge: [{ name: '고쇠의 대장간', items: ['hammer', 'hearth', 'workbench'], note: 'forge_hammer' }, { name: '제자들 숙소', items: ['bed', 'bed'] }],
  temple: [{ name: '신전 숙소', items: ['bed', 'bed', 'table'], note: 'temple_mural' }],
  crane: [{ name: '관측실', items: ['scope', 'desk'], note: 'crane_log' }, { name: '기상관 집', items: ['bed', 'shelf'] }],
  oasis: [{ name: '대상단 천막', items: ['barrel', 'table'], note: 'oasis_list' }, { name: '물 창고', items: ['barrel', 'barrel'] }],
  crystal: [{ name: '찬란의 공방', items: ['workbench', 'shelf', 'desk'], note: 'crystal_key' }],
  crow: [{ name: '우체국', items: ['letters', 'letters', 'desk'], note: 'crow_contract' }, { name: '까옥의 둥지집', items: ['bed', 'shelf'] }],
  school: [
    { name: '새싹반 교실', items: ['blackboard', 'desk', 'desk'], note: 'school_seats' },
    { name: '도서관', items: ['shelf', 'shelf', 'table'], note: 'school_library' },
    { name: '교장실', items: ['desk', 'shelf', 'hearth'], note: 'school_diary' },
    { name: '교실', items: ['blackboard', 'desk'] },
  ],
  gate: [],
};
export const HOUSE_NAMES = ['빈집', '이웃집', '창고', '불 꺼진 집', '오두막'];

export interface Note { id: string; title: string; text: string; region: RegionId | 'any' }
export const NOTES: Note[] = [
  { id: 'rabbit_door', region: 'rabbit', title: '문에 붙은 쪽지', text: '"굴마다 덩굴이 닫혔어요. 아이들은 깊은 굴로 데려갑니다 — 의용대"' },
  { id: 'rabbit_kong', region: 'rabbit', title: '비어 있는 콩이 침대', text: '베개 밑에 삐뚤빼뚤한 글씨. "엄마가 무서워졌어. 바람한테 내 이름 맡겨 둘게. — 콩이"' },
  { id: 'ice_ledger', region: 'icehouse', title: '얼음창고 장부', text: '마지막 장에 꽁꽁의 글씨. "그 목소리가 말했다. 계약을 하면 돌려주마, 하고."' },
  { id: 'forge_hammer', region: 'forge', title: '작은 망치', text: '손잡이에 새긴 글씨: "곰돌 다섯 살." 옆에 놓인 종이에는 교장의 필체로 쓴 조합법이 있다.' },
  { id: 'temple_mural', region: 'temple', title: '벽화 베낀 종이', text: '"문은 여섯 개의 맑은 핵으로만 열린다." 누군가 그 아래에 줄을 두 번 그었다.' },
  { id: 'crane_log', region: 'crane', title: '두루의 기상 기록', text: '"역공명의 흐름 — 모든 화살표가 학교를 가리킨다. 노을에게 물어봐야겠다."' },
  { id: 'oasis_list', region: 'oasis', title: '사들인 물건 목록', text: '"불·얼음·번개·대지·바람·강철 — 그릇 여섯. 주문자: 원소 학교." 해바라기의 서명이 떨린다.' },
  { id: 'crystal_key', region: 'crystal', title: '열쇠 설계도', text: '여섯 칸이 있는 열쇠. 주문서 맨 아래 이름: "노을". 설계도 귀퉁이가 눈물에 번져 있다.' },
  { id: 'crow_contract', region: 'crow', title: '못 전한 편지 더미', text: '맨 아래에 계약서 사본. 마지막 줄: "문이 열리면 계약자는 그릇이 된다." 까옥의 메모: 노을을 믿지 마.' },
  { id: 'school_seats', region: 'school', title: '새싹반 자리 배치표', text: '여섯 이름이 둘씩 짝지어 적혀 있다. 맨 아래 교장의 글씨: "이 아이들만은 둘이 함께이기를."' },
  { id: 'school_library', region: 'school', title: '빌려 간 책', text: '"공명의 반대 — 혼자인 자가 원소를 섞을 때". 대출자: 노을. 반납일은 비어 있다.' },
  { id: 'school_diary', region: 'school', title: '노을의 일기', text: '"오래전 혼자 남은 날, 그 목소리를 들었다. 아이들에게 같은 외로움을 물려주지 않으려 했는데… 나는 무엇을 한 걸까."' },
  { id: 'any_diary1', region: 'any', title: '주민 일기', text: '"오늘도 종이 울렸다. 문을 잠그고 아이들과 숨었다. 새싹반이 온다는 소문을 믿어 본다."' },
  { id: 'any_diary2', region: 'any', title: '찢어진 편지', text: '"…이웃이 마물이 됐어. 그래도 눈은 그대로였어. 언젠가 돌아올 거야."' },
  { id: 'any_story1', region: 'any', title: '이야기 조각', text: '"옛날 원소동물들은 혼자 원소를 쓰지 않았다. 둘이 맞추면 맑고, 혼자 섞으면 탁해진다고 했다."' },
];
export const noteById = (id: string) => NOTES.find((n) => n.id === id);
