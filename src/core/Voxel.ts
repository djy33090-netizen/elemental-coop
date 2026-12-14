import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** [x, y, z, w, h, d, color] — 중심 좌표와 크기 */
export type Box = [number, number, number, number, number, number, number];

/** 여러 상자를 정점 색이 들어간 하나의 지오메트리로 합친다. */
export function boxesGeometry(boxes: Box[]): THREE.BufferGeometry {
  const geos: THREE.BufferGeometry[] = [];
  const c = new THREE.Color();
  for (const [x, y, z, w, h, d, color] of boxes) {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    c.setHex(color);
    const n = g.attributes.position.count;
    const cols = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      // 윗면을 살짝 밝게, 아랫면은 살짝 어둡게 해서 블록 느낌을 살린다.
      const ny = g.attributes.normal.getY(i);
      const k = ny > 0.5 ? 1.12 : ny < -0.5 ? 0.7 : 1;
      cols[i * 3] = Math.min(1, c.r * k);
      cols[i * 3 + 1] = Math.min(1, c.g * k);
      cols[i * 3 + 2] = Math.min(1, c.b * k);
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false)!;
  geos.forEach((g) => g.dispose());
  return merged;
}

export function voxelMaterial() {
  return new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x000000 });
}

export function part(boxes: Box[], mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(boxesGeometry(boxes), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** 피벗이 있는 파츠 (팔/망치 회전용) */
export function pivotPart(px: number, py: number, pz: number, boxes: Box[], mat: THREE.Material) {
  const pivot = new THREE.Group();
  pivot.position.set(px, py, pz);
  pivot.add(part(boxes, mat));
  return pivot;
}
