import * as THREE from 'three';

/**
 * 용암 표면: 월드 좌표를 16px 격자로 양자화한 fbm 노이즈가 천천히 일렁인다.
 * 색은 1보다 큰 HDR 값이라 블룸이 잡는다.
 */
export function lavaMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGlow: { value: 1.25 } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uGlow;
      varying vec3 vW;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main() {
        vec2 p = floor(vW.xz * 16.0) / 16.0;              // 픽셀 질감
        float t = uTime * 0.25;
        vec2 q = vec2(fbm(p * 0.9 + vec2(t, -t * 0.7)), fbm(p * 0.9 + vec2(-t * 0.6, t) + 3.3));
        float v = fbm(p * 1.3 + q * 1.8 + t * 0.3);
        v = floor(v * 7.0) / 7.0;                         // 계단식 색 띠
        vec3 dark = vec3(0.22, 0.03, 0.01);
        vec3 mid = vec3(1.0, 0.32, 0.03);
        vec3 hot = vec3(1.6, 1.05, 0.25);
        vec3 c = mix(dark, mid, smoothstep(0.42, 0.58, v));
        c = mix(c, hot, smoothstep(0.64, 0.8, v));
        gl_FragColor = vec4(c * uGlow, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
