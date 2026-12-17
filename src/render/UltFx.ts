import * as THREE from 'three';
import { CONFIG } from '../config';
import { audio, type Sfx } from '../core/Audio';
import { ELEMENT_COLOR, type Element } from '../status/Status';
import { portraits } from '../ui/Portraits';
import { settings } from '../ui/Settings';
import { pairMastery } from '../progression/PairMastery';
import type { World } from '../core/World';
import type { Player } from '../players/Player';
import type { CameraRig } from '../core/CameraRig';

/**
 * 💥 궁극기 연출 — 방장·친구 두 화면에서 같은 함수로 똑같이 그린다.
 * 방장이 궁극기가 실제로 발동하는 순간 이벤트(UltEvt)를 만들어 보내고, 자기 화면에도 같은 이벤트로 재생한다.
 * 친구 폰은 받은 이벤트로 재생만 한다 (피해 판정 없음). seed로 돌 위치·번개 자리까지 같게.
 * 순서: ① 시전 자세(몸 빛·발밑 고리 3배) ② 화면 가장자리 번쩍·카메라 당김 ③ 컷인 ④ 범위 예고 ⑤ 원소별 본 이펙트 ⑥ 2단 효과음
 * 여기서 그리는 것은 각자 화면에서만 (파티클·예고·소리를 친구 폰으로 다시 넘기지 않는다).
 */
export interface UltEvt {
  /** 시전자 번호 (합체는 -1) */
  p: number;
  id: string;
  x: number; z: number;
  ang: number;
  seed: number;
  /** 바닥에 남는 시간 (0이면 없음) */
  d: number;
  /** 범위 반지름 (일직선은 길이) */
  r: number;
  /** 본 이펙트가 터지는 시점 (초) */
  at: number;
  /** 1이면 범위 표시가 시전자를 따라다닌다 */
  f: number;
  /** 1이면 Lv10 궁극기 진화: 이펙트 개수·크기가 커진다 */
  v?: number;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const elColor = (el: Element) => (el === 'none' ? 0xffd890 : ELEMENT_COLOR[el]);
const BOOM: Record<Element, Sfx> = { fire: 'ultBoomFire', ice: 'ultBoomIce', lightning: 'ultBoomBolt', earth: 'ultBoomEarth', wind: 'ultBoomWind', water: 'ultBoomWater', none: 'ultBoomForce' };
/** 시전자를 따라다니지 않는 '자기 주변' 궁극기 (둘 사이 가운데에 세운다) */
const FIXED_SELF = new Set(['fort', 'fortress']);
/** 궁극기 함수가 이미 예고·범위 원을 그려 친구 폰에도 보내는 것 (겹쳐 그리지 않는다) */
const OWN_TG = new Set(['meteor', 'collapse', 'storm', 'eye', 'fort', 'fortress', 'arrowRain', 'whirl', 'fireworks']);

/** 궁극기가 남는 시간과 터지는 시점 (수치는 config) */
function timing(p: Player): { d: number; at: number } {
  const id = p.ultDef.id, L = p.ultLen, P = CONFIG.paths, pre = CONFIG.ultFx.pre;
  switch (id) {
    case 'meteor': return { d: 0, at: CONFIG.fire.meteor.delay };
    case 'collapse': return { d: 0, at: CONFIG.terra.collapse.delay };
    case 'blizzard': return { d: CONFIG.ice.blizzard.duration * L, at: pre };
    case 'storm': return { d: CONFIG.nova.storm.duration * L, at: pre };
    case 'eye': return { d: CONFIG.wind.eye.duration * L * (p.has('ult+') ? CONFIG.tree.wind.eyeMul : 1), at: pre };
    case 'phoenix': return { d: P.fire.phoenix.time * (p.has('L10a') ? P.fire.ultPow : 1), at: pre };
    case 'fort': return { d: P.ice.fort.time * L, at: pre };
    case 'fence': return { d: P.nova.fence.time * L, at: pre };
    case 'fortress': return { d: P.terra.fortress.time * L, at: pre };
    case 'roar': return { d: P.warrior.roar.time * L, at: pre };
    case 'song': return { d: P.wind.song.time * L, at: pre };
    case 'arrowRain': return { d: CONFIG.owl.rain.duration * L * (p.has('L10b') ? P.owl.long10 : 1), at: pre };
    case 'moon': return { d: CONFIG.owl.moon.gap * CONFIG.owl.moon.shots, at: pre };
    case 'fireworks': return { d: CONFIG.raccoon.fireworks.rockets * CONFIG.raccoon.fireworks.every * L * (p.has('L10b') ? P.raccoon.long10 : 1), at: pre };
    case 'parade': return { d: CONFIG.raccoon.parade.duration * L * (p.has('L10b') ? P.raccoon.long10 : 1), at: pre };
    case 'tFort': return { d: CONFIG.turtle.fort.time * L * (p.has('L10b') ? P.turtle.long10 : 1), at: pre };
    case 'lifeRain': return { d: 0, at: 0.5 };
    case 'tide': return { d: CONFIG.octo.tide.range / CONFIG.octo.tide.speed, at: pre };
    case 'whirl': return { d: CONFIG.octo.whirl.duration * L * (p.has('L10b') ? P.octo.long10 : 1), at: pre };
    default: return { d: 0, at: pre };
  }
}

/** 방장: 지금 막 발동한 궁극기를 이벤트로 (궁극기 함수가 쓴 자리 계산과 같게) */
export function ultEvent(p: Player, w: World): UltEvt {
  const def = p.ultDef, aim = def.aim, i = w.players.indexOf(p);
  let x = p.x, z = p.z, r = 2.5, f = 0;
  if (aim?.kind === 'circle') {
    r = (aim.radius ?? 2.5) * p.mods.areaMul;
    if (def.id !== 'storm' || p.castAimed) {
      x = p.aimPoint.x; z = p.aimPoint.z;
      const d = Math.hypot(x - p.x, z - p.z), R = aim.range;
      if (R > 0 && d > R) { x = p.x + ((x - p.x) / d) * R; z = p.z + ((z - p.z) / d) * R; }
    }
  } else if (aim?.kind === 'line') {
    r = aim.range;
  } else {
    r = (aim?.radius ?? 2.5) * p.mods.areaMul;
    if (FIXED_SELF.has(def.id)) {
      let n = 0; x = 0; z = 0;
      for (const q of w.players) if (q.alive()) { x += q.x; z += q.z; n++; }
      if (n) { x /= n; z /= n; } else { x = p.x; z = p.z; }
    } else f = 1;
  }
  const t = timing(p);
  return { p: i, id: def.id, x: r2(x), z: r2(z), ang: r2(def.aim?.kind === 'line' ? p.aimAngle : p.facing), seed: (Math.random() * 1e9) | 0, d: r2(t.d), r: r2(r), at: r2(t.at), f, v: p.ultEvo ? 1 : 0 };
}

/** 같은 seed면 같은 수열 */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

type Prim = { mesh: THREE.Mesh; t: number; life: number; kind: 'pillar' | 'shock' | 'tornado'; x: number; y: number; z: number; r: number; h: number; spin: number };
type Chunk = { on: boolean; mode: 'fall' | 'rise' | 'orbit'; t: number; life: number; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; s: number; a: number; rad: number; land?: () => void };
type Decal = { g: THREE.Group; t: number; life: number; p: Player | null; x: number; z: number; r: number };
type Glow = { body: THREE.Mesh; ring: THREE.Mesh; t: number; ringT: number };
type Run = { t: number; q: { t: number; fn: () => void }[] };

export class UltFx {
  private ready = false;
  private glows: Glow[] = [];
  private prims: Prim[] = [];
  private decals: Decal[] = [];
  private chunks: Chunk[] = [];
  private chunkMesh!: THREE.InstancedMesh;
  private runs: Run[] = [];
  private flashEl: HTMLDivElement;
  private cuts: HTMLDivElement[] = [];
  private busyT = 0;
  /** 친구 폰: 내가 먼저 보여 준 시전 연출 (방장 이벤트가 오면 겹치지 않게) */
  private preT = [0, 0];
  private m = new THREE.Matrix4();
  private qt = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  private col = new THREE.Color();
  /** 🧪 받은 궁극기 이벤트 기록 (디버그·자동 확인용) */
  log: string[] = [];

  constructor(private scene: THREE.Scene, private rig: CameraRig, root: HTMLElement) {
    this.flashEl = Object.assign(document.createElement('div'), { className: 'ultflash' });
    root.appendChild(this.flashEl);
    for (let i = 0; i < 2; i++) {
      const c = Object.assign(document.createElement('div'), { className: `ultcut c${i}` });
      c.innerHTML = '<i></i><img alt="">';
      root.appendChild(c);
      this.cuts.push(c);
    }
  }

  /** 🚀 첫 궁극기에 멈칫하지 않게: 미리 만들어 두고 한 번 그릴 수 있게 돌려준다 */
  warmTargets(): THREE.Object3D[] {
    this.init();
    return [...this.glows.flatMap((g) => [g.body, g.ring]), ...this.prims.map((q) => q.mesh), ...this.decals.map((d) => d.g), this.chunkMesh!];
  }

  /** 처음 쓸 때 한 번만 메시를 만든다 (게임 중에는 돌려 쓴다) */
  private init() {
    if (this.ready) return;
    this.ready = true;
    const add = (g: THREE.BufferGeometry, o = 0.7) => {
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.visible = false; m.frustumCulled = false; m.renderOrder = 6;
      this.scene.add(m);
      return m;
    };
    for (let i = 0; i < 2; i++) this.glows.push({ body: add(new THREE.SphereGeometry(0.85, 12, 8), 0.5), ring: add(new THREE.RingGeometry(0.55, 0.78, 6).rotateX(-Math.PI / 2), 0.9), t: 0, ringT: 0 });
    const kinds: [Prim['kind'], number, () => THREE.BufferGeometry][] = [
      ['pillar', 3, () => new THREE.CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0)],
      ['shock', 6, () => new THREE.RingGeometry(0.82, 1, 48).rotateX(-Math.PI / 2)],
      ['tornado', 2, () => new THREE.CylinderGeometry(1, 0.22, 1, 14, 5, true).translate(0, 0.5, 0)],
    ];
    for (const [kind, n, geo] of kinds) for (let i = 0; i < n; i++) this.prims.push({ mesh: add(geo()), t: 0, life: 0, kind, x: 0, y: 0, z: 0, r: 1, h: 1, spin: 0 });
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group();
      g.add(add(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), CONFIG.ultFx.decal), add(new THREE.RingGeometry(0.95, 1, 64).rotateX(-Math.PI / 2), 0.8));
      g.children.forEach((c) => (c.visible = true));
      g.visible = false;
      this.scene.add(g);
      this.decals.push({ g, t: 0, life: 0, p: null, x: 0, z: 0, r: 1 });
    }
    const N = CONFIG.ultFx.chunks;
    this.chunkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), N);
    this.chunkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.chunkMesh.setColorAt(0, this.col.set(0xffffff));
    this.chunkMesh.frustumCulled = false;
    this.chunkMesh.visible = false;
    this.scene.add(this.chunkMesh);
    for (let i = 0; i < N; i++) this.chunks.push({ on: false, mode: 'fall', t: 0, life: 1, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, s: 1, a: 0, rad: 0 });
  }

  /** 파티클·예고·소리를 내 화면에서만 (친구 폰으로 다시 넘기지 않는다), 줄이지 않는 우선순위로 */
  private local(w: World, fn: () => void) {
    const pr = w.particles.relay, tr = w.telegraphs.relay, ar = audio.relay;
    w.particles.relay = null; w.telegraphs.relay = null; audio.relay = null; w.particles.prio = true;
    try { fn(); } finally { w.particles.relay = pr; w.telegraphs.relay = tr; audio.relay = ar; w.particles.prio = false; }
  }

  /** ①② 시전 자세 + 화면 신호 + ③ 컷인 + '휘잉' */
  private pose(w: World, i: number, mine: boolean) {
    const p = w.players[i];
    if (!p) return;
    const U = CONFIG.ultFx, col = elColor(p.element);
    p.feel('ult', CONFIG.face.ult);
    const g = this.glows[i];
    if (g) {
      g.t = U.glow; g.ringT = U.ringTime;
      (g.body.material as THREE.MeshBasicMaterial).color.setHex(col);
      (g.ring.material as THREE.MeshBasicMaterial).color.setHex(col);
    }
    this.edge(col, mine ? U.flashMine : U.flashMate);
    this.rig.pullTo(p.x, p.z);
    if (settings.cutin) this.cutin(i, p, col);
    this.local(w, () => {
      audio.playLocal('ultRise', 1);
      w.particles.ring(p.x, p.y + 0.1, p.z, col, 1.6, 24);
    });
    this.busyT = U.busy;
  }

  private edge(col: number, a: number) {
    const el = this.flashEl;
    el.style.setProperty('--uc', `#${col.toString(16).padStart(6, '0')}`);
    el.animate?.([{ opacity: a }, { opacity: 0 }], { duration: CONFIG.ultFx.flash * 1000, easing: 'ease-out' });
  }

  private cutin(i: number, p: Player, col: number) {
    const c = this.cuts[i & 1];
    const img = c.querySelector('img')!;
    const src = portraits().get(p.kind);
    if (src && img.src !== src) img.src = src;
    c.style.setProperty('--uc', `#${col.toString(16).padStart(6, '0')}`);
    const fromLeft = (i & 1) === 0, d = fromLeft ? 1 : -1;
    c.classList.toggle('right', !fromLeft);
    c.animate?.([
      { transform: `translateX(${-120 * d}%)`, opacity: 0 },
      { transform: 'translateX(0)', opacity: 1, offset: 0.25 },
      { transform: `translateX(${8 * d}%)`, opacity: 1, offset: 0.75 },
      { transform: `translateX(${60 * d}%)`, opacity: 0 },
    ], { duration: CONFIG.ultFx.cutin * 1000, easing: 'ease-out' });
  }

  /** 친구 폰: 궁극기 버튼을 누른 즉시 시전 연출만 먼저 (본 연출은 방장 이벤트로) */
  precast(w: World, i: number) {
    this.init();
    this.preT[i] = CONFIG.ultFx.preHold;
    this.pose(w, i, true);
  }

  /** 궁극기 하나 재생 (방장·친구 같은 함수) */
  play(w: World, e: UltEvt, mine: boolean) {
    this.init();
    const p = w.players[e.p];
    if (!p) return;
    this.log.push(`${e.p}:${e.id}`);
    if (this.log.length > 60) this.log.shift();
    if (this.preT[e.p] > 0) this.preT[e.p] = 0; else this.pose(w, e.p, mine);
    const el = p.element, col = elColor(el), y = w.grid.levelAt(Math.round(e.x), Math.round(e.z));
    // ④ 범위 예고 (적에게도 친구에게도 보인다)
    if (!OWN_TG.has(e.id)) this.local(w, () => {
      if (e.id === 'split') w.telegraphs.line(p.x, y, p.z, e.ang, e.r, 1.6, Math.max(0.25, e.at), col);
      else w.telegraphs.circle(e.x, y, e.z, e.r, Math.max(0.25, e.at), col, e.f ? () => p : undefined);
    });
    // 남는 궁극기: 끝날 때까지 바닥 범위 표시 (친구 폰에도 장판이 보이게)
    if (e.d > 0 && !OWN_TG.has(e.id)) this.decal(e.f ? p : null, e.x, e.z, e.r, e.d, col);
    this.runs.push(this.script(w, e, p, el, col, y));
  }

  /** 💞 합체 궁극기: 두 컷인이 가운데서 부딪힌다 */
  fusion(w: World, x: number, z: number) {
    this.init();
    const U = CONFIG.ultFx;
    w.players.forEach((p, i) => {
      if (!p.alive()) return;
      p.feel('ult', CONFIG.face.ult);
      const g = this.glows[i];
      if (g) { g.t = U.glow; g.ringT = U.ringTime; (g.body.material as THREE.MeshBasicMaterial).color.setHex(elColor(p.element)); (g.ring.material as THREE.MeshBasicMaterial).color.setHex(elColor(p.element)); }
    });
    this.log.push('-1:fusion');
    // 💞 짝 숙련: 1단계 더 큰 고리 · 2단계 무지개 고리
    const [pa, pb] = w.players, tier = pa && pb ? pairMastery.tier(pa.kind, pb.kind) : 0;
    if (tier >= 1) this.local(w, () => {
      const R = CONFIG.pairMastery.fxScale;
      w.particles.ring(x, 0.2, z, 0xffffff, 4 * R, 40);
      const cols = tier >= 2 ? [0xff6060, 0xffc040, 0x80ff80, 0x60c0ff, 0xc080ff] : [elColor(pa.element), elColor(pb.element)];
      cols.forEach((c, k) => w.particles.ring(x, 0.25 + k * 0.15, z, c, (2.4 + k * 0.6) * R, 32));
    });
    this.edge(0xffa0ff, U.flashMine);
    this.rig.pullTo(x, z);
    this.busyT = U.busy;
    if (settings.cutin) w.players.slice(0, 2).forEach((p, i) => {
      const c = this.cuts[i];
      const src = portraits().get(p.kind), img = c.querySelector('img')!;
      if (src && img.src !== src) img.src = src;
      c.style.setProperty('--uc', `#${elColor(p.element).toString(16).padStart(6, '0')}`);
      c.classList.toggle('right', i === 1);
      const d = i === 0 ? 1 : -1;
      c.animate?.([
        { transform: `translateX(${-120 * d}%)`, opacity: 0, top: '30%' },
        { transform: `translateX(${70 * d}%)`, opacity: 1, top: '30%', offset: 0.4 },
        { transform: `translateX(${62 * d}%) scale(1.12)`, opacity: 1, top: '30%', offset: 0.55 },
        { transform: `translateX(${66 * d}%) scale(1.3)`, opacity: 0, top: '30%' },
      ], { duration: U.fusionCutin * 1000, easing: 'ease-out' });
    });
    const y = w.grid.levelAt(Math.round(x), Math.round(z));
    this.local(w, () => audio.playLocal('ultRise', 1));
    this.runs.push({ t: 0, q: [{ t: U.fusionCutin * 0.45, fn: () => {
      audio.playLocal('ultBoomForce', 1);
      audio.duck(U.duck.depth, U.duck.hold);
      this.prim('shock', x, y + 0.1, z, 6, 0, 0.8, 0xffa0ff);
      this.prim('pillar', x, y, z, 1.2, 9, 0.7, 0xffffff);
    } }] });
  }

  private decal(p: Player | null, x: number, z: number, r: number, t: number, col: number) {
    const d = this.decals.find((q) => q.t <= 0) ?? this.decals[0];
    d.t = d.life = t; d.p = p; d.x = x; d.z = z; d.r = r;
    d.g.children.forEach((c) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(col));
    d.g.visible = true;
  }

  private prim(kind: Prim['kind'], x: number, y: number, z: number, r: number, h: number, life: number, col: number, spin = 0) {
    const list = this.prims.filter((q) => q.kind === kind);
    const q = list.find((o) => o.t <= 0) ?? list.reduce((a, b) => (a.t < b.t ? a : b));
    Object.assign(q, { t: life, life, x, y, z, r, h, spin });
    (q.mesh.material as THREE.MeshBasicMaterial).color.setHex(col);
    q.mesh.visible = true;
  }

  private chunk(mode: Chunk['mode'], x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, s: number, life: number, col: number, land?: () => void, rad = 0, a = 0) {
    const i = this.chunks.findIndex((c) => !c.on);
    if (i < 0) return;
    Object.assign(this.chunks[i], { on: true, mode, t: 0, life, x0, y0, z0, x1, y1, z1, s, a, rad, land });
    this.chunkMesh.setColorAt(i, this.col.setHex(col).multiplyScalar(1.4));
    if (this.chunkMesh.instanceColor) this.chunkMesh.instanceColor.needsUpdate = true;
  }

  /** ⑤⑥ 원소별 본 이펙트 시간표 (seed로 두 화면이 같은 모양) */
  private script(w: World, e: UltEvt, p: Player, el: Element, col: number, y: number): Run {
    const U = CONFIG.ultFx, R = rng(e.seed), q: Run['q'] = [], at = Math.max(0.05, e.at), V = e.v ? CONFIG.growth.evoFx : 1;
    const add = (t: number, fn: () => void) => q.push({ t, fn });
    const cx = () => (e.f ? p.x : e.x), cz = () => (e.f ? p.z : e.z);
    const r = e.id === 'split' ? 1.5 : e.r;
    const boom = () => {
      audio.playLocal(BOOM[el], 1);
      audio.duck(U.duck.depth, U.duck.hold);
      w.shake(0.7);
      this.prim('shock', cx(), y + 0.1, cz(), r * 1.25, 0, 0.6, col);
    };
    switch (el) {
      case 'fire': {
        // 하늘에서 떨어지는 불덩이들 → 가운데 불기둥
        const n = Math.round(4 * V);
        for (let k = 0; k < n; k++) {
          const a = R() * Math.PI * 2, d = R() * r * 0.75, tx = e.x + Math.cos(a) * d, tz = e.z + Math.sin(a) * d, dl = R() * 0.25;
          add(Math.max(0, at - U.fall - dl + 0.15 * k / n), () => this.chunk('fall', tx + 3.5, y + 13, tz - 3.5, tx, y + 0.3, tz, 0.8, U.fall, 0xff6010, () => this.local(w, () => {
            w.particles.burst(tx, y + 0.4, tz, 0xff8a30, 14, 4, 0.18, 0.5, 4);
            this.prim('shock', tx, y + 0.1, tz, 1.6, 0, 0.4, 0xff9a40);
          })));
        }
        add(at, () => {
          boom();
          this.prim('pillar', cx(), y, cz(), Math.max(0.8, r * 0.38), 9, 0.9, 0xff7020);
          w.particles.burst(cx(), y + 0.6, cz(), 0xffa040, 50, r * 1.4, 0.22, 0.9, 7);
          w.particles.burst(cx(), y + 0.3, cz(), 0xff4010, 30, r * 2, 0.16, 0.6, 2);
        });
        break;
      }
      case 'ice': {
        // 눈보라 소용돌이 + 솟아오르는 얼음 결정
        add(at, () => {
          boom();
          this.prim('tornado', cx(), y, cz(), r * 0.9, 4, U.life, 0x6ab8e8, 5);
          for (let k = 0; k < 10; k++) this.chunk('orbit', cx(), y, cz(), 0, 3.5, 0, 0.45 + R() * 0.3, U.life, k % 2 ? 0xd8f8ff : 0x8fd8ff, undefined, r * (0.55 + R() * 0.35), (k / 10) * Math.PI * 2);
          w.particles.burst(cx(), y + 1, cz(), 0xe8f8ff, 28, r * 1.6, 0.12, 1, 2);
          w.particles.ring(cx(), y + 0.2, cz(), 0xd8f8ff, r, 36);
        });
        break;
      }
      case 'lightning': {
        // 하늘에서 내리꽂는 번개 다발
        add(at, () => { boom(); this.prim('pillar', cx(), y, cz(), 0.5, 12, 0.35, 0xfff6a0); });
        for (let k = 0, K = Math.round(7 * V); k < K; k++) {
          const a = R() * Math.PI * 2, d = Math.sqrt(R()) * r, ox = Math.cos(a) * d, oz = Math.sin(a) * d;
          add(at + k * 0.06, () => {
            const tx = cx() + ox, tz = cz() + oz;
            w.bolt(tx + (R() - 0.5) * 2, y + 12, tz + (R() - 0.5) * 2, tx, y + 0.2, tz, 0xfff080);
            w.particles.burst(tx, y + 0.3, tz, 0xfff6a0, 10, 4, 0.14, 0.35, 3);
            this.prim('shock', tx, y + 0.1, tz, 1.2, 0, 0.3, 0xffe860);
          });
        }
        break;
      }
      case 'earth': {
        // 솟아오르는 바위 고리
        add(at, () => {
          boom();
          const n = Math.round(12 * V);
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2 + R() * 0.2, rr = r * (0.85 + R() * 0.2);
            this.chunk('rise', cx() + Math.cos(a) * rr, y - 1, cz() + Math.sin(a) * rr, 0, y + 0.9 + R() * 0.8, 0, 0.8 + R() * 0.5, U.life, k % 3 ? 0x8a6a4a : 0xc09060);
          }
          w.particles.burst(cx(), y + 0.3, cz(), 0x9a7a5a, 50, r * 2, 0.24, 1, 5);
        });
        break;
      }
      case 'wind': {
        // 거대 회오리
        add(at, () => {
          boom();
          this.prim('tornado', cx(), y, cz(), r, 7, U.life + 0.2, 0x9ef0c0, 9);
          for (let k = 0, K = Math.round(24 * V); k < K; k++) {
            const a = R() * Math.PI * 2, rr = r * (0.3 + R() * 0.7);
            w.particles.stream(cx() + Math.cos(a) * rr, y + 0.3 + R() * 4, cz() + Math.sin(a) * rr, -Math.sin(a) * 6, 2 + R() * 3, Math.cos(a) * 6, 0xc8ffe0, 0.8, 0.1);
          }
        });
        break;
      }
      default: {
        // 힘: 충격파 원 (일직선 궁극기는 선을 따라 바위가 솟는다)
        add(at, () => {
          boom();
          this.prim('pillar', cx(), y, cz(), 1, 5, 0.4, 0xfff0c0);
          this.prim('shock', cx(), y + 0.15, cz(), r * 1.6, 0, 0.8, 0xffffff);
          if (e.id === 'split') {
            const n = Math.min(14, Math.round(e.r / 0.7));
            for (let k = 1; k <= n; k++) {
              const d = (k / n) * e.r, sx = p.x + Math.sin(e.ang) * d, sz = p.z + Math.cos(e.ang) * d;
              add(at + k * 0.03, () => this.chunk('rise', sx + (R() - 0.5) * 0.6, y - 1, sz + (R() - 0.5) * 0.6, 0, y + 0.8 + R() * 0.6, 0, 0.7 + R() * 0.4, 0.9, 0xb08a5a));
            }
          }
          w.particles.burst(cx(), y + 0.5, cz(), 0xffe0a0, 40, r * 1.5, 0.2, 0.7, 4);
        });
      }
    }
    q.sort((a, b) => a.t - b.t);
    return { t: 0, q };
  }

  /** 지금 궁극기 연출 중인가 (일반 파티클을 줄이는 중) */
  get busy() { return this.busyT > 0; }

  update(dt: number, w: World) {
    if (this.preT[0] > 0) this.preT[0] -= dt;
    if (this.preT[1] > 0) this.preT[1] -= dt;
    if (this.busyT > 0) this.busyT -= dt;
    w.particles.squeeze = this.busyT > 0 ? CONFIG.ultFx.squeeze : 1;
    if (!this.ready) return;
    // 시간표
    for (let i = this.runs.length - 1; i >= 0; i--) {
      const r = this.runs[i];
      r.t += dt;
      while (r.q.length && r.q[0].t <= r.t) { const it = r.q.shift()!; this.local(w, it.fn); }
      if (!r.q.length) this.runs.splice(i, 1);
    }
    const U = CONFIG.ultFx;
    // ① 몸 빛 · 발밑 고리
    this.glows.forEach((g, i) => {
      const p = w.players[i];
      const on = !!p && g.t > 0, ringOn = !!p && g.ringT > 0;
      g.body.visible = on; g.ring.visible = ringOn;
      if (on) {
        g.t -= dt;
        const k = Math.max(0, g.t / U.glow);
        g.body.position.set(p.x, p.y + 0.75, p.z);
        g.body.scale.setScalar(0.9 + (1 - k) * 0.5);
        (g.body.material as THREE.MeshBasicMaterial).opacity = 0.55 * k;
      }
      if (ringOn) {
        g.ringT -= dt;
        const k = 1 - Math.max(0, g.ringT / U.ringTime);
        g.ring.position.set(p.x, p.y + 0.06, p.z);
        g.ring.scale.setScalar(1 + (U.ringScale - 1) * Math.min(1, k * 2));
        g.ring.rotation.y += dt * 9;
        (g.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
      }
    });
    // 기둥 · 충격파 · 회오리
    for (const q of this.prims) {
      if (q.t <= 0) { q.mesh.visible = false; continue; }
      q.t -= dt;
      const k = 1 - Math.max(0, q.t / q.life), mat = q.mesh.material as THREE.MeshBasicMaterial;
      q.mesh.position.set(q.x, q.y, q.z);
      if (q.kind === 'shock') { q.mesh.scale.setScalar(Math.max(0.05, q.r * (0.2 + 0.8 * Math.sqrt(k)))); mat.opacity = 0.9 * (1 - k); }
      else if (q.kind === 'pillar') { const rr = q.r * (1 - k * 0.6); q.mesh.scale.set(rr, q.h * Math.min(1, k * 5), rr); mat.opacity = 0.75 * (1 - k); }
      else { q.mesh.rotation.y += dt * q.spin; q.mesh.scale.set(q.r * (0.6 + 0.4 * Math.min(1, k * 4)), q.h * Math.min(1, k * 3), q.r * (0.6 + 0.4 * Math.min(1, k * 4))); mat.opacity = 0.28 * Math.min(1, (1 - k) * 3); }
      if (q.t <= 0) q.mesh.visible = false;
    }
    // 바닥 범위 표시
    for (const d of this.decals) {
      if (d.t <= 0) { d.g.visible = false; continue; }
      d.t -= dt;
      const x = d.p ? d.p.x : d.x, z = d.p ? d.p.z : d.z;
      d.g.position.set(x, (w.grid ? w.grid.levelAt(Math.round(x), Math.round(z)) : 0) + 0.07, z);
      const fade = Math.min(1, d.t / 0.4, (d.life - d.t) / 0.2);
      d.g.scale.setScalar(d.r * (1 + Math.sin(d.t * 6) * 0.02));
      const [disc, edge] = d.g.children as THREE.Mesh[];
      (disc.material as THREE.MeshBasicMaterial).opacity = CONFIG.ultFx.decal * fade;
      (edge.material as THREE.MeshBasicMaterial).opacity = 0.8 * fade;
      if (d.t <= 0) d.g.visible = false;
    }
    // 조각들
    let any = false;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      if (!c.on) { this.m.makeScale(0, 0, 0); this.chunkMesh.setMatrixAt(i, this.m); continue; }
      any = true;
      c.t += dt;
      const k = Math.min(1, c.t / c.life);
      let s = c.s;
      if (c.mode === 'fall') {
        const e = k * k;
        this.v.set(c.x0 + (c.x1 - c.x0) * e, c.y0 + (c.y1 - c.y0) * e, c.z0 + (c.z1 - c.z0) * e);
        if (k >= 1) { c.on = false; c.land?.(); s = 0; }
      } else if (c.mode === 'rise') {
        const up = Math.min(1, k * 5), down = k > 0.7 ? (k - 0.7) / 0.3 : 0;
        this.v.set(c.x0, c.y0 + (c.y1 - c.y0) * up - down * 1.6, c.z0);
        if (k >= 1) { c.on = false; s = 0; }
      } else {
        c.a += dt * 3;
        this.v.set(c.x0 + Math.cos(c.a) * c.rad, c.y0 + 0.3 + k * c.y1, c.z0 + Math.sin(c.a) * c.rad);
        s = c.s * (1 - k * 0.6);
        if (k >= 1) { c.on = false; s = 0; }
      }
      this.qt.setFromAxisAngle(this.sc.set(0.4, 1, 0.2).normalize(), c.t * 4 + i);
      this.m.compose(this.v, this.qt, this.sc.setScalar(s));
      this.chunkMesh.setMatrixAt(i, this.m);
    }
    this.chunkMesh.visible = any;
    if (any || this.chunkMesh.count) this.chunkMesh.instanceMatrix.needsUpdate = true;
  }

  /** 층이 바뀌면 남은 연출을 정리 */
  clear() {
    this.runs = [];
    this.busyT = 0;
    if (!this.ready) return;
    this.glows.forEach((g) => { g.t = g.ringT = 0; g.body.visible = g.ring.visible = false; });
    this.prims.forEach((q) => { q.t = 0; q.mesh.visible = false; });
    this.decals.forEach((d) => { d.t = 0; d.g.visible = false; });
    this.chunks.forEach((c) => (c.on = false));
    this.chunkMesh.visible = false;
  }
}
