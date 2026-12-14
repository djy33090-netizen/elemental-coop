// 지역(테마)별 분위기: 조명, 안개, 색 보정, 떠다니는 입자, 블록 재질.
// 방마다 테마가 있고, 카메라 초점이 있는 방의 테마로 천천히 바뀐다.

export type ThemeId = 'lava' | 'ice' | 'forest';

export interface Theme {
  id: ThemeId;
  name: string;
  /** 하늘/땅 환경광 (매우 어둡게) */
  sky: number; ground: number; hemi: number;
  /** 그림자를 만드는 유일한 주 광원 (달빛/햇빛) */
  sun: number; sunInt: number;
  fog: number;
  /** 색 보정: 어두운 곳 색, 밝은 곳 색, 채도, 대비, 비네팅 */
  grade: { shadow: [number, number, number]; high: [number, number, number]; sat: number; contrast: number; vignette: number };
  bloom: number;
  exposure: number;
  particles: 'embers' | 'snow' | 'fireflies';
}

export const THEMES: Record<ThemeId, Theme> = {
  // 용암 던전: 검정과 주황의 강한 대비
  lava: {
    id: 'lava', name: '용암 던전',
    sky: 0x46507a, ground: 0x1e1612, hemi: 1.1,
    sun: 0x8090c0, sunInt: 0.7,
    fog: 0x07050a,
    grade: { shadow: [0.92, 0.95, 1.08], high: [1.12, 0.98, 0.84], sat: 1.05, contrast: 1.12, vignette: 0.55 },
    bloom: 1.1, exposure: 1.15,
    particles: 'embers',
  },
  // 얼음 동굴: 청색·청록
  ice: {
    id: 'ice', name: '얼음 동굴',
    sky: 0x3a5a80, ground: 0x0a1020, hemi: 0.45,
    sun: 0x9ab8ff, sunInt: 0.55,
    fog: 0x050a14,
    grade: { shadow: [0.8, 0.95, 1.2], high: [0.95, 1.05, 1.12], sat: 1.05, contrast: 1.08, vignette: 0.5 },
    bloom: 1.0, exposure: 1.2,
    particles: 'snow',
  },
  // 숲: 따뜻한 햇빛의 녹색 (가장 밝은 지역)
  forest: {
    id: 'forest', name: '숲',
    sky: 0x9ab8e0, ground: 0x3a3020, hemi: 0.75,
    sun: 0xffe2b0, sunInt: 1.9,
    fog: 0x0a1410,
    grade: { shadow: [0.9, 0.97, 1.08], high: [1.08, 1.02, 0.88], sat: 1.12, contrast: 1.06, vignette: 0.42 },
    bloom: 0.8, exposure: 1.1,
    particles: 'fireflies',
  },
};

export const THEME_IDS: ThemeId[] = ['forest', 'ice', 'lava'];
