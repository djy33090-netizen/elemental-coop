import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CONFIG } from '../config';
import { blockAtlas } from '../render/Atlas';
import { meshVolume } from '../render/VoxelMesher';
import { installHeightFog } from '../render/HeightFog';
import { lavaMaterial, waterMaterial } from '../render/LavaMaterial';
import { GradeShader } from '../render/Grade';
import { AmbientParticles } from '../render/Ambient';
import { THEMES, type ThemeId } from '../render/Themes';
import { createPlayer } from '../content/characters';
import type { Player } from '../players/Player';
import { buildTestRoom, type LightSpec } from './rooms';

/**
 * 그래픽 테스트 방 (?test=lava|ice|forest): 본 게임과 분리된 장면에서
 * 조명·블룸·AO·안개를 맞춰 본다. ?q=low|mid|high 로 품질, ?t=초 로 시간 고정(스크린샷용).
 */
export type Quality = 'low' | 'mid' | 'high';

/** 저렴한 깜빡임 노이즈 (사인파 합) */
const flick = (t: number, s: number) => 0.78 + 0.12 * Math.sin(t * 9.1 + s) + 0.07 * Math.sin(t * 23.7 + s * 2.3) + 0.05 * Math.sin(t * 41.3 + s * 5.1);
function lightLevel(l: LightSpec, t: number, seed: number) {
  if (l.mode === 'flicker') return flick(t, seed);
  if (l.mode === 'slow') return 0.85 + 0.15 * Math.sin(t * 0.9 + seed);
  return 0.8 + 0.2 * Math.sin(t * 1.6 + seed);
}

export function runTestRoom(container: HTMLElement, themeId: ThemeId, quality: Quality, fixedT: number | null) {
  installHeightFog();
  const theme = THEMES[themeId];
  const renderer = new THREE.WebGLRenderer({ antialias: quality !== 'low', powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality === 'high' ? 2 : quality === 'mid' ? 1.5 : 1));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = theme.exposure;
  renderer.shadowMap.enabled = quality !== 'low';
  renderer.shadowMap.type = THREE.PCFShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(theme.fog);
  const room = buildTestRoom(themeId);
  const cx = room.W / 2 - 0.5, cz = room.D / 2 - 0.5;

  // 블록: 아틀라스 텍스처 + 정점 AO
  const blockMat = new THREE.MeshLambertMaterial({ map: blockAtlas(), vertexColors: true });
  for (const g of meshVolume(room.vol)) {
    const m = new THREE.Mesh(g, blockMat);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  // 액체 면 (용암/물)
  let liquidMat: THREE.ShaderMaterial | null = null;
  if (room.liquid) {
    const L = room.liquid;
    liquidMat = L.kind === 'lava' ? lavaMaterial() : waterMaterial();
    const geo = new THREE.PlaneGeometry(L.x1 - L.x0 + 1, L.z1 - L.z0 + 1).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, liquidMat);
    m.position.set((L.x0 + L.x1) / 2, L.y, (L.z0 + L.z1) / 2);
    scene.add(m);
  }

  // ── 조명: 아주 어두운 환경광 + 그림자를 만드는 주 광원 하나 + 발광체들 ──
  scene.add(new THREE.HemisphereLight(theme.sky, theme.ground, theme.hemi));
  const sun = new THREE.DirectionalLight(theme.sun, theme.sunInt);
  sun.position.set(cx - 10, 22, cz + 4);
  sun.target.position.set(cx, 0, cz);
  sun.castShadow = quality !== 'low';
  const sm = quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(sm, sm);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -14; sc.right = sc.top = 14; sc.near = 1; sc.far = 60;
  sun.shadow.radius = 3; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);

  // 품질별 정적 광원 수 제한 (밝은 것부터)
  const maxStatic = quality === 'high' ? 10 : quality === 'mid' ? 6 : 4;
  const specs = [...room.lights].sort((a, b) => b.intensity - a.intensity).slice(0, maxStatic);
  const lights = specs.map((s, i) => {
    const l = new THREE.PointLight(s.color, s.intensity, s.distance, 1.4);
    l.position.set(s.x, s.y, s.z);
    scene.add(l);
    return { l, s, seed: i * 7.3 + s.x };
  });
  for (const p of room.props) scene.add(p);

  // 플레이어 (조명 확인용, 제자리 대기) + 캐릭터 조명
  const players: Player[] = [createPlayer('fire', 0), createPlayer('ice', 1)];
  const charLight = [0xff7a30, 0x6ad8ff];
  players.forEach((p, i) => {
    const [x, z, rot] = room.spots[i];
    p.x = x; p.z = z;
    p.group.position.set(x, 0, z);
    p.group.rotation.y = rot;
    p.group.traverse((o) => { o.castShadow = true; });
    scene.add(p.group);
    const l = new THREE.PointLight(charLight[i], 9, 7, 1.4);
    l.position.set(x, 1.4, z);
    scene.add(l);
  });

  // 지역 입자
  const counts = { embers: 160, snow: 260, fireflies: 50, rain: 260, dust: 120, sparkle: 70, spores: 60 };
  const ambient = new AmbientParticles(theme.particles, Math.round(counts[theme.particles] * (quality === 'low' ? 0.4 : 1)), room.particleArea);
  scene.add(ambient.points);

  scene.fog = new THREE.Fog(theme.fog, 1, 2);

  // ── 카메라: 두 플레이어 중간을 55° 위에서 ──
  const cam = new THREE.PerspectiveCamera(CONFIG.camera.fovDeg, 1, 0.5, 200);
  const pitch = THREE.MathUtils.degToRad(CONFIG.camera.pitchDeg), yaw = THREE.MathUtils.degToRad(CONFIG.camera.yawDeg);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const focus = new THREE.Vector3((players[0].x + players[1].x) / 2, 0, (players[0].z + players[1].z) / 2);
  const place = () => {
    const aspect = window.innerWidth / window.innerHeight;
    cam.aspect = aspect;
    const h = Math.max(15, (15 * 0.84) / aspect);
    const distance = h / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.position.copy(focus).addScaledVector(dir, distance);
    cam.lookAt(focus);
    cam.updateProjectionMatrix();
    (scene.fog as THREE.Fog).near = distance + 6;
    (scene.fog as THREE.Fog).far = distance + 30;
  };
  place();

  // ── 후처리 (낮음: 없음 / 중간: 블룸+색보정 / 높음: +AO) ──
  let composer: EffectComposer | null = null;
  const grade = new ShaderPass(GradeShader);
  if (quality !== 'low') {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, cam));
    if (quality === 'high') {
      const ao = new GTAOPass(scene, cam, window.innerWidth, window.innerHeight);
      ao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1, thickness: 1, scale: 1, samples: 12, distanceFallOff: 1 });
      ao.blendIntensity = 0.6;
      composer.addPass(ao);
    }
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), theme.bloom, 0.55, 0.92));
    const u = grade.uniforms;
    u.uShadow.value.setRGB(...theme.grade.shadow);
    u.uHigh.value.setRGB(...theme.grade.high);
    u.uSat.value = theme.grade.sat;
    u.uContrast.value = theme.grade.contrast;
    u.uVignette.value = theme.grade.vignette;
    composer.addPass(grade);
    composer.addPass(new OutputPass());
  }
  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer?.setSize(window.innerWidth, window.innerHeight);
    grade.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
    place();
  };
  window.addEventListener('resize', resize);
  resize();

  const timer = new THREE.Timer();
  let t = fixedT ?? 0;
  const frame = () => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    if (fixedT === null) t += dt;
    if (liquidMat) liquidMat.uniforms.uTime.value = t;
    for (const { l, s, seed } of lights) {
      const k = lightLevel(s, t, seed);
      l.intensity = s.intensity * k;
      if (s.flame) s.flame.scale.set(1, 0.8 + k * 0.35, 1);
    }
    ambient.update(fixedT === null ? dt : 0.016);
    players.forEach((p, i) => { p.body.position.y = Math.sin(t * 3 + i) * 0.02; });
    if (composer) composer.render(); else renderer.render(scene, cam);
    requestAnimationFrame(frame);
  };
  frame();
  (window as unknown as { __testRoom: unknown }).__testRoom = { renderer, scene, ready: true };
}
