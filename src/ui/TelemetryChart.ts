import { CONFIG } from '../config';
import { byRegion, KIND_NAME, type Seg } from '../progression/Telemetry';

/**
 * 📊 결과 화면 구석의 작은 막대 그래프: 지역마다 일반 전투 평균 시간(막대) + 최저 프레임(점).
 * 초록 띠 = 목표 전투 시간(20~40초). 막대가 띠 안이면 초록, 벗어나면 주황. 점이 빨가면 50fps 아래.
 * 개발 모드에서는 전투마다 자세한 표를 더 보여 준다.
 */
export function telemetryChart(segs: Seg[], dev: boolean): HTMLElement | null {
  const g = byRegion(segs);
  if (!g.length) return null;
  const G = CONFIG.telemetry.goal;
  const wrap = document.createElement('div');
  wrap.className = 'telemetry';
  const W = 200, H = 70, cv = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr; cv.style.width = `${W}px`; cv.style.height = `${H}px`;
  const c = cv.getContext('2d');
  if (c) {
    c.scale(dpr, dpr);
    const maxT = 60, top = 6, bot = H - 12, y = (t: number) => bot - (Math.min(maxT, t) / maxT) * (bot - top);
    c.fillStyle = 'rgba(120,255,140,0.15)';
    c.fillRect(0, y(G.normal[1]), W, y(G.normal[0]) - y(G.normal[1]));
    const bw = Math.min(22, (W - 8) / g.length - 4);
    g.forEach((r, i) => {
      const x = 6 + i * (bw + 4);
      const ok = r.avg >= G.normal[0] && r.avg <= G.normal[1];
      c.fillStyle = r.n ? (ok ? '#6fe08a' : '#ffa850') : 'rgba(255,255,255,0.2)';
      c.fillRect(x, y(r.avg), bw, bot - y(r.avg));
      // 최저 프레임 (0~60fps를 같은 높이에)
      const fy = bot - (Math.min(60, r.minFps) / 60) * (bot - top);
      c.fillStyle = r.minFps < G.fps ? '#ff5a5a' : '#ffffff';
      c.beginPath(); c.arc(x + bw / 2, fy, 2.6, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.7)'; c.font = '9px sans-serif'; c.textAlign = 'center';
      c.fillText(String(r.floor), x + bw / 2, H - 2);
    });
  }
  wrap.appendChild(cv);
  if (dev) {
    const t = document.createElement('pre');
    t.textContent = segs.map((s) => `${s[1]}층 ${KIND_NAME[s[0]]} ${s[2]}초 피해${s[3]} 반응${s[4]} 퍼펙트${s[5]} 떨어짐${s[6]}초 ${s[7]}fps(최저${s[8]})`).join('\n');
    wrap.appendChild(t);
  }
  return wrap;
}
