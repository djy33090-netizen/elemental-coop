import { CONFIG } from '../config';

export const enum Tile {
  VOID = 0,
  FLOOR = 1,
  WALL = 2,
  ICE = 3, // 두꺼운 얼음 벽: 불로만 녹일 수 있음
  PIT = 4, // 구멍 (밀쳐낸 적이 떨어진다)
  ABYSS = 5,
  LIQUID = 6, // 용암/물 웅덩이: 얼리면 잠깐 건널 수 있음
  DOOR = 7,
}

export const enum Obj {
  NONE = 0,
  ICEWALL = 2, // 얼음 마법사의 얼음벽 스킬
}

export const enum Liquid { NONE = 0, LAVA = 1, WATER = 2 }

export const BLOCKED = 99;

/** 타일 격자. 타일 (x,z)의 중심은 월드 좌표 (x, z). */
export class Grid {
  tiles: Uint8Array;
  open: Uint8Array; // 문 열림 상태
  obj: Uint8Array; // 얼음벽 오버레이
  roomId: Int16Array; // 방 내부 타일이면 방 id, 아니면 -1
  liquid: Uint8Array; // LIQUID 타일 종류
  frozen: Float32Array; // 얼어 있는 남은 시간 (LIQUID)
  iceHp: Float32Array; // ICE 타일 남은 체력
  version = 0; // 타일 렌더러가 다시 그려야 하는지 판단

  constructor(readonly w: number, readonly h: number) {
    const n = w * h;
    this.tiles = new Uint8Array(n);
    this.open = new Uint8Array(n);
    this.obj = new Uint8Array(n);
    this.roomId = new Int16Array(n).fill(-1);
    this.liquid = new Uint8Array(n);
    this.frozen = new Float32Array(n);
    this.iceHp = new Float32Array(n);
  }

  inside(x: number, z: number) { return x >= 0 && z >= 0 && x < this.w && z < this.h; }
  idx(x: number, z: number) { return z * this.w + x; }
  get(x: number, z: number): Tile { return this.inside(x, z) ? this.tiles[this.idx(x, z)] : Tile.VOID; }
  set(x: number, z: number, t: Tile) { if (this.inside(x, z)) { this.tiles[this.idx(x, z)] = t; this.version++; } }
  getObj(x: number, z: number): Obj { return this.inside(x, z) ? this.obj[this.idx(x, z)] : Obj.NONE; }
  setObj(x: number, z: number, o: Obj) { if (this.inside(x, z)) this.obj[this.idx(x, z)] = o; }
  room(x: number, z: number) { return this.inside(x, z) ? this.roomId[this.idx(x, z)] : -1; }

  setLiquid(x: number, z: number, kind: Liquid) {
    this.set(x, z, Tile.LIQUID);
    this.liquid[this.idx(x, z)] = kind;
  }
  isLiquid(x: number, z: number) { return this.get(x, z) === Tile.LIQUID; }
  isFrozen(x: number, z: number) { return this.isLiquid(x, z) && this.frozen[this.idx(x, z)] > 0; }

  /** 액체 칸을 얼린다. 반환: 새로 얼었는지 */
  freeze(x: number, z: number, t = CONFIG.liquid.freezeTime) {
    if (!this.isLiquid(x, z)) return false;
    const i = this.idx(x, z);
    const fresh = this.frozen[i] <= 0;
    this.frozen[i] = Math.max(this.frozen[i], t);
    return fresh;
  }
  /** 불로 녹인다. 반환: 녹았는지 */
  melt(x: number, z: number) {
    if (!this.isFrozen(x, z)) return false;
    this.frozen[this.idx(x, z)] = 0;
    return true;
  }

  /** 타일 자체 높이. 구멍/녹은 액체는 -1 */
  baseHeight(x: number, z: number): number {
    if (!this.inside(x, z)) return BLOCKED;
    const i = this.idx(x, z);
    switch (this.tiles[i] as Tile) {
      case Tile.FLOOR: return 0;
      case Tile.DOOR: return this.open[i] ? 0 : BLOCKED;
      case Tile.LIQUID: return this.frozen[i] > 0 ? 0 : -1;
      case Tile.PIT: case Tile.ABYSS: return -1;
      default: return BLOCKED;
    }
  }

  /** 얼음벽까지 포함한 윗면 높이 */
  topHeight(x: number, z: number): number {
    const b = this.baseHeight(x, z);
    if (b >= BLOCKED) return b;
    if (this.getObj(x, z) === Obj.ICEWALL) return Math.max(b, 0) + 2.5;
    return b;
  }

  isHole(x: number, z: number) { return this.topHeight(x, z) < -0.5; }

  /** 투사체 높이 y가 이 칸을 통과할 수 있는가. 얼음벽은 따로 판정한다 */
  projectilePasses(x: number, z: number, y: number) {
    return this.baseHeight(x, z) < y;
  }

  stepUp() { return CONFIG.world.stepUp; }
}
