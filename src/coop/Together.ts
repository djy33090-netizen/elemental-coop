import { CONFIG } from '../config';
import { sfx } from '../core/Audio';
import type { World } from '../core/World';

/**
 * 🙌 하이파이브: 둘이 가까이 서서 같이(window초 안에) 상호작용 버튼을 누르면
 * 잠깐 힘이 세지고(피해 ↑) 관계 점수가 오른다. 혼자 하기(AI 동료)는 AI가 언제나 받아 준다.
 */
export class Together {
  /** AI 동료가 있으면 한 사람만 눌러도 된다 */
  auto = false;
  /** 관계 '호흡' 보상: 힘이 오래 간다 */
  buffMul = 1;
  private cd = 0;
  private t = 0;
  private press = [-9, -9];
  private prev = [false, false];
  private sparkT = 0;
  /** 하이파이브가 일어나면 (업적·관계) */
  onHighFive: () => void = () => {};

  reset() { this.cd = 0; this.press = [-9, -9]; this.prev = [false, false]; }

  update(dt: number, w: World) {
    const T = CONFIG.together;
    this.t += dt;
    this.cd -= dt;
    const [a, b] = w.players;
    this.sparkT -= dt;
    for (const p of w.players) {
      if (p.hfT <= 0) continue;
      p.hfT = Math.max(0, p.hfT - dt);
      if (this.sparkT <= 0) w.particles.burst(p.x, p.y + 0.9, p.z, 0xffd860, 2, 1.5, 0.08, 0.4, 2);
    }
    if (this.sparkT <= 0) this.sparkT = 0.25;
    if (!a || !b) return;
    let pressed = false;
    w.players.forEach((p, i) => {
      const on = !!p.cmd?.interact;
      if (on && !this.prev[i]) { this.press[i] = this.t; pressed = true; }
      this.prev[i] = on;
    });
    if (!pressed || this.cd > 0) return;
    if (!a.alive() || !b.alive() || a.downed || b.downed || a.dist(b) > T.hfRange) return;
    const together = this.auto || Math.abs(this.press[0] - this.press[1]) <= T.hfWindow;
    if (!together) return;
    this.cd = T.hfCd;
    this.press = [-9, -9];
    for (const p of w.players) p.hfT = T.hfBuff * this.buffMul;
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, my = Math.max(a.y, b.y) + 1.3;
    w.particles.burst(mx, my, mz, 0xffe070, 24, 4, 0.12, 0.6, 2);
    w.particles.burst(mx, my, mz, 0xffffff, 10, 3, 0.08, 0.4, 2);
    w.ui.floatText('🙌 하이파이브!', mx, my + 0.4, mz, 'hint');
    sfx('combo', 0.8);
    w.onBond('highFive');
    this.onHighFive();
  }
}
