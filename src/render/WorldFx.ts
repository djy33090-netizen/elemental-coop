import * as THREE from 'three';
import { CONFIG } from '../config';

/**
 * 지형 재질 공통 효과 (셰이더 덧붙이기):
 *  1) 캐릭터를 가리는 높은 지형은 듬성듬성 지워(디더링) 약 30%만 보이게
 *  2) 아직 안 가 본 방은 어둡게 (칸별 밝기 텍스처)
 */
export const worldFx = {
  uniforms: {
    uCut0: { value: new THREE.Vector4(0, -100, 0, 0) }, // xyz = 캐릭터 위치, w = 1이면 켬
    uCut1: { value: new THREE.Vector4(0, -100, 0, 0) },
    uCam: { value: new THREE.Vector3() },
    uCutR: { value: CONFIG.view.cutRadius },
    uCutKeep: { value: CONFIG.view.cutKeep },
    uDark: { value: null as THREE.DataTexture | null },
    uDarkOn: { value: 0 },
    uDarkSize: { value: new THREE.Vector2(1, 1) },
  },
};

/** 지형·장식 재질에 효과를 붙인다 (같은 셰이더를 공유하도록 캐시 키 고정) */
export function patchWorldMaterial<T extends THREE.Material>(mat: T): T {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, worldFx.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vec4 fxw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    fxw = instanceMatrix * fxw;
  #endif
  vWPos = (modelMatrix * fxw).xyz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos;
uniform vec4 uCut0; uniform vec4 uCut1; uniform vec3 uCam; uniform float uCutR; uniform float uCutKeep;
uniform sampler2D uDark; uniform float uDarkOn; uniform vec2 uDarkSize;
bool fxCut(vec4 P) {
  if (P.w < 0.5 || vWPos.y < P.y + 0.55) return false;
  vec3 a = P.xyz + vec3(0.0, 0.9, 0.0);
  vec3 ab = uCam - a;
  float t = clamp(dot(vWPos - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(vWPos - (a + ab * t)) < uCutR;
}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  if (fxCut(uCut0) || fxCut(uCut1)) {
    float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (ign > uCutKeep) discard;
  }`)
      .replace('#include <tonemapping_fragment>', `if (uDarkOn > 0.5) {
    vec2 duv = (vWPos.xz + 0.5) / uDarkSize;
    gl_FragColor.rgb *= texture2D(uDark, duv).r;
  }
  #include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => 'worldfx-' + mat.type;
  return mat;
}

/** 캐릭터 실루엣: 지형에 가려진 부분만 단색으로 보인다 */
export function addSilhouette(root: THREE.Object3D, color: number) {
  const mat = new THREE.MeshBasicMaterial({ color, depthFunc: THREE.GreaterDepth, depthWrite: false });
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && o.material instanceof THREE.MeshLambertMaterial && !o.userData.ghost) meshes.push(o);
  });
  for (const m of meshes) {
    const g = new THREE.Mesh(m.geometry, mat);
    g.userData.ghost = true;
    g.renderOrder = 1; // 지형 다음, 캐릭터 몸보다 먼저
    g.frustumCulled = false;
    m.renderOrder = 2;
    m.add(g);
  }
}
