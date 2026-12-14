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
  // 복도: 들어가 본 방 소속 칸만
  c.fillStyle = 'rgba(255,255,255,0.28)';
  for (const t of d.data.corridors) if (d.revealed(t.x, t.z)) c.fillRect(t.x * s, t.z * s, s + 0.3, s + 0.3);
  for (const r of d.rooms) {
    if (!r.explored) continue;
    c.fillStyle = ROOM_COLOR[r.type] ?? '#888';
    c.fillRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s);
    if (r.state === 'cleared') { c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1; c.strokeRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s); }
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
