// 👾 마물 도감 데이터. 모든 일반 적은 '마물이 된 주민'이다 — 쓰러뜨리면 원래 모습으로 돌아간다.
import type { RegionId } from './regions';

export type FoeGroup = '주민' | '반응' | '행동' | '희귀' | '지역';

export interface FoeInfo { name: string; icon: string; group: FoeGroup; desc: string; region?: RegionId }

/** 지역 전용 마물: 행동 4가지 × 지역별 색 */
export type NativeAct = 'burrow' | 'mirror' | 'stalker' | 'rod';
export interface NativeDef { act: NativeAct; region: RegionId; body: number; dark: number; glow: number; element: 'fire' | 'ice' | 'lightning' | 'earth' | 'wind' | 'none' }
export const NATIVES = {
  mole: { act: 'burrow', region: 'rabbit', body: 0x6a5040, dark: 0x2a2018, glow: 0x9aff70, element: 'earth' },
  icemirror: { act: 'mirror', region: 'icehouse', body: 0xb8e8ff, dark: 0x3a5a7a, glow: 0x9ae8ff, element: 'ice' },
  cinder: { act: 'burrow', region: 'forge', body: 0x4a2a20, dark: 0x1a0a08, glow: 0xff7020, element: 'fire' },
  tidemirror: { act: 'mirror', region: 'temple', body: 0x70c0c0, dark: 0x205050, glow: 0x80fff0, element: 'none' },
  rod: { act: 'rod', region: 'crane', body: 0x8a8aa0, dark: 0x30304a, glow: 0xfff070, element: 'lightning' },
  lurker: { act: 'burrow', region: 'oasis', body: 0xc8a060, dark: 0x5a4020, glow: 0xffe080, element: 'earth' },
  mirror: { act: 'mirror', region: 'crystal', body: 0xd8a0ff, dark: 0x4a2a6a, glow: 0xf0c0ff, element: 'none' },
  stalker: { act: 'stalker', region: 'crow', body: 0x2a2a3a, dark: 0x0a0a14, glow: 0xa070ff, element: 'none' },
  chalk: { act: 'stalker', region: 'school', body: 0xe8e8e0, dark: 0x303040, glow: 0xff9060, element: 'none' },
  voidrod: { act: 'rod', region: 'gate', body: 0x3a2050, dark: 0x100818, glow: 0xd060ff, element: 'lightning' },
} as const satisfies Record<string, NativeDef>;
export type NativeKind = keyof typeof NATIVES;
export const NATIVE_KINDS = Object.keys(NATIVES) as NativeKind[];

export const FOES: Record<string, FoeInfo> = {
  slime: { name: '물렁 마물', icon: '🟢', group: '주민', desc: '검은 물이 든 이웃. 통통 튀어 와 몸통 박치기 — 발밑이 붉게 깜빡이면 피하자' },
  archer: { name: '뼈활 마물', icon: '🏹', group: '주민', desc: '활 쏘던 사냥꾼. 높은 곳을 찾아가 빨간 조준선을 보인 뒤 쏜다' },
  spirit: { name: '불씨 마물', icon: '🔥', group: '주민', desc: '화롯불을 지키던 이. 불에 면역 — 얼음·물로 식혀 주자' },
  golem: { name: '서리돌 마물', icon: '🧊', group: '주민', desc: '얼음 창고지기. 얼음에 면역, 느리지만 주변을 내려찍는다' },
  bomber: { name: '폭죽 딱정 마물', icon: '💣', group: '주민', desc: '축제 불꽃놀이 담당. 심지를 태우고 터진다 — 무리 속에서 먼저 잡으면 적이 다친다' },
  shaman: { name: '주술 마물', icon: '🪄', group: '주민', desc: '마을 약사. 동료에게 보호막을 씌운다 — 먼저 노리자' },
  warded: { name: '원소 보호막병', icon: '🛡️', group: '반응', desc: '보통 공격은 막힌다. 둘이 원소 반응을 일으키거나, 1초 안에 번갈아 때리면(협공) 보호막이 깨진다' },
  twin: { name: '쌍둥이 망령', icon: '👻', group: '반응', desc: '둘이 한 쌍. 하나만 쓰러뜨리면 3초 뒤 되살아난다 — 둘을 동시에!' },
  linker: { name: '연결 수호병', icon: '🔗', group: '반응', desc: '둘 사이에 광선이 이어져 거의 다치지 않는다. 얼리거나 감전시키면 광선이 끊긴다' },
  boar: { name: '돌격 멧돼지', icon: '🐗', group: '행동', desc: '땅을 긁으며 예고한 뒤 곧장 돌진. 벽에 박으면 한동안 기절한다' },
  summoner: { name: '소환 마물', icon: '📯', group: '행동', desc: '멀리서 물렁 마물을 계속 불러낸다. 먼저 쓰러뜨리자' },
  shielder: { name: '방패 마물', icon: '🪵', group: '행동', desc: '정면 공격은 모두 막는다. 한 명이 끌고 한 명이 뒤를 치자' },
  bat: { name: '흡혈 박쥐 떼', icon: '🦇', group: '행동', desc: '떼로 몰려와 물고 체력을 빨아 간다. 넓게 퍼지는 공격이 좋다' },
  mimic: { name: '미믹 상자', icon: '🎁', group: '희귀', desc: '보물 상자인 척 기다리다 가까이 오면 입을 벌리고 덤빈다. 물기 직전 입을 크게 벌린다 — 쓰러뜨리면 보물이 더 많다' },
  raccoon: { name: '짐을 멘 너구리 상인', icon: '🦝', group: '희귀', desc: '마물이 된 떠돌이 상인. 도망치다 사라진다 — 잡으면 큰 보상!' },
  mole: { name: '굴 두더지 마물', icon: '🕳️', group: '지역', region: 'rabbit', desc: '땅속으로 숨었다가 발밑에서 튀어나온다. 흙이 들썩이면 피하자' },
  icemirror: { name: '얼음 거울 마물', icon: '🪞', group: '지역', region: 'icehouse', desc: '맞은 원소를 그대로 되쏜다. 거울이 빛날 때는 잠깐 쉬자' },
  cinder: { name: '쇳물 잠복꾼', icon: '🌋', group: '지역', region: 'forge', desc: '쇳물 속에 숨었다가 불기둥과 함께 솟는다' },
  tidemirror: { name: '물거울 마물', icon: '🌊', group: '지역', region: 'temple', desc: '신전의 물거울. 원소를 되쏘는 동안은 공격을 멈추자' },
  rod: { name: '피뢰침 정령', icon: '⚡', group: '지역', region: 'crane', desc: '번개를 불러 떨어뜨린다. 번개를 맞으면 회복 — 다른 원소로!' },
  lurker: { name: '모래 잠복꾼', icon: '🏜️', group: '지역', region: 'oasis', desc: '모래 밑을 헤엄쳐 다가와 물어뜯는다' },
  mirror: { name: '수정 거울', icon: '💎', group: '지역', region: 'crystal', desc: '깨진 거울 조각. 원소를 되쏜다 — 강타나 뒤쪽 공격이 좋다' },
  stalker: { name: '그림자 추적자', icon: '🌑', group: '지역', region: 'crow', desc: '어둠 속에서 거의 보이지 않다가 가까이서 덮친다. 불빛에 드러난다' },
  chalk: { name: '분필 그림자', icon: '✏️', group: '지역', region: 'school', desc: '칠판에서 빠져나온 낙서. 숨어 다가와 덮친다' },
  voidrod: { name: '공허 피뢰침', icon: '🟣', group: '지역', region: 'gate', desc: '문 앞의 피뢰침. 보랏빛 번개를 연달아 떨어뜨린다' },
};
export const FOE_IDS = Object.keys(FOES);

/** 👑 보스 도감에 남는 이름 (쌍둥이 수호자는 몸이 둘이라 'guardian') */
export function bossSeenKey(kind: string) { return 'boss:' + (kind === 'guardian' ? 'twins' : kind); }
