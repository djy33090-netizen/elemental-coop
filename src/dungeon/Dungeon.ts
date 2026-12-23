import { Gimmicks } from './Gimmicks';
import * as THREE from 'three';
import { well } from '../progression/Well';
import { sfx } from '../core/Audio';
import { CONFIG } from '../config';
import { part } from '../core/Voxel';
import { makeElite } from '../entities/Elite';
import { Buildings } from './Buildings';
import { Hazards } from './Hazards';
import { josa } from '../ui/josa';
import { generateDungeon, floorBoss, regionOf, isLastFloor, type DungeonData, type Room, type Feature, type Altar } from './Generator';
import { Grid, Liquid, Obj, Tile } from './Grid';
import { pairReaction, REACTIONS, type IceHitter } from '../content/reactions';
import { WorldMesh } from './WorldMesh';
import type { LightSource } from '../render/LightPool';
import type { ThemeId } from '../render/Themes';
import { LiquidRenderer } from './LiquidRenderer';
import { Pathfinder } from './Pathfinder';
import { Features } from './Features';
import { worldFx } from '../render/WorldFx';
import { Decor } from './Decor';
import { Guardian } from '../entities/Guardians';
import { type BossBar, type FloorBoss } from '../entities/Bosses';
import { makeMidBoss, midBossFor } from '../entities/MidBosses';
import { MID_INFO, type MidBossKind } from '../content/midbosses';

import { makeFloorBoss, BOSS_TEXT } from '../entities/BossFactory';
import type { World, EnemySpawn } from '../core/World';
import { spawnPack } from '../entities/foes';
import { Raid } from './Raid';
import type { Enemy } from '../entities/Enemy';
import { EVENTS } from '../content/events';

interface PlateRt { f: Feature; mesh: THREE.Mesh; pressed: boolean }
interface TorchRt { f: Feature; lit: boolean; windT: number; litT: number; flame: THREE.Group; glow: THREE.PointLight | null; shield: boolean }
interface ChestRt { f: Feature; lid: THREE.Object3D; opened: boolean; g: THREE.Object3D; mimic: boolean }
/** 특별한 방의 제단 (도전·저주·상점 진열대) */
export interface AltarRt { a: Altar; i: number; top: THREE.Object3D; used: boolean; hold: number; denied: boolean }
const ALTAR_COLOR = { challenge: 0xff5050, curse: 0xb050ff, shop: 0xffd040, event: 0x60e0ff };

const HINT: Record<string, string> = {
  icewall: '두꺼운 얼음이 출구를 막았다 — 누구나 깰 수 있다 (불은 빠르고 바람·얼음은 느리다). 두 원소를 함께 맞히면 한꺼번에 깨진다',
  liquid: '건너편으로! 얼리기·증발·징검돌·점멸·활공·돌진으로 건너거나, 강가의 통나무를 쓰러뜨려 다리를 놓자 — 둘 다 건너가 3초 버티면 문이 열린다',
  torches: '횃불 세 개에 모두 불을 붙여라 — 찬 바람이 불을 끈다. 불·번개로 붙이거나 돌풍으로 불씨를 날리고, 얼음벽·바위 기둥·곰돌의 방패로 바람을 막자',
  plates: '두 압력판을 함께 밟고 3초 버텨라 — 적이 밀어내려 한다',
  split: '발판을 밟으면 창살이 열린다 — 한 명이 붙잡아 주고, 건너편 발판으로 짝을 불러오자',
};

/** 던전 1층 분량의 런타임 상태: 방 진행, 문, 퍼즐 장치, 보스 */
export class Dungeon {
  data: DungeonData;
  grid: Grid;
  rooms: Room[];
  mesh: WorldMesh;
  liquids: LiquidRenderer;
  decor: Decor;
  /** 적 길찾기 (높이·계단 고려) */
  paths: Pathfinder;
  /** 소품·상자·장치 */
  features: Features;
  static terrainReach = 13;
  /** 조명 후보 (매 프레임 LightPool이 가까운 것을 고른다) */
  private staticLights: LightSource[] = [];
  private lightList: LightSource[] = [];
  private root = new THREE.Group();
  plates: PlateRt[] = [];
  torches: TorchRt[] = [];
  /** 지역 규칙: 번개·모래 늪·수정·화로 */
  hazards!: Hazards;
  /** 🌿 원소에 반응하는 지형 */
  gimmicks!: Gimmicks;
  chests: ChestRt[] = [];
  /** 🏠 마을 건물 */
  buildings!: Buildings;
  altars: AltarRt[] = [];
  /** 진행 중인 도전 (방 번호 → 남은 시간) */
  private challenges = new Map<number, { t: number; warned: boolean }>();
  /** 도전방 시간 제한 싸움 중 (음악) */
  get challengeOn() { return this.challenges.size > 0; }
  /** ⚔️ 레이드 방 진행 */
  readonly raid = new Raid();
  get raidOn() { return this.raid.on || !!this.remoteRaid; }
  /** 레이드 표시 [웨이브, 전체, 남은 적, x, z] (친구 화면은 방장이 보낸 값) */
  raidInfo(w: World) { return this.remoteRaid ?? this.raid.info(w); }
  private remoteRaid: number[] | null = null;
  setRemoteRaid(a: number[] | null) { this.remoteRaid = a; }
  portal: { x: number; z: number; mesh: THREE.Group } | null = null;
  bosses: BossBar[] = [];
  private clearText = '쌍둥이 수호자 격파!';
  private time = 0;
  /** 보스방에 처음 들어선 순간 (게임이 카메라로 방 전체를 보여 준다) */
  bossIntro: Room | null = null;
  /** 🚪 이 층 보스방 전투가 시작됐나 (보스 전 레벨 제한이 풀린다) */
  bossMet = false;
  /** 보스 전 레벨 제한 안내를 이미 띄웠나 */
  capHinted = false;
  /** 칸별 밝기 (안 가 본 방은 어둡게) */
  private darkTex: THREE.DataTexture;
  private darkData: Uint8Array;
  /** 칸마다 가장 가까운 방 (복도·벽·바깥도 어느 방 소속인지) */
  private nearRoom: Int16Array;
  private exploredKey = '';
  private hinted = new Set<number>();
  /** 몇 층인지 (미믹 상자 확률용) */
  private floorN = 1;

  constructor(private scene: THREE.Scene, seed: number, team: string[] = ['fire', 'ice'], floor = 1) {
    this.data = generateDungeon(seed, team, floor);
    this.floorN = floor;
    this.grid = this.data.grid;
    this.rooms = this.data.rooms;
    this.paths = new Pathfinder(this.grid);
    this.nearRoom = this.nearestRooms();
    this.darkData = new Uint8Array(this.grid.w * this.grid.h * 4);
    this.darkTex = new THREE.DataTexture(this.darkData, this.grid.w, this.grid.h);
    this.darkTex.magFilter = this.darkTex.minFilter = THREE.LinearFilter;
    this.darkTex.needsUpdate = true;
    this.refreshDark();
    this.mesh = new WorldMesh(scene, this.grid, this.rooms, Dungeon.terrainReach);
    this.liquids = new LiquidRenderer(scene, this.grid);
    this.decor = new Decor(scene, this.grid, this.rooms, (x, z) => this.mesh.themeAt(x, z), (x, z) => this.isFeatureCell(x, z) || this.grid.isLiquid(x, z));
    this.features = new Features(scene, this.grid, this.data, this.rooms);
    this.buildings = new Buildings(this.root, this.data);
    this.hazards = new Hazards(scene, this.grid, this.rooms, (x, z) => this.isFeatureCell(x, z) || this.grid.isLiquid(x, z));
    this.hazards.setTrail(this.data.trail, this.data.crumbles);
    this.gimmicks = new Gimmicks(scene, this.grid, this.data);
    this.staticLights = [...this.decor.lights, ...this.liquids.glows, ...this.mesh.glows, ...this.features.lights];
    scene.add(this.root);
    this.buildFeatures();
  }

  private buildFeatures() {
    const plateGeo = new THREE.BoxGeometry(0.8, 0.12, 0.8);
    for (const f of this.data.plates) {
      const mesh = new THREE.Mesh(plateGeo, new THREE.MeshLambertMaterial({ color: 0xe0a030, emissive: 0x201000 }));
      mesh.position.set(f.x, 0.06, f.z);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      this.plates.push({ f, mesh, pressed: false });
    }
    // 횃불: 돌 받침 + 그릇 + (켜지면) 불꽃
    for (const f of this.data.torches) {
      const base = part([
        [0, 0.15, 0, 0.6, 0.3, 0.6, 0x6a6c78], [0, 0.55, 0, 0.3, 0.5, 0.3, 0x5a5c68],
        [0, 0.85, 0, 0.62, 0.12, 0.62, 0x3a3a44], [0, 0.95, 0, 0.5, 0.1, 0.5, 0x2a2a30],
      ], new THREE.MeshLambertMaterial({ vertexColors: true }));
      base.position.set(f.x, 0, f.z);
      const flame = new THREE.Group();
      const gm = [0xff5a10, 0xffa030, 0xffe070].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2) }));
      for (let i = 0; i < 5; i++) {
        const s = 0.14 + Math.random() * 0.12;
        const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 1.5, s), gm[i % 3]);
        flame.add(m);
      }
      flame.position.set(f.x, 1.05, f.z);
      flame.visible = false;
      this.root.add(base, flame);
      this.torches.push({ f, lit: false, windT: 0, litT: 0, flame, glow: null, shield: false });
    }
    for (const f of this.data.chests) {
      const g = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      g.add(part([[0, 0.25, 0, 0.9, 0.5, 0.6, 0x8a5a2a], [0, 0.25, 0.31, 0.92, 0.08, 0.02, 0xf2c14e], [0, 0.3, 0.31, 0.16, 0.16, 0.03, 0xf2c14e]], mat));
      const lid = new THREE.Group();
      lid.position.set(0, 0.5, -0.3);
      lid.add(part([[0, 0.1, 0.3, 0.92, 0.2, 0.62, 0x9a6a3a], [0, 0.1, 0.6, 0.94, 0.06, 0.04, 0xf2c14e]], mat));
      g.add(lid);
      g.position.set(f.x, 0, f.z);
      this.root.add(g);
      const secretMimic = this.data.secrets.some((s) => s.room === f.room && s.kind === 'mimic');
      this.chests.push({ f, lid, opened: false, g, mimic: secretMimic || (this.floorN >= CONFIG.enemies.mimic.minFloor && Math.random() < CONFIG.enemies.mimic.chance) });
    }
    this.data.altars.forEach((a, i) => {
      const g = new THREE.Group();
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
      g.add(part([[0, 0.2, 0, 1.0, 0.4, 1.0, 0x6a6470], [0, 0.55, 0, 0.6, 0.4, 0.6, 0x8a8494], [0, 0.8, 0, 0.84, 0.12, 0.84, 0x6a6470]], mat));
      const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: new THREE.Color(ALTAR_COLOR[a.kind]).multiplyScalar(2) }));
      top.position.y = 1.35;
      g.add(top);
      g.position.set(a.x, 0, a.z);
      this.root.add(g);
      this.altars.push({ a, i, top, used: false, hold: 0, denied: false });
    });
  }

  themeAt(x: number, z: number): ThemeId { return this.mesh.themeAt(x, z); }

  /** 지도에 보여도 되는 칸인가 (가장 가까운 방에 들어가 봤으면) */
  revealed(x: number, z: number) {
    const r = this.rooms[this.nearRoom[this.grid.idx(x, z)]];
    return !!r?.explored;
  }

  /** 칸마다 가장 가까운 방 번호 (여러 방에서 동시에 퍼지는 BFS) */
  private nearestRooms() {
    const g = this.grid, near = new Int16Array(g.w * g.h).fill(-1);
    let q: number[] = [];
    for (let i = 0; i < near.length; i++) if (g.roomId[i] >= 0) { near[i] = g.roomId[i]; q.push(i); }
    while (q.length) {
      const nq: number[] = [];
      for (const i of q) {
        const x = i % g.w, z = (i / g.w) | 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, nz = z + dz;
          if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.h) continue;
          const j = nz * g.w + nx;
          if (near[j] >= 0) continue;
          near[j] = near[i];
          nq.push(j);
        }
      }
      q = nq;
    }
    return near;
  }

  /** 친구 폰: 시뮬레이션 없이 캐릭터가 있는 방만 '가 봄'으로 표시 */
  markExplored(w: World) {
    for (const p of w.players) { const rid = this.grid.room(Math.round(p.x), Math.round(p.z)); if (rid >= 0) this.rooms[rid].explored = true; }
    this.refreshDark();
  }

  /** 들어가 본 방이 바뀌면 밝기 텍스처를 다시 만든다 */
  private refreshDark() {
    const key = this.rooms.map((r) => (r.explored ? 1 : 0)).join('');
    if (key === this.exploredKey) return;
    this.exploredKey = key;
    const dark = Math.round(CONFIG.view.darkLevel * 255);
    for (let i = 0; i < this.nearRoom.length; i++) {
      const r = this.rooms[this.nearRoom[i]];
      const v = !r || r.explored ? 255 : dark;
      this.darkData[i * 4] = this.darkData[i * 4 + 1] = this.darkData[i * 4 + 2] = v;
      this.darkData[i * 4 + 3] = 255;
    }
    this.darkTex.needsUpdate = true;
    const u = worldFx.uniforms;
    u.uDark.value = this.darkTex;
    u.uDarkOn.value = CONFIG.view.darkUnexplored ? 1 : 0;
    u.uDarkSize.value.set(this.grid.w, this.grid.h);
  }

  /** 지금 빛나는 것들: 벽 횃불·용암·수정 + 불 붙은 퍼즐 횃불 */
  /** 횃불 빛 정보는 한 번만 만든다 (매 프레임 새 객체 X) */
  private torchLight = new WeakMap<object, LightSource>();
  lightSources(): LightSource[] {
    this.lightList.length = 0;
    for (const l of this.staticLights) this.lightList.push(l);
    for (const t of this.torches) if (t.lit) {
      let l = this.torchLight.get(t);
      if (!l) { l = { x: t.f.x, y: 1.6, z: t.f.z, color: 0xff8a3a, intensity: 14, distance: 9, mode: 'flicker' }; this.torchLight.set(t, l); }
      this.lightList.push(l);
    }
    for (const l of this.hazards.lights()) this.lightList.push(l);
    this.buildings.lightSources(this.lightList);
    return this.lightList;
  }

  startPositions() {
    const r = this.rooms[0];
    return [{ x: r.cx - 1, z: r.cz }, { x: r.cx + 1, z: r.cz }];
  }

  isFeatureCell(x: number, z: number) {
    const all = [...this.data.plates, ...this.data.torches, ...this.data.chests, ...this.data.vents];
    if (all.some((f) => f.x === x && f.z === z)) return true;
    if (this.portal && Math.abs(this.portal.x - x) <= 1 && Math.abs(this.portal.z - z) <= 1) return true;
    return false;
  }

  /** 조건에 맞는 자리의 횃불에 불을 붙인다 (산들의 돌풍이 불씨를 옮긴다) */
  igniteWhere(test: (x: number, z: number) => boolean, w: World) {
    let hit = false;
    for (const t of this.torches) if (!t.lit && test(t.f.x, t.f.z)) hit = this.tryIgnite(t.f.x, t.f.z, w, 0.1) || hit;
    return hit;
  }

  /** 불 공격이 닿은 곳 근처 횃불에 불을 붙인다. 반환: 횃불에 맞았는지 */
  tryIgnite(x: number, z: number, w: World, r = 0.55) {
    let hit = false;
    for (const t of this.torches) {
      if (Math.hypot(t.f.x - x, t.f.z - z) > r) continue;
      hit = true;
      if (t.lit) continue;
      t.lit = true;
      t.windT = 0;
      t.litT = 0;
      t.flame.visible = true;
      sfx('ignite');
      w.particles.burst(t.f.x, 1.1, t.f.z, 0xffa030, 18, 2.5, 0.14, 0.6, 3);
      w.ui.floatText('점화!', t.f.x, 2, t.f.z, 'fire');
    }
    return hit;
  }

  /** 얼음 타일마다 마지막으로 맞힌 원소와 시각 (두 원소가 만나면 반응으로 한꺼번에 깨진다) */
  private iceMark = new Map<number, { el: IceHitter; t: number }>();

  /**
   * 두꺼운 얼음 타일에 피해. 원소마다 깨는 속도가 다르다 (config.terrain.iceBreak).
   * 다른 원소가 iceComboWindow초 안에 같은 얼음 덩어리를 맞히면 반응으로 덩어리 전체가 산산조각난다.
   */
  damageIce(x: number, z: number, dmg: number, w: World, el: IceHitter = 'none') {
    if (this.grid.get(x, z) !== Tile.ICE) return;
    const T = CONFIG.terrain, g = this.grid;
    const i = g.idx(x, z);
    // 반응: 근처 얼음에 다른 원소 자국이 남아 있나
    if (el !== 'none') {
      const R = T.iceComboRange;
      let other: IceHitter | null = null;
      for (let dz = -R; dz <= R && !other; dz++) for (let dx = -R; dx <= R; dx++) {
        const m = this.iceMark.get(g.idx(x + dx, z + dz));
        if (m && m.el !== el && m.el !== 'none' && this.time - m.t < T.iceComboWindow && g.get(x + dx, z + dz) === Tile.ICE) { other = m.el; break; }
      }
      if (other) { this.shatterIce(x, z, el, other, w); return; }
      this.iceMark.set(i, { el, t: this.time });
    }
    g.iceHp[i] -= dmg * (T.iceBreak[el] ?? 1);
    w.particles.burst(x, 0.9, z, 0xe8f8ff, 4, 2, 0.12, 0.4, 2);
    if (g.iceHp[i] <= 0) {
      g.set(x, z, Tile.FLOOR);
      this.iceMark.delete(i);
      sfx(el === 'fire' ? 'melt' : 'shatter', el === 'fire' ? 1 : 0.5);
      w.particles.burst(x, 0.8, z, 0xf0f8ff, 24, 3, 0.25, 0.9, 3);
    }
  }

  /** 두 원소의 반응: 이어진 얼음 덩어리를 한꺼번에 깬다 */
  private shatterIce(x: number, z: number, a: IceHitter, b: IceHitter, w: World) {
    const g = this.grid;
    const seen = new Set<number>([g.idx(x, z)]);
    const stack: [number, number][] = [[x, z]];
    while (stack.length && seen.size < 60) {
      const [cx, cz] = stack.pop()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, nz = cz + dz, ni = g.idx(nx, nz);
        if (seen.has(ni) || g.get(nx, nz) !== Tile.ICE) continue;
        seen.add(ni);
        stack.push([nx, nz]);
      }
    }
    for (const i of seen) {
      const cx = i % g.w, cz = Math.floor(i / g.w);
      g.set(cx, cz, Tile.FLOOR);
      this.iceMark.delete(i);
      w.particles.burst(cx, 0.8, cz, 0xf0f8ff, 14, 4, 0.22, 0.8, 3);
    }
    const id = pairReaction(a, b);
    const R = id ? REACTIONS[id] : null;
    w.ui.reaction(R ? R.name : 'RESONANCE!', `${R ? R.kr : '공명'} — 얼음이 한꺼번에!`, x, 1.6, z, R ? R.cls : 'r-shatter');
    sfx('iceResonance');
    w.shake(0.5);
  }

  private setDoorTiles(door: { tiles: number[] }, open: boolean) {
    if (door.tiles.length && (this.grid.open[door.tiles[0]] === 1) !== open) sfx('door', 0.7);
    for (const i of door.tiles) this.grid.open[i] = open ? 1 : 0;
    this.grid.version++;
  }

  /** 문이 닫히기 전에, 문간에 걸쳐 선 캐릭터를 방 안쪽으로 밀어 넣는다 (문에 끼지 않게) */
  private clearDoorway(r: Room, w: World) {
    for (const p of w.players) {
      for (const d of r.doors) {
        if (d.locked) continue;
        for (const i of d.tiles) {
          const tx = i % this.grid.w, tz = Math.floor(i / this.grid.w);
          const nx = Math.max(tx - 0.5, Math.min(p.x, tx + 0.5)), nz = Math.max(tz - 0.5, Math.min(p.z, tz + 0.5));
          const dist = Math.hypot(nx - p.x, nz - p.z);
          if (dist >= p.radius) continue;
          // 문 바깥 방향(dir)의 반대로, 겹친 만큼 + 여유
          const push = p.radius - dist + 0.02;
          p.x -= d.dir[0] * push; p.z -= d.dir[1] * push;
          p.group.position.x = p.x; p.group.position.z = p.z;
        }
      }
    }
  }

  private setRoomDoors(r: Room, open: boolean) {
    for (const d of r.doors) {
      if (d.locked) continue; // 아직 열리지 않은 지름길
      if (open && r.type === 'puzzle' && d.toRoom === r.id + 1 && r.state !== 'cleared') continue;
      this.setDoorTiles(d, open);
      const other = this.rooms[d.toRoom];
      const back = other.doors.find((o) => o.toRoom === r.id);
      if (back && !(other.type === 'puzzle' && other.state !== 'cleared' && back.toRoom === other.id + 1)) this.setDoorTiles(back, open);
    }
  }

  /** 아직 안 풀린 퍼즐방의 압력판 위인가 (AI 동료가 자리를 지킨다) */
  onLivePlate(x: number, z: number) {
    const cx = Math.round(x), cz = Math.round(z);
    return this.plates.some((p) => p.f.x === cx && p.f.z === cz && this.rooms[p.f.room]?.state !== 'cleared');
  }

  private solve(r: Room, w: World) {
    if (r.state === 'cleared') return;
    r.state = 'cleared';
    this.hold.delete(r.id);
    this.setRoomDoors(r, true);
    const left = w.enemies.some((e) => !e.dead && !e.optional && e.room === r.id);
    w.ui.banner(left ? '퍼즐 해결! 문이 열렸다 — 남은 적을 조심' : '퍼즐 해결! 문이 열렸다', 2.5);
    sfx('solve');
    w.onRoomCleared(r);
  }

  /** 퍼즐: 둘이 함께 버틴 시간 (방 번호 → 초) */
  private hold = new Map<number, number>();
  /** 퍼즐 중 다음 적이 몰려올 때까지 */
  private puzzleSpawnT = new Map<number, number>();

  /** 퍼즐방 적: 퍼즐을 푸는 동안 몇 초마다 몰려온다 */
  private spawnPuzzleWave(r: Room, w: World, n: number) {
    const P = CONFIG.puzzle.enemies;
    const alive = w.enemies.filter((e) => !e.dead && !e.optional && e.room === r.id).length;
    n = Math.min(n, P.max - alive);
    if (n <= 0) return;
    const lvl = r.tier + (w.floor - 1) * 4;
    const table: [EnemySpawn, number][] = [['slime', 4], ['archer', 3], ['spirit', lvl >= 1 ? 2 : 0], ['golem', lvl >= 2 ? 1.5 : 0]];
    const total = table.reduce((a, [, wt]) => a + wt, 0);
    const kinds: EnemySpawn[] = [];
    for (let i = 0; i < n; i++) { let x = Math.random() * total; for (const [k, wt] of table) { x -= wt; if (x <= 0) { kinds.push(k); break; } } }
    this.spawnGroup(r, w, kinds, null);
  }

  /** 둘이 함께 버티는 퍼즐 (압력판·건너편 도착): 조건을 holdTime 동안 유지해야 풀린다 */
  private holdPuzzle(r: Room, ok: boolean, x: number, z: number, w: World, dt: number) {
    const H = CONFIG.puzzle.holdTime;
    const prev = this.hold.get(r.id) ?? 0;
    if (!ok) {
      if (prev > 0.4) w.ui.floatText('끊겼다!', x, 2.2, z, 'fail');
      this.hold.set(r.id, 0);
      return;
    }
    const t = prev + dt;
    this.hold.set(r.id, t);
    if (Math.floor(t) !== Math.floor(prev) || prev === 0) w.ui.floatText(t >= H ? '완료!' : `${Math.ceil(H - t)}`, x, 2.4, z, 'hint');
    if (Math.random() < dt * 20) w.particles.ring(x, 0.1, z, 0xffe080, 0.5 + (t / H) * 2, 8);
    if (t >= H) this.solve(r, w);
  }

  private playersInRoom(w: World, r: Room) {
    return w.players.filter((p) => this.grid.room(Math.round(p.x), Math.round(p.z)) === r.id);
  }

  /** 👑 지금 싸우는 중간보스 */
  private midBoss: FloorBoss | null = null;
  private spawnMid(r: Room, w: World) {
    const kind = midBossFor(r.theme);
    const b = makeMidBoss(kind, w.floor);
    // 지역 마물 중 가벼운 것을 부하로 부른다
    const table = (CONFIG.foes.table[regionOf(w.floor).id] ?? CONFIG.foes.table.rabbit) as [EnemySpawn, number][];
    const light = table.filter(([k]) => k !== 'raccoon' && k !== 'golem').slice(0, 3).map(([k]) => k);
    if (light.length) b.summonKinds = light;
    const s = w.findSolidNear(r.cx, r.cz);
    w.addEnemy(b, s.x, s.z, r.id);
    this.midBoss = b;
    w.ui.setBosses([b as unknown as BossBar]);
    w.ui.banner(MID_INFO[kind].tip, 4);
    sfx('roar');
    w.shake(0.6);
    w.particles.fx('none_big', s.x, 0.6, s.z, 1.5);
  }
  private midDone(w: World) {
    const b = this.midBoss!;
    this.midBoss = null;
    w.ui.setBosses([]);
    const G = CONFIG.mid.reward;
    w.gainXp(G.xp);
    w.addCoins(G.coins, b.x, b.y + b.height, b.z);
    w.ui.banner(`👑 ${b.name} 처치! 경험치 +${G.xp}`, 3);
    sfx('levelUp');
    // 🎒 그 보스만 주는 전용 아티팩트 (이미 있으면 레벨 +1)
    const art = MID_INFO[b.kind as MidBossKind]?.art;
    if (art) w.later(CONFIG.mid.artDelay, () => w.onArtifact(b.x, 0.5, b.z, art));
  }

  private spawnCombat(r: Room, w: World, forceElites = -1) {
    const D = CONFIG.dungeon;
    const area = (r.x1 - r.x0 + 1) * (r.z1 - r.z0 + 1);
    const mul = Math.min(D.enemyAreaMaxMul, Math.max(1, area / D.enemyAreaRef));
    const n = Math.min(D.enemyMax, Math.round((3 + w.floor + Math.floor(Math.random() * 3)) * mul));
    // 무리 수: 넓은 방은 2~3무리가 서로 다른 방향에서
    const [w0, w1] = D.waves[r.size] ?? [1, 1];
    const waves = w0 + Math.floor(Math.random() * (w1 - w0 + 1));
    const totalN = Math.round(n * (1 + 0.3 * (waves - 1)));
    const lvl = r.tier + (w.floor - 1) * 4; // 뒤쪽 방 / 높은 층일수록 다양한 적
    // 🗺️ 지역 등장표 (config.foes). 첫 방은 앞쪽 몇 종만
    const full = (CONFIG.foes.table[regionOf(w.floor).id] ?? CONFIG.foes.table.rabbit) as [EnemySpawn, number][];
    const table = r.tier === 0 && w.floor === 1 ? full.slice(0, CONFIG.foes.easy) : full;
    const kinds: EnemySpawn[] = [];
    const total = table.reduce((a, [, wt]) => a + wt, 0);
    for (let i = 0; i < totalN; i++) {
      let x = Math.random() * total;
      for (const [k, wt] of table) { x -= wt; if (x <= 0) { kinds.push(k); break; } }
    }
    // 원소 면역 적은 일찍 보여 준다 (역할 분담을 배우게)
    if (lvl >= 1 && !kinds.includes('spirit') && table.some(([k]) => k === 'spirit')) kinds[0] = 'spirit';
    if (lvl >= 2 && !kinds.includes('golem') && table.some(([k]) => k === 'golem')) kinds[1] = 'golem';
    // 🦝 가끔 짐을 멘 너구리 상인이 섞인다
    if (Math.random() < CONFIG.enemies.raccoon.chance) kinds.push('raccoon');
    // 방향: 소환 구역(없으면 사분면)을 섞어서 무리마다 다른 쪽
    const zones = r.spawn?.length ? [...r.spawn] : [
      { x0: r.x0 + 1, x1: r.cx - 2, z0: r.z0 + 1, z1: r.cz - 2 }, { x0: r.cx + 2, x1: r.x1 - 1, z0: r.z0 + 1, z1: r.cz - 2 },
      { x0: r.x0 + 1, x1: r.cx - 2, z0: r.cz + 2, z1: r.z1 - 1 }, { x0: r.cx + 2, x1: r.x1 - 1, z0: r.cz + 2, z1: r.z1 - 1 },
    ];
    for (let i = zones.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [zones[i], zones[j]] = [zones[j], zones[i]]; }
    const per = Math.ceil(kinds.length / waves);
    const groups: { kinds: EnemySpawn[]; zone: typeof zones[number] | null; elites?: number }[] = [];
    for (let k = 0; k < waves; k++) groups.push({ kinds: kinds.slice(k * per, (k + 1) * per), zone: waves > 1 ? zones[k % zones.length] : null });
    // 정예: 층이 깊을수록 자주. 마지막 무리에 섞어 긴장이 끝까지 이어지게
    const E = CONFIG.elite;
    const bonus = (w.hard ? CONFIG.hard.eliteBonus : 0) + well.m.elite;
    const chance = Math.min(E.max + bonus, E.chance + (w.floor - 1) * E.perFloor + bonus);
    let elites = Math.random() < chance ? 1 : 0;
    if (elites && w.floor >= E.twoFrom && Math.random() < chance * 0.5) elites++;
    if (forceElites >= 0) elites = forceElites;
    groups[groups.length - 1].elites = elites;
    this.waves.set(r.id, { list: groups.slice(1), total: waves, all: r.spawn?.length ? r.spawn : zones });
    this.spawnGroup(r, w, groups[0].kinds, groups[0].zone, groups[0].elites);
  }

  /** 남은 무리 (방 번호 → 다음 무리들) */
  private waves = new Map<number, { list: { kinds: EnemySpawn[]; zone: { x0: number; x1: number; z0: number; z1: number } | null; elites?: number }[]; total: number; all: { x0: number; x1: number; z0: number; z1: number }[] }>();

  /** 적 한 무리를 놓는다. zone이 있으면 그 구역에서, 없으면 템플릿 소환 구역 아무 데나 */
  private spawnGroup(r: Room, w: World, kinds: EnemySpawn[], zone: { x0: number; x1: number; z0: number; z1: number } | null, elites = 0) {
    for (const k of kinds) {
      for (let tries = 0; tries < 60; tries++) {
        const zs = r.spawn?.length ? r.spawn : [{ x0: r.x0 + 1, x1: r.x1 - 1, z0: r.z0 + 1, z1: r.z1 - 1 }];
        // 정한 구역에서 먼저, 잘 안 되면 아무 구역
        const a = zone && tries < 40 ? zone : zs[Math.floor(Math.random() * zs.length)];
        const x = a.x0 + Math.floor(Math.random() * (a.x1 - a.x0 + 1));
        const z = a.z0 + Math.floor(Math.random() * (a.z1 - a.z0 + 1));
        if (!this.grid.solid(x, z) || this.grid.rail[this.grid.idx(x, z)] || this.grid.obj[this.grid.idx(x, z)] || this.grid.get(x, z) !== Tile.FLOOR || this.isFeatureCell(x, z) || this.buildings.inside(x, z)) continue;
        if (w.players.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue;
        if (w.enemies.some((e) => Math.hypot(e.x - x, e.z - z) < 1)) continue;
        const pack = spawnPack(w, k, x, z, r.id);
        if (elites > 0 && k !== 'raccoon') { for (const e of pack) makeElite(e, w); elites--; }
        break;
      }
    }
  }

  private spawnBoss(r: Room, w: World) {
    const kind = floorBoss(w.floor);
    const region = regionOf(w.floor);
    // 이야기 속 보스 이름 + 그 보스가 쓰는 패턴 설명 (아직 없는 보스는 기존 보스가 대신한다)
    const how = (t: string) => t.slice(t.indexOf('—') + 1).trim();
    let intro: string;
    if (kind === 'twins') {
      const fire = new Guardian('fire'), ice = new Guardian('ice');
      w.addEnemy(fire, r.cx - 4, r.cz - 3, r.id);
      w.addEnemy(ice, r.cx + 4, r.cz - 3, r.id);
      fire.partner = ice; ice.partner = fire;
      this.bosses = [fire, ice];
      fire.name = `${region.bossName} · 불`;
      ice.name = `${region.bossName} · 얼음`;
      intro = `${region.bossName} — 불 쪽은 얼음으로, 얼음 쪽은 불로! 둘을 떨어뜨려라`;
    } else {
      const b = makeFloorBoss(kind);
      const s = w.findSolidNear(r.cx, r.cz - 3);
      w.addEnemy(b, s.x, s.z, r.id);
      this.bosses = [b];
      b.name = region.bossName;
      intro = `${region.bossName} — ${how(BOSS_TEXT[kind].intro)}`;
    }
    for (const b of this.bosses) b.hp = b.maxHp = Math.round(b.maxHp * CONFIG.bosses.hpMul * (CONFIG.bosses.floorHp[w.floor - 1] ?? 1) * well.m.bossHp);
    this.clearText = kind === 'king' ? `${josa(region.bossName, '이/가')} 쓰러졌다!`
      : kind === 'principal' ? BOSS_TEXT.principal.clear
      : `${josa(region.bossName, '을/를')} 치유했다!` + (region.resident ? ` ${region.resident.icon} ${josa(region.resident.name, '이/가')} 돌아왔다` : '');
    // 다섯 번째 지역부터는 더 오래 물든 모습: 더 일찍 격노하고 더 아프다
    if (kind !== 'king' && w.floor >= CONFIG.dungeon.ancientFrom) {
      const B = CONFIG.bosses;
      for (const b of this.bosses) {
        b.dmgMul *= B.ancientDamage;
        if ('enrageAt' in b) (b as { enrageAt: number }).enrageAt = B.ancientEnrageAt;
      }
      intro = `더 깊이 물들어 있다! ${intro}`;
    }
    w.ui.setBosses(this.bosses);
    w.onStory('bossIntro');
    w.onBark('bossAppear', undefined, true);
    sfx('roar');
    w.ui.banner(intro, 5);
  }

  /** 바람을 거슬러 올라가며 얼음벽이 있는지 본다 */
  private shielded(t: TorchRt, dir: [number, number], w: World) {
    let x = t.f.x, z = t.f.z;
    // 방패를 든 곰돌은 바람 앞에 서서 몸으로 막는다
    const blockers = w.players.filter((p) => p.alive() && CONFIG.terrain.bodyBlock.includes(p.kind));
    for (let k = 0; k < 20; k++) {
      x -= dir[0]; z -= dir[1];
      if (this.grid.getObj(x, z) === Obj.ICEWALL) return true;
      if (blockers.some((p) => Math.abs(p.x - x) <= 0.8 && Math.abs(p.z - z) <= 0.8)) return true;
      const tt = this.grid.get(x, z);
      if (tt === Tile.WALL || tt === Tile.VOID || tt === Tile.DOOR) return false;
    }
    return false;
  }

  update(dt: number, w: World) {
    this.time += dt;
    this.paths.beginFrame();
    this.features.update(dt, w);
    this.hazards.update(dt, w, true);
    this.gimmicks.update(dt, w, true);
    this.mesh.update();
    this.liquids.update(dt);

    // 방 진입
    for (const r of this.rooms) {
      const inside = this.playersInRoom(w, r);
      if (inside.length && !r.explored) r.explored = true;
      if (inside.length && !this.hinted.has(r.id)) {
        this.hinted.add(r.id);
        if (r.type === 'puzzle') {
          let t = `퍼즐방: ${HINT[r.gate!]}`;
          if (r.gate === 'icewall' && r.liquidKind) t += `\n${r.liquidKind === Liquid.LAVA ? '용암' : '물'}은 각자의 방법으로 건너자 — 강가의 통나무를 쓰러뜨려도 된다`;
          w.ui.banner(t, 6);
        }
        if (r.type === 'treasure') w.ui.banner(r.special === 'shop' ? '상점방 — 동전으로 물건을 산다 (진열대 위에 서 있기)' : r.special === 'curse' ? '저주방 — 큰 힘에는 대가가 따른다' : r.special === 'challenge' ? '도전방 — 제단에 올라서면 시간 제한 전투' : r.special === 'event' ? `${EVENTS[r.eventId ?? 0]?.icon ?? '🎲'} 둘 중 하나!` : '보물방!', 3);
        if (r.type === 'combat') w.ui.banner(r.raid ? '⚔️ 레이드 방 — 둘 다 들어오면 문이 닫히고 웨이브 3번이 몰려온다!' : '전투방 — 둘 다 들어오면 문이 닫힌다', r.raid ? 3.5 : 2.5);
        if (r.type === 'boss') w.ui.banner('보스방 — 둘 다 들어오면 전투 시작', 3);
      }
      const all = inside.length === w.players.length;
      // 퍼즐방: 둘 다 들어오면 문이 닫히고 적이 몰려오기 시작한다
      if (r.state === 'idle' && all && r.type === 'puzzle') {
        r.state = 'active';
        this.clearDoorway(r, w);
        this.setRoomDoors(r, false);
        sfx('alarm', 0.7);
        const P = CONFIG.puzzle.enemies;
        this.spawnPuzzleWave(r, w, P.first + Math.floor((w.floor - 1) * P.perFloor));
        w.onBark('puzzle');
        this.puzzleSpawnT.set(r.id, P.every);
      }
      if (r.state === 'active' && r.type === 'puzzle') {
        const t = (this.puzzleSpawnT.get(r.id) ?? 0) - dt;
        if (t <= 0) {
          const P = CONFIG.puzzle.enemies;
          this.spawnPuzzleWave(r, w, P.per + Math.floor((w.floor - 1) * P.perFloor * 0.5));
          sfx('roar', 0.3);
          this.puzzleSpawnT.set(r.id, P.every);
        } else this.puzzleSpawnT.set(r.id, t);
      }
      if (r.state === 'idle' && all && (r.type === 'combat' || r.type === 'boss')) {
        r.state = 'active';
        this.clearDoorway(r, w);
        this.setRoomDoors(r, false);
        w.shake(0.3);
        if (r.type === 'combat' && r.raid) { this.raid.start(r, w); this.buildings.breakIn(r.id, w); }
        else if (r.type === 'combat') {
          this.spawnCombat(r, w); this.buildings.breakIn(r.id, w);
          if (r.mid) this.spawnMid(r, w); else { w.ui.banner('적을 모두 처치하라!', 2); sfx('alarm'); }
        }
        else { this.spawnBoss(r, w); this.bossIntro = r; this.bossMet = true; w.checkLevel(); }
      }
      // 다음 무리: 남은 적이 적어지면 다른 방향에서 몰려온다
      const wv = this.waves.get(r.id);
      if (r.state === 'active' && wv?.list.length && w.enemies.filter((e) => !e.dead && !e.optional && e.room === r.id).length <= CONFIG.dungeon.waveNext) {
        const g = wv.list.shift()!;
        this.spawnGroup(r, w, g.kinds, g.zone, g.elites);
        w.ui.banner(`적 무리가 몰려온다! (${wv.total - wv.list.length}/${wv.total})`, 2);
        sfx('roar', 0.4);
        w.shake(0.2);
      }
      if (r.state === 'active' && r.type === 'combat' && !wv?.list.length && !w.war.holds(r.id) && !this.raid.holds(r.id) && !w.enemies.some((e) => !e.dead && !e.optional && e.room === r.id)) {
        r.state = 'cleared';
        this.setRoomDoors(r, true);
        w.ui.banner('방 클리어!', 2);
        w.onRoomCleared(r);
      }
      if (r.type === 'start' || r.type === 'treasure') r.state = r.state === 'idle' ? 'cleared' : r.state;
    }

    this.raid.update(dt, w);
    if (this.midBoss?.dead) this.midDone(w);
    this.refreshDark();

    // 지름길: 뒤쪽 방에 도착하면 양쪽 문이 열린다
    for (const sc of this.data.shortcuts) {
      const b = this.rooms[sc.b], a = this.rooms[sc.a];
      const db = b.doors.find((d) => d.shortcut && d.toRoom === a.id);
      if (!db?.locked || !b.explored || b.state === 'active' || a.state === 'active') continue;
      const da = a.doors.find((d) => d.shortcut && d.toRoom === b.id)!;
      db.locked = da.locked = false;
      this.setDoorTiles(db, true);
      this.setDoorTiles(da, true);
      w.ui.banner('지름길이 열렸다!', 2);
    }

    // 압력판
    const onCell = (x: number, z: number) => w.players.some((p) => p.alive() && p.falling <= 0 && Math.round(p.x) === x && Math.round(p.z) === z);
    for (const p of this.plates) {
      p.pressed = onCell(p.f.x, p.f.z);
      p.mesh.position.y = p.pressed ? 0.02 : 0.06;
      (p.mesh.material as THREE.MeshLambertMaterial).emissive.setHex(p.pressed ? 0x606000 : 0x201000);
    }
    for (const r of this.rooms) {
      if (r.state === 'cleared' || r.type !== 'puzzle') continue;
      if (r.gate === 'plates') {
        const ps = this.plates.filter((p) => p.f.room === r.id);
        if (ps.length === 2) this.holdPuzzle(r, ps.every((p) => p.pressed), (ps[0].f.x + ps[1].f.x) / 2, (ps[0].f.z + ps[1].f.z) / 2, w, dt);
      } else if (r.gate === 'split') {
        const sp = this.data.splits?.find((q) => q.room === r.id);
        if (sp) {
          const ps = this.plates.filter((p) => p.f.room === r.id);
          this.setDoorTiles({ tiles: sp.gate }, ps.some((p) => p.pressed));
          const alive = w.players.filter((p) => p.alive());
          const ok = alive.length > 0 && alive.every((p) => p.falling <= 0 && sp.cells.has(this.grid.idx(Math.round(p.x), Math.round(p.z))));
          const c = alive[0];
          if (c) this.holdPuzzle(r, ok, c.x, c.z, w, dt);
          if ((r.state as string) === 'cleared') this.setDoorTiles({ tiles: sp.gate }, true);
        }
      } else if (r.gate === 'icewall') {
        const g = this.data.iceGates.find((q) => q.room === r.id);
        if (g && g.cells.every((i) => this.grid.tiles[i] !== Tile.ICE)) this.solve(r, w);
      } else if (r.gate === 'liquid') {
        const g = this.data.goals.find((q) => q.room === r.id);
        const alive = w.players.filter((p) => p.alive());
        if (g && alive.length) {
          const ok = alive.every((p) => p.falling <= 0 && g.cells.has(this.grid.idx(Math.round(p.x), Math.round(p.z))));
          const c = alive[0];
          this.holdPuzzle(r, ok, c.x, c.z, w, dt);
        }
      } else if (r.gate === 'torches') {
        const ts = this.torches.filter((t) => t.f.room === r.id);
        if (ts.length >= 2 && ts.every((t) => t.lit)) this.solve(r, w);
      }
    }

    // 횃불과 바람
    for (const wind of this.data.winds) {
      const r = this.rooms[wind.room];
      if (r.state === 'cleared' || !r.explored) continue;
      // 바람 줄기: 바람이 불어오는 쪽에서 반대쪽으로
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 25) {
        const along = wind.dir[0] !== 0;
        const x = along ? (wind.dir[0] > 0 ? r.x0 : r.x1) : r.x0 + Math.random() * (r.x1 - r.x0);
        const z = along ? r.z0 + Math.random() * (r.z1 - r.z0) : (wind.dir[1] > 0 ? r.z0 : r.z1);
        w.particles.stream(x, 0.4 + Math.random() * 1.4, z, wind.dir[0] * 9, 0, wind.dir[1] * 9, 0xe8f4ff, 1.4, 0.07);
      }
    }
    for (const t of this.torches) {
      const r = this.rooms[t.f.room];
      const wind = this.data.winds.find((q) => q.room === t.f.room);
      t.shield = !!wind && this.shielded(t, wind.dir, w);
      if (t.lit) {
        t.flame.children.forEach((m, i) => {
          const a = this.time * 3 + i * 1.3;
          m.position.set(Math.cos(a) * 0.12, ((this.time * 1.4 + i * 0.21) % 0.6), Math.sin(a) * 0.12);
        });
        if (Math.random() < dt * 8) w.particles.burst(t.f.x, 1.3, t.f.z, 0xffa030, 1, 0.4, 0.08, 0.6, 2);
        // 다 타서 꺼진다 (퍼즐이 풀리기 전까지)
        if (r.state !== 'cleared') {
          t.litT += dt;
          const left = CONFIG.puzzle.torchBurn - t.litT;
          t.flame.scale.setScalar(Math.max(0.35, Math.min(1, left / 3)));
          if (left <= 0) {
            t.lit = false;
            t.flame.visible = false;
            t.flame.scale.setScalar(1);
            sfx('melt', 0.4);
            w.particles.burst(t.f.x, 1.2, t.f.z, 0x8a8a90, 10, 1.5, 0.15, 0.8, 2);
            w.ui.floatText('다 타 버렸다!', t.f.x, 2, t.f.z, 'fail');
            continue;
          }
        }
        if (r.state !== 'cleared' && wind && !t.shield) {
          // 바람에 흔들리다 꺼진다
          t.windT += dt;
          t.flame.rotation.z = Math.sin(this.time * 20) * 0.3;
          if (t.windT > CONFIG.puzzle.torchWindOut) {
            t.lit = false;
            t.flame.visible = false;
            sfx('melt', 0.4);
            w.particles.burst(t.f.x, 1.2, t.f.z, 0x8a8a90, 10, 1.5, 0.15, 0.8, 2);
            w.ui.floatText('바람에 꺼졌다!', t.f.x, 2, t.f.z, 'fail');
          }
        } else { t.windT = 0; t.flame.rotation.z = 0; }
      }
    }

    this.updateAltars(dt, w);
    this.buildings.update(dt, w, true);

    // 보물 상자
    for (const c of this.chests) {
      if (c.opened) { c.lid.rotation.x = Math.max(-1.9, c.lid.rotation.x - dt * 6); continue; }
      // 🎁 가짜 상자: 조금 멀리서부터 깨어나 미믹으로 바뀐다 (방장만, 친구 화면은 미믹이 나타날 때 상자를 숨긴다)
      if (c.mimic && w.players.some((p) => p.alive() && Math.hypot(p.x - c.f.x, p.z - c.f.z) < CONFIG.enemies.mimic.wake)) {
        c.opened = true; c.g.visible = false;
        const m = w.spawnEnemy('mimic', c.f.x, c.f.z, c.f.room);
        m.spawnT = 0.15; m.optional = true;
        // 🔑 비밀 방의 미믹은 보상이 두 배
        if (this.data.secrets.some((s) => s.room === c.f.room && s.kind === 'mimic')) (m as unknown as { reward: number }).reward = CONFIG.props.secret.mimicReward;
        continue;
      }
      if (w.players.some((p) => p.alive() && Math.hypot(p.x - c.f.x, p.z - c.f.z) < 1.1)) {
        c.opened = true;
        sfx('chest');
        w.particles.burst(c.f.x, 0.8, c.f.z, 0xf2c14e, 40, 4, 0.14, 1, 5);
        for (const p of w.players) { if (p.downed) p.revive(w, 0.5); else p.heal(p.maxHp * 0.4, w); }
        w.addCoopGauge(30);
        w.ui.banner('보물! 둘 다 회복 + 협동 게이지 + 경험치', 2.5);
        w.onRoomCleared(this.rooms[c.f.room]);
        if (Math.random() < CONFIG.artifacts.drop.treasure) w.onArtifact(c.f.x, 0, c.f.z);
      }
    }

    // 용암 불티
    if (Math.random() < dt * 6) {
      const cells = this.liquids.lavaCells();
      if (cells.length) {
        const i = cells[Math.floor(Math.random() * cells.length)];
        w.particles.burst(i % this.grid.w, -0.1, Math.floor(i / this.grid.w), 0xffa030, 1, 0.5, 0.08, 0.8, 2.5);
      }
    }

    // 다음 층 포탈
    if (this.portal) {
      this.animPortal(dt);
      const ok = w.players.every((p) => p.alive() && Math.hypot(p.x - this.portal!.x, p.z - this.portal!.z) < 1.8);
      if (ok) w.nextFloor();
    }
  }

  /** 📡 방장 → 친구: 상자(0 닫힘·1 열림·2 숨김) · 횃불(0/1) · 발판(0/1) 상태를 한 줄로 */
  visState(): string {
    return this.chests.map((c) => (!c.g.visible ? 2 : c.opened ? 1 : 0)).join('') + '|' + this.torches.map((t) => (t.lit ? 1 : 0)).join('') + '|' + this.plates.map((p) => (p.pressed ? 1 : 0)).join('');
  }
  /** 친구 화면: 받은 상태대로 그린다 (새로 열리거나 켜진 것은 소리·불꽃도) */
  applyVis(s: string, w: World) {
    const [cs = '', ts = '', ps = ''] = s.split('|');
    this.chests.forEach((c, i) => {
      const v = cs[i];
      if (v === '2') { c.opened = true; c.g.visible = false; }
      else if (v === '1' && !c.opened) {
        c.opened = true;
        sfx('chest');
        w.particles.burst(c.f.x, 0.8, c.f.z, 0xf2c14e, 40, 4, 0.14, 1, 5);
      }
    });
    this.torches.forEach((t, i) => {
      const on = ts[i] === '1';
      if (on && !t.lit) { sfx('ignite'); w.particles.burst(t.f.x, 1.1, t.f.z, 0xffa030, 18, 2.5, 0.14, 0.6, 3); }
      t.lit = on; t.flame.visible = on;
    });
    this.plates.forEach((p, i) => {
      p.pressed = ps[i] === '1';
      p.mesh.position.y = p.pressed ? 0.02 : 0.06;
      (p.mesh.material as THREE.MeshLambertMaterial).emissive.setHex(p.pressed ? 0x606000 : 0x201000);
    });
  }
  /** 친구 화면: 열린 상자 뚜껑이 부드럽게 열린다 (방장 쪽 update와 같은 움직임) */
  animChests(dt: number) {
    for (const c of this.chests) if (c.opened) c.lid.rotation.x = Math.max(-1.9, c.lid.rotation.x - dt * 6);
  }

  /** 친구 화면: 미믹이 나타난 자리의 상자를 숨긴다 */
  hideChestNear(x: number, z: number) {
    for (const c of this.chests) if (Math.hypot(c.f.x - x, c.f.z - z) < 1.5) { c.opened = true; c.g.visible = false; }
  }

  /** 이 적이 방의 마지막 적인가 (전투방: 남은 무리도 없음 / 보스방: 보스 둘 다 쓰러짐) */
  isFinalKill(e: Enemy, w: World) {
    const r = this.rooms[e.room];
    if (!r) return false;
    if (r.type === 'boss') return e.boss && this.bosses.every((b) => b.dead);
    if ((r.type !== 'combat' && r.special !== 'challenge') || r.state !== 'active') return false;
    if (this.waves.get(r.id)?.list.length || w.war.holds(r.id) || this.raid.holds(r.id)) return false;
    return !e.optional && !w.enemies.some((o) => !o.dead && !o.optional && o.room === r.id);
  }

  onEnemyKilled(e: Enemy, w: World) {
    // 보스방의 보스만 (디버그로 아무 데나 불러낸 보스는 방을 깨지 않는다)
    if (!e.boss || !this.bosses.includes(e as BossBar) || !this.rooms[e.room]) return;
    if (this.bosses.every((b) => b.dead)) {
      const r = this.rooms[e.room];
      // 🏡 원래 주민으로 돌아오는 연출: 쓰러진 자리에 주민 이름이 떠오른다
      const res = regionOf(w.floor).resident;
      w.onArtifact(e.x, e.y, e.z);
      if (res) { w.ui.floatText(`${res.icon} ${res.name} — ${res.who}`, e.x, e.y + e.height + 0.8, e.z, 'r-resident'); sfx('rescue'); }
      r.state = 'cleared';
      this.setRoomDoors(r, true);
      w.ui.setBosses([]);
      if (isLastFloor(w.floor)) {
        // 마지막 층: 포탈 대신 엔딩
        w.ui.banner(`${this.clearText} 문이 닫힌다…`, 5);
        sfx('solve');
        w.onBossCleared(w.floor);
        w.onVictory();
        return;
      }
      w.ui.banner(`${this.clearText} 💠 맑은 원소핵을 얻었다\n가운데 포탈에 둘이 함께 서면 다음 지역으로`, 5);
      setTimeout(() => sfx('core'), 900);
      this.spawnPortal(r.cx, r.cz);
      sfx('portal');
      w.onRoomCleared(r);
      w.onBossCleared(w.floor);
    }
  }

  /** 제단 위에 hold초 서 있으면 작동한다 (상점은 동전이 모자라면 거절) */
  private updateAltars(dt: number, w: World) {
    const S = CONFIG.specialRooms;
    for (const al of this.altars) {
      al.top.rotation.y += dt * 1.5;
      al.top.position.y = al.used ? 0.95 : 1.35 + Math.sin(this.time * 2 + al.i) * 0.08;
      if (al.used) continue;
      const on = w.players.some((p) => p.alive() && Math.hypot(p.x - al.a.x, p.z - al.a.z) < 0.9);
      if (!on) { al.hold = 0; al.denied = false; continue; }
      if (al.denied) continue;
      al.hold += dt;
      if (Math.random() < dt * 20) w.particles.burst(al.a.x, 1.3, al.a.z, ALTAR_COLOR[al.a.kind], 1, 1.5, 0.1, 0.4, -1);
      if (al.hold >= S.hold) this.useAltar(al, w);
    }
    // 진행 중인 도전
    for (const [rid, c] of this.challenges) {
      const r = this.rooms[rid];
      c.t -= dt;
      const left = this.waves.get(rid)?.list.length || w.enemies.some((e) => !e.dead && e.room === rid);
      if (!left) {
        this.challenges.delete(rid);
        r.state = 'cleared';
        this.setRoomDoors(r, true);
        w.addCoins(S.challengeCoins, r.cx, 2, r.cz);
        w.ui.banner(`도전 성공! 동전 +${S.challengeCoins} · 경험치 +${CONFIG.tree.xp.challenge}`, 3);
        sfx('solve');
        w.gainXp(CONFIG.tree.xp.challenge);
      } else if (c.t <= 0) {
        this.challenges.delete(rid);
        this.waves.delete(rid);
        for (const e of w.enemies) if (!e.dead && e.room === rid) {
          e.dead = true;
          e.status.clearVisual(e);
          w.dropEnemy(e);
          w.particles.burst(e.x, e.y + 0.5, e.z, 0x8080a0, 10, 2, 0.12, 0.5, 2);
        }
        r.state = 'cleared';
        this.setRoomDoors(r, true);
        w.ui.banner('도전 실패... 시간이 다 됐다', 3);
        sfx('fall');
      } else if (c.t <= 10 && !c.warned) {
        c.warned = true;
        w.ui.banner('10초 남았다!', 1.5);
        sfx('alarm', 0.6);
      }
    }
  }

  private useAltar(al: AltarRt, w: World) {
    const S = CONFIG.specialRooms;
    const r = this.rooms[al.a.room];
    if (al.a.kind === 'shop') {
      const item = S.shop[al.a.slot];
      if (w.stats.coins < item.cost) {
        al.denied = true;
        w.ui.floatText(`동전이 부족해요 (${w.stats.coins}/${item.cost})`, al.a.x, 2.2, al.a.z, 'fail');
        sfx('blocked', 0.6);
        return;
      }
      w.stats.coins -= item.cost;
      sfx('buy');
      w.ui.banner(`${item.name} 구입!`, 2);
      if (item.id === 'heal') for (const p of w.players) { if (p.downed) p.revive(w, 1); else p.heal(p.maxHp, w); }
      else if (item.id === 'gauge') w.addCoopGauge(50);
      else if (item.id === 'feather') w.undoLeft++;
      else w.gainXp(CONFIG.tree.xp.shop);
    } else if (al.a.kind === 'event') {
      const ev = EVENTS[r.eventId ?? 0], opt = ev?.opts[al.a.slot];
      if (opt) {
        opt.apply({ w, x: al.a.x, z: al.a.z, fight: (elites) => { r.state = 'active'; this.clearDoorway(r, w); this.setRoomDoors(r, false); this.spawnCombat(r, w, elites); } });
        sfx(opt.risk ? 'eventRisk' : 'eventSafe');
        w.particles.ring(al.a.x, 0.2, al.a.z, opt.risk ? 0xff6080 : 0x80ffb0, 2.2, 26);
        w.ui.floatText(opt.icon, al.a.x, 2.4, al.a.z, 'ping');
      }
    } else if (al.a.kind === 'curse') {
      w.curse = S.curseDamage;
      sfx('roar', 0.6);
      w.shake(0.5);
      w.curseBoth = true;
      w.ui.banner(`저주를 받았다! 다음 갈래는 A와 B 둘 다 — 이 지역에서 받는 피해 +${Math.round((S.curseDamage - 1) * 100)}%`, 4);
      w.gainXp(CONFIG.tree.xp.curse);
    } else {
      // 도전 시작: 문이 닫히고 정예가 섞인 무리가 몰려온다
      r.state = 'active';
      this.clearDoorway(r, w);
      this.setRoomDoors(r, false);
      this.spawnCombat(r, w, S.challengeElites);
      this.challenges.set(r.id, { t: S.challengeTime, warned: false });
      w.ui.banner(`도전! ${S.challengeTime}초 안에 모두 처치하라`, 3);
      sfx('alarm');
    }
    this.markAltarUsed(al.i, w);
    w.onAltar(al.i);
  }

  markAltarUsed(i: number, w: World) {
    const al = this.altars[i];
    if (!al || al.used) return;
    al.used = true;
    // 🎲 이벤트 방: 하나를 고르면 옆 제단도 꺼진다
    if (al.a.kind === 'event') for (const o of this.altars) if (o !== al && o.a.room === al.a.room && !o.used) { o.used = true; ((o.top as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0x40404a); }
    ((al.top as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0x40404a);
    w.particles.burst(al.a.x, 1.3, al.a.z, ALTAR_COLOR[al.a.kind], 30, 3, 0.14, 0.7, 3);
  }

  /** 제단 위 안내 문구 */
  altarText(al: AltarRt, w: World): string {
    const S = CONFIG.specialRooms;
    const bar = al.hold > 0 && !al.denied ? `\n${'▰'.repeat(Math.round((al.hold / S.hold) * 6))}${'▱'.repeat(6 - Math.round((al.hold / S.hold) * 6))}` : '';
    if (al.a.kind === 'shop') {
      const it = S.shop[al.a.slot];
      return `${it.name} · 동전 ${it.cost}\n${it.desc}${w.stats.coins < it.cost ? ' (동전 부족)' : ''}${bar}`;
    }
    if (al.a.kind === 'event') { const o = EVENTS[this.rooms[al.a.room]?.eventId ?? 0]?.opts[al.a.slot]; return o ? `${o.icon}\n${o.text}${bar}` : ''; }
    if (al.a.kind === 'curse') return `저주 제단 — 올라서면\n경험치 +${CONFIG.tree.xp.curse} · 다음 갈래 둘 다 + 이 지역에서 받는 피해 +${Math.round((S.curseDamage - 1) * 100)}%${bar}`;
    return `도전 제단 — 올라서면 시작\n${S.challengeTime}초 안에 모두 처치 → 경험치 +${CONFIG.tree.xp.challenge} + 동전 ${S.challengeCoins}${bar}`;
  }

  /** 진행 중인 도전의 남은 시간 (화면 표시용) */
  challengeLeft(): { t: number; x: number; z: number } | null {
    if (this.remoteChallenge) return this.remoteChallenge;
    for (const [rid, c] of this.challenges) { const r = this.rooms[rid]; return { t: c.t, x: r.cx, z: r.cz }; }
    return null;
  }

  /** 친구 화면: 방장이 보낸 도전 남은 시간 */
  private remoteChallenge: { t: number; x: number; z: number } | null = null;
  setRemoteChallenge(a: number[] | null) { this.remoteChallenge = a ? { t: a[0], x: a[1], z: a[2] } : null; }

  /** 포탈이 도는 모습 (친구 화면도 이것만 부른다) */
  animPortal(dt: number) {
    if (!this.portal) return;
    if (!this.updatesLocally) this.time += dt;
    const pm = this.portal.mesh;
    pm.rotation.y += dt * 2;
    pm.children.forEach((ch, i) => (ch.position.y = 0.3 + ((this.time * 1.5 + i * 0.15) % 2.5)));
  }
  /** 친구 화면: 방장이 알려 준 포탈을 세운다 */
  showPortal(x: number, z: number) {
    this.updatesLocally = false;
    if (!this.portal) this.spawnPortal(x, z);
  }
  private updatesLocally = true;

  private spawnPortal(x: number, z: number) {
    const g = new THREE.Group();
    const mats = [new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff7a30).multiplyScalar(2) }), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6ad8ff).multiplyScalar(2) })];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), mats[i % 2]);
      m.position.set(Math.cos(a) * 1.1, 0.3, Math.sin(a) * 1.1);
      g.add(m);
    }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), new THREE.MeshBasicMaterial({ color: 0x8040c0, transparent: true, opacity: 0.6 }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.03, z);
    g.position.set(x, 0, z);
    this.root.add(g, disc);
    this.portal = { x, z, mesh: g };
  }

  dispose() {
    this.darkTex.dispose();
    worldFx.uniforms.uDarkOn.value = 0;
    this.mesh.dispose();
    this.liquids.dispose();
    this.decor.dispose();
    this.features.dispose();
    this.hazards.dispose();
    this.gimmicks.dispose();
    this.scene.remove(this.root);
  }
}
