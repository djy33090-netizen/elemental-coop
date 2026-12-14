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
};

/** 테마별 소품 묶음 — 방마다 묶음 하나를 골라 바꿔 끼운다 (소품 교체 변형) */
export const PROP_SETS: Record<ThemeId, string[][]> = {
  forest: [['barrel', 'stump', 'mushroom'], ['stump', 'mushroom', 'bones'], ['barrel', 'rubble', 'mushroom']],
  ice: [['icicle', 'snowman', 'bones'], ['crystal', 'icicle', 'rubble'], ['barrel', 'icicle', 'bones']],
  lava: [['brazier', 'obsidian', 'chain'], ['barrel', 'bones', 'chain'], ['obsidian', 'rubble', 'bones']],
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
};
