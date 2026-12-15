import type { CharacterId } from './characters';
import type { Player } from '../players/Player';

// 💞 단짝(관계 3단계)이 되면 그 둘이 함께 출발할 때만 켜지는 짝 전용 패시브. 15쌍.
export interface PairBond { name: string; desc: string; apply: (p: Player) => void }

const dmg = (n: number) => (p: Player) => { p.mods.damage *= n; };
const hp = (n: number) => (p: Player) => { p.maxHp = Math.round(p.maxHp * n); p.hp = p.maxHp; };
const regen = (n: number) => (p: Player) => { p.mods.regen += n; };
const ult = (n: number) => (p: Player) => { p.mods.ultCharge *= n; };
const atk = (n: number) => (p: Player) => { p.mods.attackSpeed *= n; };
const speed = (n: number) => (p: Player) => { p.mods.speed *= n; };
const area = (n: number) => (p: Player) => { p.mods.areaMul *= n; };

export const PAIR_BONDS: Record<string, PairBond> = {
  'fire+ice': { name: '증기 약속', desc: '둘 다 피해 +8%', apply: dmg(1.08) },
  'fire+warrior': { name: '불꽃 방패', desc: '둘 다 최대 체력 +10%', apply: hp(1.1) },
  'fire+nova': { name: '번개 불씨', desc: '둘 다 공격 속도 +8%', apply: atk(1.08) },
  'fire+terra': { name: '화산 동맹', desc: '둘 다 범위 +10%', apply: area(1.1) },
  'fire+wind': { name: '불바람', desc: '둘 다 이동 속도 +7%', apply: speed(1.07) },
  'ice+warrior': { name: '얼음 성벽', desc: '둘 다 최대 체력 +10%', apply: hp(1.1) },
  'ice+nova': { name: '서리 번개', desc: '둘 다 합심기 충전 +12%', apply: ult(1.12) },
  'ice+terra': { name: '빙하 바위', desc: '둘 다 초당 체력 0.4 회복', apply: regen(0.4) },
  'ice+wind': { name: '눈보라 춤', desc: '둘 다 범위 +10%', apply: area(1.1) },
  'nova+warrior': { name: '벼락 망치', desc: '둘 다 피해 +8%', apply: dmg(1.08) },
  'terra+warrior': { name: '바위 어깨', desc: '둘 다 초당 체력 0.5 회복', apply: regen(0.5) },
  'warrior+wind': { name: '바람 갑옷', desc: '둘 다 이동 속도 +7%', apply: speed(1.07) },
  'nova+terra': { name: '번개 바위', desc: '둘 다 합심기 충전 +12%', apply: ult(1.12) },
  'nova+wind': { name: '폭풍 친구', desc: '둘 다 공격 속도 +8%', apply: atk(1.08) },
  'terra+wind': { name: '모래 바람', desc: '둘 다 피해 +8%', apply: dmg(1.08) },
};
export const pairKey = (a: CharacterId, b: CharacterId) => [a, b].sort().join('+');
export const pairBond = (a: CharacterId, b: CharacterId) => PAIR_BONDS[pairKey(a, b)];
/** 관계 단계별 보상 설명 */
export const REL_REWARDS = ['', '🤝 믿음 — 서로 일으키기가 빨라진다', '🙌 호흡 — 하이파이브 힘이 더 오래 간다', '💞 단짝 — 짝 전용 패시브가 켜진다'];
