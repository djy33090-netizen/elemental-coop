import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { boxesGeometry, type Box } from '../core/Voxel';
import { createPlayer, type CharacterId } from '../content/characters';
import { STALLS, LETTERS, type StallDef } from '../content/town';
import { REGIONS } from '../content/regions';
import { ARTIFACTS, ARTIFACT_IDS, RARITY_NAME, artPower, type ArtifactId } from '../content/artifacts';
import { worldSave } from '../progression/RunSave';
import { armory } from '../progression/Armory';
import { meta } from '../progression/Meta';
import { townSave } from '../progression/TownSave';
import { records } from '../progression/Records';
import { josa } from './josa';
import { CHARACTERS } from '../content/characters';
import { PATH_SKINS, PAIR_SKINS, SKINS, PETS } from '../content/cosmetics';
import { PATHS } from '../content/paths';
import { cosmetics } from '../progression/Cosmetics';
import { achievements } from '../progression/Achievements';
import { ACHIEVEMENTS } from '../content/achievements';
import { skinPlayer } from '../players/Skin';
import { Pet } from '../coop/Pet';
import { wellSave, wellReward, dailySeed, friendDaily, WELL_NAME, WELL_ICON, type WellMode } from '../progression/Well';
import type { Player } from '../players/Player';
import type { PlayerCommand } from '../core/Input';

const S2 = Math.SQRT1_2;
const h = (tag: string, cls: string, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };

/**
 * 🏫 학교 마을 (판 사이 거점): 걸어 다니며 구한 주민들의 가게에 들른다.
 * 던전과 따로 그리는 작은 장면 (자기 카메라·조명). 출발 포탈 → 출발 전 화면(캐릭터 고르기).
 */
export class Town {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  readonly el = h('div', 'town');
  private walker: Player;
  private kind: CharacterId;
  private pet: Pet | null = null;
  private x = 0;
  private z = 4;
  private target: { x: number; z: number } | null = null;
  private t = 0;
  private labels: { s: StallDef; el: HTMLElement; open: boolean }[] = [];
  private near: StallDef | null = null;
  private panel: HTMLElement | null = null;
  private portalRing = new THREE.Group();
  private water: THREE.Mesh | null = null;
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private v = new THREE.Vector3();
  private v2 = new THREE.Vector2();
  private coinEl: HTMLElement;
  done = false;
  onDepart: () => void = () => {};
  onBack: () => void = () => {};
  onFountain: () => void = () => {};
  onWell: (m: WellMode, threat: number) => void = () => {};
  private keyHandler = (e: KeyboardEvent) => { if (e.key === 'Escape' && this.panel) { e.stopPropagation(); this.closePanel(); } };
  private clickHandler = (e: PointerEvent) => this.tapGround(e);

  constructor(parent: HTMLElement, kind: CharacterId, private canvas: HTMLElement, touch: boolean) {
    this.scene.background = new THREE.Color(0xa8d4f0);
    this.scene.fog = new THREE.Fog(0xa8d4f0, 30, 70);
    this.scene.add(new THREE.HemisphereLight(0xf0f6ff, 0x8a7a58, 1.4));
    const sun = new THREE.DirectionalLight(0xfff0d0, 1.6);
    sun.position.set(8, 14, 6);
    this.scene.add(sun);
    this.build();
    this.walker = createPlayer(kind, 0);
    this.kind = kind;
    skinPlayer(this.walker, cosmetics.skinFor(kind));
    this.scene.add(this.walker.group);
    this.refreshPet();
    achievements.check();
    this.el.innerHTML = `
      <div class="town-top"><div class="town-title">🏫 학교 마을</div><div class="town-sub">구한 주민들이 돌아와 가게를 열었다 · ${touch ? '바닥을 눌러 걷고, 가게 이름을 눌러 들어가기' : 'WASD·클릭으로 걷기 · F / Space 들어가기'}</div></div>
      <div class="town-coins"></div>
      <button class="town-back">← 처음으로</button>`;
    this.coinEl = this.el.querySelector('.town-coins')!;
    this.el.querySelector('.town-back')!.addEventListener('click', (e) => { e.stopPropagation(); this.onBack(); });
    for (const s of STALLS) {
      const open = this.isOpen(s);
      const b = h('button', `town-label ${s.kind}${open ? '' : ' dark'}`, `${s.icon} ${this.stallName(s)}${open ? '' : ' <small>불 꺼짐</small>'}`);
      b.addEventListener('click', (e) => { e.stopPropagation(); this.target = { x: s.x, z: s.z + 1.6 }; if (Math.hypot(this.x - s.x, this.z - s.z) < CONFIG.town.talkRange + 1) this.openStall(s); });
      this.el.append(b);
      this.labels.push({ s, el: b, open });
    }
    parent.appendChild(this.el);
    canvas.addEventListener('pointerdown', this.clickHandler);
    window.addEventListener('keydown', this.keyHandler, true);
    this.resize();
    this.refreshCoins();
  }

  /** 주민을 구했으면 가게가 열린다 (포탈·샘은 늘 열림, 두루는 엔딩을 봐야 깨어남) */
  private isOpen(s: StallDef) { return s.kind === 'portal' || (s.kind === 'well' ? Town.wellOpen() : this.rescued(s)); }
  /** 깊은 우물: 엔딩(쿠키 장면)을 본 뒤에 열린다 */
  static wellOpen() { return records.get().clears > 0 || worldSave.has('scenes', 'post_credits'); }
  private rescued(s: StallDef) { return !s.region || worldSave.has('rescued', s.region); }
  private stallName(s: StallDef) {
    const r = s.region ? REGIONS.find((q) => q.id === s.region) : null;
    if (s.kind === 'portal' && r?.resident && this.rescued(s)) return `${s.title} · ${r.resident.name}`;
    return s.title;
  }
  private refreshCoins() { this.coinEl.innerHTML = `🔮 공명 조각 <b>${meta.stars}</b> · 🍧 빙수 ${townSave.data.ice}/${CONFIG.town.ice.max}`; }

  // ───────── 장면 ─────────
  private build() {
    const ground: Box[] = [];
    for (let x = -15; x <= 15; x++) for (let z = -15; z <= 12; z++) {
      const d = Math.hypot(x, z);
      if (d > 16) continue;
      const k = ((x * 7 + z * 13) & 3) / 40;
      const path = d < 3.2 || Math.abs(x) < 1.2 || Math.abs(z - 1.5) < 1 || Math.abs(d - 7.5) < 0.9;
      ground.push([x, -0.25, z, 1, 0.5, 1, path ? new THREE.Color(0.62 + k, 0.58 + k, 0.5 + k).getHex() : new THREE.Color(0.36 + k, 0.62 + k, 0.3).getHex()]);
    }
    // 무너진 원소 학교 (뒤쪽)
    const school: Box[] = [
      [0, 3, -17, 18, 6, 4, 0xd8cdb8], [0, 6.6, -17, 19, 1.2, 4.6, 0x9a5a4a], [0, 8.2, -17, 6, 2.2, 3, 0xd8cdb8], [0, 9.8, -17, 6.6, 1, 3.4, 0x9a5a4a],
      [-5, 2.4, -14.9, 1.4, 2, 0.1, 0x6a8ab0], [5, 2.4, -14.9, 1.4, 2, 0.1, 0x6a8ab0], [0, 1.3, -14.9, 2, 2.6, 0.1, 0x6a4a30],
      [7.5, 6.9, -16.5, 2.2, 0.8, 2, 0x5a5048], // 무너진 지붕 귀퉁이
    ];
    // 나무와 가로등
    const deco: Box[] = [];
    for (const [x, z] of [[-13, -4], [13, -4], [-12, 8], [-14, 2], [8, -12], [-8, -13], [13, -10], [-4, 12]]) {
      deco.push([x, 0.9, z, 0.5, 1.8, 0.5, 0x6a4a2a], [x, 2.4, z, 2, 1.6, 2, 0x4a9a3a], [x, 3.4, z, 1.2, 0.8, 1.2, 0x5aaa48]);
    }
    const m = new THREE.Mesh(boxesGeometry([...ground, ...school, ...deco]), new THREE.MeshLambertMaterial({ vertexColors: true }));
    this.scene.add(m);
    for (const s of STALLS) this.buildStall(s);
  }

  private buildStall(s: StallDef) {
    const open = this.isOpen(s);
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    const c = open ? s.color : 0x707070;
    const dim = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k).getHex();
    let boxes: Box[] = [];
    if (s.kind === 'fountain') {
      boxes = [[0, 0.25, 0, 3.2, 0.5, 3.2, 0xb8b0a0], [0, 0.55, 0, 0.6, 1.1, 0.6, 0xc8c0b0], [0, 1.25, 0, 1, 0.2, 1, 0xb8b0a0]];
      const water = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.12, 2.7), new THREE.MeshBasicMaterial({ color: 0x6ad0ff, transparent: true, opacity: 0.85 }));
      water.position.y = 0.48;
      g.add(water);
      this.water = water;
    } else if (s.kind === 'portal') {
      boxes = [[0, 0.1, 0, 3.4, 0.2, 3.4, 0x8a8090], [-1.5, 1.6, 0, 0.4, 3.2, 0.5, 0x6a6080], [1.5, 1.6, 0, 0.4, 3.2, 0.5, 0x6a6080], [0, 3.35, 0, 3.4, 0.4, 0.6, 0x6a6080]];
      const ring: Box[] = [];
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ring.push([Math.cos(a) * 1.1, Math.sin(a) * 1.1, 0, 0.25, 0.25, 0.15, 0xc8a0ff]); }
      this.portalRing.add(new THREE.Mesh(boxesGeometry(ring), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.5, 1.5, 1.5) })));
      this.portalRing.position.set(0, 1.7, 0);
      g.add(this.portalRing);
    } else if (s.kind === 'well') {
      boxes = [[0, 0.4, 0, 2.6, 0.8, 2.6, 0x7a7488], [0, 0.82, 0, 1.8, 0.06, 1.8, open ? 0x140a24 : 0x8a8490],
        [-1.1, 1.6, 0, 0.25, 2.4, 0.25, 0x5a4a3a], [1.1, 1.6, 0, 0.25, 2.4, 0.25, 0x5a4a3a], [0, 2.85, 0, 2.6, 0.2, 0.4, 0x5a4a3a], [0, 2.3, 0, 0.3, 0.6, 0.3, 0x8a6a48]];
      if (open) boxes.push([0, 0.86, 0, 0.3, 0.04, 0.3, 0xc8a0ff]);
    } else if (s.kind === 'observatory') {
      boxes = [[0, 2, 0, 2.6, 4, 2.6, open ? 0xd8d0c0 : 0x8a8a8a], [0, 4.4, 0, 2.2, 0.8, 2.2, dim(c, 0.8)], [0.6, 4.9, 0.6, 0.5, 0.5, 1.4, 0x404850], [0, 0.9, 1.31, 0.9, 1.8, 0.05, 0x5a4030]];
    } else if (s.kind === 'mail') {
      boxes = [[0, 0.6, 0, 0.3, 1.2, 0.3, 0x5a4a3a], [0, 1.45, 0, 0.9, 0.7, 0.6, open ? 0xd04040 : 0x6a6a6a], [0, 1.85, 0, 1, 0.12, 0.7, dim(c, 0.9)]];
    } else if (s.kind === 'garden') {
      boxes = [[0, 0.15, 0, 3, 0.3, 2.2, 0x6a4a2a]];
      if (open) for (let i = 0; i < 8; i++) boxes.push([-1.1 + (i % 4) * 0.75, 0.45, -0.5 + Math.floor(i / 4) * 1, 0.25, 0.3, 0.25, [0xff80a0, 0xffe060, 0xb080ff, 0xff9050][i % 4]]);
      else boxes.push([0, 0.4, 0, 2.6, 0.2, 1.8, 0x5a5040]);
    } else {
      // 가게: 진열대 + 기둥 + 줄무늬 천막
      boxes = [
        [0, 0.5, 0.6, 2.8, 1, 0.8, open ? 0xa07850 : 0x606060],
        [-1.3, 1.4, -0.4, 0.2, 2.8, 0.2, 0x6a4a2a], [1.3, 1.4, -0.4, 0.2, 2.8, 0.2, 0x6a4a2a], [-1.3, 1.4, 0.9, 0.2, 2.8, 0.2, 0x6a4a2a], [1.3, 1.4, 0.9, 0.2, 2.8, 0.2, 0x6a4a2a],
        [0, 0.9, -0.6, 2.8, 1.8, 0.2, open ? 0x8a6a48 : 0x555555],
      ];
      for (let i = 0; i < 5; i++) boxes.push([-1.2 + i * 0.6, 2.95, 0.25, 0.6, 0.25, 1.9, i % 2 ? 0xf8f0e0 : c]);
      if (open) for (let i = 0; i < 3; i++) boxes.push([-0.8 + i * 0.8, 1.12, 0.6, 0.35, 0.25, 0.35, dim(c, 1.1)]);
    }
    g.add(new THREE.Mesh(boxesGeometry(boxes), new THREE.MeshLambertMaterial({ vertexColors: true })));
    // 주민 (구했을 때만): 몸·머리·귀 — 두루는 엔딩 전에는 잠들어 누워 있다
    if (this.rescued(s) && s.region) {
      const asleep = s.kind === 'observatory' && records.get().clears === 0;
      const npc: Box[] = [[0, 0.5, 0, 0.6, 0.7, 0.45, s.color], [0, 1.1, 0, 0.55, 0.5, 0.5, dim(s.color, 1.15)], [-0.17, 1.45, 0, 0.12, 0.25, 0.1, s.color], [0.17, 1.45, 0, 0.12, 0.25, 0.1, s.color], [-0.12, 1.15, 0.26, 0.08, 0.08, 0.02, 0x202020], [0.12, 1.15, 0.26, 0.08, 0.08, 0.02, 0x202020]];
      const n = new THREE.Mesh(boxesGeometry(npc), new THREE.MeshLambertMaterial({ vertexColors: true }));
      if (asleep) { n.rotation.z = Math.PI / 2; n.position.set(0.4, 0.3, 1.8); } else n.position.set(0, s.kind === 'mail' || s.kind === 'garden' ? 0 : 0, s.kind === 'portal' ? 2 : s.kind === 'mail' || s.kind === 'garden' ? 1.6 : -0.1);
      if (s.kind === 'mail') n.position.x = 1;
      g.add(n);
    }
    // 등불: 열린 가게만 (빛을 늘리지 않고 밝은 상자로)
    if (open && s.kind !== 'fountain') {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd080).multiplyScalar(1.6) }));
      lamp.position.set(s.kind === 'portal' ? 0 : 1.3, s.kind === 'portal' ? 3.75 : 2.6, s.kind === 'portal' ? 0 : 1.1);
      g.add(lamp);
    }
    this.scene.add(g);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
  }

  // ───────── 걷기 ─────────
  private tapGround(e: PointerEvent) {
    if (this.panel || this.done) return;
    this.v2.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    this.ray.setFromCamera(this.v2, this.camera);
    if (this.ray.ray.intersectPlane(this.plane, this.v)) this.target = { x: this.v.x, z: this.v.z };
  }

  update(dt: number, cmd: PlayerCommand) {
    this.t += dt;
    const T = CONFIG.town;
    let mx = 0, mz = 0;
    if (!this.panel) {
      const wx = (cmd.moveX - cmd.moveY) * S2, wz = (-cmd.moveX - cmd.moveY) * S2;
      if (Math.hypot(wx, wz) > 0.1) { mx = wx; mz = wz; this.target = null; }
      else if (this.target) {
        const dx = this.target.x - this.x, dz = this.target.z - this.z, d = Math.hypot(dx, dz);
        if (d < 0.2) this.target = null; else { mx = dx / d; mz = dz / d; }
      }
    }
    const moving = Math.hypot(mx, mz) > 0.1;
    if (moving) {
      const l = Math.hypot(mx, mz);
      this.x += (mx / l) * T.walkSpeed * dt; this.z += (mz / l) * T.walkSpeed * dt;
      this.walker.group.rotation.y = Math.atan2(mx, mz);
    }
    this.collide();
    const w = this.walker;
    w.group.position.set(this.x, 0, this.z);
    const sw = moving ? Math.sin(this.t * 12) * 0.6 : 0;
    w.legL.rotation.x = sw; w.legR.rotation.x = -sw;
    w.body.position.y = moving ? Math.abs(Math.sin(this.t * 12)) * 0.05 : Math.sin(this.t * 2) * 0.01;
    // 카메라: 게임과 같은 45도 쿼터뷰
    const wide = this.camera.aspect > 1.5;
    const d = wide ? 14 : 18;
    this.camera.position.set(this.x + d, d * 1.15, this.z + d);
    this.camera.lookAt(this.x, 0.8, this.z);
    // 움직이는 것들
    this.portalRing.rotation.z += dt * 1.2;
    this.pet?.update(dt, this.x, this.z);
    if (this.water) this.water.position.y = 0.48 + Math.sin(this.t * 2) * 0.02;
    // 가까운 가게
    let best: StallDef | null = null, bd = T.talkRange;
    for (const s of STALLS) { const dd = Math.hypot(this.x - s.x, this.z - s.z) - 1.2; if (dd < bd) { bd = dd; best = s; } }
    this.near = best;
    if (!this.panel && best && (cmd.confirm || cmd.interact)) this.openStall(best);
    // 이름표 위치
    for (const L of this.labels) {
      this.v.set(L.s.x, L.s.kind === 'portal' ? 4.3 : L.s.kind === 'observatory' ? 5.6 : 3.4, L.s.z).project(this.camera);
      const on = this.v.z < 1;
      L.el.style.display = on && !this.panel ? '' : 'none';
      L.el.style.transform = `translate(-50%, -100%) translate(${(this.v.x * 0.5 + 0.5) * window.innerWidth}px, ${(-this.v.y * 0.5 + 0.5) * window.innerHeight}px)`;
      L.el.classList.toggle('near', L.s === best);
    }
  }

  /** 마을 밖·가게 안으로 들어가지 않게 */
  private collide() {
    const r = Math.hypot(this.x, this.z);
    if (r > 14) { this.x *= 14 / r; this.z *= 14 / r; }
    if (this.z < -13) this.z = -13;
    for (const s of STALLS) {
      const rad = s.kind === 'fountain' ? 1.9 : s.kind === 'observatory' ? 1.7 : s.kind === 'mail' ? 0.6 : 1.5;
      const dx = this.x - s.x, dz = this.z - s.z, d = Math.hypot(dx, dz);
      if (d < rad && d > 1e-4) { this.x = s.x + (dx / d) * rad; this.z = s.z + (dz / d) * rad; }
    }
  }

  // ───────── 가게 ─────────
  openStall(s: StallDef) {
    if (this.panel || this.done) return;
    this.target = null;
    const open = this.isOpen(s);
    if (s.kind === 'portal') { sfx('portal', 0.6); this.depart(); return; }
    if (s.kind === 'fountain') { sfx('ui'); this.onFountain(); return; }
    sfx(open ? 'ui' : 'blocked', 0.6);
    const p = h('div', `town-panel ${s.kind}`);
    const r = s.region ? REGIONS.find((q) => q.id === s.region) : null;
    p.innerHTML = `<div class="tp-head">${s.icon} ${s.title}${r?.resident && open ? ` <small>${r.resident.icon} ${r.resident.name} — ${r.resident.who}</small>` : ''}</div>
      <div class="tp-say">${open ? s.hello : `${s.dark}<br><small>🔒 ${r?.name ?? ''}의 ${josa(r?.resident?.name ?? '주민', '을/를')} 구하면 가게가 열린다</small>`}</div>
      <div class="tp-body"></div><button class="pbtn tp-close">닫기 <small>ESC</small></button>`;
    p.addEventListener('pointerdown', (e) => e.stopPropagation());
    p.querySelector('.tp-close')!.addEventListener('click', () => this.closePanel());
    this.el.append(p);
    this.panel = p;
    if (open) this.fill(s, p.querySelector('.tp-body')!);
  }

  private closePanel() {
    this.panel?.remove();
    this.panel = null;
    this.refreshCoins();
  }

  /** 가게마다 내용 */
  private fill(s: StallDef, body: HTMLElement) {
    const C = CONFIG.town;
    const redraw = () => { body.innerHTML = ''; this.fill(s, body); this.refreshCoins(); };
    const buyBtn = (label: string, cost: number | null, fn: () => boolean) => {
      const b = h('button', 'pbtn tp-buy', cost === null ? label : `${label} <b>🔮 ${cost}</b>`) as HTMLButtonElement;
      if (cost !== null && cost > meta.stars) b.disabled = true;
      b.addEventListener('click', () => { if (fn()) { sfx('buy'); redraw(); } else sfx('blocked', 0.5); });
      return b;
    };
    if (s.kind === 'forge') {
      const own = armory.owned();
      if (!own.length) body.append(h('div', 'tp-note', '아직 가진 아티팩트가 없다.'));
      for (const id of own) {
        const d = ARTIFACTS[id], lv = armory.level(id);
        const row = h('div', 'tp-row', `<span class="ti">${d.icon}</span><span><b>${d.name}</b> <small>${RARITY_NAME[d.rarity]} · Lv${lv}</small><br><em>${d.desc(artPower(id, lv))}</em></span>`);
        const cost = lv >= CONFIG.artifacts.lvMax ? null : C.forge[lv - 1];
        row.append(cost === null ? h('span', 'tp-max', '최대') : buyBtn(`Lv${lv + 1}로`, cost, () => meta.spend(cost) && armory.upgrade(id)));
        body.append(row);
      }
    } else if (s.kind === 'shop') {
      // 날마다 바뀌는 진열 (가진 것도 나오면 레벨 업)
      const day = Math.floor(Date.now() / 86400000);
      let seed = day * 9301 + 49297;
      const rnd = () => { seed = (seed * 233280 + 9301) % 233280; return seed / 233280; };
      const picks = new Set<ArtifactId>();
      for (let i = 0; i < 20 && picks.size < C.shopCount; i++) picks.add(armory.roll(rnd));
      body.append(h('div', 'tp-note', '진열은 하루에 한 번 바뀐다. 이미 가진 것을 사면 레벨이 오른다.'));
      for (const id of picks) {
        const d = ARTIFACTS[id], lv = armory.level(id);
        const cost = C.shopPrice[d.rarity];
        const row = h('div', 'tp-row', `<span class="ti">${d.icon}</span><span><b>${d.name}</b> <small>${RARITY_NAME[d.rarity]}${lv ? ` · 가진 것 Lv${lv}` : ' · 새것'}</small><br><em>${d.desc(artPower(id, Math.max(1, lv)))}</em></span>`);
        row.append(lv >= CONFIG.artifacts.lvMax ? h('span', 'tp-max', '최대') : buyBtn('사기', cost, () => { if (!meta.spend(cost)) return false; armory.gain(id); return true; }));
        body.append(row);
      }
    } else if (s.kind === 'ice') {
      const row = h('div', 'tp-row', `<span class="ti">🍧</span><span><b>꽁꽁 빙수</b> <small>가진 것 ${townSave.data.ice} / ${C.ice.max}</small><br><em>던전에서 체력이 ${Math.round(C.ice.at * 100)}% 아래로 떨어지면 저절로 먹고 ${Math.round(C.ice.heal * 100)}% 회복 (한 그릇에 한 번)</em></span>`);
      row.append(townSave.data.ice >= C.ice.max ? h('span', 'tp-max', '가득') : buyBtn('한 그릇', C.ice.cost, () => { if (!meta.spend(C.ice.cost)) return false; townSave.data.ice++; townSave.save(); return true; }));
      body.append(row);
    } else if (s.kind === 'mail') {
      const got = REGIONS.filter((r) => LETTERS[r.id] && worldSave.has('rescued', r.id));
      if (!got.length) body.append(h('div', 'tp-note', '아직 편지가 없다.'));
      for (const r of got) {
        const L = LETTERS[r.id]!;
        const unread = !townSave.data.read.includes(r.id);
        const row = h('div', `tp-letter${unread ? ' new' : ''}`, `<b>✉️ ${L.from}</b>${unread ? ' <span class="tp-new">새 편지</span>' : ''}<p>${L.text}</p>`);
        body.append(row);
        if (unread) townSave.data.read.push(r.id);
      }
      townSave.save();
      // 📜 업적 편지: 보상(🔮)을 받는다
      const un = achievements.unclaimed();
      body.append(h('div', 'tp-sub', `📜 업적 ${achievements.data.got.length} / ${ACHIEVEMENTS.length}`));
      for (const a of un) {
        const row = h('div', 'tp-row', `<span class="ti">${a.icon}</span><span><b>${a.name}</b> <span class="tp-new">새 편지</span><br><em>${a.desc}</em></span>`);
        row.append(buyBtn(`받기 🔮+${a.reward}`, null, () => { const n = achievements.claim(a.id); if (!n) return false; meta.add(n); return true; }));
        body.append(row);
      }
      const done = ACHIEVEMENTS.filter((a) => achievements.data.claimed.includes(a.id));
      const left = ACHIEVEMENTS.filter((a) => !achievements.data.got.includes(a.id));
      if (done.length) body.append(h('div', 'tp-note ach-list', done.map((a) => `${a.icon} ${a.name}`).join(' · ')));
      if (left.length) body.append(h('div', 'tp-note ach-list dim', '아직: ' + left.map((a) => `${a.icon} ${a.name} <small>(${a.desc})</small>`).join(' · ')));
    } else if (s.kind === 'observatory') {
      if (records.get().clears > 0) body.append(h('div', 'tp-say', '두루: …오래 잤구나, 토리. 기록은 다 읽었다. 우물 밑에서 아직 무언가가 울리고 있어. 갈 준비가 되면 말해 다오.'));
      else body.append(h('div', 'tp-note', '악마의 문을 닫으면 깨어날지도 모른다.'));
    } else if (s.kind === 'well') {
      this.fillWell(body);
    } else if (s.kind === 'skins') {
      // 💎 캐릭터마다 3벌. 산 것은 눌러서 입기 (기본으로 되돌리기 가능)
      for (const c of CHARACTERS) {
        const cur = cosmetics.skinFor(c.id);
        body.append(h('div', 'tp-sub', `${c.icon} ${c.name} <small>${c.title}</small>`));
        const row = h('div', 'skin-row');
        const base = h('button', `pbtn skin-chip${cur ? '' : ' on'}`, '기본');
        base.addEventListener('click', () => { this.wearSkin(c.id, ''); redraw(); });
        row.append(base);
        for (const sk of SKINS[c.id]) {
          const own = cosmetics.data.skins.includes(sk.id);
          const b = h('button', `pbtn skin-chip${cur === sk.id ? ' on' : ''}${own ? '' : ' buy'}`, `${sk.icon} ${sk.name}${own ? '' : ` <b>🔮 ${sk.price}</b>`}`) as HTMLButtonElement;
          if (!own && sk.price > meta.stars) b.disabled = true;
          b.addEventListener('click', () => {
            if (!own) { if (!meta.spend(sk.price)) { sfx('blocked', 0.5); return; } cosmetics.data.skins.push(sk.id); sfx('buy'); achievements.check(); }
            this.wearSkin(c.id, sk.id);
            redraw();
          });
          row.append(b);
        }
        // 🛤️ 길 완주 꾸미기: 완전 각성해야 받는다 (살 수 없다)
        PATH_SKINS[c.id].forEach((sk, k) => {
          const own = cosmetics.data.skins.includes(sk.id);
          const b = h('button', `pbtn skin-chip${cur === sk.id ? ' on' : ''}${own ? '' : ' lock'}`, own ? `${sk.icon} ${sk.name}` : `🔒 ${PATHS[c.id]?.names[k] ?? ''} 완주`) as HTMLButtonElement;
          if (!own) b.disabled = true;
          b.addEventListener('click', () => { if (own) { this.wearSkin(c.id, sk.id); redraw(); } });
          row.append(b);
        });
        // 💞 짝 숙련 꾸미기 (어떤 짝이든 25지역을 함께 깨면)
        { const sk = PAIR_SKINS[c.id], own = cosmetics.data.skins.includes(sk.id);
          const b = h('button', `pbtn skin-chip${cur === sk.id ? ' on' : ''}${own ? '' : ' lock'}`, own ? `${sk.icon} ${sk.name}` : `🔒 💞${CONFIG.pairMastery.tiers[2]}`) as HTMLButtonElement;
          if (!own) b.disabled = true;
          b.addEventListener('click', () => { if (own) { this.wearSkin(c.id, sk.id); redraw(); } });
          row.append(b); }
        body.append(row);
      }
    } else if (s.kind === 'garden') {
      // 🐾 펫: 데려오면 다음 판부터 따라다니며 작은 힘을 보탠다 (한 마리만)
      for (const pd of PETS) {
        const own = cosmetics.data.pets.includes(pd.id), on = cosmetics.data.pet === pd.id;
        const row = h('div', 'tp-row', `<span class="ti">${pd.icon}</span><span><b>${pd.name}</b>${on ? ' <small>함께 다니는 중</small>' : ''}<br><em>${pd.desc}</em></span>`);
        if (!own) row.append(buyBtn('데려오기', pd.price, () => { if (!meta.spend(pd.price)) return false; cosmetics.data.pets.push(pd.id); cosmetics.data.pet = pd.id; cosmetics.save(); this.refreshPet(); achievements.check(); return true; }));
        else row.append(buyBtn(on ? '쉬게 하기' : '데려가기', null, () => { cosmetics.data.pet = on ? '' : pd.id; cosmetics.save(); this.refreshPet(); return true; }));
        body.append(row);
      }
    }
  }

  /** 🕳️ 깊은 우물: 모드 고르기 + 위협 단계 (단계마다 조건 하나, 보상 배율 ↑) */
  private wellSel: Record<WellMode, number> = { endless: 0, rush: 0, daily: CONFIG.well.dailyThreat };
  private fillWell(body: HTMLElement) {
    const W = CONFIG.well, sv = wellSave.data;
    const fmt = (t: number) => `${Math.floor(t / 60)}분 ${t % 60}초`;
    const info: Record<WellMode, string> = {
      endless: `지역을 끝없이 내려간다. 내려갈수록 마물이 강해진다. 지역 ${W.endlessClear}곳을 지나면 단계 통과.${sv.deep ? ` · 최고 ${sv.deep}곳` : ''}`,
      rush: `모든 지역의 보스와 차례로 싸운다. 방은 셋뿐.${sv.rushBest ? ` · 최고 ${fmt(sv.rushBest)}` : ''}`,
      daily: `오늘 날짜로 정해진 던전 (위협 ${W.dailyThreat}단계 고정). 모두 같은 길을 걷는다.${sv.daily.day === dailySeed() && sv.daily.best ? ` · 오늘 최고 ${fmt(sv.daily.best)}` : ''}${(() => { const f = friendDaily.get(); return f && f.day === dailySeed() ? ` · 🤝 ${f.name} ${f.best ? fmt(f.best) : '아직'}` : ''; })()}`,
    };
    for (const m of ['endless', 'rush', 'daily'] as WellMode[]) {
      const max = m === 'daily' ? W.dailyThreat : wellSave.maxThreat(m);
      const cur = Math.min(this.wellSel[m], max);
      const row = h('div', 'tp-row well-row', `<span class="ti">${WELL_ICON[m]}</span><span><b>${WELL_NAME[m]}</b><br><em>${info[m]}</em></span>`);
      const ctl = h('div', 'well-ctl');
      if (m !== 'daily') {
        const minus = h('button', 'pbtn wl-m', '−'), plus = h('button', 'pbtn wl-p', '+');
        minus.addEventListener('click', () => { this.wellSel[m] = Math.max(0, cur - 1); sfx('ui'); body.innerHTML = ''; this.fillWell(body); });
        plus.addEventListener('click', () => { this.wellSel[m] = Math.min(max, cur + 1); sfx(cur < max ? 'ui' : 'blocked', 0.5); body.innerHTML = ''; this.fillWell(body); });
        ctl.append(minus, h('span', 'wl-lv', `위협 ${cur}<small>/${max}</small>`), plus);
      } else ctl.append(h('span', 'wl-lv', `위협 ${cur}`));
      const go = h('button', 'pbtn wl-go', `출발 <small>🔮×${wellReward(cur).toFixed(1)}</small>`);
      go.addEventListener('click', () => { this.onWell(m, cur); this.closePanel(); sfx('portal', 0.6); this.depart(); });
      ctl.append(go);
      row.append(ctl);
      body.append(row);
      if (cur > 0) body.append(h('div', 'tp-note wl-list', CONFIG.well.threats.slice(0, cur).map((t, i) => `${i + 1}. <b>${t.name}</b> — ${t.desc}`).join('<br>')));
    }
    body.append(h('div', 'tp-note', '한 단계를 깨면 다음 단계가 열린다. 보통 판은 가운데 출발 포탈로.'));
  }

  private wearSkin(k: CharacterId, id: string) {
    cosmetics.data.eq[k] = id;
    cosmetics.save();
    if (k === this.kind) skinPlayer(this.walker, id);
  }
  private refreshPet() {
    this.pet?.dispose();
    this.pet = null;
    if (!cosmetics.data.pet) return;
    this.pet = new Pet(cosmetics.data.pet);
    this.pet.place(this.x - 1, this.z + 0.5);
    this.scene.add(this.pet.group);
  }

  private depart() {
    if (this.done) return;
    this.done = true;
    this.el.classList.add('out');
    this.onDepart();
  }

  /** 샘·출발 화면에서 돌아올 때 */
  refresh() { this.refreshCoins(); }

  dispose() {
    this.done = true;
    this.canvas.removeEventListener('pointerdown', this.clickHandler);
    window.removeEventListener('keydown', this.keyHandler, true);
    this.el.remove();
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }

  get panelOpen() { return !!this.panel; }
  /** 남은 아티팩트 종류 (도감용) */
  static artCount() { return `${armory.owned().length}/${ARTIFACT_IDS.length}`; }
}
