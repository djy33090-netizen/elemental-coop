// 🏠 건물 모습과 조사: 지붕(안에 들어가면 투명) · 가구 · 서랍/상자/책장 · 창문(마물이 깨고 들어온다) · 실내 불빛
// 배치는 Generator가 시드로 정하므로 방장·친구 화면이 똑같다. 연 것·깨진 창문만 방장이 알려 준다.
import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { part, type Box } from '../core/Voxel';
import type { World, EnemySpawn } from '../core/World';
import type { Building, DungeonData } from './Generator';
import type { Furniture, BoxKind } from '../content/buildings';

const FURN: Record<Furniture, Box[]> = {
  bed: [[0, 0.2, 0, 0.8, 0.3, 0.95, 0x7a5030], [0, 0.4, 0.05, 0.75, 0.12, 0.85, 0xe8e0d0], [0, 0.45, -0.32, 0.6, 0.12, 0.22, 0xffffff], [0, 0.42, 0.18, 0.76, 0.1, 0.55, 0xc05050]],
  kongbed: [[0, 0.15, 0, 0.55, 0.22, 0.7, 0x8a6040], [0, 0.3, 0.05, 0.5, 0.1, 0.6, 0xf0e8f0], [0, 0.34, -0.22, 0.4, 0.1, 0.16, 0xffd0e0]],
  table: [[0, 0.55, 0, 0.8, 0.08, 0.8, 0x9a6a3a], [-0.32, 0.27, -0.32, 0.08, 0.55, 0.08, 0x7a5030], [0.32, 0.27, -0.32, 0.08, 0.55, 0.08, 0x7a5030], [-0.32, 0.27, 0.32, 0.08, 0.55, 0.08, 0x7a5030], [0.32, 0.27, 0.32, 0.08, 0.55, 0.08, 0x7a5030], [0.1, 0.65, 0, 0.14, 0.12, 0.14, 0xd8d0c0]],
  shelf: [[0, 0.6, 0, 0.85, 1.2, 0.35, 0x7a5030], [0, 0.35, 0.05, 0.75, 0.04, 0.3, 0x5a3a20], [0, 0.8, 0.05, 0.75, 0.04, 0.3, 0x5a3a20], [-0.2, 0.5, 0.05, 0.14, 0.2, 0.14, 0x60a0c0], [0.15, 0.95, 0.05, 0.2, 0.18, 0.14, 0xc0a060]],
  hearth: [[0, 0.4, 0, 0.9, 0.8, 0.5, 0x8a5a4a], [0, 0.25, 0.1, 0.5, 0.35, 0.35, 0x2a1a14], [0, 0.28, 0.14, 0.3, 0.2, 0.2, 0xff8030], [0, 1.0, -0.05, 0.4, 0.5, 0.35, 0x7a4a3a]],
  hammer: [[0, 0.35, 0, 0.7, 0.7, 0.5, 0x5a5c68], [0.05, 0.75, 0, 0.1, 0.1, 0.36, 0x8a6040], [0.05, 0.78, -0.18, 0.18, 0.14, 0.14, 0xa0a4b0]],
  desk: [[0, 0.5, 0, 0.85, 0.08, 0.55, 0x9a6a3a], [-0.35, 0.25, 0, 0.08, 0.5, 0.5, 0x7a5030], [0.35, 0.25, 0, 0.08, 0.5, 0.5, 0x7a5030], [0.15, 0.56, 0, 0.3, 0.03, 0.22, 0xf0ead8]],
  letters: [[0, 0.15, 0, 0.7, 0.3, 0.6, 0x9a7a5a], [0, 0.36, 0, 0.6, 0.12, 0.5, 0xf0e8d0], [0.1, 0.46, 0.05, 0.4, 0.08, 0.3, 0xe8dcc0], [-0.12, 0.5, -0.1, 0.25, 0.06, 0.2, 0xd8c8a8]],
  workbench: [[0, 0.45, 0, 0.9, 0.1, 0.6, 0x8a6040], [-0.38, 0.22, 0, 0.1, 0.45, 0.5, 0x6a4a30], [0.38, 0.22, 0, 0.1, 0.45, 0.5, 0x6a4a30], [0.15, 0.55, 0.05, 0.2, 0.12, 0.2, 0xb0e0ff], [-0.2, 0.53, -0.1, 0.25, 0.06, 0.1, 0x8a8a90]],
  scope: [[0, 0.4, 0, 0.12, 0.8, 0.12, 0x5a5c68], [0, 0.85, 0.05, 0.16, 0.16, 0.6, 0xc0a060], [0, 0.9, 0.38, 0.2, 0.2, 0.06, 0xa0d0ff]],
  barrel: [[0, 0.35, 0, 0.6, 0.7, 0.6, 0x8a5a2a], [0, 0.18, 0, 0.64, 0.06, 0.64, 0x4a4a50], [0, 0.55, 0, 0.64, 0.06, 0.64, 0x4a4a50]],
  blackboard: [[0, 0.9, 0, 0.95, 0.65, 0.08, 0x2a4a34], [0, 0.9, 0.04, 0.85, 0.55, 0.02, 0x3a6a4a], [0, 0.45, 0.06, 0.9, 0.06, 0.12, 0x8a6040], [-0.2, 1.0, 0.06, 0.3, 0.03, 0.01, 0xffffff]],
  pews: [[0, 0.3, 0, 0.9, 0.08, 0.35, 0x8a6040], [0, 0.55, -0.15, 0.9, 0.4, 0.06, 0x8a6040]],
};
const BOX: Record<BoxKind, Box[]> = {
  drawer: [[0, 0.35, 0, 0.7, 0.7, 0.45, 0x8a5a30], [0, 0.22, 0.23, 0.6, 0.18, 0.02, 0x6a4020], [0, 0.48, 0.23, 0.6, 0.18, 0.02, 0x6a4020], [0, 0.22, 0.25, 0.1, 0.05, 0.03, 0xf2c14e], [0, 0.48, 0.25, 0.1, 0.05, 0.03, 0xf2c14e]],
  chest: [[0, 0.22, 0, 0.75, 0.44, 0.5, 0x7a4a24], [0, 0.22, 0.26, 0.77, 0.06, 0.02, 0xc0a040]],
  bookshelf: [[0, 0.65, 0, 0.85, 1.3, 0.35, 0x6a4020], [-0.25, 0.4, 0.08, 0.12, 0.3, 0.2, 0xc05050], [-0.08, 0.4, 0.08, 0.1, 0.32, 0.2, 0x5070c0], [0.12, 0.42, 0.08, 0.14, 0.28, 0.2, 0x50a060], [-0.1, 0.9, 0.08, 0.5, 0.3, 0.2, 0xd0b070]],
};

interface BoxRt { mesh: THREE.Object3D; opened: boolean; hold: number; mark: THREE.Mesh }
interface WinRt { pane: THREE.Mesh; broken: boolean }
interface BRt { b: Building; roof: THREE.Group; roofMat: THREE.MeshLambertMaterial; boxes: BoxRt[]; wins: WinRt[]; inside: boolean }

export class Buildings {
  list: BRt[] = [];
  private lights: THREE.PointLight[] = [];
  /** 조사했다 (방장: 친구 화면·쪽지) */
  onOpen: (b: number, i: number) => void = () => {};
  onWindow: (b: number, k: number) => void = () => {};
  private cell: Uint8Array;
  private gw: number;

  constructor(root: THREE.Object3D, data: DungeonData) {
    const g = data.grid;
    this.gw = g.w;
    this.cell = new Uint8Array(g.w * g.h);
    const vmat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const b of data.buildings) {
      for (let z = b.z0 + 1; z < b.z1; z++) for (let x = b.x0 + 1; x < b.x1; x++) this.cell[z * g.w + x] = 1;
      const lv = g.levelAt(b.x0 + 1, b.z0 + 1);
      // 지붕: 박공 두 장 + 용마루 (안에 들어가면 투명해진다)
      const roofMat = new THREE.MeshLambertMaterial({ color: 0xb05a3a, transparent: true, opacity: 1 });
      const roof = new THREE.Group();
      const W = b.x1 - b.x0 + 1.4, D = b.z1 - b.z0 + 1.4, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const along = W >= D;
      for (const s of [-1, 1]) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(along ? W : D / 2 + 0.2, 0.18, along ? D / 2 + 0.2 : W), roofMat);
        slab.position.set(along ? 0 : (s * D) / 4, 0, along ? (s * D) / 4 : 0);
        if (along) slab.rotation.x = s * 0.42; else slab.rotation.z = -s * 0.42;
        slab.castShadow = true;
        roof.add(slab);
      }
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(along ? W + 0.1 : 0.3, 0.22, along ? 0.3 : D + 0.1), new THREE.MeshLambertMaterial({ color: 0x6a3a24, transparent: true }));
      ridge.position.y = (Math.min(W, D) / 4) * Math.tan(0.42) + 0.05;
      roof.add(ridge);
      roof.position.set(cx, lv + 3.1, cz);
      root.add(roof);
      // 가구
      for (const it of b.items) {
        const m = part(FURN[it.kind], vmat);
        m.position.set(it.x, lv, it.z);
        m.rotation.y = this.faceIn(b, it.x, it.z);
        root.add(m);
      }
      // 조사할 것: 위에 작은 '?' 표시
      const boxes: BoxRt[] = b.boxes.map((bx) => {
        const m = part(BOX[bx.kind], vmat);
        m.position.set(bx.x, lv, bx.z);
        m.rotation.y = this.faceIn(b, bx.x, bx.z);
        root.add(m);
        const mark = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xffe070 }));
        mark.position.set(bx.x, lv + 1.5, bx.z);
        root.add(mark);
        return { mesh: m, opened: false, hold: 0, mark };
      });
      // 창문: 벽 바깥쪽 유리
      const wins: WinRt[] = b.windows.map((wd) => {
        const pane = new THREE.Mesh(new THREE.BoxGeometry(wd.iz !== wd.z ? 0.6 : 0.08, 0.5, wd.iz !== wd.z ? 0.08 : 0.6), new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x3a5a70, transparent: true, opacity: 0.8 }));
        pane.position.set(wd.x + (wd.ix - wd.x) * -0.52, lv + 1.0, wd.z + (wd.iz - wd.z) * -0.52);
        root.add(pane);
        return { pane, broken: false };
      });
      this.list.push({ b, roof, roofMat, boxes, wins, inside: false });
    }
    // 실내 불빛 두 개 (플레이어가 있는 건물로 옮겨 다닌다)
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffb060, 0, 7, 1.6);
      root.add(l);
      this.lights.push(l);
    }
  }

  /** 가구가 방 안쪽을 보게 */
  private faceIn(b: Building, x: number, z: number) {
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    return Math.atan2(cx - x, cz - z);
  }

  /** 건물 안(실내 칸)인가 */
  inside(x: number, z: number) { const rx = Math.round(x), rz = Math.round(z); return rx >= 0 && rz >= 0 && this.cell[rz * this.gw + rx] === 1; }
  buildingAt(x: number, z: number) { return this.list.find((r) => x > r.b.x0 && x < r.b.x1 && z > r.b.z0 && z < r.b.z1) ?? null; }

  /** 매 프레임: 지붕 투명 · 실내 불빛 · (방장) 조사 */
  update(dt: number, w: World, host: boolean) {
    const ins = w.players.map((p) => this.buildingAt(p.x, p.z));
    for (const r of this.list) {
      const on = ins.includes(r);
      if (on && !r.inside) w.ui.floatText(`🏠 ${r.b.name}`, (r.b.x0 + r.b.x1) / 2, 2.6, (r.b.z0 + r.b.z1) / 2, 'ally-say');
      r.inside = on;
      const target = on ? 0.08 : 1;
      r.roofMat.opacity += (target - r.roofMat.opacity) * Math.min(1, dt * 8);
      r.roof.visible = r.roofMat.opacity > 0.03;
      for (const c of r.roof.children) ((c as THREE.Mesh).material as THREE.MeshLambertMaterial).opacity = r.roofMat.opacity;
      r.boxes.forEach((bx, i) => {
        if (bx.opened) return;
        bx.mark.rotation.y += dt * 3;
        bx.mark.position.y = 1.45 + Math.sin(w.stats.time * 4 + i) * 0.08;
        if (!host) return;
        const d = r.b.boxes[i];
        const near = w.players.some((p) => p.alive() && Math.hypot(p.x - d.x, p.z - d.z) < CONFIG.buildings.searchDist);
        bx.hold = near ? bx.hold + dt : 0;
        if (near && Math.floor(bx.hold * 8) !== Math.floor((bx.hold - dt) * 8)) w.particles.ring(d.x, 0.1, d.z, 0xffe070, 0.5 * Math.min(1, bx.hold / CONFIG.buildings.searchTime), 10);
        if (bx.hold >= CONFIG.buildings.searchTime) { this.open(r.b.id, i, w); this.onOpen(r.b.id, i); }
      });
    }
    this.lights.forEach((l, i) => {
      const r = ins[i];
      const on = !!r;
      if (r) l.position.set((r.b.x0 + r.b.x1) / 2, 2.2, (r.b.z0 + r.b.z1) / 2);
      l.intensity += ((on ? CONFIG.buildings.light : 0) - l.intensity) * Math.min(1, dt * 5);
    });
  }

  /** 서랍·상자·책장을 열었다 (양쪽 공통 모습 · 보상은 Game이) */
  open(bid: number, i: number, w: World) {
    const r = this.list[bid], bx = r?.boxes[i];
    if (!bx || bx.opened) return null;
    bx.opened = true;
    bx.mark.visible = false;
    // 열린 표시: 살짝 어둡게 + 기울임
    bx.mesh.rotation.z = 0.08;
    bx.mesh.scale.y = 0.96;
    const d = r.b.boxes[i];
    sfx('chest', 0.7);
    w.particles.burst(d.x, 0.8, d.z, 0xf2c14e, 16, 2.5, 0.1, 0.6, 3);
    return d;
  }

  /** 방이 싸움을 시작하면 창문을 깨고 마물이 들어온다 (방장) */
  breakIn(roomId: number, w: World) {
    for (const r of this.list) {
      if (r.b.room !== roomId) continue;
      r.b.windows.forEach((wd, k) => {
        if (r.wins[k].broken || Math.random() > CONFIG.buildings.breakChance) return;
        this.breakWindow(r.b.id, k, w);
        this.onWindow(r.b.id, k);
        const kinds: EnemySpawn[] = ['slime', 'archer', 'spirit'];
        w.later(0.4, () => { const e = w.spawnEnemy(kinds[Math.floor(Math.random() * kinds.length)], wd.ix, wd.iz, roomId); e.spawnT = 0.3; });
      });
    }
  }
  breakWindow(bid: number, k: number, w: World) {
    const r = this.list[bid], wn = r?.wins[k];
    if (!wn || wn.broken) return;
    wn.broken = true;
    wn.pane.visible = false;
    const p = wn.pane.position;
    w.particles.burst(p.x, p.y, p.z, 0xbfe8ff, 24, 4, 0.1, 0.6, 3);
    sfx('shatter', 0.7);
    w.ui.floatText('창문이 깨졌다!', p.x, p.y + 1, p.z, 'hint');
  }

  /** 이어하기·친구 화면: 이미 연 것 */
  openedList() { const out: [number, number][] = []; this.list.forEach((r) => r.boxes.forEach((b, i) => { if (b.opened) out.push([r.b.id, i]); })); return out; }
}
