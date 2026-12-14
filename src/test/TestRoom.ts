import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CONFIG } from '../config';
import { blockAtlas } from '../render/Atlas';
import { VoxelVolume, meshVolume, block } from '../render/VoxelMesher';
import { installHeightFog } from '../render/HeightFog';
import { lavaMaterial } from '../render/LavaMaterial';
import { GradeShader } from '../render/Grade';
import { THEMES, type ThemeId } from '../render/Themes';
import { part, type Box } from '../core/Voxel';
import { FireMage } from '../players/FireMage';
import { IceMage } from '../players/IceMage';
import type { Player } from '../players/Player';

/**
 * 그래픽 테스트 방 (?test=lava): 용암 구덩이 + 돌다리 + 횃불 2개 + 벽돌벽.
 * 본 게임과 분리된 장면에서 조명·블룸·AO·안개를 맞춰 본다.
 * ?q=low|mid|high 로 품질, ?t=초 로 시간 고정(스크린샷용).
 */
export type Quality = 'low' | 'mid' | 'high';

const B = {
  cobble: block('cobble'),
  brick: block('brick', 'brick', 'brick'),
  basalt: block('basalt'),
  slab: block('slab', 'cobble'),
  mossy: block('mossy', 'cobble'),
  deep: block('deep'),
};

/** 방 배치: x 0..W-1, z 0..D-1. 카메라는 +x,+z 쪽에서 내려다본다. 바닥 윗면 y=0 */
function buildRoom() {
  const vol = new VoxelVolume();
  const W = 18, D = 16;
  const pit = { x0: 4, x1: 12, z0: 5, z1: 10 };
  const inPit = (x: number, z: number) => x >= pit.x0 && x <= pit.x1 && z >= pit.z0 && z <= pit.z1;
  const r = (x: number, z: number) => (Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1;
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
    if (inPit(x, z)) { vol.set(x, -5, z, B.basalt); continue; }
    // 구덩이 둘레 벽은 현무암, 그 위 바닥은 자갈 (모서리는 이끼)
    vol.fill(x, -5, z, x, -2, z, B.basalt);
    const moss = Math.abs(r(x, z)) < 0.12 || (x < 3 && z < 3);
    vol.set(x, -1, z, moss ? B.mossy : B.cobble);
  }
  // 돌다리 (z 7..8, 구덩이를 가로지름) + 가운데 받침 기둥
  for (let x = pit.x0; x <= pit.x1; x++) { vol.set(x, -1, 7, B.slab); vol.set(x, -1, 8, B.slab); }
  vol.fill(8, -4, 7, 8, -2, 8, B.brick);
  // 안쪽 벽 (x=0, z=0) 4칸 높이 벽돌, 기둥이 4칸마다 튀어나온다
  for (let i = 0; i < Math.max(W, D); i++) {
    if (i < D) vol.fill(0, 0, i, 0, 3, i, B.brick);
    if (i < W) vol.fill(i, 0, 0, i, 3, 0, B.brick);
  }
  for (const z of [4, 9, 13]) vol.fill(1, 0, z, 1, 3, z, B.deep);
  for (const x of [5, 11, 15]) vol.fill(x, 0, 1, x, 3, 1, B.deep);
  // 계단식 단 (안쪽 구석): 1칸, 2칸
  vol.fill(1, 0, 1, 4, 0, 3, B.cobble);
  vol.fill(1, 1, 1, 2, 1, 2, B.cobble);
  vol.fill(2, 0, 2, 3, 0, 3, B.mossy);
  // 바깥 낮은 벽 (카메라 쪽은 1칸만)
  for (let x = 0; x < W; x++) vol.set(x, 0, D - 1, B.brick);
  for (let z = 0; z < D; z++) vol.set(W - 1, 0, z, B.brick);
  return { vol, W, D, pit };
}

/** 소품: 횃불, 사슬, 나무 상자 (복셀 상자 묶음) */
function torch(x: number, y: number, z: number, nx: number, nz: number) {
  const g = new THREE.Group();
  const stick: Box[] = [
    [0, -0.18, 0, 0.1, 0.42, 0.1, 0x5a3a1e],
    [0, 0.02, 0, 0.16, 0.06, 0.16, 0x3a3a40],
    [-nx * 0.14, -0.3, -nz * 0.14, 0.08 + Math.abs(nz) * 0.2, 0.08, 0.08 + Math.abs(nx) * 0.2, 0x2a2a30],
  ];
  g.add(part(stick, new THREE.MeshLambertMaterial({ vertexColors: true })));
  const flame = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.14), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.9, 0.5) }));
  flame.position.y = 0.14;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.12, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5, 2.2) }));
  core.position.y = 0.12;
  g.add(flame, core);
  g.position.set(x, y, z);
  g.rotation.z = nx * 0.35; g.rotation.x = -nz * 0.35;
  return { g, flame };
}
function chain(x: number, top: number, z: number, len: number) {
  const boxes: Box[] = [];
  for (let i = 0; i < len; i++) {
    const y = top - i * 0.16;
    boxes.push(i % 2 ? [0, y, 0, 0.04, 0.14, 0.1, 0x4a4a52] : [0, y, 0, 0.1, 0.14, 0.04, 0x5a5a64]);
  }
  boxes.push([0, top - len * 0.16, 0, 0.16, 0.06, 0.16, 0x3a3a42]);
  const m = part(boxes, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.position.set(x, 0, z);
  return m;
}
function crate(x: number, y: number, z: number, s = 0.8) {
  const h = s / 2, t = 0.08, wood = 0x8a5a2e, dark = 0x4a2e16, plank = 0x9a6a38;
  const boxes: Box[] = [[0, h, 0, s - 0.04, s - 0.04, s - 0.04, plank]];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) boxes.push([sx * (h - t / 2), h, sz * (h - t / 2), t, s, t, dark]);
  for (const sy of [0, 1]) for (const sx of [-1, 1]) boxes.push([sx * (h - t / 2), sy * (s - t) + t / 2, 0, t, t, s, wood], [0, sy * (s - t) + t / 2, sx * (h - t / 2), s, t, t, wood]);
  boxes.push([0, h, h + 0.005, s * 0.9, t, 0.02, dark], [h + 0.005, h, 0, 0.02, t, s * 0.9, dark]);
  const m = part(boxes, new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.position.set(x, y, z);
  m.rotation.y = (x * 7 + z) % 3 * 0.15;
  return m;
}

/** 저렴한 깜빡임 노이즈 (사인파 합) */
const flick = (t: number, s: number) => 0.78 + 0.12 * Math.sin(t * 9.1 + s) + 0.07 * Math.sin(t * 23.7 + s * 2.3) + 0.05 * Math.sin(t * 41.3 + s * 5.1);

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
  const { vol, W, D, pit } = buildRoom();
  const cx = W / 2 - 0.5, cz = D / 2 - 0.5;

  // 블록: 아틀라스 텍스처 + 정점 AO
  const blockMat = new THREE.MeshLambertMaterial({ map: blockAtlas(), vertexColors: true });
  for (const g of meshVolume(vol)) {
    const m = new THREE.Mesh(g, blockMat);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  // 용암 면
  const lava = lavaMaterial();
  const lavaGeo = new THREE.PlaneGeometry(pit.x1 - pit.x0 + 1, pit.z1 - pit.z0 + 1).rotateX(-Math.PI / 2);
  const lavaMesh = new THREE.Mesh(lavaGeo, lava);
  lavaMesh.position.set((pit.x0 + pit.x1) / 2, -2.35, (pit.z0 + pit.z1) / 2);
  scene.add(lavaMesh);

  // ── 조명 ──
  scene.add(new THREE.HemisphereLight(theme.sky, theme.ground, theme.hemi));
  const moon = new THREE.DirectionalLight(theme.sun, theme.sunInt);
  moon.position.set(cx - 10, 22, cz + 4);
  moon.target.position.set(cx, 0, cz);
  moon.castShadow = quality !== 'low';
  moon.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  const sc = moon.shadow.camera;
  sc.left = sc.bottom = -14; sc.right = sc.top = 14; sc.near = 1; sc.far = 60;
  moon.shadow.radius = 3; moon.shadow.normalBias = 0.03;
  scene.add(moon, moon.target);

  const flickers: { l: THREE.PointLight; base: number; seed: number; speed: number; flame?: THREE.Object3D }[] = [];
  // 용암 빛 (천천히 일렁임)
  for (const [lx, lz] of [[6, 7.5], [10.5, 7.5]]) {
    const l = new THREE.PointLight(0xff5a14, 22, 12, 1.5);
    l.position.set(lx, -1.2, lz);
    scene.add(l);
    flickers.push({ l, base: 22, seed: lx, speed: 0.25 });
  }
  // 횃불 2개 (안쪽 벽)
  const torches = [torch(0.62, 2.1, 6.5, 1, 0), torch(8.5, 2.1, 0.62, 0, 1)];
  torches.forEach((t, i) => {
    scene.add(t.g);
    const l = new THREE.PointLight(0xff8a3a, 22, 12, 1.4);
    l.position.copy(t.g.position).add(new THREE.Vector3(i === 0 ? 0.45 : 0, 0.3, i === 1 ? 0.45 : 0));
    scene.add(l);
    flickers.push({ l, base: 22, seed: i * 10 + 3, speed: 1, flame: t.flame });
  });

  // 소품
  scene.add(chain(0.62, 3.8, 3, 9), chain(0.62, 3.8, 10.5, 6), chain(13.5, 3.8, 0.62, 8));
  scene.add(crate(14.5, 0, 2.5), crate(15.4, 0, 2.6, 0.7), crate(14.8, 0.8, 2.5, 0.6), crate(2.2, 1, 1.2, 0.7));

  // 플레이어 (조명 확인용, 제자리 대기 동작)
  const players: Player[] = [new FireMage(0), new IceMage(1)];
  const spots = [[6.6, 7.6, 0.9], [13.2, 11.5, -2.3]];
  const charLight = [0xff7a30, 0x6ad8ff];
  players.forEach((p, i) => {
    p.x = spots[i][0]; p.z = spots[i][1];
    p.group.position.set(p.x, 0, p.z);
    p.group.rotation.y = spots[i][2];
    p.group.traverse((o) => { o.castShadow = true; });
    scene.add(p.group);
    const l = new THREE.PointLight(charLight[i], 9, 7, 1.4);
    l.position.set(p.x, 1.4, p.z);
    scene.add(l);
  });

  // 불티 입자 (용암에서 피어올라 사라짐)
  const EMBERS = quality === 'low' ? 60 : 160;
  const eGeo = new THREE.BufferGeometry();
  const ePos = new Float32Array(EMBERS * 3), eLife = new Float32Array(EMBERS);
  const spawn = (i: number, initial: boolean) => {
    ePos[i * 3] = pit.x0 - 0.5 + Math.random() * (pit.x1 - pit.x0 + 1);
    ePos[i * 3 + 1] = -2.3 + (initial ? Math.random() * 4 : 0);
    ePos[i * 3 + 2] = pit.z0 - 0.5 + Math.random() * (pit.z1 - pit.z0 + 1);
    eLife[i] = 0.4 + Math.random() * 0.6;
  };
  for (let i = 0; i < EMBERS; i++) spawn(i, true);
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: new THREE.Color(3, 1.1, 0.25), size: 0.07, sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
  scene.add(embers);

  scene.fog = new THREE.Fog(theme.fog, 1, 2);

  // ── 카메라: 두 플레이어 중간을 55° 위에서 ──
  const cam = new THREE.PerspectiveCamera(CONFIG.camera.fovDeg, 1, 0.5, 200);
  const pitch = THREE.MathUtils.degToRad(CONFIG.camera.pitchDeg), yaw = THREE.MathUtils.degToRad(CONFIG.camera.yawDeg);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const focus = new THREE.Vector3((players[0].x + players[1].x) / 2, 0, (players[0].z + players[1].z) / 2);
  let distance = 30;
  const place = () => {
    const aspect = window.innerWidth / window.innerHeight;
    cam.aspect = aspect;
    const h = Math.max(15, (15 * 0.84) / aspect);
    distance = h / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    cam.position.copy(focus).addScaledVector(dir, distance);
    cam.lookAt(focus);
    cam.updateProjectionMatrix();
    (scene.fog as THREE.Fog).near = distance + 6;
    (scene.fog as THREE.Fog).far = distance + 30;
  };
  place();

  // ── 후처리 ──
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
    lava.uniforms.uTime.value = t;
    for (const f of flickers) {
      const k = f.speed < 1 ? 0.85 + 0.15 * Math.sin(t * 0.9 + f.seed) : flick(t, f.seed);
      f.l.intensity = f.base * k;
      if (f.flame) f.flame.scale.set(1, 0.8 + k * 0.35, 1);
    }
    for (let i = 0; i < EMBERS; i++) {
      eLife[i] -= dt * 0.35;
      ePos[i * 3 + 1] += dt * (0.6 + (i % 5) * 0.12);
      ePos[i * 3] += Math.sin(t * 1.7 + i) * dt * 0.25;
      if (eLife[i] <= 0 || ePos[i * 3 + 1] > 3.5) spawn(i, false);
    }
    eGeo.attributes.position.needsUpdate = true;
    players.forEach((p, i) => { p.body.position.y = Math.sin(t * 3 + i) * 0.02; });
    if (composer) composer.render(); else renderer.render(scene, cam);
    requestAnimationFrame(frame);
  };
  frame();
  (window as unknown as { __testRoom: unknown }).__testRoom = { renderer, scene, ready: true };
}
