import type { DungeonData } from '../dungeon/Generator';
import { Tile } from '../dungeon/Grid';

const ROOM_COLOR: Record<string, string> = {
  start: '#5c8fa8', combat: '#b0596e', puzzle: '#4fb0b8', treasure: '#e0c050', boss: '#d0304a',
};

/** 높이만큼 밝게(+)/어둡게(-) */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** 던전을 위에서 본 그림 (방 종류별 색, 복도 회색, 지름길 점선, 순서 번호) */
export function drawMapPreview(cv: HTMLCanvasElement, d: DungeonData, size = 280) {
  const g = d.grid;
  const s = Math.max(0.5, Math.min(size / g.w, size / g.h));
  cv.width = Math.ceil(g.w * s); cv.height = Math.ceil(g.h * s);
  const c = cv.getContext('2d')!;
  c.fillStyle = '#0b0e14';
  c.fillRect(0, 0, cv.width, cv.height);
  for (let z = 0; z < g.h; z++) for (let x = 0; x < g.w; x++) {
    const t = g.get(x, z);
    if (t === Tile.VOID) continue;
    const rid = g.room(x, z);
    let col = '#3a3f4a';
    if (t === Tile.WALL) col = '#20242c';
    else if (t === Tile.DOOR) col = g.open[g.idx(x, z)] ? '#e8e8e8' : '#ff9040';
    else if (t === Tile.ICE) col = '#a8e8ff';
    else if (t === Tile.PIT) col = '#000';
    else if (t === Tile.LIQUID) col = '#3070c0';
    else if (g.stair[g.idx(x, z)]) col = '#d8c8a0';
    else if (g.rail[g.idx(x, z)]) col = '#8a6a40';
    else if (rid >= 0) col = ROOM_COLOR[d.rooms[rid].type] ?? '#888';
    const lv = g.level[g.idx(x, z)];
    if (lv && t === Tile.FLOOR && !g.stair[g.idx(x, z)]) col = shade(col, lv * 0.22);
    c.fillStyle = col;
    c.fillRect(x * s, z * s, Math.ceil(s), Math.ceil(s));
  }
  // 지름길: 두 방 중심을 점선으로
  c.setLineDash([4, 3]); c.strokeStyle = '#7dffb0'; c.lineWidth = 1.5;
  for (const sc of d.shortcuts) {
    const a = d.rooms[sc.a], b = d.rooms[sc.b];
    c.beginPath(); c.moveTo(a.cx * s, a.cz * s); c.lineTo(b.cx * s, b.cz * s); c.stroke();
  }
  c.setLineDash([]);
  c.font = `bold ${Math.max(9, Math.round(s * 5))}px sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const r of d.rooms) {
    const label = r.type === 'start' ? 'S' : r.type === 'boss' ? 'B' : r.main ? String(r.order) : r.type === 'treasure' ? '★' : '·';
    c.fillStyle = '#fff';
    c.fillText(label, r.cx * s, r.cz * s);
  }
}
