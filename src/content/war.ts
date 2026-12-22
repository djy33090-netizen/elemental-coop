// ⚔️ "지금은 전쟁 중": 지역마다 일어나는 일 (데이터). 코드는 war/War.ts
import type { RegionId } from './regions';

/** defense: 바리케이드 지키기 · escort: 숨은 주민 데려가기 · rescue: 무너진 곳에 갇힌 주민 꺼내기 · pillar: 역공명 기둥 부수기 */
export type WarEventKind = 'defense' | 'escort' | 'rescue' | 'pillar';

export interface WarPlan {
  events: WarEventKind[];
  /** 대피 못 한 주민 (구조·호위로 줄어든다) */
  trapped: number;
  /** 숨은 주민 · 갇힌 주민 이름 */
  who: string[];
  /** 지역 도착: 위쪽 전황 한 줄 */
  arrive: string;
}

export const WAR_PLAN: Record<RegionId, WarPlan> = {
  rabbit: { events: ['rescue', 'escort'], trapped: 5, who: ['토끼 꼬마', '다람쥐 아이'], arrive: '서쪽 굴이 뚫렸다 — 굴 안에 아이들이 남아 있다' },
  icehouse: { events: ['defense', 'rescue'], trapped: 4, who: ['물개 선원', '펭귄 꼬마'], arrive: '포구 방어선이 얼어붙고 있다' },
  forge: { events: ['pillar', 'rescue'], trapped: 4, who: ['대장간 제자', '두더지 광부'], arrive: '대장간 불이 검게 번지고 있다' },
  temple: { events: ['defense', 'pillar'], trapped: 3, who: ['신전 수달', '너구리 꼬마'], arrive: '신전 계단에서 방어선이 밀리고 있다' },
  crane: { events: ['pillar', 'escort'], trapped: 3, who: ['참새 관측병', '학 기록관'], arrive: '폭풍 탑 아래 마을이 고립됐다' },
  oasis: { events: ['rescue', 'defense'], trapped: 5, who: ['미어캣 꼬마', '낙타 상인'], arrive: '대상단 천막이 모래에 묻히고 있다' },
  crystal: { events: ['pillar', 'escort'], trapped: 3, who: ['까치 세공사', '족제비 견습생'], arrive: '골목마다 거울이 깨지며 마물이 쏟아진다' },
  crow: { events: ['escort', 'defense'], trapped: 4, who: ['부엉이 우체부', '까마귀 꼬마'], arrive: '우체국 숲에 그림자가 번지고 있다' },
  school: { events: ['defense', 'pillar'], trapped: 2, who: ['거북 경비', '새싹반 동생'], arrive: '학교 마당이 무너지고 있다' },
  gate: { events: [], trapped: 0, who: [], arrive: '' },
};

export const WAR_TEXT: Record<WarEventKind, { start: string; radio: string; done: string; fail: string }> = {
  defense: { start: '🛡 방어선! 붉은 문에서 오는 마물을 바리케이드 앞에서 막아라', radio: '서쪽 방어선 뚫렸어!', done: '🛡 방어선을 지켜 냈다!', fail: '방어선이 무너졌다… 그래도 앞으로!' },
  escort: { start: '🏠 숨어 있던 주민이 있다 — 안전한 곳까지 데려가자', radio: '아이들이 아직 안에 있어!', done: '🏠 주민을 안전한 곳에 데려다줬다!', fail: '' },
  rescue: { start: '🧱 무너진 곳에 주민이 갇혔다 — 잔해를 부수자', radio: '여기야! 깔렸어!', done: '🧱 갇힌 주민을 꺼냈다!', fail: '' },
  pillar: { start: '⏳ 역공명 기둥! 다 차기 전에 부숴라', radio: '저 기둥이 다 차면 터져!', done: '⏳ 역공명 기둥을 부쉈다!', fail: '역공명 기둥이 터졌다! 마물이 몰려온다' },
};

export const FRONT_NAME = { danger: '위태', holding: '버티는 중', broken: '무너짐', stable: '안정' } as const;
export type Front = keyof typeof FRONT_NAME;
