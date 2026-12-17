// 길 데이터 파일들이 같이 쓰는 작은 도구
import type { Player } from '../../players/Player';
import type { TreeFlag } from '../skilltree';
import type { Side } from './index';

export const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
export const pick = (p: Player, lv: number): Side | null => (p.tree.has(`L${lv}a` as TreeFlag) ? 'a' : p.tree.has(`L${lv}b` as TreeFlag) ? 'b' : null);
export const has = (p: Player, f: string) => p.tree.has(f as TreeFlag);
/** 짝의 원소에 따른 말: [짝이 거는 상태, 터지는 반응] */
export const MATE_WORD: Record<string, [string, string]> = {
  fire: ['화상', '반응'], ice: ['냉기', '반응'], lightning: ['감전', '반응'], earth: ['압박', '반응'], wind: ['휩쓸림', '반응'], water: ['젖음', '반응'], none: ['강타', '분쇄'],
};
export const mateWord = (mate?: Player): [string, string, string] => {
  const [st, re] = MATE_WORD[mate?.element ?? 'none'] ?? MATE_WORD.none;
  return [mate?.displayName ?? '짝', st, re];
};
