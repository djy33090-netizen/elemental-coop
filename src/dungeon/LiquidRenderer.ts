import * as THREE from 'three';
import { CONFIG } from '../config';
import { Liquid, Tile, type Grid } from './Grid';

/**
 * 용암/물 웅덩이와 그 위의 얼음.
 * 얼고 녹는 일이 잦아서 타일 렌더러와 따로, 매 프레임 인스턴스만 갱신한다.
 */
export class LiquidRenderer {
  private cells: number[] = [];
  private surf: THREE.InstancedMesh | null = null;
  private ice: THREE.InstancedMesh | null = null;
  private m = new THREE.Matrix4();
  private c = new THREE.Color();
  private t = 0;

  constructor(private scene: THREE.Scene, private grid: Grid) {
    for (let i = 0; i < grid.tiles.length; i++) if (grid.tiles[i] === Tile.LIQUID) this.cells.push(i);
    const n = this.cells.length;
    if (!n) return;
    const geo = new THREE.BoxGeometry(1, 0.2, 1);
    // 수면: 조명을 받지 않는 밝은 색 → 용암은 블룸으로 빛난다
    this.surf = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff }), n);
    this.ice = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.22, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x1a3a50, transparent: true, opacity: 0.9 }), n);
    this.ice.receiveShadow = true;
    this.surf.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.ice.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.surf.setColorAt(0, this.c);
    this.ice.setColorAt(0, this.c);
    scene.add(this.surf, this.ice);
  }

  update(dt: number) {
    if (!this.surf || !this.ice) return;
    this.t += dt;
    const g = this.grid, W = CONFIG.liquid.warnTime;
    this.cells.forEach((i, k) => {
      const x = i % g.w, z = Math.floor(i / g.w);
      const lava = g.liquid[i] === Liquid.LAVA;
      const wave = Math.sin(this.t * 2 + x * 0.9 + z * 1.3) * 0.04;
      this.m.makeTranslation(x, -0.32 + wave, z);
      this.surf!.setMatrixAt(k, this.m);
      const flick = 0.85 + Math.sin(this.t * 3 + x * 2.1 + z * 1.7) * 0.15;
      if (lava) this.c.setRGB(1.6 * flick, 0.55 * flick, 0.12); else this.c.setRGB(0.16, 0.42 * flick, 0.75 * flick);
      this.surf!.setColorAt(k, this.c);
      // 얼음: 녹기 직전에는 깜빡인다
      const f = g.frozen[i];
      const show = f > 0 && !(f < W && Math.floor(f * 8) % 2 === 0);
      this.m.makeScale(show ? 1 : 0.001, show ? 1 : 0.001, show ? 1 : 0.001);
      this.m.setPosition(x, -0.1, z);
      this.ice!.setMatrixAt(k, this.m);
      if (lava) this.c.setRGB(0.42, 0.36, 0.44); else this.c.setRGB(0.75, 0.92, 1);
      if (f > 0 && f < W) this.c.multiplyScalar(0.8);
      this.ice!.setColorAt(k, this.c);
      if (f > 0) { g.frozen[i] = Math.max(0, f - dt); }
    });
    this.surf.instanceMatrix.needsUpdate = true;
    this.ice.instanceMatrix.needsUpdate = true;
    this.surf.instanceColor!.needsUpdate = true;
    this.ice.instanceColor!.needsUpdate = true;
  }

  /** 용암 칸들 (불꽃 입자용) */
  lavaCells() { return this.cells.filter((i) => this.grid.liquid[i] === Liquid.LAVA && this.grid.frozen[i] <= 0); }

  dispose() {
    for (const m of [this.surf, this.ice]) if (m) { this.scene.remove(m); m.dispose(); }
  }
}
