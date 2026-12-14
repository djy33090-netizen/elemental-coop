import type { RoomTemplate } from './types';

/** 보물방: 가운데 상자 하나. 막다른 곁가지 끝에 놓인다 */
export const TREASURE_ROOMS: RoomTemplate[] = [
  { id: 'treasure_vault', type: 'treasure', size: 'small', allowBranch: false, build: (b) => b.chest(0, 0) },
];
