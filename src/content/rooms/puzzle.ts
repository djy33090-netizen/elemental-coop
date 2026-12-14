import type { RoomTemplate } from './types';

/**
 * 퍼즐방: 출구 장치(얼음 장벽·액체·횃불·압력판)는 생성기가 출구 방향에 맞춰 놓는다.
 * 장치가 출구 가운데 기준이라 문은 벽 가운데에만, 곁가지는 붙이지 않는다 (장치를 건너뛰지 못하게).
 */
export const PUZZLE_ROOMS: RoomTemplate[] = [
  { id: 'puzzle_gate', type: 'puzzle', size: 'small', fixed: [15, 15], centerDoors: true, allowBranch: false },
];
