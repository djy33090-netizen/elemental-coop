// ✨ 이펙트 레시피: 원소마다 다른 입자 모양을 데이터로 정의한다.
// w.particles.fx('fire_big', x, y, z, 크기) 처럼 쓴다. 새 이펙트는 여기에 한 줄 추가.
//
// 한 레시피 = 여러 겹(layer). 겹마다:
//  n: 입자 수 (크기 배율에 따라 늘어남), c / c2: 처음 색 → 끝 색, sp: 퍼지는 속도, up: 위로 튀는 힘
//  sz: 크기, life: 수명(초), g: 중력 (음수면 위로 떠오름), drag: 공기 저항, st: 속도 방향으로 늘어나는 정도(줄무늬)
//  shape: 'burst' 사방 · 'ring' 바닥 고리 · 'swirl' 회오리(옆으로 돎) · 'rise' 아래에서 솟음 · 'fall' 위에서 떨어짐
//  grow: 끝으로 갈수록 커짐(연기) · r: 퍼져 나오는 반지름(크기 배율과 곱함)

export type FxShape = 'burst' | 'ring' | 'swirl' | 'rise' | 'fall';
export interface FxLayer {
  n: number; c: number; c2?: number; sp: number; up?: number; sz: number; life: number;
  g?: number; drag?: number; st?: number; shape?: FxShape; grow?: boolean; r?: number;
}

export const FX = {
  // 🔥 불: 위로 떠오르는 불씨 + 노랑→빨강→그을음 + 빠른 불티
  fire_hit: [
    { n: 4, c: 0xffd060, c2: 0xc02010, sp: 2, up: 2, sz: 0.11, life: 0.45, g: -4, drag: 2 },
    { n: 2, c: 0xffffff, c2: 0xffa040, sp: 6, up: 1, sz: 0.05, life: 0.18, st: 3 },
  ],
  fire_big: [
    { n: 18, c: 0xffe070, c2: 0xd02010, sp: 4, up: 3, sz: 0.2, life: 0.6, g: -3, drag: 2.5 },
    { n: 8, c: 0x8a5040, c2: 0x201818, sp: 1.6, up: 2, sz: 0.24, life: 0.9, g: -2.5, drag: 1.5, grow: true },
    { n: 10, c: 0xffffff, c2: 0xffa040, sp: 9, up: 3, sz: 0.06, life: 0.3, g: 10, st: 3 },
    { n: 22, c: 0xffa040, c2: 0xff4010, sp: 1, sz: 0.16, life: 0.35, shape: 'ring', r: 1 },
  ],
  fire_trail: [{ n: 1, c: 0xffc050, c2: 0xc02010, sp: 0.4, up: 0.6, sz: 0.12, life: 0.35, g: -3, drag: 3 }],
  // ❄️ 얼음: 반짝이는 얼음 조각(길쭉) + 하얀 서리 안개
  ice_hit: [
    { n: 3, c: 0xffffff, c2: 0x8ad8ff, sp: 4, up: 3, sz: 0.08, life: 0.4, g: 16, st: 1.6 },
    { n: 2, c: 0xe8f8ff, c2: 0xa0d0f0, sp: 1, up: 0.5, sz: 0.12, life: 0.5, drag: 4, grow: true },
  ],
  ice_big: [
    { n: 16, c: 0xffffff, c2: 0x6ac0ff, sp: 6, up: 4, sz: 0.13, life: 0.7, g: 18, st: 2 },
    { n: 10, c: 0xf0faff, c2: 0x9ac8e8, sp: 1.8, up: 0.8, sz: 0.22, life: 0.9, drag: 3, grow: true },
    { n: 26, c: 0xd8f8ff, c2: 0x6ac0ff, sp: 1, sz: 0.14, life: 0.4, shape: 'ring', r: 1 },
  ],
  ice_trail: [{ n: 1, c: 0xf0faff, c2: 0x8ad8ff, sp: 0.3, up: 0.2, sz: 0.09, life: 0.4, drag: 4, grow: true }],
  // ⚡ 번개: 아주 빠르고 짧은 줄무늬 불꽃 + 보라 잔광
  lightning_hit: [
    { n: 4, c: 0xffffff, c2: 0xffe860, sp: 10, up: 2, sz: 0.05, life: 0.16, st: 5 },
    { n: 1, c: 0xc0a0ff, c2: 0x6040c0, sp: 1, sz: 0.12, life: 0.2 },
  ],
  lightning_big: [
    { n: 18, c: 0xffffff, c2: 0xffd040, sp: 14, up: 3, sz: 0.06, life: 0.25, st: 5 },
    { n: 8, c: 0xd8c0ff, c2: 0x5030a0, sp: 2, up: 1, sz: 0.16, life: 0.35, drag: 3 },
    { n: 24, c: 0xfff080, c2: 0xffffff, sp: 1, sz: 0.1, life: 0.28, shape: 'ring', r: 1 },
  ],
  lightning_trail: [{ n: 1, c: 0xffffff, c2: 0xffe860, sp: 3, sz: 0.04, life: 0.12, st: 4 }],
  // 🪨 땅: 무겁게 떨어지는 돌덩이 + 낮게 깔리는 흙먼지
  earth_hit: [
    { n: 3, c: 0xb08850, c2: 0x5a4030, sp: 3, up: 4, sz: 0.13, life: 0.5, g: 24 },
    { n: 2, c: 0xa09070, c2: 0x605848, sp: 1.2, up: 0.4, sz: 0.16, life: 0.6, drag: 3, grow: true },
  ],
  earth_big: [
    { n: 16, c: 0xc09060, c2: 0x5a4030, sp: 5, up: 7, sz: 0.22, life: 0.8, g: 26 },
    { n: 10, c: 0xb0a080, c2: 0x605848, sp: 2.6, up: 0.6, sz: 0.2, life: 0.9, drag: 2.5, grow: true },
    { n: 26, c: 0xc09060, c2: 0x806040, sp: 1, sz: 0.18, life: 0.4, shape: 'ring', r: 1 },
  ],
  earth_trail: [{ n: 1, c: 0xa08060, c2: 0x605040, sp: 0.4, up: 0.5, sz: 0.1, life: 0.35, g: 8 }],
  // 🍃 바람: 옆으로 휘도는 줄무늬 + 연두 잎사귀
  wind_hit: [
    { n: 4, c: 0xffffff, c2: 0x9ef0c0, sp: 4, up: 0.5, sz: 0.06, life: 0.3, drag: 2, st: 2.5, shape: 'swirl', r: 0.4 },
  ],
  wind_big: [
    { n: 22, c: 0xffffff, c2: 0x9ef0c0, sp: 7, up: 1, sz: 0.07, life: 0.55, drag: 1.5, st: 3, shape: 'swirl', r: 0.6 },
    { n: 8, c: 0x8ae070, c2: 0x4a9040, sp: 3, up: 2.5, sz: 0.12, life: 0.9, g: 3, drag: 1.5, shape: 'swirl', r: 0.6 },
    { n: 22, c: 0xd8ffe8, c2: 0x9ef0c0, sp: 1, sz: 0.1, life: 0.35, shape: 'ring', r: 1 },
  ],
  wind_trail: [{ n: 1, c: 0xffffff, c2: 0x9ef0c0, sp: 1, sz: 0.05, life: 0.25, drag: 2, st: 3 }],
  // 💧 물: 튀는 물방울(떨어짐) + 파란 물보라 고리
  water_hit: [
    { n: 5, c: 0xd8f0ff, c2: 0x3a8ae0, sp: 3, up: 3, sz: 0.08, life: 0.4, g: 12, drag: 1 },
  ],
  water_big: [
    { n: 20, c: 0xe8f8ff, c2: 0x2a7ad8, sp: 5, up: 5, sz: 0.12, life: 0.7, g: 14, drag: 1 },
    { n: 10, c: 0xa8d8ff, c2: 0x4a90e0, sp: 1.4, up: 0.6, sz: 0.22, life: 0.6, drag: 2, grow: true },
    { n: 24, c: 0x7ac0ff, c2: 0xd8f0ff, sp: 1, sz: 0.14, life: 0.4, shape: 'ring', r: 1 },
  ],
  water_trail: [{ n: 1, c: 0xd8f0ff, c2: 0x3a8ae0, sp: 0.4, up: 0.3, sz: 0.08, life: 0.35, g: 6 }],
  // 원소 없음(칼·방패): 하얀 불똥
  none_hit: [{ n: 3, c: 0xffffff, c2: 0xffd080, sp: 6, up: 2, sz: 0.06, life: 0.18, g: 10, st: 3 }],
  none_big: [
    { n: 12, c: 0xffffff, c2: 0xffc060, sp: 9, up: 3, sz: 0.07, life: 0.3, g: 12, st: 3 },
    { n: 8, c: 0xc8b8a0, c2: 0x605850, sp: 1.6, up: 0.5, sz: 0.2, life: 0.7, drag: 3, grow: true },
    { n: 22, c: 0xffe0a0, c2: 0xffffff, sp: 1, sz: 0.14, life: 0.3, shape: 'ring', r: 1 },
  ],
  none_trail: [{ n: 1, c: 0xdddddd, sp: 0.3, sz: 0.07, life: 0.25 }],

  // ── 스킬 전용 ──
  /** 블리자드: 위에서 눈송이가 휘날리며 떨어진다 */
  snowfall: [{ n: 26, c: 0xffffff, c2: 0xbfe8ff, sp: 1.5, sz: 0.09, life: 1.4, g: 1.5, drag: 0.5, shape: 'fall', r: 1 }],
  /** 폭풍의 눈·회오리: 크게 도는 바람 */
  vortex: [
    { n: 30, c: 0xffffff, c2: 0x9ef0c0, sp: 9, up: 2, sz: 0.07, life: 0.9, drag: 0.6, st: 3, shape: 'swirl', r: 1 },
    { n: 10, c: 0x8ae070, c2: 0x3a8040, sp: 6, up: 4, sz: 0.12, life: 1.1, g: 2, drag: 0.8, shape: 'swirl', r: 0.8 },
  ],
  /** 불사조: 금빛 깃털이 솟구친다 */
  phoenix: [
    { n: 30, c: 0xfff0a0, c2: 0xff5010, sp: 3, up: 6, sz: 0.14, life: 1.0, g: -2, drag: 1.5, st: 1.2, shape: 'rise', r: 0.8 },
    { n: 14, c: 0xffffff, c2: 0xffb040, sp: 7, up: 2, sz: 0.06, life: 0.4, st: 4 },
  ],
  /** 땅에서 솟는 기둥·요새: 흙이 위로 뿜어진다 */
  upheave: [
    { n: 20, c: 0xc09060, c2: 0x5a4030, sp: 2, up: 9, sz: 0.2, life: 0.9, g: 26, shape: 'rise', r: 1 },
    { n: 10, c: 0xb0a080, c2: 0x605848, sp: 2, up: 0.5, sz: 0.2, life: 0.9, drag: 2.5, grow: true, shape: 'ring', r: 1 },
  ],
  /** 방패·보호막: 위로 오르는 빛 조각 */
  guard: [{ n: 16, c: 0xffffff, c2: 0xffd070, sp: 1, up: 3, sz: 0.09, life: 0.8, g: -2, drag: 2, st: 1.5, shape: 'rise', r: 0.9 }],
  /** 회복: 초록 빛이 둥실 */
  heal: [{ n: 12, c: 0xc8ffd0, c2: 0x40e080, sp: 0.6, up: 2, sz: 0.1, life: 1.0, g: -1.5, drag: 2, shape: 'rise', r: 0.6 }],
  /** 순간이동(점멸): 전기 잔상 */
  blink: [
    { n: 16, c: 0xffffff, c2: 0xffe860, sp: 6, up: 1, sz: 0.05, life: 0.2, st: 5 },
    { n: 10, c: 0xe0d0ff, c2: 0x6040c0, sp: 0.8, up: 1.5, sz: 0.14, life: 0.5, drag: 3, shape: 'rise', r: 0.5 },
  ],
  /** 포효·외침: 바닥을 훑는 충격파 두 겹 */
  shout: [
    { n: 32, c: 0xffe0a0, c2: 0xffffff, sp: 1.2, sz: 0.16, life: 0.4, shape: 'ring', r: 1 },
    { n: 12, c: 0xc8b8a0, c2: 0x807060, sp: 3, up: 0.4, sz: 0.16, life: 0.6, drag: 3, grow: true, shape: 'ring', r: 0.6 },
  ],
} satisfies Record<string, FxLayer[]>;

export type FxKind = keyof typeof FX;
export const FX_KINDS = Object.keys(FX) as FxKind[];
