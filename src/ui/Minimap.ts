import type { World } from '../core/World';
import { drawRoomMap } from './MapDraw';

/** 우상단 미니맵: 들어가 본 방만, 플레이어 중심으로 45° 돌려서. 누르면 전체 지도 */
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
    c.fillStyle = 'rgba(10,12,20,0.5)';
    c.fillRect(0, 0, W, H);
    const s = 3.8; // 타일당 픽셀 (작은 폰 화면에서도 방 모양이 보이게)
    const mx = w.players.reduce((a, p) => a + p.x, 0) / Math.max(1, w.players.length);
    const mz = w.players.reduce((a, p) => a + p.z, 0) / Math.max(1, w.players.length);
    // 화면이 45° 돌아가 있으므로 미니맵도 같은 방향으로 돌린다 (플레이어 중심)
    c.save();
    c.translate(W / 2, H / 2);
    c.rotate(Math.PI / 4);
    c.translate(-mx * s, -mz * s);
    drawRoomMap(c, w, s, { upright: Math.PI / 4 });
    c.restore();
  }
}
