import type { Box } from '../core/Voxel';
import type { ThemeId } from '../render/Themes';

/** 소품 하나: 상자 모양 + 막는지 + 빛 (모두 데이터) */
export interface PropDef {
  boxes: Box[];
  /** 지나갈 수 없음 (투사체는 지나간다) */
  solid?: boolean;
  light?: { color: number; intensity: number; distance: number; y: number };
}

export const PROPS: Record<string, PropDef> = {
  barrel: { solid: true, boxes: [[0, 0.35, 0, 0.62, 0.7, 0.62, 0x8a5a2a], [0, 0.2, 0, 0.66, 0.06, 0.66, 0x4a4a52], [0, 0.55, 0, 0.66, 0.06, 0.66, 0x4a4a52]] },
  bones: { boxes: [[0, 0.04, 0, 0.5, 0.06, 0.1, 0xe0d8c0], [0.1, 0.04, 0.12, 0.1, 0.06, 0.3, 0xd8d0b8], [-0.15, 0.08, -0.1, 0.18, 0.16, 0.18, 0xe8e0c8]] },
  rubble: { boxes: [[0, 0.12, 0, 0.5, 0.24, 0.4, 0x6a6c78], [0.25, 0.08, 0.2, 0.3, 0.16, 0.3, 0x5a5c68], [-0.2, 0.06, 0.25, 0.22, 0.12, 0.2, 0x7a7c88]] },
  mushroom: { boxes: [[0, 0.2, 0, 0.14, 0.4, 0.14, 0xe8dcc0], [0, 0.45, 0, 0.5, 0.14, 0.5, 0xc0392b], [0.1, 0.53, 0.05, 0.08, 0.03, 0.08, 0xf4f0e8]] },
  stump: { solid: true, boxes: [[0, 0.3, 0, 0.7, 0.6, 0.7, 0x6a4a2a], [0, 0.61, 0, 0.6, 0.02, 0.6, 0xc8a070]] },
  icicle: { solid: true, boxes: [[0, 0.5, 0, 0.4, 1, 0.4, 0xa8e0f8], [0.1, 1.1, 0, 0.22, 0.4, 0.22, 0xc8f0ff]] },
  snowman: { solid: true, boxes: [[0, 0.3, 0, 0.6, 0.6, 0.6, 0xf4f8ff], [0, 0.8, 0, 0.42, 0.42, 0.42, 0xf4f8ff], [0, 0.82, 0.22, 0.08, 0.08, 0.12, 0xff8a30]] },
  crystal: { solid: true, boxes: [[0, 0.45, 0, 0.3, 0.9, 0.3, 0x60d8ff], [0.2, 0.25, 0.05, 0.2, 0.5, 0.2, 0x40b0e0]], light: { color: 0x60d8ff, intensity: 3, distance: 5, y: 1 } },
  brazier: { solid: true, boxes: [[0, 0.3, 0, 0.3, 0.6, 0.3, 0x3a3a44], [0, 0.65, 0, 0.7, 0.14, 0.7, 0x2a2a30], [0, 0.8, 0, 0.4, 0.2, 0.4, 0xffa030]], light: { color: 0xff8a3a, intensity: 10, distance: 9, y: 1.2 } },
  obsidian: { solid: true, boxes: [[0, 0.4, 0, 0.6, 0.8, 0.5, 0x1a1420], [0.15, 0.9, 0, 0.3, 0.3, 0.3, 0x2a2030]] },
  chain: { boxes: [[0, 0.05, 0, 0.6, 0.08, 0.12, 0x4a4a52], [0.2, 0.05, 0.15, 0.12, 0.08, 0.4, 0x5a5a64]] },
  // 폭풍 탑
  rod: { solid: true, boxes: [[0, 0.1, 0, 0.5, 0.2, 0.5, 0x3a3c50], [0, 0.8, 0, 0.1, 1.4, 0.1, 0x9a6a40], [0, 1.55, 0, 0.18, 0.18, 0.18, 0xc8c0ff]], light: { color: 0xa090ff, intensity: 4, distance: 6, y: 1.6 } },
  coil: { solid: true, boxes: [[0, 0.3, 0, 0.6, 0.6, 0.6, 0x4aa088], [0, 0.3, 0, 0.66, 0.1, 0.66, 0x9a6a40], [0, 0.5, 0, 0.66, 0.1, 0.66, 0x9a6a40]] },
  // 모래 유적
  pot: { solid: true, boxes: [[0, 0.25, 0, 0.5, 0.5, 0.5, 0xc0703a], [0, 0.55, 0, 0.3, 0.12, 0.3, 0xa85e30], [0, 0.3, 0, 0.54, 0.06, 0.54, 0x6a3a1e]] },
  cactus: { solid: true, boxes: [[0, 0.5, 0, 0.3, 1, 0.3, 0x4a8a3a], [0.25, 0.6, 0, 0.2, 0.14, 0.14, 0x4a8a3a], [0.32, 0.8, 0, 0.14, 0.4, 0.14, 0x4a8a3a]] },
  obelisk: { solid: true, boxes: [[0, 0.1, 0, 0.7, 0.2, 0.7, 0xb08a58], [0, 0.85, 0, 0.4, 1.3, 0.4, 0xd2b07a], [0, 1.6, 0, 0.24, 0.24, 0.24, 0xe8c890]] },
  // 수정 동굴
  shard: { solid: true, boxes: [[0, 0.45, 0, 0.3, 0.9, 0.3, 0xff70d8], [0.2, 0.25, 0.05, 0.2, 0.5, 0.2, 0xc050ff]], light: { color: 0xff70e0, intensity: 3, distance: 5, y: 1 } },
  geode: { boxes: [[0, 0.1, 0, 0.5, 0.2, 0.4, 0x3a2a50], [0, 0.22, 0, 0.3, 0.06, 0.24, 0x80f0ff]] },
  // 어둠의 숲
  glowshroom: { boxes: [[0, 0.18, 0, 0.12, 0.36, 0.12, 0xc8d0d8], [0, 0.4, 0, 0.44, 0.12, 0.44, 0x40a0ff]], light: { color: 0x40a0ff, intensity: 2.5, distance: 4, y: 0.6 } },
  deadtree: { solid: true, boxes: [[0, 0.6, 0, 0.36, 1.2, 0.36, 0x2a2420], [0.25, 1.1, 0, 0.4, 0.1, 0.1, 0x2a2420], [-0.15, 0.9, 0.2, 0.1, 0.1, 0.36, 0x2a2420]] },
  // 무너진 원소 학교
  desk: { solid: true, boxes: [[0, 0.42, 0, 0.9, 0.08, 0.6, 0x8a5a34], [-0.38, 0.2, -0.24, 0.08, 0.4, 0.08, 0x5a3a20], [0.38, 0.2, 0.24, 0.08, 0.4, 0.08, 0x5a3a20], [0.1, 0.5, 0, 0.3, 0.06, 0.22, 0xe8e0c8]] },
  books: { boxes: [[0, 0.06, 0, 0.36, 0.12, 0.26, 0x8a3a3a], [0.02, 0.17, 0, 0.32, 0.1, 0.24, 0x3a5a8a], [-0.02, 0.26, 0.02, 0.3, 0.08, 0.22, 0x4a7a3a]] },
  chalkboard: { solid: true, boxes: [[0, 0.7, 0, 1.2, 0.8, 0.1, 0x6a4a2a], [0, 0.72, 0.03, 1.08, 0.68, 0.06, 0x2a4a3a], [-0.2, 0.75, 0.07, 0.4, 0.04, 0.01, 0xe8e8e0]] },
};

/** 테마별 소품 묶음 — 방마다 묶음 하나를 골라 바꿔 끼운다 (소품 교체 변형) */
export const PROP_SETS: Record<ThemeId, string[][]> = {
  forest: [['barrel', 'stump', 'mushroom'], ['stump', 'mushroom', 'bones'], ['barrel', 'rubble', 'mushroom']],
  ice: [['icicle', 'snowman', 'bones'], ['crystal', 'icicle', 'rubble'], ['barrel', 'icicle', 'bones']],
  lava: [['brazier', 'obsidian', 'chain'], ['barrel', 'bones', 'chain'], ['obsidian', 'rubble', 'bones']],
  storm: [['rod', 'coil', 'chain'], ['rod', 'rubble', 'barrel'], ['coil', 'chain', 'rubble']],
  desert: [['pot', 'cactus', 'bones'], ['obelisk', 'pot', 'rubble'], ['cactus', 'bones', 'pot']],
  crystal: [['shard', 'geode', 'rubble'], ['crystal', 'shard', 'geode'], ['shard', 'bones', 'rubble']],
  dark: [['deadtree', 'glowshroom', 'bones'], ['stump', 'glowshroom', 'mushroom'], ['deadtree', 'rubble', 'glowshroom']],
  school: [['desk', 'books', 'rubble'], ['chalkboard', 'desk', 'books'], ['barrel', 'rubble', 'books']],
};

/** 지역 랜드마크: 멀리서도 알아보는 큰 구조물 (3×3 칸을 막는다) */
export const LANDMARKS: Record<ThemeId, PropDef> = {
  forest: {
    // 빛나는 버섯이 달린 거대한 그루터기
    solid: true,
    boxes: [
      [0, 0.8, 0, 2.4, 1.6, 2.4, 0x5a3a20], [0, 1.62, 0, 2.2, 0.06, 2.2, 0xc8a070], [0.6, 1.7, 0.4, 0.5, 0.1, 0.5, 0xd8b080],
      [-1.3, 0.5, 0.3, 0.4, 0.3, 0.4, 0x5a3a20], [1.0, 0.4, -1.3, 0.4, 0.3, 0.4, 0x5a3a20],
      [-0.7, 1.9, -0.5, 0.12, 0.5, 0.12, 0xe8dcc0], [-0.7, 2.2, -0.5, 0.6, 0.16, 0.6, 0x60f0a0],
      [0.5, 1.85, -0.6, 0.1, 0.4, 0.1, 0xe8dcc0], [0.5, 2.1, -0.6, 0.45, 0.12, 0.45, 0x60f0a0],
    ],
    light: { color: 0x60f0a0, intensity: 9, distance: 10, y: 2.6 },
  },
  ice: {
    // 하늘로 솟은 수정 첨탑
    solid: true,
    boxes: [
      [0, 0.3, 0, 2.6, 0.6, 2.6, 0x8aa0b8], [0, 1.6, 0, 0.9, 2.6, 0.9, 0x80e0ff], [0, 3.3, 0, 0.55, 1.0, 0.55, 0xc8f4ff],
      [0.8, 1.0, 0.5, 0.45, 1.4, 0.45, 0x60c8f0], [-0.7, 0.9, -0.6, 0.4, 1.2, 0.4, 0x60c8f0], [0.4, 0.7, -0.9, 0.3, 0.8, 0.3, 0xa0e8ff],
    ],
    light: { color: 0x80e0ff, intensity: 10, distance: 11, y: 3 },
  },
  lava: {
    // 용암이 흐르는 흑요석 석상
    solid: true,
    boxes: [
      [0, 0.25, 0, 2.6, 0.5, 2.6, 0x2a2026], [0, 1.4, 0, 1.2, 1.8, 0.9, 0x1a1420], [0, 2.7, 0, 0.8, 0.8, 0.8, 0x1a1420],
      [-0.2, 2.75, 0.41, 0.15, 0.1, 0.02, 0xff6020], [0.2, 2.75, 0.41, 0.15, 0.1, 0.02, 0xff6020],
      [0.62, 1.4, 0.2, 0.06, 1.6, 0.06, 0xff7a20], [-0.62, 1.2, -0.1, 0.06, 1.2, 0.06, 0xff7a20],
    ],
    light: { color: 0xff6a20, intensity: 11, distance: 11, y: 2.4 },
  },
  storm: {
    // 번개를 부르는 피뢰 탑
    solid: true,
    boxes: [
      [0, 0.25, 0, 2.6, 0.5, 2.6, 0x34344c], [0, 1.4, 0, 1.0, 1.8, 1.0, 0x40425e], [0, 2.6, 0, 0.6, 0.6, 0.6, 0x9a6a40],
      [0, 3.5, 0, 0.14, 1.4, 0.14, 0xc8a070], [0, 4.25, 0, 0.36, 0.36, 0.36, 0xd8d0ff],
      [0.55, 1.6, 0.55, 0.12, 1.2, 0.12, 0x4aa088], [-0.55, 1.6, -0.55, 0.12, 1.2, 0.12, 0x4aa088],
    ],
    light: { color: 0xa898ff, intensity: 11, distance: 12, y: 4.2 },
  },
  desert: {
    // 모래에 반쯤 묻힌 거대한 석상 머리
    solid: true,
    boxes: [
      [0, 0.2, 0, 2.8, 0.4, 2.8, 0xd2b07a], [0, 1.3, 0, 1.8, 1.8, 1.6, 0xc8a470], [0, 2.35, 0, 1.9, 0.3, 1.7, 0x4a6aa0],
      [-0.45, 1.6, 0.81, 0.35, 0.18, 0.02, 0x2a1e14], [0.45, 1.6, 0.81, 0.35, 0.18, 0.02, 0x2a1e14], [0, 1.1, 0.85, 0.25, 0.5, 0.12, 0xb08a58],
      [-1.0, 1.3, 0, 0.2, 1.2, 0.9, 0x4a6aa0], [1.0, 1.3, 0, 0.2, 1.2, 0.9, 0x4a6aa0],
    ],
  },
  crystal: {
    // 분홍·청록 거대 수정 무리
    solid: true,
    boxes: [
      [0, 0.25, 0, 2.6, 0.5, 2.6, 0x3a2a50], [0, 1.7, 0, 0.9, 2.8, 0.9, 0xff70d8], [0.75, 1.1, 0.4, 0.5, 1.6, 0.5, 0x60f0ff],
      [-0.7, 1.0, -0.5, 0.45, 1.4, 0.45, 0xc050ff], [0.3, 0.8, -0.9, 0.35, 1.0, 0.35, 0x60f0ff], [0, 3.4, 0, 0.5, 0.8, 0.5, 0xffb0f0],
    ],
    light: { color: 0xff80e8, intensity: 11, distance: 12, y: 3 },
  },
  dark: {
    // 등불이 걸린 죽은 거목
    solid: true,
    boxes: [
      [0, 0.25, 0, 2.6, 0.5, 2.6, 0x1e1a16], [0, 2.0, 0, 1.1, 3.4, 1.1, 0x2a2420], [0.9, 3.2, 0, 1.4, 0.3, 0.3, 0x2a2420],
      [-0.8, 2.8, 0.3, 1.2, 0.26, 0.26, 0x2a2420], [1.45, 2.8, 0, 0.3, 0.4, 0.3, 0x6ac8ff], [0, 3.9, 0, 0.6, 0.6, 0.6, 0x1e3a34],
    ],
    light: { color: 0x6ac8ff, intensity: 9, distance: 10, y: 2.8 },
  },
  school: {
    // 금 간 종탑: 프롤로그에서 울리던 학교 종
    solid: true,
    boxes: [
      [0, 0.3, 0, 2.6, 0.6, 2.6, 0x8a6a5a], [-0.9, 1.9, -0.9, 0.4, 3.0, 0.4, 0x9a4a3a], [0.9, 1.9, 0.9, 0.4, 3.0, 0.4, 0x9a4a3a],
      [0.9, 1.6, -0.9, 0.4, 2.4, 0.4, 0x9a4a3a], [-0.9, 1.2, 0.9, 0.4, 1.6, 0.4, 0x7a3a2a], [0, 3.5, 0, 2.4, 0.3, 2.4, 0x5a3a30],
      [0, 2.9, 0, 0.7, 0.8, 0.7, 0xd8a040], [0, 2.45, 0, 0.9, 0.12, 0.9, 0xc08830],
    ],
    light: { color: 0xffb070, intensity: 8, distance: 10, y: 2.8 },
  },
};
