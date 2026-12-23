import * as THREE from 'three';
import { CONFIG } from '../config';
import { Bridge, Liquid, Tile, type Grid } from './Grid';
import { lavaMaterial, waterMaterial } from '../render/LavaMaterial';
import type { LightSource } from '../render/LightPool';

/**
 * 용암/물 웅덩이와 그 위의 얼음.
 * 수면은 픽셀 노이즈 셰이더(용암은 HDR로 빛나 블룸을 받는다), 얼음은 매 프레임 인스턴스만 갱신한다.
 */
export class LiquidRenderer {
  private cells: number[] = [];
  private lava: THREE.InstancedMesh | null = null;
  private water: THREE.InstancedMesh | null = null;
  private lavaMat = lavaMaterial();
  private waterMat = waterMaterial();
  private ice: THREE.InstancedMesh | null = null;
  private m = new THREE.Matrix4();
  private c = new THREE.Color();
  private t = 0;
  /** 용암 덩어리마다 하나씩 두는 조명 후보 */
  readonly glows: LightSource[] = [];

  constructor(private scene: THREE.Scene, private grid: Grid) {
    for (let i = 0; i < grid.tiles.length; i++) if (grid.tiles[i] === Tile.LIQUID) this.cells.push(i);
    const n = this.cells.length;
    if (!n) return;
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const lavaCells = this.cells.filter((i) => grid.liquid[i] === Liquid.LAVA);
    const waterCells = this.cells.filter((i) => grid.liquid[i] !== Liquid.LAVA);
    const surface = (cells: number[], mat: THREE.ShaderMaterial) => {
      if (!cells.length) return null;
      const mesh = new THREE.InstancedMesh(plane, mat, cells.length);
      cells.forEach((i, k) => mesh.setMatrixAt(k, this.m.makeTranslation(i % grid.w, -0.3, Math.floor(i / grid.w))));
      mesh.computeBoundingSphere();
      scene.add(mesh);
      return mesh;
    };
    this.lava = surface(lavaCells, this.lavaMat);
    this.water = surface(waterCells, this.waterMat);
    // 용암 조명: 3x3 구역마다 하나
    const seen = new Map<string, { x: number; z: number; n: number }>();
    for (const i of lavaCells) {
      const x = i % grid.w, z = Math.floor(i / grid.w), key = `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
      const o = seen.get(key) ?? { x: 0, z: 0, n: 0 };
      o.x += x; o.z += z; o.n++;
      seen.set(key, o);
    }
    for (const o of seen.values()) this.glows.push({ x: o.x / o.n, y: 0.7, z: o.z / o.n, color: 0xff5a14, intensity: 7 + o.n * 0.8, distance: 8, mode: 'slow' });
    this.ice = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a3a50, transparent: true, opacity: 0.9 }), n);
    this.ice.receiveShadow = true;
    this.ice.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ice.setColorAt(0, this.c);
    // 보이는 범위(경계 구)는 처음 그릴 때 한 번 계산해 두고 다시 안 구한다.
    // 칸 위치를 넣기 전에 계산되면 원점 근처만 보이는 범위가 되어, 다른 곳의 얼음이 화면에서 잘려 안 보인다
    // (그리는 순서에 따라 방장·친구 중 한쪽 폰에서만 얼음이 안 보이던 원인). 그래서 미리 모든 칸 위치로 계산한다.
    this.cells.forEach((i, k) => this.ice!.setMatrixAt(k, this.m.makeTranslation(i % grid.w, -0.1, Math.floor(i / grid.w))));
    this.ice.computeBoundingSphere();
    this.update(0);
    scene.add(this.ice);
  }

  update(dt: number) {
    if (!this.ice) return;
    this.t += dt;
    this.lavaMat.uniforms.uTime.value = this.t;
    this.waterMat.uniforms.uTime.value = this.t;
    const g = this.grid, W = CONFIG.liquid.warnTime;
    this.cells.forEach((i, k) => {
      const x = i % g.w, z = Math.floor(i / g.w);
      const lava = g.liquid[i] === Liquid.LAVA;
      // 얼음: 녹기 직전에는 깜빡인다
      const f = g.frozen[i], kind = g.bridge[i] as Bridge;
      // 통나무 다리는 통나무 모형이 보이므로 판을 그리지 않는다
      const show = f > 0 && kind !== Bridge.LOG && kind !== Bridge.VINE && !(f < W && Math.floor(f * 8) % 2 === 0);
      this.m.makeScale(show ? 1 : 0.001, show ? (kind === Bridge.DRY ? 0.5 : 1) : 0.001, show ? 1 : 0.001);
      this.m.setPosition(x, kind === Bridge.DRY ? -0.16 : -0.1, z);
      this.ice!.setMatrixAt(k, this.m);
      // 얼음(용암 위는 검은 굳은 얼음) · 증발한 얕은 바닥(젖은 흙) · 징검돌(돌)
      if (kind === Bridge.DRY) this.c.setRGB(0.5, 0.4, 0.3);
      else if (kind === Bridge.STONE) this.c.setRGB(0.55, 0.5, 0.45);
      else if (lava) this.c.setRGB(0.42, 0.36, 0.44); else this.c.setRGB(0.75, 0.92, 1);
      if (f > 0 && f < W) this.c.multiplyScalar(0.8);
      this.ice!.setColorAt(k, this.c);
      if (f > 0) { g.frozen[i] = Math.max(0, f - dt); }
    });
    this.ice.instanceMatrix.needsUpdate = true;
    this.ice.instanceColor!.needsUpdate = true;
  }

  /** 용암 칸들 (불꽃 입자용) */
  lavaCells() { return this.cells.filter((i) => this.grid.liquid[i] === Liquid.LAVA && this.grid.frozen[i] <= 0); }

  dispose() {
    for (const m of [this.lava, this.water, this.ice]) if (m) { this.scene.remove(m); m.dispose(); }
    this.lavaMat.dispose();
    this.waterMat.dispose();
  }
}
