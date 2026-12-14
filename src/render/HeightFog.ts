import * as THREE from 'three';

/**
 * 높이 안개: 기존 거리 안개에 더해 y가 낮을수록 어두워지게 한다 (구덩이가 깊어 보이게).
 * three의 fog 셰이더 조각을 덮어쓰므로 fog를 쓰는 모든 기본 재질에 적용된다.
 */
export const HEIGHT_FOG = { top: -0.6, bottom: -5, darkness: 0.12 };

let installed = false;
export function installHeightFog() {
  if (installed) return;
  installed = true;
  const C = THREE.ShaderChunk as unknown as Record<string, string>;
  C.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying float vFogWorldY;
#endif`;
  // 뷰 행렬은 회전+이동뿐이므로 전치로 월드 좌표를 되돌린다
  C.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogWorldY = ( transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz ) ).y;
#endif`;
  C.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying float vFogWorldY;
  #ifdef FOG_EXP2
    uniform float fogDensity;
  #else
    uniform float fogNear;
    uniform float fogFar;
  #endif
#endif`;
  C.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
  float hFog = smoothstep( ${HEIGHT_FOG.top.toFixed(2)}, ${HEIGHT_FOG.bottom.toFixed(2)}, vFogWorldY );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor * ${HEIGHT_FOG.darkness.toFixed(2)}, hFog * 0.92 );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`;
}
