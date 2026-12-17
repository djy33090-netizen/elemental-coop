import * as THREE from 'three';
import { part, pivotPart, type Box } from '../core/Voxel';
import type { Player } from './Player';

export type AnimalKind = 'dog' | 'cat' | 'bear' | 'fox' | 'squirrel' | 'rabbit' | 'owl' | 'octopus' | 'turtle' | 'raccoon';
/** 원소 장식 종류 (none = 전사의 뿔 투구) */
export type Deco = 'fire' | 'ice' | 'lightning' | 'earth' | 'wind' | 'none' | 'owl' | 'water' | 'raccoon';

/** 동물 캐릭터 모습: 털 색 + 원소 색 망토 + 빛나는 원소 장식 */
export interface AnimalLook {
  kind: AnimalKind;
  deco: Deco;
  fur: number; dark: number; belly: number;
  cape: number; trim: number;
  /** 빛나는 원소 장식 색 2가지 */
  glow: number; glow2: number;
  /** 지팡이 끝 구슬 색 */
  orb: number; staff: number;
}

const PINK = 0xf2a0b0, BLACK = 0x1a1a22, WHITE = 0xffffff;

/** 머리 높이 (몸통 기준) */
const HY = 0.92;

/**
 * 동물 몸통·머리·귀·꼬리·원소 장식 상자. 팔과 다리는 움직여야 해서 따로 만든다.
 * 반환: [보통 상자, 빛나는 상자]
 */
export function animalBoxes(c: AnimalLook, bw = c.kind === 'bear' ? 0.52 : 0.42, ears?: AnimalLook): [Box[], Box[]] {
  const b: Box[] = [], gl: Box[] = [];
  const add = (...a: Box[]) => b.push(...a);
  const mir = (x: number, y: number, z: number, w: number, h: number, d: number, col: number) => add([x, y, z, w, h, d, col], [-x, y, z, w, h, d, col]);
  const G = (...a: Box[]) => gl.push(...a);
  const hy = HY, top = hy + 0.25, hw = c.kind === 'bear' ? 0.6 : 0.56;
  // 몸통 (망토 색 옷) + 배 + 뒤 망토 + 목도리
  add([0, 0.42, 0, bw, 0.4, 0.34, c.cape], [0, 0.4, 0.172, 0.22, 0.26, 0.02, c.belly]);
  add([0, 0.46, -0.18, bw - 0.02, 0.44, 0.03, c.cape]);
  add([0, 0.63, 0, bw + 0.06, 0.08, 0.4, c.trim], [0.12, 0.56, 0.2, 0.08, 0.14, 0.03, c.trim]);
  // 머리 (크게 = 귀엽게) + 볼터치. 눈·입은 표정이 바뀌어야 해서 Face가 따로 만든다
  add([0, hy, 0, hw, 0.5, 0.5, c.fur]);
  mir(0.21, hy - 0.06, 0.252, 0.09, 0.05, 0.02, PINK);
  // 주둥이
  switch (c.kind) {
    case 'dog': add([0, hy - 0.09, 0.28, 0.26, 0.15, 0.1, c.belly], [0, hy - 0.04, 0.34, 0.08, 0.06, 0.04, BLACK]); mir(0.13, hy + 0.15, 0.252, 0.07, 0.04, 0.02, c.belly); break;
    case 'bear': add([0, hy - 0.1, 0.28, 0.24, 0.16, 0.08, c.belly], [0, hy - 0.05, 0.325, 0.09, 0.06, 0.03, BLACK]); break;
    case 'cat': add([0, hy - 0.1, 0.262, 0.18, 0.1, 0.04, c.belly], [0, hy - 0.06, 0.28, 0.06, 0.04, 0.03, PINK]); break;
    case 'fox': add([0, hy - 0.1, 0.29, 0.22, 0.12, 0.12, c.belly], [0, hy - 0.06, 0.36, 0.07, 0.05, 0.03, BLACK]); mir(0.2, hy - 0.08, 0.252, 0.14, 0.14, 0.02, c.belly); break;
    case 'owl': // 하트 모양 얼굴판 + 작은 부리
      mir(0.13, hy + 0.02, 0.252, 0.22, 0.3, 0.02, c.belly); add([0, hy - 0.08, 0.27, 0.08, 0.1, 0.06, 0xf0a030], [0, hy - 0.13, 0.29, 0.05, 0.05, 0.04, 0xd08020]); break;
    case 'raccoon': // 눈가 검은 가면 + 흰 주둥이
      mir(0.14, hy + 0.04, 0.253, 0.2, 0.12, 0.02, c.dark); add([0, hy - 0.09, 0.27, 0.2, 0.12, 0.08, c.belly], [0, hy - 0.05, 0.315, 0.07, 0.05, 0.03, BLACK]); mir(0.2, hy + 0.16, 0.252, 0.1, 0.04, 0.02, c.belly); break;
    case 'turtle': // 둥근 주둥이 + 작은 콧구멍
      add([0, hy - 0.1, 0.27, 0.24, 0.13, 0.08, c.belly]); mir(0.04, hy - 0.06, 0.312, 0.03, 0.02, 0.02, c.dark); break;
    case 'octopus': // 동그랗게 오므린 입
      add([0, hy - 0.11, 0.262, 0.1, 0.09, 0.04, c.dark], [0, hy - 0.11, 0.275, 0.05, 0.04, 0.03, 0x5a1a40]); break;
    default: add([0, hy - 0.1, 0.262, 0.16, 0.1, 0.04, c.belly], [0, hy - 0.06, 0.28, 0.06, 0.04, 0.03, c.kind === 'rabbit' ? PINK : BLACK]);
  }
  // 귀·꼬리 (🤝 합체체는 짝의 것을 붙인다)
  const e = ears ?? c;
  switch (e.kind) {
    case 'dog': mir(0.18, top + 0.06, 0, 0.16, 0.12, 0.1, e.fur); mir(0.18, top + 0.15, 0, 0.09, 0.08, 0.08, e.fur); mir(0.18, top + 0.07, 0.04, 0.08, 0.08, 0.03, e.belly); break;
    case 'cat': mir(0.19, top + 0.05, 0, 0.15, 0.1, 0.08, e.fur); mir(0.2, top + 0.13, 0, 0.08, 0.08, 0.06, e.fur); mir(0.19, top + 0.06, 0.035, 0.08, 0.07, 0.02, PINK); break;
    case 'bear': mir(0.23, top + 0.05, 0, 0.16, 0.14, 0.1, e.fur); mir(0.23, top + 0.05, 0.04, 0.08, 0.08, 0.03, e.belly); break;
    case 'fox': mir(0.18, top + 0.07, 0, 0.17, 0.14, 0.1, e.fur); mir(0.18, top + 0.18, 0, 0.11, 0.1, 0.08, e.fur); mir(0.18, top + 0.26, 0, 0.06, 0.07, 0.06, e.dark); mir(0.18, top + 0.1, 0.045, 0.08, 0.1, 0.02, e.belly); break;
    case 'squirrel': mir(0.18, top + 0.07, 0, 0.11, 0.16, 0.08, e.fur); mir(0.18, top + 0.18, -0.01, 0.06, 0.08, 0.06, e.dark); add([0, hy + 0.2, 0.252, 0.06, 0.1, 0.02, e.dark]); break;
    case 'rabbit': mir(0.12, top + 0.22, -0.02, 0.11, 0.46, 0.09, e.fur); mir(0.12, top + 0.22, 0.03, 0.05, 0.36, 0.02, PINK); break;
    case 'owl': mir(0.21, top + 0.04, 0, 0.12, 0.1, 0.1, e.fur); mir(0.25, top + 0.12, -0.01, 0.07, 0.1, 0.07, e.dark); break;
    case 'raccoon': mir(0.2, top + 0.05, 0, 0.15, 0.12, 0.09, e.fur); mir(0.2, top + 0.06, 0.04, 0.08, 0.07, 0.02, e.belly); mir(0.2, top + 0.12, 0, 0.09, 0.04, 0.08, e.dark); break;
    case 'turtle': // 귀 대신 머리 위 작은 무늬
      add([0, top + 0.01, 0, 0.3, 0.04, 0.3, e.dark]); break;
    case 'octopus': // 귀 대신 뒤로 볼록한 둥근 머리 + 점박이
      add([0, top + 0.08, -0.06, 0.5, 0.22, 0.46, e.fur], [0, top + 0.22, -0.1, 0.36, 0.12, 0.34, e.fur], [0, hy + 0.1, -0.3, 0.4, 0.34, 0.14, e.fur]);
      mir(0.14, top + 0.15, 0.12, 0.07, 0.06, 0.02, e.belly); add([-0.05, top + 0.26, 0.04, 0.06, 0.03, 0.06, e.belly], [0.2, hy + 0.2, -0.36, 0.06, 0.06, 0.02, e.belly]);
      break;
  }
  // 꼬리
  switch (e.kind) {
    case 'dog': add([0, 0.5, -0.22, 0.13, 0.13, 0.12, e.fur], [0, 0.62, -0.26, 0.12, 0.12, 0.1, e.belly]); break;
    case 'cat': add([0, 0.3, -0.26, 0.08, 0.08, 0.16, e.fur], [0, 0.48, -0.32, 0.08, 0.3, 0.08, e.fur], [0, 0.66, -0.3, 0.08, 0.08, 0.08, e.dark]); break;
    case 'bear': add([0, 0.32, -0.21, 0.12, 0.12, 0.08, e.fur]); break;
    case 'fox': add([0, 0.34, -0.28, 0.2, 0.2, 0.2, e.fur], [0, 0.52, -0.38, 0.24, 0.24, 0.24, e.fur], [0, 0.72, -0.42, 0.2, 0.18, 0.2, e.belly]); break;
    case 'squirrel': add([0, 0.36, -0.3, 0.22, 0.24, 0.2, e.fur], [0, 0.62, -0.4, 0.26, 0.32, 0.22, e.fur], [0, 0.88, -0.36, 0.24, 0.22, 0.2, e.fur], [0, 1.02, -0.26, 0.18, 0.12, 0.16, e.belly]); break;
    case 'rabbit': add([0, 0.32, -0.21, 0.15, 0.15, 0.1, WHITE]); break;
    case 'owl': add([0, 0.26, -0.22, 0.26, 0.08, 0.12, e.dark], [0, 0.22, -0.28, 0.2, 0.06, 0.1, e.fur]); break;
    case 'raccoon': // 줄무늬 복슬 꼬리
      add([0, 0.32, -0.28, 0.18, 0.18, 0.18, e.fur], [0, 0.42, -0.4, 0.22, 0.12, 0.22, e.dark], [0, 0.54, -0.46, 0.22, 0.14, 0.22, e.fur], [0, 0.68, -0.48, 0.2, 0.12, 0.2, e.dark], [0, 0.8, -0.46, 0.16, 0.12, 0.16, e.fur]);
      break;
    case 'turtle': // 등껍질: 둥근 판 + 육각 무늬 + 테두리, 작은 꼬리
      add([0, 0.5, -0.25, 0.56, 0.5, 0.16, e.dark], [0, 0.52, -0.34, 0.44, 0.38, 0.06, e.dark], [0, 0.26, -0.24, 0.6, 0.05, 0.2, e.belly]);
      add([0, 0.56, -0.375, 0.16, 0.14, 0.02, e.fur], [0.15, 0.42, -0.36, 0.12, 0.1, 0.02, e.fur], [-0.15, 0.42, -0.36, 0.12, 0.1, 0.02, e.fur], [0.15, 0.66, -0.35, 0.1, 0.08, 0.02, e.fur], [-0.15, 0.66, -0.35, 0.1, 0.08, 0.02, e.fur]);
      add([0, 0.2, -0.3, 0.08, 0.06, 0.12, e.fur]);
      break;
    case 'octopus': // 치마처럼 둘러 난 다리 여섯 개 (끝이 살짝 말려 올라감) + 빨판
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6, sx = Math.sin(a), cz = Math.cos(a);
        add([sx * 0.24, 0.12, cz * 0.2, 0.11, 0.1, 0.11, e.fur], [sx * 0.33, 0.07, cz * 0.28, 0.09, 0.08, 0.09, e.fur], [sx * 0.4, 0.11, cz * 0.34, 0.07, 0.08, 0.07, e.fur]);
        add([sx * 0.33, 0.035, cz * 0.28, 0.05, 0.02, 0.05, e.belly]);
      }
      break;
  }
  // 원소 장식 (빛나는 블록)
  switch (c.deco) {
    case 'fire': // 머리 위 불꽃 + 꼬리 끝 불꽃
      G([0, top + 0.07, 0.04, 0.16, 0.12, 0.14, c.glow], [0, top + 0.17, 0.04, 0.1, 0.1, 0.1, c.glow], [0, top + 0.26, 0.03, 0.06, 0.08, 0.06, c.glow2], [0.05, top + 0.12, 0.08, 0.05, 0.06, 0.05, c.glow2]);
      G([0, 0.73, -0.27, 0.1, 0.1, 0.1, c.glow], [0, 0.82, -0.28, 0.06, 0.08, 0.06, c.glow2]);
      break;
    case 'ice': // 얼음 왕관 + 꼬리 끝 얼음
      G([0, top + 0.08, 0.16, 0.07, 0.16, 0.07, c.glow], [-0.09, top + 0.05, 0.16, 0.06, 0.1, 0.06, c.glow2], [0.09, top + 0.05, 0.16, 0.06, 0.1, 0.06, c.glow2], [0, top + 0.01, 0.16, 0.28, 0.04, 0.06, c.glow]);
      G([0, 0.75, -0.3, 0.12, 0.12, 0.12, c.glow2]);
      break;
    case 'lightning': // 번개 머리핀 + 지그재그 번개 꼬리
      G([0.12, top + 0.04, 0.2, 0.06, 0.1, 0.04, c.glow], [0.16, top - 0.03, 0.2, 0.1, 0.04, 0.04, c.glow], [0.2, top - 0.09, 0.2, 0.06, 0.1, 0.04, c.glow]);
      G([0.04, 0.84, -0.42, 0.08, 0.12, 0.08, c.glow], [-0.03, 0.93, -0.42, 0.1, 0.06, 0.08, c.glow], [0.03, 1.01, -0.42, 0.08, 0.12, 0.08, c.glow2]);
      break;
    case 'earth': // 머리 새싹 + 꼬리 쪽 돌
      add([0, top + 0.05, 0.02, 0.04, 0.12, 0.04, 0x5a8a2a]);
      G([-0.07, top + 0.13, 0.02, 0.12, 0.05, 0.08, c.glow], [0.07, top + 0.16, 0.02, 0.12, 0.05, 0.08, c.glow]);
      add([0.1, 0.2, -0.34, 0.12, 0.1, 0.1, 0x8a8478], [-0.08, 0.16, -0.32, 0.1, 0.08, 0.1, 0x9a9488]);
      break;
    case 'wind': // 귀 끝 바람빛 + 뒤로 날리는 목도리
      G([0.12, top + 0.42, -0.02, 0.11, 0.08, 0.09, c.glow], [-0.12, top + 0.42, -0.02, 0.11, 0.08, 0.09, c.glow]);
      add([0.12, 0.64, -0.26, 0.1, 0.06, 0.2, c.trim], [0.16, 0.66, -0.42, 0.1, 0.06, 0.16, c.trim], [0.22, 0.7, -0.54, 0.1, 0.05, 0.12, c.trim]);
      G([0.26, 0.72, -0.62, 0.08, 0.04, 0.08, c.glow]);
      break;
    case 'owl': // 등의 화살통 + 이마의 달빛 깃털
      add([-0.1, 0.56, -0.22, 0.14, 0.4, 0.12, 0x7a4a26], [-0.1, 0.36, -0.22, 0.16, 0.04, 0.14, c.trim]);
      add([-0.14, 0.8, -0.22, 0.03, 0.12, 0.03, 0xfff4dc], [-0.07, 0.82, -0.2, 0.03, 0.14, 0.03, 0xfff4dc], [-0.1, 0.84, -0.25, 0.03, 0.1, 0.03, 0xfff4dc]);
      G([0, top + 0.06, 0.12, 0.06, 0.12, 0.04, c.glow], [0, top + 0.15, 0.11, 0.04, 0.07, 0.04, c.glow2]);
      break;
    case 'raccoon': // 기울어진 고깔모자 + 등에 폭죽 주머니
      add([0.08, top + 0.06, 0, 0.22, 0.08, 0.22, 0xff6ab0], [0.1, top + 0.14, 0, 0.16, 0.08, 0.16, 0x6ae0ff], [0.12, top + 0.22, 0, 0.1, 0.08, 0.1, 0xff6ab0]);
      G([0.13, top + 0.3, 0, 0.07, 0.07, 0.07, c.glow]);
      add([-0.1, 0.5, -0.22, 0.2, 0.22, 0.1, 0xb04a3a], [-0.14, 0.66, -0.22, 0.04, 0.1, 0.04, 0xff6ab0], [-0.06, 0.68, -0.22, 0.04, 0.12, 0.04, 0xffe060]);
      G([-0.14, 0.73, -0.22, 0.03, 0.04, 0.03, c.glow2], [-0.06, 0.76, -0.22, 0.03, 0.04, 0.03, c.glow2]);
      break;
    case 'water': { // 머리 위 물방울 왕관 + 떠다니는 물방울 (문어는 머리가 높다)
      const cy = c.kind === 'octopus' ? top : top - 0.22;
      G([0, cy + 0.36, -0.08, 0.1, 0.12, 0.1, c.glow], [0, cy + 0.46, -0.08, 0.06, 0.08, 0.06, c.glow2], [0.13, cy + 0.31, -0.06, 0.06, 0.07, 0.06, c.glow], [-0.13, cy + 0.31, -0.06, 0.06, 0.07, 0.06, c.glow]);
      G([0.32, 0.86, -0.18, 0.06, 0.06, 0.06, c.glow2], [-0.3, 0.7, -0.22, 0.05, 0.05, 0.05, c.glow]);
      break;
    }
    case 'none': // 뿔 달린 투구
      add([0, top + 0.02, 0, 0.62, 0.08, 0.54, 0x9aa0aa], [0, top + 0.08, 0, 0.4, 0.08, 0.36, 0xb8bec8]);
      add([0.33, top + 0.06, 0, 0.08, 0.08, 0.08, 0xf2e0c0], [-0.33, top + 0.06, 0, 0.08, 0.08, 0.08, 0xf2e0c0]);
      add([0.37, top + 0.14, 0, 0.07, 0.12, 0.07, 0xf2e0c0], [-0.37, top + 0.14, 0, 0.07, 0.12, 0.07, 0xf2e0c0]);
      break;
  }
  // 가슴 원소 문양
  if (c.deco !== 'none' && c.deco !== 'owl' && c.deco !== 'raccoon') G([0, 0.5, 0.185, 0.1, 0.1, 0.02, c.glow], [0, 0.5, 0.19, 0.05, 0.05, 0.02, c.glow2]);
  return [b, gl];
}

/** 표정 종류: 평소 · 맞음 · 궁극기 · 기쁨 · 쓰러짐 */
export type Expr = 'normal' | 'hurt' | 'ult' | 'happy' | 'down';
export const EXPRS: Expr[] = ['normal', 'hurt', 'ult', 'happy', 'down'];

const eyeMat = new THREE.MeshLambertMaterial({ color: 0x1a1a22 });
const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const mouthMat = new THREE.MeshLambertMaterial({ color: 0x5a1a22 });
const smileMat = new THREE.MeshLambertMaterial({ color: 0xe05a70 });
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const bar = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, rz = 0) => {
  const m = new THREE.Mesh(boxGeo, mat);
  m.scale.set(w, h, 0.02); m.position.set(x, y, z); m.rotation.z = rz;
  return m;
};

/**
 * 🙂 얼굴: 눈·반짝임·입을 따로 두고 표정마다 보였다 숨겼다 한다 (처음 한 번만 만든다)
 * 평소(가끔 깜빡) · 맞음(찡그림 + 벌린 입) · 궁극기(원소 색으로 빛나는 눈) · 기쁨(^ ^ + 웃는 입) · 쓰러짐(X 눈)
 */
export class Face {
  private eyes: THREE.Mesh[] = [];
  private shines: THREE.Mesh[] = [];
  private happy: THREE.Object3D[] = [];
  private xs: THREE.Object3D[] = [];
  private mouthO: THREE.Mesh;
  private mouthSmile: THREE.Mesh;
  private glowEye: THREE.Material;
  private blinkT = 2 + Math.random() * 3;
  private shown: Expr | '' = '';
  private blinking = false;

  constructor(parent: THREE.Object3D, glow: number) {
    const hy = HY, z = 0.262;
    this.glowEye = new THREE.MeshBasicMaterial({ color: new THREE.Color(glow).multiplyScalar(1.6) });
    for (const s of [-1, 1]) {
      const ex = 0.13 * s;
      const e = bar(0.09, 0.11, eyeMat, ex, hy + 0.04, z); this.eyes.push(e);
      const sh = bar(0.035, 0.035, shineMat, ex - 0.02 * s, hy + 0.07, z + 0.008); this.shines.push(sh);
      // ^ 모양 (기쁨)
      const hp = new THREE.Group();
      hp.add(bar(0.065, 0.028, eyeMat, ex - 0.024, hy + 0.04, z, 0.6), bar(0.065, 0.028, eyeMat, ex + 0.024, hy + 0.04, z, -0.6));
      this.happy.push(hp);
      // X 모양 (쓰러짐)
      const x = new THREE.Group();
      x.add(bar(0.12, 0.03, eyeMat, ex, hy + 0.04, z, 0.785), bar(0.12, 0.03, eyeMat, ex, hy + 0.04, z, -0.785));
      this.xs.push(x);
      parent.add(e, sh, hp, x);
    }
    this.mouthO = bar(0.06, 0.05, mouthMat, 0, hy - 0.21, 0.255);
    this.mouthSmile = bar(0.11, 0.045, smileMat, 0, hy - 0.205, 0.255);
    parent.add(this.mouthO, this.mouthSmile);
    this.show('normal');
  }

  /** 매 프레임: 표정 + 깜빡임 */
  update(dt: number, e: Expr) {
    let blink = false;
    if (e === 'normal') {
      this.blinkT -= dt;
      if (this.blinkT < 0.12) blink = true;
      if (this.blinkT <= 0) this.blinkT = 2.2 + Math.random() * 3.5;
    }
    if (e === this.shown && blink === this.blinking) return;
    this.blinking = blink;
    this.show(e, blink);
  }

  private show(e: Expr, blink = false) {
    this.shown = e;
    const open = e === 'normal' || e === 'hurt' || e === 'ult';
    for (let i = 0; i < 2; i++) {
      const eye = this.eyes[i], s = i === 0 ? -1 : 1;
      eye.visible = open;
      eye.material = e === 'ult' ? this.glowEye : eyeMat;
      // 맞음: 가늘게 찡그림 (> <) · 궁극기: 조금 가늘게 (집중) · 깜빡임: 거의 감음
      eye.scale.y = blink ? 0.02 : e === 'hurt' ? 0.03 : e === 'ult' ? 0.08 : 0.11;
      eye.rotation.z = e === 'hurt' ? 0.45 * s : e === 'ult' ? -0.25 * s : 0;
      this.shines[i].visible = e === 'normal' && !blink;
      this.happy[i].visible = e === 'happy';
      this.xs[i].visible = e === 'down';
    }
    this.mouthO.visible = e === 'hurt' || e === 'ult' || e === 'down';
    this.mouthO.scale.y = e === 'ult' ? 0.07 : e === 'down' ? 0.03 : 0.05;
    this.mouthSmile.visible = e === 'happy';
  }
}

/** 빛나는 장식 재질 (조명과 상관없이 밝게) */
const glowMat = new THREE.MeshBasicMaterial({ vertexColors: true });

/**
 * 발밑 원소 고리 + 몸 주변을 떠도는 빛 알갱이. 반환한 묶음을 Player.fx로 돌린다.
 * 게임 시작 때 한 번만 만든다.
 */
export function elementAura(p: Player, c: AnimalLook) {
  const fx = new THREE.Group();
  const col = new THREE.Color(c.glow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.42, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.16, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.025;
  p.group.add(ring, disc);
  p.footRing = ring;
  if (c.deco !== 'none') {
    const geo = new THREE.BoxGeometry(0.07, 0.07, 0.07);
    const m1 = new THREE.MeshBasicMaterial({ color: c.glow }), m2 = new THREE.MeshBasicMaterial({ color: c.glow2 });
    for (let k = 0; k < 6; k++) {
      const a = k / 6 * Math.PI * 2 + 0.3, rr = 0.5 + (k % 2) * 0.12;
      const m = new THREE.Mesh(geo, k % 2 ? m2 : m1);
      m.position.set(Math.cos(a) * rr, 0.35 + (k * 0.17) % 0.8, Math.sin(a) * rr);
      m.rotation.set(0.6, k, 0.3);
      fx.add(m);
    }
  }
  p.group.add(fx);
  p.fx = fx;
}

/** 동물 마법사: 큰 머리, 원소 망토, 빛나는 구슬이 달린 지팡이 */
export function buildAnimal(p: Player, c: AnimalLook) {
  const mat = p.mat;
  const b = p.body;
  const bw = 0.42, ax = bw / 2 + 0.05;
  p.legL = pivotPart(-0.11, 0.22, 0.02, [[0, -0.11, 0, 0.15, 0.22, 0.17, c.dark]], mat);
  p.legR = pivotPart(0.11, 0.22, 0.02, [[0, -0.11, 0, 0.15, 0.22, 0.17, c.dark]], mat);
  b.add(p.legL, p.legR);
  const [boxes, glow] = animalBoxes(c, bw);
  b.add(part(boxes, mat));
  if (glow.length) b.add(part(glow, glowMat));
  p.armL = pivotPart(-ax, 0.56, 0.02, [[0, -0.12, 0, 0.11, 0.24, 0.13, c.fur]], mat);
  // 오른팔 + 지팡이 (팔을 들면 지팡이가 앞을 향한다)
  const staff: Box[] = [[0, -0.12, 0, 0.11, 0.24, 0.13, c.fur]];
  if (c.kind === 'squirrel') staff.push([0, -0.2, 0.18, 0.05, 0.05, 0.6, 0x8a6a40], [0, -0.2, 0.5, 0.16, 0.14, 0.14, 0xa86a2a], [0, -0.12, 0.5, 0.18, 0.06, 0.16, 0x6a4422]);
  else if (c.kind === 'owl') // 활: 손잡이 + 위아래로 휜 활대 + 시위
    staff.push([0, -0.2, 0.2, 0.05, 0.12, 0.05, c.staff], [0, -0.04, 0.16, 0.04, 0.2, 0.04, c.staff], [0, 0.1, 0.1, 0.04, 0.12, 0.04, c.staff], [0, -0.36, 0.16, 0.04, 0.2, 0.04, c.staff], [0, -0.5, 0.1, 0.04, 0.12, 0.04, c.staff], [0, -0.2, 0.06, 0.01, 0.62, 0.01, 0xf4ecd8]);
  else if (c.kind === 'raccoon') // 손에 든 폭죽 다발
    staff.push([0, -0.22, 0.14, 0.06, 0.06, 0.22, 0xb04a3a], [0.04, -0.2, 0.26, 0.04, 0.04, 0.12, 0xff6ab0], [-0.04, -0.2, 0.26, 0.04, 0.04, 0.12, 0xffe060]);
  else if (c.kind === 'turtle') // 나무 지팡이 + 잎사귀
    staff.push([0, -0.2, 0.18, 0.06, 0.06, 0.62, c.staff], [0.06, -0.12, 0.42, 0.08, 0.04, 0.1, 0x6ac06a], [-0.06, -0.1, 0.46, 0.08, 0.04, 0.1, 0x6ac06a]);
  else if (c.kind === 'octopus') // 산호 지팡이: 굽은 가지
    staff.push([0, -0.2, 0.18, 0.05, 0.05, 0.62, c.staff], [0.06, -0.12, 0.36, 0.04, 0.12, 0.04, 0xf08a9a], [-0.05, -0.1, 0.44, 0.04, 0.14, 0.04, 0xf08a9a]);
  else staff.push([0, -0.2, 0.18, 0.05, 0.05, 0.62, c.staff]);
  p.armR = pivotPart(ax, 0.56, 0.02, staff, mat);
  const orb = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(c.orb).multiplyScalar(2) }));
  orb.position.set(0, -0.2, 0.54);
  if (c.kind === 'squirrel') orb.scale.setScalar(0.6); // 도토리 위의 작은 빛
  if (c.kind === 'owl') { orb.scale.set(0.35, 0.35, 0.9); orb.position.set(0, -0.2, 0.3); } // 메긴 화살 끝 빛
  if (c.kind === 'raccoon') { orb.scale.setScalar(0.45); orb.position.set(0, -0.2, 0.36); } // 심지 불꽃
  p.armR.add(orb);
  p.orb = orb;
  b.add(p.armL, p.armR);
  b.scale.setScalar(1.15);
  p.face = new Face(b, c.glow);
  elementAura(p, c);
}
