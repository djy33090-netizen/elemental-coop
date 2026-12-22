import type { Liquid } from '../../dungeon/Grid';

/** 방 크기 등급 (실제 타일 수는 config.dungeon.sizes) */
export type SizeClass = 'small' | 'medium' | 'large' | 'boss';
export type TemplateRoomType = 'start' | 'combat' | 'puzzle' | 'treasure' | 'boss';
/** 방의 벽 방향: 동(+x) 서(-x) 남(+z) 북(-z) — 방 기준(변형 전) */
export type Side = 'e' | 'w' | 's' | 'n';

/** 방 중심 기준 비율 영역 (-1 ~ 1, 1 = 벽 바로 안쪽) */
export interface Zone { u: [number, number]; v: [number, number] }

/**
 * 방 템플릿에서 지형을 그릴 때 쓰는 도구.
 * (u, v)는 방 중심 기준 타일 좌표이고, 좌우 반전·회전 변형이 자동으로 적용된다.
 */
export interface RoomBuilder {
  /** 방 안쪽 반폭 (u 방향 / v 방향, 변형 전 기준) */
  hu: number; hv: number;
  rnd: () => number;
  ri: (a: number, b: number) => number;
  pick: <T>(arr: T[]) => T;
  wall: (u: number, v: number) => void;
  pit: (u: number, v: number) => void;
  /** 벽을 다시 바닥으로 */
  carve: (u: number, v: number) => void;
  /** 액체 (없으면 지역 테마에 맞는 액체: 용암 지역은 용암, 나머지는 물) */
  liquid: (u: number, v: number, kind?: Liquid) => void;
  /** 🌉 나무 다리: 액체 칸을 언제나 건널 수 있는 판자 바닥으로 */
  deck: (u: number, v: number) => void;
  chest: (u: number, v: number) => void;
  /** 바닥 높이 (-2 ~ 2). 벽 앞 2칸 띠는 문·장식 때문에 항상 0단으로 남는다 */
  height: (u: number, v: number, level: number) => void;
  /** 계단·경사로 칸 (높이 + 표시) */
  stair: (u: number, v: number, level: number) => void;
  /** 난간: 걸어서 못 넘고 투사체는 지나간다 */
  rail: (u: number, v: number) => void;
  /** 이 칸 높이 (변형 적용) */
  levelOf: (u: number, v: number) => number;
  /** 소품 하나 (종류는 content/props.ts) */
  prop: (u: number, v: number, kind: string) => void;
  /** 이 방 소품 묶음에서 골라 벽가에 n개 흩뿌린다 */
  scatterProps: (n: number) => void;
  /** 부서지는 상자 */
  crate: (u: number, v: number) => void;
  /** 상자 무더기 n개 (벽가) */
  scatterCrates: (n: number) => void;
  /** 불기둥 함정 (주기적으로 예고 후 불을 뿜는다) */
  vent: (u: number, v: number) => void;
  /** 구르는 바위 길: v 줄을 따라 u 방향(dir = ±1)으로 굴러간다 */
  roller: (v: number, dir: number) => void;
}

export interface RoomTemplate {
  id: string;
  type: TemplateRoomType;
  size: SizeClass;
  /** 이 템플릿만의 고정 크기 [가로, 세로] (홀수). 없으면 등급 범위에서 고른다 */
  fixed?: [number, number];
  /** 카메라 줌 (없으면 크기 등급 기본값) */
  zoom?: number;
  /** 가로세로를 같게 (원형 방) */
  square?: boolean;
  /** 같은 종류 안에서 뽑힐 비율 */
  weight?: number;
  /** 문을 둘 수 있는 벽 (없으면 네 벽 모두) */
  entrances?: Side[];
  /** 문을 벽 가운데에만 둔다 (퍼즐방: 출구 장치가 가운데 기준) */
  centerDoors?: boolean;
  /** 곁가지·순환 통로를 붙일 수 있는지 */
  allowBranch?: boolean;
  /** 지역 전용: 층 스타일 weights에 이 id가 있을 때만 나온다 */
  only?: boolean;
  /** 적이 나오는 구역 (없으면 방 전체) */
  spawnZones?: Zone[];
  /** 변형: 좌우 반전 / 90° 회전 */
  variants?: { mirror?: boolean; rotate?: boolean };
  /** 지형 조각 */
  build?: (b: RoomBuilder) => void;
}
