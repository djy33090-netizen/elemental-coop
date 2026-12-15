import * as THREE from 'three';
import { skinById } from '../content/cosmetics';
import type { Player } from './Player';

const c = new THREE.Color();
const hsl = { h: 0, s: 0, l: 0 };

/** 💎 꾸미기: 캐릭터 몸의 진한 색만 돌린다 (눈·검정·흰색은 그대로). '' = 기본 색으로 되돌림 */
export function applySkin(root: THREE.Object3D, id: string) {
  const sk = id ? skinById(id) : undefined;
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const m = o.material as THREE.Material & { vertexColors?: boolean };
    if (!m || Array.isArray(m) || !m.vertexColors) return;
    let g = o.geometry as THREE.BufferGeometry;
    const col = g.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!col) return;
    // 처음 바꿀 때 원래 색을 기억 (같은 모양을 쓰는 다른 캐릭터와 섞이지 않게 복사본으로)
    if (!o.userData.skinOrig) {
      g = o.geometry = g.clone();
      o.userData.skinOrig = (g.getAttribute('color') as THREE.BufferAttribute).array.slice();
    }
    const orig = o.userData.skinOrig as Float32Array;
    const out = (g.getAttribute('color') as THREE.BufferAttribute);
    const a = out.array as Float32Array;
    for (let i = 0; i < a.length; i += 3) {
      c.setRGB(orig[i], orig[i + 1], orig[i + 2]);
      if (sk) {
        c.getHSL(hsl);
        if (hsl.s > 0.2 && hsl.l > 0.08 && hsl.l < 0.92) c.setHSL((hsl.h + sk.hue / 360 + 1) % 1, Math.min(1, hsl.s * sk.sat), Math.min(0.95, hsl.l * sk.light));
      }
      a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b;
    }
    out.needsUpdate = true;
  });
}
export const skinPlayer = (p: Player, id: string) => { applySkin(p.group, id); p.skin = id; };
