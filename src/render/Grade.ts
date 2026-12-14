import * as THREE from 'three';

/** 색 보정 + 비네트 (EffectComposer ShaderPass용, 선형 HDR 단계에서 적용) */
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uShadow: { value: new THREE.Color(1, 1, 1) },
    uHigh: { value: new THREE.Color(1, 1, 1) },
    uSat: { value: 1 },
    uContrast: { value: 1 },
    uVignette: { value: 0.35 },
    uAspect: { value: 1 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec3 uShadow; uniform vec3 uHigh;
    uniform float uSat; uniform float uContrast; uniform float uVignette; uniform float uAspect;
    varying vec2 vUv;
    void main() {
      vec4 t = texture2D(tDiffuse, vUv);
      vec3 c = t.rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      // 어두운 곳은 그림자 색으로, 밝은 곳은 하이라이트 색으로 물들인다 (곱셈 색조)
      float k = smoothstep(0.02, 0.6, l);
      c *= mix(uShadow, uHigh, k);
      c = max(vec3(0.0), (c - 0.18) * uContrast + 0.18);
      vec2 d = (vUv - 0.5) * vec2(uAspect, 1.0);
      float vig = 1.0 - uVignette * smoothstep(0.35, 1.05, length(d) * 1.25);
      gl_FragColor = vec4(c * vig, t.a);
    }`,
};
