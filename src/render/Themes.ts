import { Color } from 'three';

// 지역(테마)별 분위기: 조명, 안개, 색 보정, 떠다니는 입자, 블록 재질.
// 방마다 테마가 있고, 카메라 초점이 있는 방의 테마로 천천히 바뀐다.

export type ThemeId = 'lava' | 'ice' | 'forest' | 'storm' | 'desert' | 'crystal' | 'dark' | 'school';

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
  particles: 'embers' | 'snow' | 'fireflies' | 'rain' | 'dust' | 'sparkle' | 'spores';
}

export const THEMES: Record<ThemeId, Theme> = {
  // 용암 던전: 검정과 주황의 강한 대비
  lava: {
    id: 'lava', name: '용암 던전',
    sky: 0x443c58, ground: 0x1e1410, hemi: 1.0,
    sun: 0x8090c0, sunInt: 0.7,
    fog: 0x07050a,
    grade: { shadow: [0.96, 0.92, 0.98], high: [1.14, 0.97, 0.82], sat: 1.08, contrast: 1.12, vignette: 0.55 },
    bloom: 1.1, exposure: 1.15,
    particles: 'embers',
  },
  // 얼음 동굴: 청색·청록
  ice: {
    id: 'ice', name: '얼음 동굴',
    sky: 0x3a5480, ground: 0x0c1220, hemi: 0.55,
    sun: 0x9ab8ff, sunInt: 0.45,
    fog: 0x050a14,
    grade: { shadow: [0.8, 0.95, 1.2], high: [0.95, 1.05, 1.12], sat: 1.05, contrast: 1.08, vignette: 0.5 },
    bloom: 1.0, exposure: 1.2,
    particles: 'snow',
  },
  // 숲: 따뜻한 햇빛의 녹색 (가장 밝은 지역)
  forest: {
    id: 'forest', name: '숲',
    sky: 0x8aa8d0, ground: 0x2a2418, hemi: 0.5,
    sun: 0xffd8a0, sunInt: 1.45,
    fog: 0x0a1410,
    grade: { shadow: [0.9, 0.97, 1.08], high: [1.08, 1.0, 0.84], sat: 0.95, contrast: 1.06, vignette: 0.42 },
    bloom: 0.8, exposure: 1.1,
    particles: 'fireflies',
  },
  // 폭풍 탑: 보라·남색, 차가운 번갯빛
  storm: {
    id: 'storm', name: '폭풍 탑',
    sky: 0x5a5890, ground: 0x14121e, hemi: 0.7,
    sun: 0xb8b0ff, sunInt: 0.65,
    fog: 0x08081a,
    grade: { shadow: [0.9, 0.9, 1.2], high: [1.02, 1.0, 1.12], sat: 1.0, contrast: 1.1, vignette: 0.5 },
    bloom: 1.1, exposure: 1.2,
    particles: 'rain',
  },
  // 모래 유적: 따뜻하고 가장 밝은 지역
  desert: {
    id: 'desert', name: '모래 유적',
    sky: 0xc8b89a, ground: 0x3a2a18, hemi: 0.55,
    sun: 0xffd090, sunInt: 1.6,
    fog: 0x1a120a,
    grade: { shadow: [1.0, 0.94, 0.9], high: [1.1, 1.0, 0.82], sat: 1.02, contrast: 1.06, vignette: 0.4 },
    bloom: 0.75, exposure: 1.1,
    particles: 'dust',
  },
  // 수정 동굴: 어두운 보랏빛 속 분홍·청록 수정 빛
  crystal: {
    id: 'crystal', name: '수정 동굴',
    sky: 0x8a6ab0, ground: 0x1a1024, hemi: 0.85,
    sun: 0xd8b0ff, sunInt: 0.75,
    fog: 0x0a0612,
    grade: { shadow: [1.05, 0.88, 1.2], high: [1.05, 1.0, 1.1], sat: 1.12, contrast: 1.1, vignette: 0.5 },
    bloom: 1.3, exposure: 1.2,
    particles: 'sparkle',
  },
  // 어둠의 숲: 아주 어둡다 (화로를 켜면 밝아진다)
  dark: {
    id: 'dark', name: '어둠의 숲',
    sky: 0x2a3450, ground: 0x080a0c, hemi: 0.35,
    sun: 0x6a80c0, sunInt: 0.3,
    fog: 0x030507,
    grade: { shadow: [0.85, 0.95, 1.15], high: [0.98, 1.0, 1.05], sat: 0.85, contrast: 1.12, vignette: 0.7 },
    bloom: 1.2, exposure: 1.05,
    particles: 'spores',
  },
  // 무너진 원소 학교: 해 질 녘 붉은 하늘, 갈라진 교정에 떠다니는 재
  school: {
    id: 'school', name: '무너진 원소 학교',
    sky: 0x9a6a80, ground: 0x1c1418, hemi: 0.6,
    sun: 0xff9a70, sunInt: 0.9,
    fog: 0x120810,
    grade: { shadow: [0.95, 0.88, 1.05], high: [1.12, 0.96, 0.9], sat: 0.92, contrast: 1.1, vignette: 0.55 },
    bloom: 0.9, exposure: 1.12,
    particles: 'dust',
  },
};

export const THEME_IDS: ThemeId[] = ['forest', 'ice', 'lava', 'storm', 'desert', 'crystal', 'dark', 'school'];

/** 현재 분위기 값. 카메라 초점의 테마 쪽으로 천천히 섞인다 (방을 넘어갈 때 부드럽게) */
export class ThemeBlend {
  sky = new Color(); ground = new Color(); hemi = 0;
  sun = new Color(); sunInt = 0;
  fog = new Color();
  shadow = new Color(); high = new Color(); sat = 1; contrast = 1; vignette = 0;
  bloom = 1; exposure = 1;
  private tmp = new Color();
  constructor(t: Theme) { this.step(t, 1); }

  /** k=1이면 즉시, 0..1이면 그만큼 다가간다 */
  step(t: Theme, k: number) {
    const c = (dst: Color, hex: number) => dst.lerp(this.tmp.setHex(hex), k);
    const v = (dst: Color, rgb: [number, number, number]) => dst.lerp(this.tmp.setRGB(rgb[0], rgb[1], rgb[2]), k);
    const n = (a: number, b: number) => a + (b - a) * k;
    c(this.sky, t.sky); c(this.ground, t.ground); this.hemi = n(this.hemi, t.hemi);
    c(this.sun, t.sun); this.sunInt = n(this.sunInt, t.sunInt);
    c(this.fog, t.fog);
    v(this.shadow, t.grade.shadow); v(this.high, t.grade.high);
    this.sat = n(this.sat, t.grade.sat); this.contrast = n(this.contrast, t.grade.contrast); this.vignette = n(this.vignette, t.grade.vignette);
    this.bloom = n(this.bloom, t.bloom); this.exposure = n(this.exposure, t.exposure);
  }
}
