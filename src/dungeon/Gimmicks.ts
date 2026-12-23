// 🌿 원소에 반응하는 지형(기믹) 관리. 정의는 content/gimmicks.ts, 수치는 CONFIG.props, 자리는 GimmickGen.ts.
// - 상태는 방장만 바꾼다 (touch·tick). 바뀔 때마다 events에 [번호, 상태]를 넣고 Game이 {t:'gm'}로 보낸다.
// - 친구 화면은 같은 시드로 같은 기믹을 만들고, 받은 상태로만 모습·격자(막힘·덩굴 다리)를 바꾼다.
// - 번짐·타이머는 매 프레임이 아니라 CONFIG.props.tick 간격으로. 모습은 종류마다 InstancedMesh 하나 (드로우콜 몇 개).
import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';
import { GIMMICKS, TOUCH_COLOR, doorReaction, type GimmickKind, type Touch } from '../content/gimmicks';
import type { ReactionId } from '../content/reactions';
import { applyBurn } from '../status/Status';
import { Bridge, Liquid, Obj, Tile, type Grid } from './Grid';
import type { DungeonData, GimmickSpawn } from './Generator';
import type { Player } from '../players/Player';
import type { SkillDef } from '../skills/Skill';

export interface Gim extends GimmickSpawn {
  id: number;
  /** 상태 번호 (GIMMICKS[kind].states) */
  s: number;
  /** 지금 상태의 남은 시간 (방장) */
  t: number;
  /** 지금 상태가 된 시각 (모습 움직임용, 양쪽) */
  at: number;
  /** 금 간 벽: 힘 1로 맞은 횟수 */
  hits: number;
}

const P = () => CONFIG.props;
/** 'grass.burn' 같은 이름으로 CONFIG.props 안의 시간을 꺼낸다 */
const timeOf = (path: string) => { const [a, b] = path.split('.'); return ((P() as unknown as Record<string, Record<string, number>>)[a]?.[b]) ?? 1; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();

export class Gimmicks {
  list: Gim[] = [];
  /** 방장이 바꾼 상태 [번호, 상태] (Game이 보내고 비운다) */
  events: number[][] = [];
  /** 🪨 지름길 돌: 'lit' 보스방 앞 돌을 켰다(저장) · 'warp' 시작 돌에서 보스방 앞으로 (방장만) */
  onStone?: (kind: 'lit' | 'warp', to: Gim) => void;
  private stoneT = new Map<number, number>();
  /** 📜 주민 일기를 읽었다 (Game이 쪽지 창을 띄운다, 양쪽) */
  onNote?: (id: number) => void;
  /** 이 화면이 상태를 정하는가 (방장·혼자) */
  auth = true;
  readonly root = new THREE.Group();
  /** 칸 → 그 칸을 덮는 기믹 번호들 (닿음 찾기용) */
  private cell = new Map<number, number[]>();
  private tickT = 0;
  private time = 0;
  private hintT = 0;
  private meshes = new Map<string, THREE.InstancedMesh>();
  /** 기믹 → 그 기믹이 쓰는 인스턴스 칸 [메시 이름, 시작, 개수] */
  private slots = new Map<string, [string, number, number]>();
  private dirty = true;
  private burning = 0;

  constructor(scene: THREE.Scene, private grid: Grid, data: DungeonData) {
    data.gimmicks.forEach((sp, id) => {
      const g: Gim = { ...sp, id, s: 0, t: 0, at: -99, hits: 0 };
      this.list.push(g);
      for (const i of this.cellsOf(g)) { const a = this.cell.get(i); if (a) a.push(id); else this.cell.set(i, [id]); }
    });
    this.build();
    for (const g of this.list) this.applyGrid(g);
    scene.add(this.root);
  }

  state(g: Gim) { return GIMMICKS[g.kind].states[g.s]; }
  private cellsOf(g: Gim) { const own = this.grid.idx(g.x, g.z); return g.cells?.length ? (g.kind === 'vine' ? [own, ...g.cells] : g.cells) : [own]; }

  // ── 모습 ──
  private build() {
    const count = (k: GimmickKind[], per: (g: Gim) => number) => this.list.filter((g) => k.includes(g.kind)).reduce((a, g) => a + per(g), 0);
    const make = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, n: number, kinds: GimmickKind[], per: (g: Gim) => number) => {
      if (!n) return;
      const m = new THREE.InstancedMesh(geo, mat, n);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false; // 칸마다 흩어져 있어 한 덩어리 경계로는 잘못 잘린다
      m.castShadow = false; m.receiveShadow = true;
      let k = 0;
      for (const g of this.list) if (kinds.includes(g.kind)) { const c = per(g); this.slots.set(`${g.id}:${name}`, [name, k, c]); k += c; }
      for (let i = 0; i < n; i++) m.setColorAt(i, _c.set(0xffffff));
      this.meshes.set(name, m);
      this.root.add(m);
    };
    const lam = (o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial(o);
    // 🔥 풀: 비스듬한 잎 네 장을 한 덩어리로
    const blades: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 4; k++) {
      const b = new THREE.BoxGeometry(0.12, 1, 0.05);
      b.translate(0, 0.5, 0);
      b.rotateZ((k - 1.5) * 0.18); b.rotateY(k * 0.8);
      b.translate(Math.cos(k * 1.7) * 0.22, 0, Math.sin(k * 1.7) * 0.22);
      blades.push(b);
    }
    const grassGeo = mergeSimple(blades);
    make('grass', grassGeo, lam({ emissive: 0x000000 }), count(['grass'], () => 1), ['grass'], () => 1);
    // 🌱 덩굴: 칸마다 판자 한 장 (싹일 때는 첫 장만 작게)
    make('vine', new THREE.BoxGeometry(1, 0.16, 0.8), lam(), count(['vine'], (g) => (g.cells?.length ?? 0) + 1), ['vine'], (g) => (g.cells?.length ?? 0) + 1);
    // 🚪🧱 막는 덩어리 (반응 문·금 간 벽)
    make('block', new THREE.BoxGeometry(1, 2.2, 1).translate(0, 1.1, 0), lam({ map: crackTex() }), count(['rdoor', 'crack'], (g) => g.cells?.length ?? 1), ['rdoor', 'crack'], (g) => g.cells?.length ?? 1);
    // 반응 문의 두 원소 표시등 · 열매 · 샘·일기·지름길 돌
    make('orb', new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), count(['rdoor', 'fruitW', 'fruitB'], (g) => (g.kind === 'rdoor' ? 2 : 1)), ['rdoor', 'fruitW', 'fruitB'], (g) => (g.kind === 'rdoor' ? 2 : 1));
    make('pad', new THREE.CylinderGeometry(0.45, 0.55, 0.3, 12).translate(0, 0.15, 0), lam({ emissive: 0x101820 }), count(['spring', 'note', 'stone'], () => 1), ['spring', 'note', 'stone'], () => 1);
  }
  private slot(g: Gim, name: string) { return this.slots.get(`${g.id}:${name}`); }

  private floorY(x: number, z: number) { return this.grid.levelAt(x, z); }

  /** 모든 인스턴스 위치·색을 지금 상태로 (상태가 바뀌었거나 움직이는 것이 있을 때만) */
  private draw() {
    let moving = false;
    for (const g of this.list) {
      const st = this.state(g), def = GIMMICKS[g.kind], age = this.time - g.at;
      const col = def.colors?.[st] ?? def.color;
      if (g.kind === 'grass') {
        const sl = this.slot(g, 'grass'); if (!sl) continue;
        const m = this.meshes.get('grass')!;
        const h = st === 'ash' ? 0.12 : st === 'burning' ? P().grass.height * (0.9 + Math.sin(this.time * 14 + g.id) * 0.1) : P().grass.height;
        if (st === 'burning') moving = true;
        const jit = ((g.x * 73 + g.z * 31) % 7) / 7;
        _e.set(0, jit * 6, 0); _q.setFromEuler(_e);
        m.setMatrixAt(sl[1], _m.compose(_p.set(g.x, this.floorY(g.x, g.z), g.z), _q, _s.set(1, h * (0.85 + jit * 0.3), 1)));
        m.setColorAt(sl[1], _c.set(col).multiplyScalar(st === 'normal' ? 0.85 + jit * 0.3 : 1));
      } else if (g.kind === 'vine') {
        const sl = this.slot(g, 'vine'); if (!sl) continue;
        const m = this.meshes.get('vine')!;
        const n = g.cells?.length ?? 0, [dx, dz] = g.dir ?? [1, 0];
        const grow = st === 'growing' ? Math.min(1, age / P().vine.grow) : st === 'bridge' || st === 'burning' ? 1 : 0;
        if (st === 'growing' || st === 'burning') moving = true;
        _e.set(0, Math.atan2(dx, dz) + Math.PI / 2, 0); _q.setFromEuler(_e);
        const y0 = this.floorY(g.x, g.z);
        // 싹 (물가 칸): 작게 솟은 덩굴 뭉치
        const sprout = st === 'broken' ? 0.3 : 1;
        m.setMatrixAt(sl[1], _m.compose(_p.set(g.x, y0 + 0.1, g.z), _q, _s.set(0.5 * sprout, 2.2 * sprout, 0.5 * sprout)));
        m.setColorAt(sl[1], _c.set(st === 'broken' ? 0x6a5a3a : 0x5ab84a));
        for (let k = 0; k < n; k++) {
          const show = Math.max(0, Math.min(1, grow * n - k));
          const x = g.x + dx * (k + 1), z = g.z + dz * (k + 1);
          const sag = st === 'burning' ? Math.sin(this.time * 20 + k) * 0.03 : 0;
          m.setMatrixAt(sl[1] + 1 + k, _m.compose(_p.set(x, y0 - 0.05 + sag, z), _q, _s.set(show, show ? 1 : 0, show)));
          m.setColorAt(sl[1] + 1 + k, _c.set(st === 'burning' ? (k % 2 ? 0xff7a30 : 0xffb040) : k % 2 ? 0x4aa83a : 0x5ab84a));
        }
      } else if (g.kind === 'rdoor' || g.kind === 'crack') {
        const sl = this.slot(g, 'block'); if (!sl) continue;
        const m = this.meshes.get('block')!;
        const solid = def.solid?.includes(st);
        const sink = solid ? 0 : Math.min(1, Math.max(0, age) / 0.6);
        if (!solid && sink < 1) moving = true;
        (g.cells ?? []).forEach((i, k) => {
          const x = i % this.grid.w, z = Math.floor(i / this.grid.w);
          const sc = sink >= 1 ? 0 : 1;
          m.setMatrixAt(sl[1] + k, _m.compose(_p.set(x, this.floorY(x, z) - sink * 2.3, z), _q.identity(), _s.set(sc, sc, sc)));
          m.setColorAt(sl[1] + k, _c.set(g.kind === 'rdoor' ? 0x6a6a80 : 0x7a7480));
        });
        if (g.kind === 'rdoor') {
          const so = this.slot(g, 'orb'); if (!so) continue;
          const o = this.meshes.get('orb')!;
          // 표시등 두 개: 문 앞(바깥쪽)에 떠서, 닿은 원소는 밝게
          const cs = g.cells ?? [], a = cs[0], b = cs[cs.length - 1];
          [a, b].forEach((i, k) => {
            const x = i % this.grid.w, z = Math.floor(i / this.grid.w);
            const lit = st === (k ? 'litB' : 'litA') || st === 'open';
            const pulse = lit ? 1.25 + Math.sin(this.time * 8) * 0.1 : 1;
            if (lit && st !== 'open') moving = true;
            const sc = st === 'open' && sink >= 1 ? 0 : pulse;
            o.setMatrixAt(so[1] + k, _m.compose(_p.set(x, this.floorY(x, z) + 2.5, z), _q.identity(), _s.set(sc, sc, sc)));
            o.setColorAt(so[1] + k, _c.set(TOUCH_COLOR[g.icons?.[k] ?? 'none']).multiplyScalar(lit ? 1.6 : 0.35));
          });
        }
      } else if (g.kind === 'fruitW' || g.kind === 'fruitB') {
        const sl = this.slot(g, 'orb'); if (!sl) continue;
        const m = this.meshes.get('orb')!;
        const ready = st === 'ready';
        const sc = ready ? 1.3 + Math.sin(this.time * 2 + g.id) * 0.06 : 0;
        if (ready) moving = true;
        m.setMatrixAt(sl[1], _m.compose(_p.set(g.x, this.floorY(g.x, g.z) + 0.45, g.z), _q.identity(), _s.set(sc, sc, sc)));
        m.setColorAt(sl[1], _c.set(def.color));
      } else {
        const sl = this.slot(g, 'pad'); if (!sl) continue;
        const m = this.meshes.get('pad')!;
        const hidden = st === 'hidden';
        const on = st === 'on' || st === 'ready';
        const sc = hidden ? 0 : 1;
        m.setMatrixAt(sl[1], _m.compose(_p.set(g.x, this.floorY(g.x, g.z), g.z), _q.identity(), _s.set(sc, g.kind === 'stone' ? 2.2 : 1, sc)));
        m.setColorAt(sl[1], _c.set(def.colors?.[st] ?? def.color).multiplyScalar(on ? 1.2 : 0.55));
      }
    }
    for (const m of this.meshes.values()) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    this.dirty = moving;
  }

  // ── 상태 바꾸기 ──
  /** 방장: 상태를 바꾸고 친구에게 보낸다 */
  set(g: Gim, st: string, w: World) {
    const s = GIMMICKS[g.kind].states.indexOf(st);
    if (s < 0 || s === g.s || !this.auth) return;
    this.events.push([g.id, s]);
    this.enter(g, s, w, true);
  }
  /** 친구: 받은 상태를 그대로 */
  apply(l: number[][], w: World) {
    for (const [id, s] of l) { const g = this.list[id]; if (g && g.s !== s) this.enter(g, s, w, false); }
  }
  /** 처음 상태에서 바뀐 것만 [번호, 상태] (늦게 들어온 친구에게) */
  diff() { return this.list.filter((g) => g.s !== 0).map((g) => [g.id, g.s]); }

  private enter(g: Gim, s: number, w: World, host: boolean) {
    const def = GIMMICKS[g.kind], prev = def.states[g.s];
    g.s = s; g.at = this.time;
    const st = def.states[s];
    const tm = def.timers?.find(([a]) => a === st);
    g.t = tm ? timeOf(tm[2]) : 0;
    if (g.kind === 'grass') this.burning += (st === 'burning' ? 1 : 0) - (prev === 'burning' ? 1 : 0);
    this.applyGrid(g);
    this.dirty = true;
    const snd = def.sfx?.[st];
    // 풀 불은 한꺼번에 여러 칸이 붙으니 소리는 가끔만
    if (snd && (g.kind !== 'grass' || Math.random() < 0.15)) sfx(snd, 0.5);
    this.onEnter(g, st, prev, w, host);
  }

  /** 격자에 반영 (양쪽): 막는 칸 · 덩굴 다리 */
  private applyGrid(g: Gim) {
    const def = GIMMICKS[g.kind], st = this.state(g), gr = this.grid;
    if (def.solid) for (const i of g.cells ?? []) {
      if (def.solid.includes(st)) gr.obj[i] = Obj.GIMMICK; else if (gr.obj[i] === Obj.GIMMICK) gr.obj[i] = Obj.NONE;
    }
    if (g.kind === 'vine') {
      const on = st === 'bridge' || st === 'burning';
      for (const i of g.cells ?? []) {
        if (gr.tiles[i] !== Tile.LIQUID) continue;
        if (on) { gr.frozen[i] = 1e6; gr.bridge[i] = Bridge.VINE; }
        else if (gr.bridge[i] === Bridge.VINE) { gr.frozen[i] = 0; gr.bridge[i] = Bridge.ICE; }
      }
    }
  }

  /** 상태가 된 순간의 일 (모습은 양쪽, 보상·피해는 방장만) */
  private onEnter(g: Gim, st: string, prev: string, w: World, host: boolean) {
    const y = this.floorY(g.x, g.z);
    const local = (fn: () => void) => { const r = w.particles.relay; w.particles.relay = null; try { fn(); } finally { w.particles.relay = r; } };
    if (g.kind === 'grass') {
      if (st === 'ash') {
        local(() => w.particles.burst(g.x, y + 0.3, g.z, 0x3a3030, 3, 1.2, 0.1, 0.6, 2));
        if (host && g.hidden) { w.addCoins(P().grass.coins, g.x, y + 0.5, g.z); sfx('gem', 0.5); }
      }
      if (st === 'normal' && prev === 'burning') local(() => w.particles.burst(g.x, y + 0.5, g.z, 0xe0f0ff, 4, 1.5, 0.12, 0.5, 3));
    }
    if (g.kind === 'vine') {
      if (st === 'growing') local(() => w.particles.burst(g.x, y + 0.4, g.z, 0x80e060, 10, 2, 0.1, 0.7, 4));
      if (st === 'broken') {
        local(() => { for (const i of g.cells ?? []) w.particles.burst(i % this.grid.w, y, Math.floor(i / this.grid.w), 0x3a2a1a, 4, 2, 0.12, 0.6, 2); });
        if (host) this.vineFall(g, w);
      }
    }
    if ((g.kind === 'rdoor' || g.kind === 'crack') && (st === 'open' || st === 'broken')) {
      local(() => {
        for (const i of g.cells ?? []) {
          const x = i % this.grid.w, z = Math.floor(i / this.grid.w);
          w.particles.burst(x, y + 1, z, g.kind === 'crack' ? 0x8a8090 : 0x9a9ab0, 10, 4, 0.18, 0.8, 5);
        }
        if (g.kind === 'crack') w.particles.shock(g.x, y + 0.1, g.z, 0xd0c8b0, 2.5, 0.4);
      });
      w.shake(g.kind === 'crack' ? 0.35 : 0.15);
    }
    if (g.kind === 'rdoor' && (st === 'litA' || st === 'litB')) sfx('bell', 0.4);
    if ((g.kind === 'fruitW' || g.kind === 'fruitB') && st === 'used') {
      local(() => w.particles.burst(g.x, y + 0.5, g.z, GIMMICKS[g.kind].color, 16, 4, 0.14, 0.6, 4));
      if (host) {
        if (g.kind === 'fruitW') this.touch(g.x, g.z, P().fruit.radius, 'water', 0, w);
        else w.explode(g.x, g.z, P().fruit.radius, P().fruit.bombDamage, 'none', undefined, { kind: 'fruitBomb' });
      }
    }
    if (g.kind === 'spring' && st === 'used' && host) for (const p of w.players) if (p.alive()) p.heal(p.maxHp * P().secret.springHeal, w);
    if (g.kind === 'note' && st === 'read') this.onNote?.(g.id);
    if (g.kind === 'spring' && st === 'used') local(() => w.particles.pillar(g.x, y, g.z, 1.2, 3, 0x70d0ff, 0.8));
  }

  /** 🌱 덩굴이 끊어졌다: 위의 적은 떨어져 큰 피해, 사람은 가까운 물가로 (작은 피해) */
  private vineFall(g: Gim, w: World) {
    const set = new Set(g.cells ?? []);
    const on = (x: number, z: number) => set.has(this.grid.idx(Math.round(x), Math.round(z)));
    for (const e of w.enemies) if (!e.dead && !e.floats && on(e.x, e.z)) w.damageEnemy(e, P().vine.fallDamage, { element: 'none', kind: 'fall' });
    for (const p of w.players) {
      if (!p.alive() || !on(p.x, p.z)) continue;
      // 가까운 쪽 끝: 싹 자리 또는 건너편
      const n = g.cells!.length, [dx, dz] = g.dir ?? [1, 0];
      const k = Math.round((p.x - g.x) * dx + (p.z - g.z) * dz);
      const far = k > n / 2;
      const tx = far ? g.x + dx * (n + 1) : g.x, tz = far ? g.z + dz * (n + 1) : g.z;
      p.x = tx; p.z = tz;
      w.damagePlayer(p, P().vine.playerDamage, p.x, p.z, true);
    }
  }

  // ── 닿음 (방장) ──
  /** (x,z) 반경 r 안의 기믹에 원소 t가 닿았다. bp: 부수는 힘. dir: 바람 방향 */
  touch(x: number, z: number, r: number, t: Touch, bp: number, w: World, dir?: [number, number]) {
    if (!this.auth || !this.list.length) return;
    const R = Math.ceil(r), cx = Math.round(x), cz = Math.round(z), g = this.grid;
    const seen = new Set<number>();
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dz * dz > (r + 0.5) * (r + 0.5)) continue;
      const nx = cx + dx, nz = cz + dz;
      if (!g.inside(nx, nz)) continue;
      const ids = this.cell.get(g.idx(nx, nz));
      if (!ids) continue;
      for (const id of ids) {
        if (seen.has(id)) continue;
        seen.add(id);
        this.touchOne(this.list[id], t, bp, w, dir);
      }
    }
  }

  private touchOne(g: Gim, t: Touch, bp: number, w: World, dir?: [number, number]) {
    const def = GIMMICKS[g.kind], st = this.state(g);
    if (g.kind === 'rdoor') {
      if (st === 'open' || !g.icons) return;
      const k = g.icons.indexOf(t);
      if (k < 0) return;
      const other = k ? 'litA' : 'litB', mine = k ? 'litB' : 'litA';
      // 둘이 같은 원소면 한 번 닿으면 둘 다 켜진 것으로
      if (st === other || g.icons[0] === g.icons[1]) this.set(g, 'open', w); else this.set(g, mine, w);
      if (this.state(g) === mine) g.t = P().rdoor.litTime; // 다시 닿으면 시간 연장
      return;
    }
    if (def.breaks && st === def.breaks.from && bp > 0) {
      if (bp >= 2) { this.set(g, def.breaks.to, w); return; }
      g.hits++;
      local(w, () => w.particles.burst(g.x, this.floorY(g.x, g.z) + 1, g.z, 0x8a8090, 6, 3, 0.12, 0.5, 3));
      sfx('blocked', 0.5);
      if (g.hits >= P().crack.hits) this.set(g, def.breaks.to, w);
      return;
    }
    const to = def.on?.[st]?.[t] ?? def.on?.[st]?.any;
    if (to) { if (g.kind === 'grass' && to === 'burning' && this.burning >= P().grass.maxBurning) return; this.set(g, to, w); return; }
    // 🌬️ 바람: 타는 풀을 바람 방향으로 windStep칸 번지게
    if (g.kind === 'grass' && st === 'burning' && t === 'wind' && dir) {
      for (let k = 1; k <= P().grass.windStep; k++) {
        const ids = this.cell.get(this.grid.idx(g.x + Math.round(dir[0] * k), g.z + Math.round(dir[1] * k)));
        for (const id of ids ?? []) { const o = this.list[id]; if (o.kind === 'grass' && this.state(o) === 'normal' && this.burning < P().grass.maxBurning) this.set(o, 'burning', w); }
      }
    }
  }

  /** 반응이 (x,z)에서 났다: 그 반응을 기다리는 반응 문이 가까우면 열린다 + 부수는 힘 */
  reaction(id: ReactionId, x: number, z: number, w: World) {
    if (!this.auth) return;
    const R = P().rdoor.radius;
    for (const g of this.list) {
      if (g.kind !== 'rdoor' || g.react !== id || this.state(g) === 'open') continue;
      if ((g.cells ?? [this.grid.idx(g.x, g.z)]).some((i) => Math.hypot(i % this.grid.w - x, Math.floor(i / this.grid.w) - z) <= R)) this.set(g, 'open', w);
    }
    const bp = P().breakPower.reaction[id] ?? 0;
    if (bp) this.touch(x, z, 1.5, 'none', bp, w);
  }

  /** 스킬을 쓴 순간: 조준 모양(줄·부채꼴·원·내 주변·돌진)이 지나간 칸에 닿음 */
  cast(p: Player, def: SkillDef, w: World) {
    if (!this.auth || !this.list.length) return;
    const a = def.aim, t: Touch = p.element === 'none' ? (p.def.id === 'warrior' ? 'heavy' : 'none') : p.element;
    const bp = P().breakPower.skill[def.id] ?? 0;
    if (!a) { this.touch(p.x, p.z, 1.2, t, bp, w); return; }
    const ang = p.aimAngle, dx = Math.sin(ang), dz = Math.cos(ang);
    const dir: [number, number] = [dx, dz];
    switch (a.kind) {
      case 'line': case 'dash': {
        const sx = a.kind === 'dash' ? p.castX : p.x, sz = a.kind === 'dash' ? p.castZ : p.z;
        for (let d = 1; d <= a.range; d++) this.touch(sx + dx * d, sz + dz * d, Math.max(0.5, (a.width ?? 0.6) / 2), t, bp, w, dir);
        break;
      }
      case 'cone': for (let d = 1; d <= a.range; d += 1.5) this.touch(p.x + dx * d, p.z + dz * d, Math.max(0.6, d * Math.tan(a.arc ?? 0.6) * 0.5), t, bp, w, dir); break;
      case 'circle': {
        let { x, z } = p.aimPoint;
        const d = Math.hypot(x - p.x, z - p.z);
        if (d > a.range) { x = p.x + ((x - p.x) / d) * a.range; z = p.z + ((z - p.z) / d) * a.range; }
        this.touch(x, z, a.radius ?? 1.5, t, bp, w, dir);
        break;
      }
      case 'self': this.touch(p.x, p.z, a.radius ?? 2, t, bp, w, dir); break;
      default: break;
    }
  }

  /** 이 칸이 기믹(닿으면 바뀌는 것)인가 — 투사체가 새 칸에 들어설 때 빠르게 거른다 */
  has(i: number) { return this.cell.has(i); }

  // ── 매 프레임 ──
  update(dt: number, w: World, host: boolean) {
    this.auth = host;
    this.time += dt;
    if (host) {
      this.tickT -= dt;
      if (this.tickT <= 0) { this.tick(P().tick - this.tickT, w); this.tickT = P().tick; }
    }
    this.hints(dt, w);
    if (this.dirty) this.draw();
  }

  /** 방장: 타이머 · 풀 번짐 · 불붙은 풀 위의 적 (간격마다) */
  private tick(dt: number, w: World) {
    const G = P().grass;
    const catching: Gim[] = [];
    for (const g of this.list) {
      const def = GIMMICKS[g.kind], st = this.state(g);
      if (g.kind === 'grass' && st === 'burning') {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const ids = this.cell.get(this.grid.idx(g.x + dx, g.z + dz));
          for (const id of ids ?? []) { const o = this.list[id]; if (o.kind === 'grass' && this.state(o) === 'normal' && Math.random() < G.spreadChance) catching.push(o); }
        }
      }
      if (g.t > 0) {
        g.t -= dt;
        if (g.t <= 0) { const tm = def.timers?.find(([a]) => a === st); if (tm) this.set(g, tm[1], w); }
      }
    }
    for (const o of catching) { if (this.burning >= G.maxBurning) break; if (this.state(o) === 'normal') this.set(o, 'burning', w); }
    // 타는 풀 위의 적: 화상 (사람은 괜찮다)
    if (this.burning) for (const e of w.enemies) {
      if (e.dead || e.floats) continue;
      for (const id of this.cell.get(this.grid.idx(Math.round(e.x), Math.round(e.z))) ?? []) {
        const g = this.list[id];
        if (g.kind === 'grass' && this.state(g) === 'burning') { applyBurn(e, w, null, G.enemyBurn); break; }
      }
    }
    // 🪨 지름길 돌: 위(곁)에 hold초 서 있으면 — 보스방 앞 돌은 켜지고, 켜진 시작 돌은 보스방 앞으로
    for (const g of this.list) {
      if (g.kind !== 'stone') continue;
      const st = this.state(g);
      const want = (g.slot === 1 && st === 'off') || (g.slot === 0 && st === 'on');
      const on = want && w.players.some((p) => p.alive() && Math.hypot(p.x - g.x, p.z - g.z) < 1.1);
      const t = on ? (this.stoneT.get(g.id) ?? 0) + dt : 0;
      this.stoneT.set(g.id, t);
      if (t < P().shortcut.hold) continue;
      this.stoneT.set(g.id, -2); // 바로 다시 안 되게
      if (g.slot === 1) { this.set(g, 'on', w); this.onStone?.('lit', g); }
      else { const to = this.list.find((o) => o.kind === 'stone' && o.slot === 1); if (to) this.onStone?.('warp', to); }
    }
    // 샘·일기: 밟으면
    for (const g of this.list) {
      if (g.kind !== 'spring' && g.kind !== 'note') continue;
      if (this.state(g) !== 'ready') continue;
      if (w.players.some((p) => p.alive() && Math.hypot(p.x - g.x, p.z - g.z) < 0.9)) this.set(g, g.kind === 'spring' ? 'used' : 'read', w);
    }
  }

  /** 양쪽: 타는 풀 불티 · 금 간 벽 근처 바람 (소리·입자, 글자 없이) */
  private hints(dt: number, w: World) {
    this.hintT -= dt;
    if (this.hintT > 0) return;
    this.hintT = P().crack.hintEvery;
    const r = w.particles.relay; w.particles.relay = null;
    try {
      if (this.burning) {
        let n = 0;
        for (const g of this.list) {
          if (g.kind !== 'grass' || this.state(g) !== 'burning' || n >= P().grass.sparks || Math.random() > 0.35) continue;
          n++;
          w.particles.burst(g.x, this.floorY(g.x, g.z) + 0.6, g.z, 0xffa040, 3, 1.2, 0.08, 0.7, 4);
        }
        if (n) sfx('ignite', 0.12);
      }
      for (const g of this.list) {
        if (g.kind !== 'crack' || this.state(g) !== 'wall') continue;
        const near = w.players.some((p) => Math.hypot(p.x - g.x, p.z - g.z) < P().crack.hintR);
        if (!near) continue;
        for (const i of g.cells ?? []) {
          const x = i % this.grid.w, z = Math.floor(i / this.grid.w);
          w.particles.stream(x + (Math.random() - 0.5) * 0.6, this.floorY(x, z) + 0.6 + Math.random(), z + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5), 0.3, (Math.random() - 0.5), 0xd8e8f0, 0.9, 0.05);
        }
        sfx('gust', 0.12);
      }
    } finally { w.particles.relay = r; }
  }

  /** 🛠️ 디버그: (x,z)에 기믹 하나 놓기 (이 화면에서만 — 친구 화면에는 없다) */
  debugSpawn(kind: GimmickKind, x: number, z: number, team: string[], w: World) {
    const g = this.grid;
    const p = w.players[0];
    const ax = Math.abs(Math.sin(p.facing)) > Math.abs(Math.cos(p.facing));
    const d: [number, number] = ax ? [Math.sign(Math.sin(p.facing)), 0] : [0, Math.sign(Math.cos(p.facing))];
    const side: [number, number] = [d[1], d[0]];
    const room = g.room(x, z);
    const sp: GimmickSpawn[] = [];
    if (kind === 'grass') for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) sp.push({ kind, x: x + dx, z: z + dz, room, hidden: dx === 0 && dz === 0 });
    else if (kind === 'vine') {
      const cells: number[] = [];
      for (let k = 1; k <= 4; k++) { const cx = x + d[0] * k, cz = z + d[1] * k; g.setLiquid(cx, cz, Liquid.WATER); cells.push(g.idx(cx, cz)); }
      sp.push({ kind, x, z, room, dir: d, cells });
    } else if (kind === 'rdoor' || kind === 'crack') {
      const cells = [-1, 0, 1].map((o) => g.idx(x + side[0] * o, z + side[1] * o));
      const r = doorReaction(team);
      sp.push({ kind, x, z, room, cells, react: r?.id ?? 'steam', icons: r?.icons ?? ['fire', 'ice'] });
    } else sp.push({ kind, x, z, room });
    this.dispose();
    for (const s of sp) {
      const id = this.list.length;
      const gm: Gim = { ...s, id, s: 0, t: 0, at: -99, hits: 0 };
      this.list.push(gm);
      for (const i of this.cellsOf(gm)) { const a = this.cell.get(i); if (a) a.push(id); else this.cell.set(i, [id]); }
      this.applyGrid(gm);
    }
    this.meshes.clear(); this.slots.clear();
    this.build();
    this.dirty = true;
    if (this.showing) this.debugShow(true);
    w.scene.add(this.root);
  }

  private showing = false;
  private rings: THREE.Group | null = null;
  /** 🛠️ 디버그: 기믹마다 닿는 범위를 선으로 */
  debugShow(on: boolean) {
    this.showing = on;
    if (this.rings) { this.rings.traverse((o) => { if (o instanceof THREE.Line) o.geometry.dispose(); }); this.rings.removeFromParent(); this.rings = null; }
    if (!on) return;
    this.rings = new THREE.Group();
    const mat = new THREE.LineBasicMaterial({ color: 0xffff40 });
    for (const g of this.list) {
      const r = g.kind === 'rdoor' ? P().rdoor.radius : g.kind === 'crack' ? P().crack.hintR : g.kind.startsWith('fruit') ? P().fruit.radius : 0.5;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= 32; k++) { const a = (k / 32) * Math.PI * 2; pts.push(new THREE.Vector3(g.x + Math.cos(a) * r, this.floorY(g.x, g.z) + 0.1, g.z + Math.sin(a) * r)); }
      this.rings.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
    this.root.add(this.rings);
  }

  /** 🪨 방장: 저장된 기록대로 지름길 돌을 보인다 (found: 이 지역을 치유했다 · on: 돌을 켰다) */
  setStones(found: boolean, on: boolean, w: World) {
    for (const g of this.list) {
      if (g.kind !== 'stone') continue;
      const st = on ? 'on' : found && g.slot === 1 ? 'off' : 'hidden';
      this.set(g, st, w);
    }
  }

  /** 🛠️ 디버그: 모두 처음 상태로 */
  resetAll(w: World) {
    for (const g of this.list) { if (g.s !== 0) { g.hits = 0; this.set(g, GIMMICKS[g.kind].states[0], w); } }
  }

  dispose() {
    for (const m of this.meshes.values()) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose(); m.removeFromParent(); }
    this.root.removeFromParent();
  }
}

function local(w: World, fn: () => void) { const r = w.particles.relay; w.particles.relay = null; try { fn(); } finally { w.particles.relay = r; } }

/** 같은 속성 상자 몇 개를 한 모양으로 (BufferGeometryUtils 없이) */
function mergeSimple(geos: THREE.BufferGeometry[]) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  let off = 0;
  for (const g of geos) {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), u = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(u.getX(i), u.getY(i)); }
    const ix = g.getIndex()!;
    for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + off);
    off += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

/** 금 간 돌 무늬 (한 번만 만든다) */
let _crack: THREE.Texture | null = null;
function crackTex() {
  if (_crack) return _crack;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d')!;
  x.fillStyle = '#b8b0c0'; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#3a3440'; x.lineWidth = 2;
  // 가는 금 몇 줄 (은근하게)
  const lines = [[8, 4, 22, 20, 18, 34, 30, 50, 26, 62], [44, 0, 40, 14, 52, 26, 46, 40], [60, 36, 50, 44, 54, 58]];
  for (const l of lines) { x.beginPath(); x.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) x.lineTo(l[i], l[i + 1]); x.stroke(); }
  _crack = new THREE.CanvasTexture(c);
  _crack.magFilter = THREE.NearestFilter;
  return _crack;
}
