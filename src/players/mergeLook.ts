// 🤝 합체체 모습: 두 캐릭터의 복셀 부품을 규칙대로 섞는다 (docs 합체 기획 '외형 만드는 법').
// 1) 덩치 큰 쪽 몸통을 1.35배로  2) 얼굴(눈·표정)은 1P  3) 귀·꼬리는 다른 쪽  4) 망토를 두 원소 색으로 반반
// 5) 조합마다 특수 부품 1~2개  6) 발밑에 두 원소 색 빛.  새 캐릭터를 추가해도 규칙대로 자동으로 생긴다.
import * as THREE from 'three';
import { part, pivotPart, type Box } from '../core/Voxel';
import { CONFIG } from '../config';
import { animalBoxes, Face, type AnimalLook } from './models';
import { BEAR_LOOK } from './Warrior';
import { charDef } from '../content/characters';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import type { CharacterId } from '../content/characters/types';
import type { MergeDef } from '../content/merges';
import type { Player } from './Player';

/** 덩치 순서 (앞일수록 크다) */
const SIZE: CharacterId[] = ['warrior', 'terra', 'turtle', 'ice', 'fire', 'raccoon', 'octo', 'owl', 'nova', 'wind'];
const lookOf = (k: CharacterId): AnimalLook => charDef(k).look ?? BEAR_LOOK;
const colOf = (e: Element, alt: number) => (e === 'none' ? alt : ELEMENT_COLOR[e]);

/** 특수 부품 상자 (몸통 기준 좌표). 색은 두 원소 색 a·b와 털색 f */
function partBoxes(id: string, a: number, b: number, f: number): Box[] {
  const top = 1.17;
  switch (id) {
    case 'steam': return [[0, 0.55, -0.42, 0.08, 0.08, 0.08, 0xf4f8ff], [0.05, 0.68, -0.46, 0.1, 0.1, 0.1, 0xeaf2ff], [-0.03, 0.82, -0.48, 0.12, 0.12, 0.12, 0xf8fbff]];
    case 'volcano': return [[0, 0.62, -0.3, 0.3, 0.18, 0.2, 0x5a3a2a], [0, 0.76, -0.3, 0.2, 0.12, 0.14, 0x4a2a20], [0, 0.86, -0.3, 0.1, 0.06, 0.08, a]];
    case 'bolt-tail': return [[0.08, 0.45, -0.34, 0.08, 0.16, 0.08, b], [-0.02, 0.58, -0.4, 0.08, 0.14, 0.08, b], [0.06, 0.7, -0.44, 0.08, 0.12, 0.08, b]];
    case 'lava-cracks': return [[0.15, 0.45, 0.18, 0.03, 0.2, 0.01, a], [-0.12, 0.38, 0.18, 0.03, 0.14, 0.01, a], [0, 0.5, -0.2, 0.2, 0.03, 0.01, a]];
    case 'flame-ears': return [[0.12, top + 0.5, 0, 0.08, 0.12, 0.08, a], [-0.12, top + 0.5, 0, 0.08, 0.12, 0.08, a]];
    case 'ice-pads': return [[0.3, 0.66, 0, 0.16, 0.1, 0.22, b], [-0.3, 0.66, 0, 0.16, 0.1, 0.22, b]];
    case 'aurora': return [[0, 0.5, 0.19, 0.3, 0.04, 0.01, 0x7affb0], [0, 0.42, 0.19, 0.3, 0.04, 0.01, 0xc08aff]];
    case 'crystals': return [[0.12, 0.6, -0.3, 0.06, 0.18, 0.06, 0xbff0ff], [-0.1, 0.7, -0.34, 0.06, 0.14, 0.06, 0xd8f8ff]];
    case 'snowflakes': return [[0.42, 0.9, 0.1, 0.05, 0.05, 0.05, 0xffffff], [-0.4, 0.7, -0.1, 0.05, 0.05, 0.05, 0xffffff], [0.3, 1.3, -0.2, 0.05, 0.05, 0.05, 0xffffff]];
    case 'gloves': return [[0.3, 0.3, 0.05, 0.14, 0.12, 0.16, a], [-0.3, 0.3, 0.05, 0.14, 0.12, 0.16, a]];
    case 'moss': return [[0, top + 0.02, 0, 0.5, 0.05, 0.42, 0x6aa04a], [0.2, 0.66, -0.1, 0.16, 0.06, 0.16, 0x7ab05a]];
    case 'wind-belt': return [[0, 0.32, 0, 0.56, 0.05, 0.44, b]];
    case 'stones': return [[0.45, 0.8, 0, 0.1, 0.1, 0.1, 0x9a8060], [-0.45, 0.9, 0.1, 0.08, 0.08, 0.08, 0x8a7050], [0, 1.6, -0.2, 0.09, 0.09, 0.09, 0xa89070]];
    case 'cloud': return [[0, top + 0.5, 0, 0.36, 0.1, 0.22, 0x8a8aa0], [0.1, top + 0.56, 0, 0.2, 0.08, 0.16, 0xa0a0b8]];
    case 'sand-cape': return [[0, 0.46, -0.21, 0.44, 0.42, 0.03, 0xd8b878]];
    case 'wings': return [[0.32, 0.6, -0.12, 0.06, 0.3, 0.26, f], [-0.32, 0.6, -0.12, 0.06, 0.3, 0.26, f], [0.36, 0.48, -0.2, 0.05, 0.16, 0.14, a], [-0.36, 0.48, -0.2, 0.05, 0.16, 0.14, a]];
    case 'bow': return [[0, 0.7, -0.26, 0.04, 0.6, 0.04, 0x8a5a30], [0, 0.7, -0.24, 0.01, 0.56, 0.01, 0xf4ecd8]];
    case 'quiver': return [[0.14, 0.6, -0.24, 0.12, 0.3, 0.1, 0xa86a2a], [0.14, 0.78, -0.24, 0.06, 0.06, 0.06, 0x7a4a20]];
    case 'tentacles': return [[0.18, 0.06, -0.22, 0.08, 0.08, 0.2, 0xc06aa8], [-0.18, 0.06, -0.22, 0.08, 0.08, 0.2, 0xc06aa8], [0, 0.06, -0.28, 0.08, 0.08, 0.2, 0xc06aa8]];
    case 'shell': return [[0, 0.5, -0.24, 0.5, 0.44, 0.12, 0x5a8a4a], [0, 0.5, -0.3, 0.3, 0.26, 0.04, 0x7aaa5a]];
    case 'crackers': return [[0.18, 0.56, -0.22, 0.06, 0.2, 0.06, 0xff6ab0], [0.1, 0.56, -0.22, 0.06, 0.2, 0.06, 0xffe060], [0.02, 0.56, -0.22, 0.06, 0.2, 0.06, 0x70d0ff]];
    case 'mud': return [[0, 0.3, 0.18, 0.4, 0.1, 0.02, 0x7a5a3a], [0.2, 0.6, 0.18, 0.1, 0.1, 0.02, 0x7a5a3a]];
    case 'coral': return [[0.1, 0.8, -0.3, 0.05, 0.2, 0.05, 0xf08a9a], [-0.08, 0.78, -0.32, 0.05, 0.16, 0.05, 0xf08a9a]];
    case 'balloons': return [[0.2, 0.9, -0.3, 0.14, 0.16, 0.14, 0x6ab8ff], [0.05, 1.0, -0.34, 0.12, 0.14, 0.12, 0xff8ad8]];
    case 'spring': return [[0, 0.78, -0.3, 0.26, 0.06, 0.18, 0x6ac0ff], [0, 0.86, -0.3, 0.06, 0.1, 0.06, 0xf4f8ff]];
    case 'iceberg': return [[0, 0.6, -0.26, 0.46, 0.4, 0.12, 0xd8f8ff], [0, 0.82, -0.28, 0.2, 0.16, 0.08, 0xffffff]];
    case 'rod': return [[0, 0.95, -0.28, 0.04, 0.5, 0.04, 0xb8b8c8], [0, 1.22, -0.28, 0.08, 0.06, 0.08, b]];
    case 'tree': return [[0, 0.8, -0.28, 0.06, 0.24, 0.06, 0x7a5a3a], [0, 0.98, -0.28, 0.22, 0.16, 0.2, 0x5ac05a]];
    case 'box': return [[0, 0.5, -0.24, 0.42, 0.38, 0.12, 0xc89060], [0, 0.5, -0.31, 0.1, 0.38, 0.02, 0xff5a7a]];
    case 'scarf': return [[0, 0.64, 0, 0.5, 0.08, 0.42, 0xd8f0ff], [0.14, 0.52, 0.2, 0.08, 0.16, 0.03, 0xd8f0ff]];
    case 'mask': return [[0, 0.98, 0.26, 0.44, 0.08, 0.02, 0x2a2a34]];
    case 'pouch': return [[0.22, 0.34, 0.12, 0.12, 0.12, 0.1, 0x8a5a30], [0.22, 0.42, 0.12, 0.08, 0.04, 0.08, 0xa86a2a]];
    case 'pinwheel': return [[0, 0.5, -0.36, 0.3, 0.04, 0.04, 0xff6ab0], [0, 0.5, -0.36, 0.04, 0.3, 0.04, 0x70d0ff]];
    default: return [];
  }
}

interface Saved { body: THREE.Group; legL: THREE.Object3D; legR: THREE.Object3D; armL: THREE.Object3D; armR: THREE.Object3D; orb: THREE.Object3D; face: Face | null; fx: THREE.Object3D | null; ring: THREE.Mesh | null }
const saved = new WeakMap<Player, Saved>();
const made = new WeakMap<Player, THREE.Object3D[]>();
const owned = new WeakMap<Player, THREE.Mesh[]>();

/** 합체체 모습 입히기 (몸이 될 Player의 부품 참조를 잠시 바꾼다) */
export function wearMerge(p: Player, other: Player, def: MergeDef) {
  if (saved.has(p)) return;
  const big = SIZE.indexOf(p.kind) <= SIZE.indexOf(other.kind) ? p : other;
  const small = big === p ? other : p;
  const L = lookOf(big.kind), S = lookOf(small.kind);
  const ca = colOf(p.element, 0xffd890), cb = colOf(other.element, 0xffd890);
  saved.set(p, { body: p.body, legL: p.legL, legR: p.legR, armL: p.armL, armR: p.armR, orb: p.orb, face: p.face, fx: p.fx, ring: p.footRing });
  const mat = p.mat;
  const g = new THREE.Group();
  const bw = L.kind === 'bear' ? 0.52 : 0.42, ax = bw / 2 + 0.05;
  const legs = (x: number) => pivotPart(x, 0.22, 0.02, [[0, -0.11, 0, 0.15, 0.22, 0.17, L.dark]], mat);
  const legL = legs(-0.11), legR = legs(0.11);
  const [boxes] = animalBoxes(L, bw, S);
  // 망토 오른쪽 반을 짝의 원소 색으로 (두 원소 색이 반반)
  boxes.push([bw / 4 + 0.002, 0.42, 0.001, bw / 2 + 0.006, 0.405, 0.345, S.cape], [bw / 4, 0.46, -0.182, bw / 2 - 0.01, 0.445, 0.035, S.cape]);
  for (const id of def.parts) boxes.push(...partBoxes(id, ca, cb, S.fur));
  g.add(legL, legR, part(boxes, mat));
  const armL = pivotPart(-ax, 0.56, 0.02, [[0, -0.12, 0, 0.11, 0.24, 0.13, L.fur]], mat);
  const armR = pivotPart(ax, 0.56, 0.02, [[0, -0.12, 0, 0.11, 0.24, 0.13, S.fur]], mat);
  const orb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(cb).multiplyScalar(2) }));
  orb.position.set(0, -0.2, 0.3);
  armR.add(orb);
  g.add(armL, armR);
  g.scale.setScalar(1.15 * CONFIG.merge.scale);
  // 풀 때 지울 것: 이 함수가 만든 메시만 (얼굴은 공용 도형이라 빼고)
  const own: THREE.Mesh[] = [];
  g.traverse((m) => { if (m instanceof THREE.Mesh) own.push(m); });
  // 얼굴은 1P (조종하는 사람) 원소 색 눈빛
  const face = new Face(g, colOf(p.element, 0xffe080));
  // 발밑: 두 원소 색 반원 빛
  const half = (col: number, start: number) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 20, 1, start, Math.PI), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.04; return m;
  };
  const r1 = half(ca, 0), r2 = half(cb, Math.PI);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.62, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.14, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03;
  // 원래 모습은 숨기고 합체 모습을 붙인다
  p.body.visible = false;
  if (p.fx) p.fx.visible = false;
  if (p.footRing) p.footRing.visible = false;
  p.group.add(g, r1, r2, disc);
  own.push(r1, r2, disc);
  made.set(p, [g, r1, r2, disc]);
  owned.set(p, own);
  p.body = g; p.legL = legL; p.legR = legR; p.armL = armL; p.armR = armR; p.orb = orb; p.face = face; p.fx = null; p.footRing = null;
}

/** 원래 모습으로 */
export function shedMerge(p: Player) {
  const s = saved.get(p);
  if (!s) return;
  saved.delete(p);
  for (const o of made.get(p) ?? []) p.group.remove(o);
  // 몸 재질(p.mat)은 원래 모습도 쓰니 두고, 도형과 이 함수가 만든 빛 재질만 지운다
  for (const m of owned.get(p) ?? []) { m.geometry.dispose(); if (m.material !== p.mat) (m.material as THREE.Material).dispose(); }
  made.delete(p); owned.delete(p);
  p.body = s.body; p.legL = s.legL; p.legR = s.legR; p.armL = s.armL; p.armR = s.armR; p.orb = s.orb; p.face = s.face; p.fx = s.fx; p.footRing = s.ring;
  p.body.visible = true;
  if (p.fx) p.fx.visible = true;
  if (p.footRing) p.footRing.visible = true;
}
