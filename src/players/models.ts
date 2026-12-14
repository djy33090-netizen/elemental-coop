import * as THREE from 'three';
import { part, pivotPart, type Box } from '../core/Voxel';
import type { Player } from './Player';

export interface MageLook {
  robe: number; robeDark: number; trim: number; hat: number; hatBand: number;
  skin: number; hair: number; orb: number; beard?: number; staff: number;
}

/** 복셀 마법사: 로브, 뾰족 모자, 빛나는 구슬이 달린 지팡이 */
export function buildMage(p: Player, c: MageLook) {
  const mat = p.mat;
  const b = p.body;
  // 다리 (로브 아래로 살짝)
  p.legL = pivotPart(-0.11, 0.3, 0, [[0, -0.15, 0, 0.14, 0.3, 0.16, 0x2a2430]], mat);
  p.legR = pivotPart(0.11, 0.3, 0, [[0, -0.15, 0, 0.14, 0.3, 0.16, 0x2a2430]], mat);
  b.add(p.legL, p.legR);
  const robe: Box[] = [
    [0, 0.5, 0, 0.56, 0.42, 0.46, c.robeDark], // 치맛단
    [0, 0.32, 0, 0.6, 0.08, 0.5, c.trim],
    [0, 0.86, 0, 0.46, 0.34, 0.34, c.robe], // 상체
    [0, 0.72, 0, 0.48, 0.07, 0.36, c.trim], // 허리띠
    [0, 0.72, 0.18, 0.1, 0.1, 0.04, 0xf2c14e], // 버클
    [0, 0.86, 0.175, 0.06, 0.3, 0.02, c.trim], // 앞섶
  ];
  // 머리 + 얼굴
  const head: Box[] = [
    [0, 1.2, 0, 0.36, 0.34, 0.34, c.skin],
    [-0.08, 1.22, 0.175, 0.06, 0.06, 0.02, 0x1a1a22],
    [0.08, 1.22, 0.175, 0.06, 0.06, 0.02, 0x1a1a22],
    [0, 1.33, -0.05, 0.38, 0.1, 0.3, c.hair],
    [0, 1.2, -0.17, 0.38, 0.3, 0.04, c.hair],
  ];
  if (c.beard) head.push([0, 1.08, 0.16, 0.3, 0.16, 0.06, c.beard], [0, 0.98, 0.17, 0.2, 0.1, 0.05, c.beard]);
  // 뾰족 모자 (살짝 뒤로 꺾임)
  const hat: Box[] = [
    [0, 1.41, 0, 0.62, 0.06, 0.62, c.hat],
    [0, 1.47, 0, 0.4, 0.08, 0.4, c.hatBand],
    [0, 1.58, -0.02, 0.32, 0.16, 0.32, c.hat],
    [0, 1.72, -0.06, 0.22, 0.14, 0.22, c.hat],
    [0, 1.84, -0.12, 0.13, 0.12, 0.13, c.hat],
    [0, 1.93, -0.2, 0.07, 0.08, 0.07, c.hatBand],
  ];
  b.add(part([...robe, ...head, ...hat], mat));
  p.armL = pivotPart(-0.3, 1.0, 0, [[0, -0.17, 0, 0.13, 0.36, 0.14, c.robe], [0, -0.38, 0, 0.11, 0.08, 0.11, c.skin]], mat);
  // 오른팔 + 지팡이 (팔을 들면 지팡이가 앞을 향한다)
  p.armR = pivotPart(0.3, 1.0, 0, [
    [0, -0.17, 0, 0.13, 0.36, 0.14, c.robe], [0, -0.38, 0, 0.11, 0.08, 0.11, c.skin],
    [0, -0.4, 0.06, 0.06, 0.06, 0.9, c.staff],
  ], mat);
  const orb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color(c.orb).multiplyScalar(2.2) }));
  orb.position.set(0, -0.4, 0.55);
  p.armR.add(orb);
  p.orb = orb;
  b.add(p.armL, p.armR);
}
