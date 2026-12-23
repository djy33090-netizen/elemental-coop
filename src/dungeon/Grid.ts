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
  CRATE = 3, // 부서지는 상자 (막지만 때리면 부서진다)
  PROP = 4, // 막는 소품·랜드마크 (투사체는 지나간다)
  GIMMICK = 5, // 🌿 기믹이 막는 칸 (닫힌 반응 문·금 간 벽): 사람도 투사체도 막는다
}

export const enum Liquid { NONE = 0, LAVA = 1, WATER = 2 }

/** 액체 위를 건널 수 있게 만든 것 (그림·녹는 규칙이 다르다) */
export const enum Bridge { ICE = 0, DRY = 1, STONE = 2, LOG = 3, VINE = 4 }

export const BLOCKED = 99;
/** 구멍(떨어지는 곳)의 높이. 바닥 높이 -2 ~ 2와 겹치지 않게 아주 낮게 둔다 */
export const HOLE = -10;
/** 이보다 낮으면 구멍 */
export const HOLE_LIMIT = -5;

/** 타일 격자. 타일 (x,z)의 중심은 월드 좌표 (x, z). */
export class Grid {
  tiles: Uint8Array;
  open: Uint8Array; // 문 열림 상태
  obj: Uint8Array; // 얼음벽 오버레이
  roomId: Int16Array; // 방 내부 타일이면 방 id, 아니면 -1
  liquid: Uint8Array; // LIQUID 타일 종류
  frozen: Float32Array; // 건널 수 있는 남은 시간 (LIQUID: 얼음·얕은 바닥·징검돌·통나무)
  /** 액체 위 다리 종류: Bridge 값 */
  bridge: Uint8Array;
  iceHp: Float32Array; // ICE 타일 남은 체력
  /** 바닥 높이 단계 (-2 ~ 2). 1단 = 블록 1개 */
  level: Int8Array;
  /** 난간: 걸어서는 못 넘지만 투사체는 지나간다 (바닥 칸 위에 얹힌다) */
  rail: Uint8Array;
  /** 계단·경사로 칸 (그림·지도용 표시) */
  stair: Uint8Array;
  /** 🏠 건물: 1 뒷벽(높게) · 2 앞벽(낮게, 안이 보이게) · 3 실내 바닥 */
  house: Uint8Array;
  /** 🌉 물 위 나무 다리 (판자 바닥으로 그린다) */
  deck: Uint8Array;
  version = 0; // 타일 렌더러가 다시 그려야 하는지 판단

  constructor(readonly w: number, readonly h: number) {
    const n = w * h;
    this.tiles = new Uint8Array(n);
    this.open = new Uint8Array(n);
    this.obj = new Uint8Array(n);
    this.roomId = new Int16Array(n).fill(-1);
    this.liquid = new Uint8Array(n);
    this.frozen = new Float32Array(n);
    this.bridge = new Uint8Array(n);
    this.iceHp = new Float32Array(n);
    this.level = new Int8Array(n);
    this.rail = new Uint8Array(n);
    this.stair = new Uint8Array(n);
    this.house = new Uint8Array(n);
    this.deck = new Uint8Array(n);
  }
  /** 칸의 바닥 높이 (렌더·소품·장판 위치용. 구멍이어도 원래 바닥 높이) */
  levelAt(x: number, z: number) { return this.inside(x, z) ? this.level[this.idx(x, z)] : 0; }
  /** 올라설 수 있는 바닥인가 (벽·구멍·닫힌 문이 아님) */
  solid(x: number, z: number) { const b = this.baseHeight(x, z); return b > HOLE_LIMIT && b < BLOCKED; }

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

  /** 액체 칸을 얼린다(또는 kind 다리를 놓는다). 통나무 다리는 덮어쓰지 않는다. 반환: 새로 건널 수 있게 됐는지 */
  freeze(x: number, z: number, t = CONFIG.liquid.freezeTime, kind: Bridge = Bridge.ICE) {
    if (!this.isLiquid(x, z)) return false;
    const i = this.idx(x, z);
    if (this.frozen[i] > 0 && (this.bridge[i] === Bridge.LOG || this.bridge[i] === Bridge.VINE)) return false;
    const fresh = this.frozen[i] <= 0;
    if (fresh || kind === Bridge.LOG || t > this.frozen[i]) this.bridge[i] = kind;
    this.frozen[i] = Math.max(this.frozen[i], t);
    return fresh;
  }
  /** 불로 녹인다 (얼음 다리만). 반환: 녹았는지 */
  melt(x: number, z: number) {
    if (!this.isFrozen(x, z) || this.bridge[this.idx(x, z)] !== Bridge.ICE) return false;
    this.frozen[this.idx(x, z)] = 0;
    return true;
  }
  isWater(x: number, z: number) { return this.isLiquid(x, z) && this.liquid[this.idx(x, z)] === Liquid.WATER; }

  /** 타일 자체 높이. 구멍/녹은 액체는 -1 */
  baseHeight(x: number, z: number): number {
    if (!this.inside(x, z)) return BLOCKED;
    const i = this.idx(x, z);
    switch (this.tiles[i] as Tile) {
      case Tile.FLOOR: return this.level[i];
      case Tile.DOOR: return this.open[i] ? this.level[i] : BLOCKED;
      case Tile.LIQUID: return this.frozen[i] > 0 ? this.level[i] : HOLE;
      case Tile.PIT: case Tile.ABYSS: return HOLE;
      default: return BLOCKED;
    }
  }

  /** 얼음벽까지 포함한 윗면 높이 */
  topHeight(x: number, z: number): number {
    const b = this.baseHeight(x, z);
    if (b >= BLOCKED) return b;
    const o = this.getObj(x, z);
    if (o === Obj.ICEWALL) return Math.max(b, this.levelAt(x, z)) + 2.5;
    if (o === Obj.CRATE) return b + 1.3;
    if (o === Obj.PROP || o === Obj.GIMMICK) return BLOCKED;
    if (this.rail[this.idx(x, z)]) return b + 1.5;
    return b;
  }

  isHole(x: number, z: number) { return this.topHeight(x, z) < HOLE_LIMIT; }

  /** 투사체 높이 y가 이 칸을 통과할 수 있는가. 얼음벽은 따로 판정한다 */
  projectilePasses(x: number, z: number, y: number) {
    const b = this.baseHeight(x, z);
    if (this.getObj(x, z) === Obj.CRATE && y < b + 1.3) return false;
    if (this.getObj(x, z) === Obj.GIMMICK) return false;
    return b < y;
  }

  stepUp() { return CONFIG.world.stepUp; }
}
