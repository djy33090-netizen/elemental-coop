import * as THREE from 'three';
import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import { boxesGeometry, type Box } from '../core/Voxel';
import { PROPS, LANDMARKS } from '../content/props';
import { patchWorldMaterial } from '../render/WorldFx';
import type { LightSource } from '../render/LightPool';
import type { DungeonData, Room } from './Generator';
import { Bridge, Obj, type Grid } from './Grid';
import type { World } from '../core/World';

interface VentRt { x: number; z: number; room: number; t: number; phase: 'idle' | 'warn' | 'fire'; tick: number; mesh: THREE.Mesh }
/** 강가의 통나무 기둥: 때리면 쓰러져 강을 가로지르는 다리가 된다 (누구나 쓸 수 있는 최후의 안전장치) */
interface LogRt { x: number; z: number; cells: number[]; hp: number; down: boolean; t: number; pivot: THREE.Group; to: THREE.Quaternion }
interface RollerRt {
  room: number; x0: number; z0: number; x1: number; z1: number;
  t: number; phase: 'idle' | 'warn' | 'roll'; pos: number; len: number; hit: Set<object>;
  lane: THREE.Mesh; ball: THREE.Group;
}

/**
 * 방 안의 소품·랜드마크(정적), 부서지는 상자, 장치(불기둥 함정·구르는 바위).
 * 장치는 플레이어가 그 방에 있을 때만 움직인다.
 */
export class Features {
  readonly group = new THREE.Group();
  readonly lights: LightSource[] = [];
  private crateHp = new Map<number, number>();
  private crateMesh: THREE.InstancedMesh | null = null;
  private crateDirty = true;
  private vents: VentRt[] = [];
  private logs: LogRt[] = [];
  private static readonly UP = new THREE.Quaternion();
  private rollers: RollerRt[] = [];
  private m = new THREE.Matrix4();

  constructor(private scene: THREE.Scene, private grid: Grid, data: DungeonData, private rooms: Room[]) {
    // 소품 + 랜드마크: 한 지오메트리로 굽는다
    const boxes: Box[] = [];
    const add = (bs: Box[], x: number, y: number, z: number, rot: number) => {
      const c = Math.cos(rot), s = Math.sin(rot);
      for (const [bx, by, bz, w, h, d, col] of bs) {
        const rx = bx * c - bz * s, rz = bx * s + bz * c;
        const sw = Math.abs(c) > 0.5 ? w : d, sd = Math.abs(c) > 0.5 ? d : w;
        boxes.push([x + rx, y + by, z + rz, sw, h, sd, col]);
      }
    };
    for (const p of data.props) {
      const def = PROPS[p.kind];
      const y = grid.levelAt(p.x, p.z);
      add(def.boxes, p.x, y, p.z, (((p.x * 7 + p.z * 3) % 4) * Math.PI) / 2);
      if (def.light) this.lights.push({ x: p.x, y: y + def.light.y, z: p.z, color: def.light.color, intensity: def.light.intensity, distance: def.light.distance, mode: 'flicker' });
    }
    for (const l of data.landmarks) {
      const def = LANDMARKS[l.theme];
      add(def.boxes, l.x, 0, l.z, 0);
      if (def.light) this.lights.push({ x: l.x, y: def.light.y, z: l.z, color: def.light.color, intensity: def.light.intensity, distance: def.light.distance, mode: 'pulse' });
    }
    if (boxes.length) {
      const mesh = new THREE.Mesh(boxesGeometry(boxes), patchWorldMaterial(new THREE.MeshLambertMaterial({ vertexColors: true })));
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
    }
    for (const i of data.crates) this.crateHp.set(i, CONFIG.devices.crate.hp);
    // 불기둥 함정: 바닥 쇠창살
    const ventGeo = new THREE.BoxGeometry(0.86, 0.06, 0.86);
    for (const v of data.vents) {
      const mesh = new THREE.Mesh(ventGeo, new THREE.MeshLambertMaterial({ color: 0x3a3a40, emissive: 0x000000 }));
      mesh.position.set(v.x, grid.levelAt(v.x, v.z) + 0.03, v.z);
      this.group.add(mesh);
      this.vents.push({ ...v, t: Math.random() * CONFIG.devices.vent.idle, phase: 'idle', tick: 0, mesh });
    }
    // 구르는 바위: 길 표시(예고) + 바위
    for (const r of data.rollers) {
      const len = Math.hypot(r.x1 - r.x0, r.z1 - r.z0);
      const lane = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, len + 1), new THREE.MeshBasicMaterial({ color: 0xff4020, transparent: true, opacity: 0, depthWrite: false }));
      lane.position.set((r.x0 + r.x1) / 2, 0.04, (r.z0 + r.z1) / 2);
      lane.rotation.y = Math.atan2(r.x1 - r.x0, r.z1 - r.z0);
      const ball = new THREE.Group();
      ball.add(new THREE.Mesh(boxesGeometry([
        [0, 0, 0, 1.5, 1.5, 1.5, 0x7a7068], [0, 0, 0, 1.7, 1.1, 1.1, 0x6a6058], [0, 0, 0, 1.1, 1.7, 1.1, 0x6a6058], [0, 0, 0, 1.1, 1.1, 1.7, 0x8a8078],
      ]), new THREE.MeshLambertMaterial({ vertexColors: true })));
      ball.visible = false;
      ball.traverse((o) => { o.castShadow = true; });
      this.group.add(lane, ball);
      this.rollers.push({ ...r, t: CONFIG.devices.roller.interval * (0.3 + Math.random() * 0.7), phase: 'idle', pos: 0, len, hit: new Set(), lane, ball });
    }
    // 통나무 기둥: 길이는 강 폭 + 1 (쓰러지면 건너편 땅에 걸친다)
    const logMat = patchWorldMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }));
    for (const l of data.logs) {
      const len = l.cells.length + 1.2;
      const geo = boxesGeometry([
        [0, len / 2, 0, 0.62, len, 0.62, 0x7a5232], [0, len / 2, 0, 0.66, len * 0.92, 0.5, 0x6a4428], [0, len - 0.02, 0, 0.5, 0.06, 0.5, 0xc89a64],
        [0.2, len * 0.3, 0.32, 0.12, 0.3, 0.06, 0x4a7a3a], [-0.3, len * 0.62, 0, 0.06, 0.24, 0.14, 0x4a7a3a],
      ]);
      const pivot = new THREE.Group();
      const mesh = new THREE.Mesh(geo, logMat);
      mesh.castShadow = mesh.receiveShadow = true;
      pivot.add(mesh);
      pivot.position.set(l.x, grid.levelAt(l.x, l.z) - 0.12, l.z);
      this.group.add(pivot);
      const to = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(l.dir[0], 0, l.dir[1]));
      this.logs.push({ x: l.x, z: l.z, cells: l.cells, hp: CONFIG.terrain.logHp, down: false, t: 0, pivot, to });
    }
    scene.add(this.group);
  }

  /** 아직 서 있는 가장 가까운 통나무 (AI 동료가 강을 못 건널 때 쓰러뜨린다) */
  nearestLog(x: number, z: number, r: number) {
    let best: { x: number; z: number } | null = null, bd = r;
    for (const l of this.logs) {
      if (l.down) continue;
      const d = Math.hypot(l.x - x, l.z - z);
      if (d < bd) { bd = d; best = { x: l.x, z: l.z }; }
    }
    return best;
  }

  /** 통나무를 쓰러뜨린다: 강 위 칸들이 판이 끝날 때까지 다리가 된다 */
  private topple(l: LogRt, w: World | null) {
    if (l.down) return;
    l.down = true;
    this.grid.setObj(l.x, l.z, Obj.NONE);
    for (const i of l.cells) this.grid.freeze(i % this.grid.w, Math.floor(i / this.grid.w), CONFIG.terrain.logTime, Bridge.LOG);
    if (!w) return;
    sfx('timber');
    w.shake(0.4);
    w.particles.burst(l.x, 1, l.z, 0x8a6a4a, 20, 3, 0.16, 0.7, 3);
    w.ui.floatText('쿵! 통나무 다리', l.x, 2.2, l.z, 'big');
  }

  /** 상자를 때린다. 반환: 상자였는지 */
  hitCrate(x: number, z: number, dmg: number, w: World) {
    if (this.grid.getObj(x, z) !== Obj.CRATE) return false;
    const log = this.logs.find((l) => !l.down && l.x === x && l.z === z);
    if (log) {
      log.hp -= dmg;
      log.pivot.rotation.z = 0.06; // 흔들림
      w.particles.burst(x, 0.9, z, 0x9a7048, 4, 2, 0.1, 0.4, 2);
      sfx('hit', 0.4);
      if (log.hp <= 0) this.topple(log, w);
      return true;
    }
    const i = this.grid.idx(x, z);
    const hp = (this.crateHp.get(i) ?? 0) - dmg;
    const y = this.grid.levelAt(x, z);
    if (hp > 0) { this.crateHp.set(i, hp); w.particles.burst(x, y + 0.6, z, 0xa07040, 4, 2, 0.1, 0.4, 2); return true; }
    this.crateHp.delete(i);
    this.grid.setObj(x, z, Obj.NONE);
    this.grid.version++;
    this.crateDirty = true;
    sfx('hit', 0.6);
    w.particles.burst(x, y + 0.5, z, 0x8a5a2a, 16, 3, 0.16, 0.6, 3);
    if (Math.random() < CONFIG.devices.crate.heartChance) w.pickups.heart(x, y, z);
    return true;
  }

  /** 범위 안 상자를 모두 때린다 (폭발·휘두르기) */
  hitCratesIn(x: number, z: number, r: number, dmg: number, w: World) {
    for (let cz = Math.round(z - r); cz <= Math.round(z + r); cz++)
      for (let cx = Math.round(x - r); cx <= Math.round(x + r); cx++)
        if (Math.hypot(cx - x, cz - z) <= r + 0.3) this.hitCrate(cx, cz, dmg, w);
  }

  private drawCrates() {
    this.crateDirty = false;
    if (this.crateMesh) { this.group.remove(this.crateMesh); this.crateMesh.dispose(); this.crateMesh = null; }
    const n = this.crateHp.size;
    if (!n) return;
    const geo = boxesGeometry([
      [0, 0.5, 0, 0.9, 0.9, 0.9, 0x9a6a3a], [0, 0.5, 0.455, 0.92, 0.1, 0.02, 0x5a3a1a], [0, 0.5, -0.455, 0.92, 0.1, 0.02, 0x5a3a1a],
      [0.455, 0.5, 0, 0.02, 0.1, 0.92, 0x5a3a1a], [-0.455, 0.5, 0, 0.02, 0.1, 0.92, 0x5a3a1a], [0, 0.96, 0, 0.7, 0.02, 0.7, 0xb08050],
    ]);
    const mesh = new THREE.InstancedMesh(geo, patchWorldMaterial(new THREE.MeshLambertMaterial({ vertexColors: true })), n);
    let k = 0;
    for (const i of this.crateHp.keys()) {
      const x = i % this.grid.w, z = Math.floor(i / this.grid.w);
      mesh.setMatrixAt(k++, this.m.makeTranslation(x, this.grid.levelAt(x, z), z));
    }
    mesh.castShadow = mesh.receiveShadow = true;
    this.crateMesh = mesh;
    this.group.add(mesh);
  }

  private occupied(w: World, room: number) {
    return w.players.some((p) => this.grid.room(Math.round(p.x), Math.round(p.z)) === room);
  }

  /** 통나무 쓰러지는 연출 (친구 화면에서도 매 프레임 부른다) */
  updateLogs(dt: number) {
    if (this.crateDirty) this.drawCrates();
    for (const l of this.logs) {
      // 친구 화면: 방장이 놓은 통나무 다리를 보고 쓰러뜨린다
      if (!l.down && this.grid.frozen[l.cells[0]] > 0 && this.grid.bridge[l.cells[0]] === Bridge.LOG) this.topple(l, null);
      if (!l.down) { l.pivot.rotation.z *= Math.exp(-dt * 10); continue; }
      if (l.t >= 1) continue;
      l.t = Math.min(1, l.t + dt * 1.8);
      const e = l.t * l.t; // 점점 빨라지며 쓰러진다
      l.pivot.quaternion.slerpQuaternions(Features.UP, l.to, e);
    }
  }

  update(dt: number, w: World) {
    this.updateLogs(dt);
    const V = CONFIG.devices.vent, R = CONFIG.devices.roller;
    for (const v of this.vents) {
      const active = this.occupied(w, v.room) || v.phase !== 'idle';
      if (!active) continue;
      v.t -= dt;
      const mat = v.mesh.material as THREE.MeshLambertMaterial;
      if (v.phase === 'idle' && v.t <= 0) {
        v.phase = 'warn'; v.t = V.warn;
        w.telegraphs.circle(v.x, this.grid.levelAt(v.x, v.z), v.z, 0.7, V.warn, 0xff6020);
      } else if (v.phase === 'warn') {
        mat.emissive.setRGB(0.6 * (1 - v.t / V.warn), 0.12, 0);
        if (v.t <= 0) { v.phase = 'fire'; v.t = V.fire; v.tick = 0; sfx('fireball', 0.5); }
      } else if (v.phase === 'fire') {
        mat.emissive.setRGB(0.9, 0.3, 0.05);
        const y = this.grid.levelAt(v.x, v.z);
        w.particles.burst(v.x, y + 0.3, v.z, Math.random() < 0.5 ? 0xff7a20 : 0xffd060, 3, 1.2, 0.18, 0.5, -6);
        v.tick -= dt;
        if (v.tick <= 0) {
          v.tick = V.tick;
          for (const p of w.players) if (Math.hypot(p.x - v.x, p.z - v.z) < 0.75) w.damagePlayer(p, V.damage, v.x, v.z);
          for (const e of w.enemies) if (!e.dead && Math.hypot(e.x - v.x, e.z - v.z) < 0.75 + e.radius) w.damageEnemy(e, V.damage, { element: 'fire', kind: 'trap', burn: 1, fromX: v.x, fromZ: v.z });
        }
        if (v.t <= 0) { v.phase = 'idle'; v.t = V.idle; mat.emissive.setRGB(0, 0, 0); }
      }
    }
    for (const r of this.rollers) {
      if (!this.occupied(w, r.room) && r.phase === 'idle') continue;
      r.t -= dt;
      const lm = r.lane.material as THREE.MeshBasicMaterial;
      if (r.phase === 'idle') {
        lm.opacity = 0;
        if (r.t <= 0) { r.phase = 'warn'; r.t = R.warn; sfx('roar', 0.25); }
      } else if (r.phase === 'warn') {
        lm.opacity = 0.12 + 0.12 * Math.sin(r.t * 18);
        if (r.t <= 0) { r.phase = 'roll'; r.pos = 0; r.hit.clear(); r.ball.visible = true; lm.opacity = 0.08; }
      } else {
        r.pos += R.speed * dt;
        const k = Math.min(1, r.pos / r.len);
        const x = r.x0 + (r.x1 - r.x0) * k, z = r.z0 + (r.z1 - r.z0) * k;
        const dx = (r.x1 - r.x0) / r.len, dz = (r.z1 - r.z0) / r.len;
        r.ball.position.set(x, 0.8, z);
        r.ball.rotation.x += (dz * R.speed * dt) / 0.8;
        r.ball.rotation.z -= (dx * R.speed * dt) / 0.8;
        if (Math.random() < 0.4) w.particles.burst(x, 0.1, z, 0x8a8070, 2, 1.5, 0.12, 0.4, 2);
        for (const p of w.players) if (!r.hit.has(p) && Math.hypot(p.x - x, p.z - z) < R.radius + p.radius) {
          r.hit.add(p); w.damagePlayer(p, R.damage, x - dx, z - dz, true); p.knock(p.x - x + dx * 0.5, p.z - z + dz * 0.5, R.knock);
        }
        for (const e of w.enemies) if (!e.dead && !r.hit.has(e) && Math.hypot(e.x - x, e.z - z) < R.radius + e.radius) {
          r.hit.add(e); w.damageEnemy(e, R.damage, { element: 'none', kind: 'trap', knock: R.knock * 0.3, fromX: x - dx, fromZ: z - dz });
        }
        this.hitCratesIn(x, z, 0.6, 999, w);
        if (k >= 1) {
          r.phase = 'idle'; r.t = R.interval; r.ball.visible = false;
          w.particles.burst(x, 0.6, z, 0x8a8070, 18, 3, 0.2, 0.7, 3);
          w.shake(0.15);
        }
      }
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
  }
}
