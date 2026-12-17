import { CONFIG } from '../config';
import { sfx } from '../core/Audio';

/**
 * 🌠 야영 미니게임: 별똥별 잡기. time초 동안 떨어지는 별을 눌러 잡는다.
 * goal개 이상 잡으면 다음 지역 동안 작은 힘 (Game이 적용). 글자 대신 별 아이콘과 숫자만.
 */
export class StarCatch {
  readonly el: HTMLDivElement;
  private cv: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private stars: { x: number; y: number; vy: number; r: number; hit: number }[] = [];
  private t = 0;
  private spawnT = 0;
  private score = 0;
  private raf = 0;
  private last = 0;
  private done = false;

  constructor(parent: HTMLElement, private onEnd: (score: number, ok: boolean) => void) {
    this.el = document.createElement('div');
    this.el.className = 'starcatch';
    this.cv = document.createElement('canvas');
    this.el.append(this.cv);
    parent.append(this.el);
    this.g = this.cv.getContext('2d')!;
    const fit = () => { this.cv.width = this.el.clientWidth; this.cv.height = this.el.clientHeight; };
    fit();
    this.cv.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      const b = this.cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
      for (const s of this.stars) if (!s.hit && Math.hypot(s.x - x, s.y - y) < s.r * 2.2) { s.hit = 0.01; this.score++; sfx('starCatch', 0.6); break; }
    });
    this.last = performance.now();
    const loop = (now: number) => { const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now; this.step(dt); if (!this.done) this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
    sfx('magic', 0.4);
  }

  private step(dt: number) {
    const C = CONFIG.camp.stars, W = this.cv.width, H = this.cv.height, g = this.g;
    this.t += dt;
    this.spawnT -= dt;
    if (this.spawnT <= 0 && this.t < C.time) { this.spawnT = C.every; this.stars.push({ x: W * (0.1 + Math.random() * 0.8), y: -20, vy: H * (C.speed[0] + Math.random() * (C.speed[1] - C.speed[0])), r: 12, hit: 0 }); }
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,14,40,0.82)'; g.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      if (s.hit) { s.hit += dt; s.r += dt * 60; }
      else { s.y += s.vy * dt; s.x += s.vy * 0.25 * dt; }
      const a = s.hit ? Math.max(0, 1 - s.hit * 3) : 1;
      if (a <= 0) continue;
      g.globalAlpha = a;
      g.strokeStyle = '#fff6b0'; g.lineWidth = 2;
      if (!s.hit) { g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vy * 0.06, s.y - s.vy * 0.24); g.stroke(); }
      g.fillStyle = s.hit ? '#ffffff' : '#ffe060';
      g.beginPath();
      for (let k = 0; k < 10; k++) { const ang = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? s.r * 0.45 : s.r; g.lineTo(s.x + Math.cos(ang) * rr, s.y + Math.sin(ang) * rr); }
      g.fill();
    }
    g.globalAlpha = 1;
    this.stars = this.stars.filter((s) => s.y < H + 30 && (!s.hit || s.hit < 0.4));
    // 위쪽: ⭐ 잡은 수 / 목표 · 남은 시간 막대
    g.font = 'bold 22px sans-serif'; g.fillStyle = this.score >= C.goal ? '#9effa0' : '#ffffff'; g.textAlign = 'center';
    g.fillText(`⭐ ${this.score} / ${C.goal}`, W / 2, 34);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(W * 0.2, 46, W * 0.6, 6);
    g.fillStyle = '#ffe060'; g.fillRect(W * 0.2, 46, W * 0.6 * Math.max(0, 1 - this.t / C.time), 6);
    if (this.t >= C.time + 0.6) this.finish();
  }

  private finish() {
    if (this.done) return;
    this.done = true;
    cancelAnimationFrame(this.raf);
    const ok = this.score >= CONFIG.camp.stars.goal;
    sfx(ok ? 'solve' : 'fall', 0.6);
    this.el.remove();
    this.onEnd(this.score, ok);
  }

  close() { if (!this.done) { this.done = true; cancelAnimationFrame(this.raf); this.el.remove(); } }
}
