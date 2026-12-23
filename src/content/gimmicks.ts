// 🌿 원소에 반응하는 지형(기믹)을 데이터로 정의한다. 새 기믹 = 여기 한 줄 + (필요하면) dungeon/Gimmicks.ts의 들어갈 때 처리.
// 상태가 바뀌는 것은 방장만 정하고, 친구 화면은 {t:'gm'} 이벤트로 받은 상태로만 모습을 바꾼다.
// (src/content/props.ts는 꾸밈 소품이라 이름을 '기믹'으로 따로 둔다)
import type { Element } from '../status/Status';
import type { Sfx } from '../core/Audio';
import { characterById } from './characters';
import { pairReactions, REACTIONS, type ReactionId } from './reactions';

/** 지형에 닿는 것: 원소 또는 곰돌의 강타 */
export type Touch = Element | 'heavy';

export type GimmickKind = 'grass' | 'vine' | 'rdoor' | 'crack' | 'fruitW' | 'fruitB' | 'spring' | 'note' | 'stone';

export interface GimmickDef {
  /** 상태 이름 (이벤트에는 번호로 보낸다). 첫 번째가 처음 상태 */
  states: string[];
  /** 상태별: 어떤 원소에 닿으면 어떤 상태로 ('any' = 무엇이든) */
  on?: Record<string, Partial<Record<Touch | 'any', string>>>;
  /** 부수는 힘(breakPower)으로 바뀌는 것: 이 상태에서 힘이 쌓이면 to로 (2 이상 한 번 · 1은 CONFIG.props.crack.hits번) */
  breaks?: { from: string; to: string };
  /** 시간이 지나면 저절로 바뀌는 것: [지금 상태, 다음 상태, CONFIG.props 안의 시간 이름] */
  timers?: [string, string, string][];
  /** 이 상태에서 길을 막는가 (격자 Obj.GIMMICK) */
  solid?: string[];
  /** 이 상태에서 캐릭터·적을 반쯤 가리는가 */
  hides?: string[];
  /** 이 상태 위의 적에게: 화상 */
  burns?: string[];
  /** 상태로 바뀔 때 소리 */
  sfx?: Partial<Record<string, Sfx>>;
  /** 모습: 기본 색 · 상태별 색 */
  color: number;
  colors?: Partial<Record<string, number>>;
}

export const GIMMICKS: Record<GimmickKind, GimmickDef> = {
  // 🔥 키 큰 풀: 불에 닿으면 타고(이웃으로 번짐) → 재가 되며 숨은 것이 드러난다. 얼음·물이 끈다
  grass: {
    states: ['normal', 'burning', 'ash'],
    on: { normal: { fire: 'burning' }, burning: { ice: 'normal', water: 'normal' } },
    timers: [['burning', 'ash', 'grass.burn']],
    hides: ['normal'], burns: ['burning'],
    sfx: { burning: 'ignite', ash: 'crumble' },
    color: 0x4a9a3a, colors: { burning: 0xff8a30, ash: 0x2a2626 },
  },
  // 🌱 덩굴 다리: 물에 닿으면 자라 강을 잇고, 불에 타면 끊어진 뒤 다시 싹이 난다
  vine: {
    states: ['sprout', 'growing', 'bridge', 'burning', 'broken'],
    on: { sprout: { water: 'growing' }, bridge: { fire: 'burning' } },
    timers: [['growing', 'bridge', 'vine.grow'], ['burning', 'broken', 'vine.burn'], ['broken', 'sprout', 'vine.regrow']],
    sfx: { growing: 'magic', bridge: 'learn', burning: 'ignite', broken: 'timber' },
    color: 0x5ab84a, colors: { burning: 0xff7a30, broken: 0x3a2a1a },
  },
  // 🚪 반응 문: 정해진 반응이 가까이서 나면(또는 두 원소가 3초 안에 함께 닿으면) 열린다
  rdoor: {
    states: ['closed', 'litA', 'litB', 'open'],
    timers: [['litA', 'closed', 'rdoor.litTime'], ['litB', 'closed', 'rdoor.litTime']],
    solid: ['closed', 'litA', 'litB'],
    sfx: { open: 'solve' },
    color: 0x5a5a6a,
  },
  // 🧱 금 간 벽: 부수는 힘으로 부서진다 (뒤에 비밀 방)
  crack: {
    states: ['wall', 'broken'],
    breaks: { from: 'wall', to: 'broken' },
    solid: ['wall'],
    sfx: { broken: 'crumble' },
    color: 0x6a6670,
  },
  // 💧 물방울 열매: 때리면 터져 물에 닿은 것으로 친다 (물 캐릭터가 없을 때 덩굴 싹 옆)
  fruitW: {
    states: ['ready', 'used'],
    on: { ready: { any: 'used' } },
    timers: [['used', 'ready', 'fruit.regrow']],
    sfx: { used: 'splash' },
    color: 0x60c0ff,
  },
  // 💣 폭탄 열매: 때리면 터져 부수는 힘 2 (강한 공격이 없을 때 금 간 벽 옆)
  fruitB: {
    states: ['ready', 'used'],
    on: { ready: { any: 'used' } },
    timers: [['used', 'ready', 'fruit.regrow']],
    sfx: { used: 'boom' },
    color: 0xe05a3a,
  },
  // ⛲ 회복 샘 (비밀 방): 처음 밟은 순간 모두 회복
  spring: { states: ['ready', 'used'], sfx: { used: 'heal' }, color: 0x70d0ff },
  // 📜 주민 일기 (비밀 방): 밟으면 짧은 이야기 조각
  note: { states: ['ready', 'read'], sfx: { read: 'search' }, color: 0xe8d8a8 },
  // 🪨 지름길 돌: hidden(이번엔 없음) · off(만지면 켜짐) · on(켜짐: 시작 지점에서 만지면 보스방 앞으로)
  stone: { states: ['hidden', 'off', 'on'], sfx: { on: 'portal' }, color: 0x8a8aa8, colors: { on: 0x80f0ff } },
};

export const stateIndex = (k: GimmickKind, s: string) => GIMMICKS[k].states.indexOf(s);

/** 원소 아이콘 색 (반응 문에 새긴 두 원소) */
export const TOUCH_COLOR: Record<Touch, number> = {
  fire: 0xff6a20, ice: 0x8ae0ff, lightning: 0xfff060, earth: 0xc08a50, wind: 0x80ffc0, water: 0x40a0ff, none: 0xffffff, heavy: 0xd0d0e0,
};

// ── 반응 문의 반응 고르기: 지금 짝이 만들 수 있는 반응만 ──

/** 짝 각자가 지형에 닿게 하는 것: 원소 · 곰돌은 강타 · 원소 없는 캐릭터(콕콕·까불)는 짝의 원소를 빌린다 */
export function partyHitters(team: string[]): Touch[] {
  const el = team.map((id) => characterById(id)?.element ?? 'none');
  return team.map((id, i): Touch => {
    if (el[i] !== 'none') return el[i];
    if (id === 'warrior') return 'heavy';
    return el[1 - i] ?? 'none';
  });
}

/** 이 짝이 문 앞에서 만들 수 있는 반응 하나 (두 원소가 서로 다르게 닿아 생기는 '원소' 반응) · 없으면 null */
export function doorReaction(team: string[]): { id: ReactionId; icons: [Touch, Touch] } | null {
  const [a, b] = partyHitters(team);
  if (!a || !b || a === 'none' || b === 'none') return null;
  const id = pairReactions(a, b).find((r) => REACTIONS[r].kind === 'element' || REACTIONS[r].kind === 'detonate');
  return id ? { id, icons: [a, b] } : null;
}
