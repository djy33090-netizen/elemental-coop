import type { World } from '../core/World';
import { drawRoomMap, ROOM_COLOR } from './MapDraw';

/** 전체 지도 (M 키 / 패드 Back / 미니맵 터치). 게임은 멈추지 않는다 */
export class FullMap {
  readonly el = document.createElement('div');
  private canvas = document.createElement('canvas');
  private ctx: CanvasRenderingContext2D;
  open = false;
  constructor(parent: HTMLElement) {
    this.el.className = 'fullmap';
    const legend = Object.entries({ start: '시작', combat: '전투', puzzle: '퍼즐', treasure: '보물', boss: '보스' })
      .map(([k, n]) => `<span><i style="background:${ROOM_COLOR[k]}"></i>${n}</span>`).join('');
    this.el.innerHTML = `<div class="fm-head">지도 <small>M · 패드 Back · 화면 터치로 닫기</small></div><div class="fm-legend">${legend}<span><b>?</b> 안 가 본 길</span></div>`;
    this.el.insertBefore(this.canvas, this.el.lastChild);
    this.ctx = this.canvas.getContext('2d')!;
    this.el.addEventListener('pointerdown', () => this.toggle(false));
    this.el.style.display = 'none';
    parent.appendChild(this.el);
  }

  toggle(on = !this.open) {
    this.open = on;
    this.el.style.display = on ? '' : 'none';
  }

  draw(w: World) {
    if (!this.open || !w.dungeon) return;
    const d = w.dungeon;
    // 들어가 본 방만으로 범위를 잡는다
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const r of d.rooms) if (r.explored) { x0 = Math.min(x0, r.x0); z0 = Math.min(z0, r.z0); x1 = Math.max(x1, r.x1); z1 = Math.max(z1, r.z1); }
    if (!isFinite(x0)) return;
    x0 -= 6; z0 -= 6; x1 += 6; z1 += 6;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = Math.min(window.innerWidth * 0.9, 900), H = Math.min(window.innerHeight * 0.72, 700);
    this.canvas.style.width = W + 'px'; this.canvas.style.height = H + 'px';
    this.canvas.width = W * dpr; this.canvas.height = H * dpr;
    const c = this.ctx;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    // 45° 돌린 범위가 들어가게 크기를 정한다
    const span = (Math.max(x1 - x0, z1 - z0)) * Math.SQRT2;
    const s = Math.min(W, H) / span;
    c.save();
    c.translate(W / 2, H / 2);
    c.rotate(Math.PI / 4);
    c.translate(-((x0 + x1) / 2) * s, -((z0 + z1) / 2) * s);
    drawRoomMap(c, w, s, { labels: true, upright: Math.PI / 4 });
    c.restore();
  }
}
