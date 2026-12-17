import { patchWorldMaterial } from '../render/WorldFx';
import * as THREE from 'three';
import { addSway } from '../render/CheapFx';
import { boxesGeometry, type Box } from '../core/Voxel';
import { Grid, Tile } from './Grid';
import type { Room } from './Generator';
import { blobNoise } from './WorldMesh';
import type { ThemeId } from '../render/Themes';
import type { LightSource } from '../render/LightPool';

const BANNER_COLORS = [0x8a2a3a, 0x2a4a8a, 0x2a6a4a, 0x7a5a1a, 0x5a2a7a];

/**
 * 벽 장식: 횃불, 깃발, 테마별 자연물(숲: 풀·덩굴·버섯 / 얼음: 고드름 / 용암: 사슬).
 * 조명은 직접 만들지 않고 광원 목록(lights)만 내놓는다 → LightPool이 가까운 것에 붙인다.
 */
export class Decor {
  readonly group = new THREE.Group();
  torches: THREE.Vector3[] = [];
  /** 조명 후보: 벽 횃불 + 빛나는 수정 */
  readonly lights: LightSource[] = [];

  constructor(private scene: THREE.Scene, grid: Grid, rooms: Room[], private themeAt: (x: number, z: number) => ThemeId, avoid: (x: number, z: number) => boolean = () => false) {
    const solid: Box[] = [];
    const flames: Box[] = [];
    const plants: Box[] = [];
    const used = new Set<string>();
    const isDoor = (x: number, z: number) => grid.get(x, z) === Tile.DOOR;
    let k = 0;
    for (const r of rooms) {
      // 북쪽 벽 (z0-1), +z 방향을 본다
      for (let x = r.x0 + 1; x <= r.x1 - 1; x++) {
        const wz = r.z0 - 1;
        if (grid.get(x, wz) !== Tile.WALL || isDoor(x - 1, wz) || isDoor(x + 1, wz)) continue;
        const fz = wz + 0.5;
        if ((x - r.x0) % 4 === 2) { this.torch(solid, flames, x, fz, 0, 1); used.add(x + ',' + wz); }
        else if ((x - r.x0) % 4 === 0 && ((x * 7 + r.id) % 3 === 0)) { this.banner(solid, x, fz, 0, 1, BANNER_COLORS[(k++ + r.id) % BANNER_COLORS.length]); used.add(x + ',' + wz); }
      }
      // 서쪽 벽 (x0-1), +x 방향을 본다
      for (let z = r.z0 + 1; z <= r.z1 - 1; z++) {
        const wx = r.x0 - 1;
        if (grid.get(wx, z) !== Tile.WALL || isDoor(wx, z - 1) || isDoor(wx, z + 1)) continue;
        const fx = wx + 0.5;
        if ((z - r.z0) % 4 === 2) { this.torch(solid, flames, fx, z, 1, 0); used.add(wx + ',' + z); }
        else if ((z - r.z0) % 4 === 0 && ((z * 5 + r.id) % 3 === 0)) { this.banner(solid, fx, z, 1, 0, BANNER_COLORS[(k++ + r.id) % BANNER_COLORS.length]); used.add(wx + ',' + z); }
      }
    }
    this.nature(grid, rooms, avoid, used, solid, flames, plants);
    if (plants.length) {
      // 풀·덩굴은 그림자를 드리우지 않는다 (가볍게)
      // 🌿 바람에 흔들리게 (셰이더만 — CPU 비용 없음)
      const pg = boxesGeometry(plants), pm = patchWorldMaterial(new THREE.MeshLambertMaterial({ vertexColors: true }));
      addSway(pg, plants.map((b) => ({ y: b[1], h: b[4] })), pm);
      const m = new THREE.Mesh(pg, pm);
      m.receiveShadow = true;
      this.group.add(m);
    }
    if (solid.length) {
      const m = new THREE.Mesh(boxesGeometry(solid), patchWorldMaterial(new THREE.MeshLambertMaterial({ vertexColors: true })));
      m.castShadow = true;
      this.group.add(m);
    }
    if (flames.length) {
      // 불꽃은 조명 영향을 받지 않는 밝은 재질 → 블룸으로 빛남
      this.group.add(new THREE.Mesh(boxesGeometry(flames), new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.2, 2.2, 2.2) })));
    }
    for (const t of this.torches) this.lights.push({ x: t.x, y: t.y, z: t.z, color: 0xff8a3a, intensity: 12, distance: 9, mode: 'flicker' });
    scene.add(this.group);
  }

  /** 풀, 꽃, 버섯, 덩굴, 수정, 통 — 방을 살아 있는 장소처럼 */
  private nature(grid: Grid, rooms: Room[], avoid: (x: number, z: number) => boolean, used: Set<string>, solid: Box[], glow: Box[], plants: Box[]) {
    const H = (x: number, z: number, k: number) => {
      let h = (x * 73856093 ^ z * 19349663 ^ k * 83492791) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };
    const GREENS = [0x5a8a3a, 0x6ea048, 0x83b454, 0x4c7a34];
    const FLOWERS = [0xf2d04a, 0xf4f0e8, 0xb07ad8, 0xe86a5a, 0x6ab0f0];
    const wallish = (t: Tile) => t === Tile.WALL || t === Tile.ICE;
    const tuft = (x: number, y: number, z: number, seed: number, scale = 1) => {
      const n = 3 + Math.floor(H(x * 7, z * 3, seed) * 3);
      for (let i = 0; i < n; i++) {
        const ox = (H(x, z, seed + i * 3) - 0.5) * 0.5, oz = (H(x, z, seed + i * 3 + 1) - 0.5) * 0.5;
        const h = (0.14 + H(x, z, seed + i * 3 + 2) * 0.22) * scale;
        plants.push([x + ox, y + h / 2, z + oz, 0.06, h, 0.06, GREENS[(i + seed) % GREENS.length]]);
      }
    };
    for (let z = 1; z < grid.h - 1; z++) for (let x = 1; x < grid.w - 1; x++) {
      const t = grid.get(x, z);
      const rid = grid.roomId[grid.idx(x, z)];
      const room = rid >= 0 ? rooms[rid] : null;
      const theme = this.themeAt(x, z);
      if (t === Tile.FLOOR && room && room.type !== 'boss' && theme === 'forest' && !avoid(x, z)) {
        let ao = 0;
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (wallish(grid.get(x + dx, z + dz))) ao += 0.16;
        const grassy = blobNoise(x, z) + ao * 0.8 > 0.74;
        const hv = H(x, z, 1);
        if (grid.levelAt(x, z) !== 0 || grid.rail[grid.idx(x, z)] || grid.stair[grid.idx(x, z)]) continue;
        if (grassy && hv < 0.55) tuft(x, 0, z, 5);
        if (grassy && hv > 0.88) {
          // 꽃
          const ox = (H(x, z, 2) - 0.5) * 0.5, oz = (H(x, z, 3) - 0.5) * 0.5;
          plants.push([x + ox, 0.12, z + oz, 0.04, 0.24, 0.04, 0x4c7a34]);
          plants.push([x + ox, 0.27, z + oz, 0.12, 0.08, 0.12, FLOWERS[Math.floor(H(x, z, 4) * FLOWERS.length)]]);
        }
        if (ao > 0 && hv > 0.55 && hv < 0.6) {
          // 버섯
          const ox = (H(x, z, 6) - 0.5) * 0.4, oz = (H(x, z, 7) - 0.5) * 0.4;
          const cap = H(x, z, 8) < 0.5 ? 0xc0392b : 0xa8784a;
          solid.push([x + ox, 0.1, z + oz, 0.08, 0.2, 0.08, 0xe8dcc0]);
          solid.push([x + ox, 0.24, z + oz, 0.24, 0.1, 0.24, cap]);
          solid.push([x + ox + 0.06, 0.295, z + oz, 0.05, 0.02, 0.05, 0xf4f0e8]);
        }
      }
      if (t !== Tile.WALL) continue;
      // 높은 벽 윗면의 풀
      const facesRoom = (dx: number, dz: number) => grid.get(x + dx, z + dz) === Tile.FLOOR;
      const tall = facesRoom(0, 1) || facesRoom(1, 0);
      if (tall && theme === 'forest' && blobNoise(x, z, 4, 21) > 0.35 && H(x, z, 9) < 0.5) tuft(x, 3, z, 11, 1.2);
      // 덩굴: 방 쪽(카메라 쪽) 벽면에 늘어뜨림
      const key = x + ',' + z;
      if (used.has(key)) continue;
      const vine = (nx: number, nz: number) => {
        if (theme === 'desert' || theme === 'crystal') return;
        if (theme === 'lava' || theme === 'storm') {
          // 사슬: 벽 위에서 늘어뜨림
          const len = 6 + Math.floor(H(x, z, 12) * 8);
          for (let i = 0; i < len; i++) {
            const y = 2.9 - i * 0.16;
            solid.push([x + nx * 0.56, y, z + nz * 0.56, i % 2 ? (nx ? 0.04 : 0.1) : (nx ? 0.1 : 0.04), 0.14, i % 2 ? (nz ? 0.04 : 0.1) : (nz ? 0.1 : 0.04), i % 2 ? 0x4a4a52 : 0x5a5a64]);
          }
          return;
        }
        if (theme === 'ice') {
          // 고드름: 벽 윗단에서 짧게
          for (let i = 0; i < 3; i++) {
            const h = 0.25 + H(x, z, 40 + i) * 0.5, o = (i - 1) * 0.28;
            solid.push([x + nx * 0.54 + (nz ? o : 0), 3 - h / 2, z + nz * 0.54 + (nx ? o : 0), 0.08, h, 0.08, 0xc8ecff]);
          }
          return;
        }
        const len = 3 + Math.floor(H(x, z, 12) * 7);
        for (let i = 0; i < len; i++) {
          const y = 2.92 - i * 0.22;
          const jx = nz ? (H(x, z, 20 + i) - 0.5) * 0.25 : 0, jz = nx ? (H(x, z, 20 + i) - 0.5) * 0.25 : 0;
          plants.push([x + nx * 0.52 + jx, y, z + nz * 0.52 + jz, nx ? 0.05 : 0.16, 0.24, nz ? 0.05 : 0.16, GREENS[(i + x) % GREENS.length]]);
        }
      };
      if (facesRoom(0, 1) && H(x, z, 13) < 0.45) vine(0, 1);
      else if (facesRoom(1, 0) && H(x, z, 14) < 0.45) vine(1, 0);
    }
    for (const r of rooms) {
      // 수정 무리 (퍼즐/보물/보스 방 구석) — 빛나서 블룸을 받는다
      if (r.type === 'puzzle' || r.type === 'treasure' || r.type === 'boss' || r.theme === 'ice' || r.theme === 'crystal') {
        const col = r.type === 'boss' ? 0xff5aa0 : r.type === 'treasure' ? 0xffd060 : r.theme === 'crystal' ? 0xff70e0 : 0x60e0ff;
        for (const [cx, cz] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1]]) {
          if (avoid(cx, cz) || grid.get(cx, cz) !== Tile.FLOOR) continue;
          const ox = cx === r.x0 ? -0.25 : 0.25, oz = cz === r.z0 ? -0.25 : 0.25;
          glow.push([cx + ox, 0.3, cz + oz, 0.16, 0.6, 0.16, col]);
          glow.push([cx + ox + 0.15, 0.18, cz + oz - 0.05, 0.12, 0.36, 0.12, col]);
          glow.push([cx + ox - 0.08, 0.14, cz + oz + 0.14, 0.1, 0.28, 0.1, col]);
          this.lights.push({ x: cx + ox, y: 1.1, z: cz + oz, color: col, intensity: 5, distance: 6, mode: 'pulse' });
        }
      }
      // 통·항아리 (시작/전투/상점 방 구석)
      if (r.type === 'start' || r.type === 'combat') {
        const corners: [number, number][] = [[r.x1, r.z1], [r.x0, r.z1], [r.x1, r.z0]];
        corners.forEach(([cx, cz], i) => {
          if (H(cx, cz, 30 + i) < 0.4 || avoid(cx, cz) || grid.get(cx, cz) !== Tile.FLOOR) return;
          const ox = cx === r.x0 ? -0.22 : 0.22, oz = cz === r.z0 ? -0.22 : 0.22;
          if (H(cx, cz, 40) < 0.5) {
            solid.push([cx + ox, 0.3, cz + oz, 0.42, 0.6, 0.42, 0x8a5a32]);
            solid.push([cx + ox, 0.15, cz + oz, 0.45, 0.05, 0.45, 0x4a4a52]);
            solid.push([cx + ox, 0.45, cz + oz, 0.45, 0.05, 0.45, 0x4a4a52]);
            solid.push([cx + ox, 0.61, cz + oz, 0.36, 0.03, 0.36, 0x6a4424]);
          } else {
            solid.push([cx + ox, 0.18, cz + oz, 0.32, 0.36, 0.32, 0xb0663c]);
            solid.push([cx + ox, 0.4, cz + oz, 0.18, 0.1, 0.18, 0x9a5432]);
            solid.push([cx + ox, 0.2, cz + oz, 0.34, 0.06, 0.34, 0xd8b070]);
          }
        });
      }
    }
  }

  private torch(solid: Box[], flames: Box[], x: number, z: number, nx: number, nz: number) {
    const y = 1.25;
    solid.push([x + nx * 0.05, y - 0.15, z + nz * 0.05, nx ? 0.1 : 0.22, 0.12, nz ? 0.1 : 0.22, 0x3a3a44]);
    solid.push([x + nx * 0.14, y, z + nz * 0.14, 0.08, 0.32, 0.08, 0x6b4a2a]);
    flames.push([x + nx * 0.14, y + 0.24, z + nz * 0.14, 0.16, 0.18, 0.16, 0xffb040]);
    flames.push([x + nx * 0.14, y + 0.36, z + nz * 0.14, 0.09, 0.12, 0.09, 0xffe080]);
    this.torches.push(new THREE.Vector3(x + nx * 0.5, y + 0.3, z + nz * 0.5));
  }

  private banner(solid: Box[], x: number, z: number, nx: number, nz: number, color: number) {
    const w = 0.5;
    solid.push([x + nx * 0.03, 2.0, z + nz * 0.03, nx ? 0.05 : w + 0.1, 0.06, nz ? 0.05 : w + 0.1, 0x6b4a2a]);
    solid.push([x + nx * 0.04, 1.52, z + nz * 0.04, nx ? 0.04 : w, 0.9, nz ? 0.04 : w, color]);
    solid.push([x + nx * 0.06, 1.6, z + nz * 0.06, nx ? 0.02 : 0.16, 0.16, nz ? 0.02 : 0.16, 0xf2c14e]);
  }

  /** 초점 근처 횃불 위치들 (불티 입자용) */
  update(_dt: number, focus: THREE.Vector3): THREE.Vector3[] {
    return this.torches.filter((t) => (t.x - focus.x) ** 2 + (t.z - focus.z) ** 2 < 220).slice(0, 6);
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  }
}
