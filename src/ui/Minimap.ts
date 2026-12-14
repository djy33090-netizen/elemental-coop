import type { World } from '../core/World';

const ROOM_COLOR: Record<string, string> = {
  start: '#6c8a9a', combat: '#9a6c7a', puzzle: '#5aa0b0', treasure: '#d0b050', shop: '#60c090', boss: '#c04a6a',
};

/** 우상단 미니맵: 들어가 본 방만 보인다 */
export class Minimap {
  canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  constructor() {
    this.canvas.className = 'minimap';
    this.canvas.width = 190; this.canvas.height = 190;
    this.ctx = this.canvas.getContext('2d')!;
  }

  draw(w: World) {
    const c = this.ctx, d = w.dungeon;
    if (!d) return;
    const W = this.canvas.width, H = this.canvas.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(10,12,20,0.7)';
    c.fillRect(0, 0, W, H);
    const g = d.grid;
    const s = 2.4; // 타일당 픽셀
    const mx = w.players.reduce((a, p) => a + p.x, 0) / Math.max(1, w.players.length);
    const mz = w.players.reduce((a, p) => a + p.z, 0) / Math.max(1, w.players.length);
    // 화면이 45° 돌아가 있으므로 미니맵도 같은 방향으로 돌린다 (플레이어 중심)
    c.save();
    c.translate(W / 2, H / 2);
    c.rotate(Math.PI / 4);
    c.translate(-mx * s, -mz * s);
    for (const r of d.rooms) {
      const near = r.explored || d.rooms.some((o) => o.explored && o.doors.some((dd) => dd.toRoom === r.id));
      if (!near) continue;
      c.fillStyle = r.explored ? ROOM_COLOR[r.type] : 'rgba(255,255,255,0.15)';
      c.fillRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s);
      if (r.explored && r.state === 'cleared') { c.strokeStyle = '#fff'; c.lineWidth = 1; c.strokeRect(r.x0 * s, r.z0 * s, (r.x1 - r.x0 + 1) * s, (r.z1 - r.z0 + 1) * s); }
      if (r.explored) for (const dd of r.doors) {
        const o = d.rooms[dd.toRoom];
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 3 * s;
        c.beginPath(); c.moveTo(r.cx * s, r.cz * s); c.lineTo(o.cx * s, o.cz * s); c.stroke();
      }
    }
    const cols = ['#ff7a3a', '#4ab8ff'];
    for (const p of w.players) {
      c.fillStyle = p.downed ? '#888' : cols[p.index] ?? '#fff';
      c.beginPath(); c.arc(p.x * s, p.z * s, 3.2, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#ff4040';
    for (const e of w.enemies) if (!e.dead) { const k = e.boss ? 3 : 1; c.fillRect(e.x * s - k, e.z * s - k, k * 2, k * 2); }
    c.restore();
  }
}
