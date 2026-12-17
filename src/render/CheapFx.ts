import * as THREE from 'three';
import { CONFIG } from '../config';
import type { World } from '../core/World';
import type { Player } from '../players/Player';

/**
 * 🎨 가볍게 예쁘게 (아이폰 12 Pro 기준, 비용 0 ~ 오히려 가벼워지는 것들)
 * - 동그란 가짜 그림자: 실시간 그림자 맵 대신 발밑 반투명 원판 (그리기 1번)
 * - 가짜 빛번짐: 진짜 블룸 후처리 대신 빛나는 투사체 뒤에 더하기 혼합 점 (그리기 1번)
 * - 흔들리는 풀: 셰이더에서 정점만 흔든다 (CPU 비용 없음)
 * - 캐릭터 또렷하게: 큰 부위만 뒤집힌 껍질 외곽선 + 시선 각도 테두리 빛(원소 색)
 */

const C = () => CONFIG.cheapFx;

/** 🌑 동그란 가짜 그림자 (캐릭터·적) */
export class BlobShadows {
  readonly mesh: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    const tex = radialTexture(64, [[0, 'rgba(0,0,0,1)'], [0.55, 'rgba(0,0,0,0.75)'], [1, 'rgba(0,0,0,0)']]);
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: C().shadowAlpha, depthWrite: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, C().shadowMax);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }
  update(w: World, on: boolean) {
    this.mesh.visible = on && !!w.dungeon;
    if (!this.mesh.visible) return;
    const g = w.grid, max = C().shadowMax;
    let n = 0;
    const put = (x: number, z: number, r: number) => {
      if (n >= max) return;
      const y = g.levelAt(Math.round(x), Math.round(z)) + 0.03;
      this.v.set(x, y, z); this.s.set(r * 2, 1, r * 2);
      this.m.compose(this.v, this.q, this.s);
      this.mesh.setMatrixAt(n++, this.m);
    };
    for (const p of w.players) if (!p.dead && !p.riding) put(p.x, p.z, C().shadowPlayer * (w.merge.body === p ? CONFIG.merge.scale : 1));
    for (const e of w.enemies) if (!e.dead && e.group.visible) put(e.x, e.z, Math.max(0.3, e.radius * 1.1));
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** ✨ 가짜 빛번짐: 투사체 자리에 더하기 혼합 빛 점 */
export class GlowPoints {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private col: Float32Array;
  private c = new THREE.Color();
  constructor(scene: THREE.Scene) {
    const max = C().glowMax;
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    const tex = radialTexture(64, [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']]);
    const mat = new THREE.PointsMaterial({ size: C().glowSize, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
    scene.add(this.points);
  }
  update(w: World, on: boolean) {
    this.points.visible = on;
    if (!on) return;
    const max = C().glowMax;
    let n = 0;
    for (const p of w.projectiles.list) {
      if (n >= max) break;
      const m = (p.mesh as THREE.Mesh).material as THREE.MeshBasicMaterial;
      if (!m?.color) continue;
      this.c.copy(m.color);
      const k = Math.max(this.c.r, this.c.g, this.c.b);
      if (k < 0.9) continue; // 빛나는 것만 (화살·돌은 빼고)
      this.c.multiplyScalar(C().glowGain / k);
      this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z;
      this.col[n * 3] = this.c.r; this.col[n * 3 + 1] = this.c.g; this.col[n * 3 + 2] = this.c.b;
      n++;
    }
    const g = this.points.geometry;
    g.setDrawRange(0, n);
    (g.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (g.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }
}

/** 🌿 풀·덩굴이 바람에 흔들리게: 상자 아래는 고정, 위로 갈수록 크게 */
export const swayTime = { value: 0 };
export function addSway(geo: THREE.BufferGeometry, boxes: { y: number; h: number }[], mat: THREE.Material) {
  const pos = geo.attributes.position, n = pos.count, a = new Float32Array(n);
  const per = n / Math.max(1, boxes.length);
  for (let i = 0; i < n; i++) {
    const b = boxes[Math.floor(i / per)];
    a[i] = b ? Math.max(0, pos.getY(i) - (b.y - b.h / 2)) : 0;
  }
  geo.setAttribute('aSway', new THREE.BufferAttribute(a, 1));
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uSwayT = swayTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aSway; uniform float uSwayT;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  float swk = aSway * ${C().sway.toFixed(3)};
  transformed.x += sin(uSwayT * 2.1 + position.x * 1.7 + position.z * 0.9) * swk;
  transformed.z += cos(uSwayT * 1.7 + position.z * 1.3) * swk * 0.6;`);
  };
  const key = mat.customProgramCacheKey?.bind(mat);
  mat.customProgramCacheKey = () => (key ? key() : '') + '|sway';
}

/** 🧸 캐릭터 또렷하게: 큰 부위 외곽선 + 테두리 빛 (원소 색) */
export function stylizePlayer(p: Player) {
  const S = C();
  const rimCol = new THREE.Color(p.color);
  const hull = new THREE.MeshBasicMaterial({ color: 0x120c10, side: THREE.BackSide });
  const meshes: THREE.Mesh[] = [];
  p.group.traverse((o) => { if ((o as THREE.Mesh).isMesh && !o.userData.noStyle) meshes.push(o as THREE.Mesh); });
  for (const m of meshes) {
    const mat = m.material as THREE.MeshLambertMaterial;
    if (!mat || Array.isArray(mat) || !(mat as THREE.MeshLambertMaterial).isMeshLambertMaterial || mat.transparent) continue;
    m.geometry.computeBoundingBox();
    const sz = m.geometry.boundingBox!.getSize(new THREE.Vector3());
    // 테두리 빛: 재질을 이 캐릭터만의 것으로 (같은 셰이더 공유)
    if (!mat.userData.rim) {
      const mm = mat.clone();
      mm.userData.rim = true;
      const u = { value: rimCol }, k = { value: S.rim };
      mm.onBeforeCompile = (sh) => {
        sh.uniforms.uRim = u; sh.uniforms.uRimK = k;
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimK;')
          .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float rimF = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 2.5);
  totalEmissiveRadiance += uRim * rimF * uRimK;`);
      };
      mm.customProgramCacheKey = () => 'rim';
      m.material = mm;
    }
    // 외곽선: 큰 부위(몸통·머리)만 (그리기 횟수를 아끼려고)
    const ws = new THREE.Vector3(sz.x * m.scale.x, sz.y * m.scale.y, sz.z * m.scale.z);
    if (Math.max(ws.x, ws.y, ws.z) >= S.outlineMin) {
      const o = new THREE.Mesh(m.geometry, hull);
      // 부위 가운데를 기준으로 사방 같은 두께만큼 키운다
      const c = m.geometry.boundingBox!.getCenter(new THREE.Vector3());
      o.scale.set(1 + (2 * S.outline) / Math.max(0.02, ws.x), 1 + (2 * S.outline) / Math.max(0.02, ws.y), 1 + (2 * S.outline) / Math.max(0.02, ws.z));
      o.position.set(c.x * (1 - o.scale.x), c.y * (1 - o.scale.y), c.z * (1 - o.scale.z));
      o.userData.noStyle = true;
      o.raycast = () => {};
      m.add(o);
    }
  }
}

/** 가운데가 진하고 바깥으로 흐려지는 원 텍스처 */
function radialTexture(size: number, stops: [number, string][]) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, s] of stops) g.addColorStop(o, s);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
