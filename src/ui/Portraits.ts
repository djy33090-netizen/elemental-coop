import * as THREE from 'three';
import { CHARACTERS, createPlayer, type CharacterId } from '../content/characters';

/**
 * 대화창 초상화: 캐릭터 복셀 모델을 작은 캔버스에 한 번 찍어 그림(dataURL)으로 기억한다.
 * 별도의 작은 렌더러를 잠깐 만들었다가 바로 버린다 (처음 대화 때 한 번).
 */
const cache = new Map<CharacterId, string>();

export function portraits(): Map<CharacterId, string> {
  if (cache.size) return cache;
  const S = 160;
  let r: THREE.WebGLRenderer | null = null;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(S, S);
    r.setPixelRatio(1);
    r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdde8ff, 0x302820, 1.6));
    const key = new THREE.DirectionalLight(0xfff0d8, 2.2);
    key.position.set(2, 3, 3);
    scene.add(key);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    for (const c of CHARACTERS) {
      const p = createPlayer(c.id, 0);
      const g = p.group;
      g.position.set(0, 0, 0);
      g.rotation.y = 0.45;
      g.updateMatrixWorld(true);
      // 머리~가슴이 들어오게 모델 크기에 맞춰 카메라를 둔다
      const box = new THREE.Box3().setFromObject(g);
      const top = box.max.y, h = top - box.min.y;
      const focusY = top - h * 0.3;
      cam.position.set(0, focusY + h * 0.05, h * 1.25);
      cam.lookAt(0, focusY, 0);
      scene.add(g);
      r.render(scene, cam);
      cache.set(c.id, r.domElement.toDataURL('image/png'));
      scene.remove(g);
      g.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); } });
    }
  } catch { /* 초상화 없이 아이콘으로 */ }
  if (r) { r.dispose(); r.forceContextLoss(); }
  return cache;
}
