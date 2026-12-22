import { Liquid, Tile } from '../dungeon/Grid';
import type { World } from '../core/World';

export const ROOM_COLOR: Record<string, string> = {
  start: '#6c8a9a', combat: '#9a6c7a', puzzle: '#5aa0b0', treasure: '#d0b050', shop: '#60c090', boss: '#c04a6a',
};

/**
 * 방 단위 지도: 들어가 본 방과 그 사이 복도만 그린다.
 * 가 본 방에서 안 가 본 방으로 나가는 문에는 '?' 표시. 비밀방은 들어가기 전엔 숨긴다.
 * 좌표계는 호출하는 쪽이 정한다 (타일 1칸 = s 픽셀).
 */
export function drawRoomMap(c: CanvasRenderingContext2D, w: World, s: number, opts: { labels?: boolean; upright?: number } = {}) {
  const d = w.dungeon;
  if (!d) return;
  const g = d.grid;
  // 땅 모양 그대로: 칸 1개 = 1픽셀 그림을 만들어 두고 (가 본 방·방 상태·지형이 바뀔 때만 다시) 크게 늘려 그린다
  const img = terrainImage(d);
  if (img) {
    const sm = c.imageSmoothingEnabled;
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 0, 0, g.w * s, g.h * s);
    c.imageSmoothingEnabled = sm;
  }
  // 안 가 본 곳으로 이어지는 문: '?'
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `bold ${Math.max(10, s * 4)}px sans-serif`;
  for (const r of d.rooms) {
    if (!r.explored) continue;
    for (const door of r.doors) {
      const o = d.rooms[door.toRoom];
      if (o.explored || o.secret) continue;
      const i = door.tiles[1] ?? door.tiles[0];
      const x = (i % g.w) + door.dir[0] * 2.2, z = Math.floor(i / g.w) + door.dir[1] * 2.2;
      c.save();
      c.translate(x * s, z * s);
      if (opts.upright) c.rotate(-opts.upright);
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.beginPath(); c.arc(0, 0, Math.max(6, s * 2.6), 0, Math.PI * 2); c.fill();
      c.fillStyle = door.locked ? '#7dffb0' : '#ffe27a';
      c.fillText('?', 0, 1);
      c.restore();
    }
  }
  if (opts.labels) {
    c.font = `bold ${Math.max(10, s * 3.2)}px sans-serif`;
    for (const r of d.rooms) {
      if (!r.explored) continue;
      const label = r.type === 'boss' ? '보스' : r.type === 'treasure' ? '보물' : r.type === 'puzzle' ? '퍼즐' : r.type === 'start' ? '시작' : '';
      if (!label) continue;
      c.save(); c.translate(r.cx * s, r.cz * s); if (opts.upright) c.rotate(-opts.upright);
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.fillText(label, 0, 0); c.restore();
    }
  }
  const cols = ['#ff7a3a', '#4ab8ff'];
  for (const p of w.players) {
    c.fillStyle = p.downed ? '#888' : cols[p.index] ?? '#fff';
    c.beginPath(); c.arc(p.x * s, p.z * s, Math.max(3.2, s * 1.4), 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke();
  }
  c.fillStyle = '#ff4040';
  for (const e of w.enemies) if (!e.dead) { const k = e.boss ? 3 : 1.2; c.fillRect(e.x * s - k, e.z * s - k, k * 2, k * 2); }
}

type DungeonT = NonNullable<World['dungeon']>;
const cache = new WeakMap<DungeonT, { cv: HTMLCanvasElement; key: string }>();
const rgb = (hex: string): [number, number, number] => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
/** 지도용 땅 그림 (칸 1개 = 1픽셀): 방 바닥은 방 색, 벽·나무는 비움, 물·용암·낭떠러지는 그 색 */
function terrainImage(d: DungeonT): HTMLCanvasElement | null {
  const g = d.grid;
  let key = `${g.version}|`;
  for (const r of d.rooms) key += r.explored ? (r.state === 'cleared' ? 'c' : 'e') : '-';
  let e = cache.get(d);
  if (e && e.key === key) return e.cv;
  if (!e) { const cv = document.createElement('canvas'); cv.width = g.w; cv.height = g.h; e = { cv, key: '' }; cache.set(d, e); }
  e.key = key;
  const ctx = e.cv.getContext('2d');
  if (!ctx) return null;
  const im = ctx.createImageData(g.w, g.h), px = im.data;
  const roomCol = d.rooms.map((r) => { const c = rgb(ROOM_COLOR[r.type] ?? '#888888'); return r.state === 'cleared' ? c.map((v) => Math.round(v + (255 - v) * 0.22)) as [number, number, number] : c; });
  const put = (i: number, c: [number, number, number], a: number) => { const k = i * 4; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = a; };
  const LAVA: [number, number, number] = [255, 110, 40], WATER: [number, number, number] = [70, 150, 255], ICE: [number, number, number] = [200, 235, 255], PIT: [number, number, number] = [20, 16, 30], PATH: [number, number, number] = [255, 255, 255];
  for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
    const i = g.idx(x, z), t = g.tiles[i];
    if (t === Tile.VOID || t === Tile.WALL) continue;
    const rid = g.roomId[i];
    if (rid >= 0 ? !d.rooms[rid].explored : !d.revealed(x, z)) continue;
    if (t === Tile.LIQUID) put(i, g.frozen[i] > 0 ? ICE : g.liquid[i] === Liquid.LAVA ? LAVA : WATER, 230);
    else if (t === Tile.PIT || t === Tile.ABYSS) put(i, PIT, 200);
    else if (rid >= 0) put(i, roomCol[rid], 255);
    else put(i, PATH, 80);
  }
  ctx.putImageData(im, 0, 0);
  return e.cv;
}
