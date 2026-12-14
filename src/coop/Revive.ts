import { CONFIG } from '../config';
import type { World } from '../core/World';

/** 쓰러짐/부활: 동료가 옆에서 상호작용 버튼을 누르고 있으면 부활 */
export class Revive {
  progress = [0, 0];
  gameOverT = 0;

  update(dt: number, w: World): boolean {
    const [a, b] = w.players;
    for (let i = 0; i < w.players.length; i++) {
      const p = w.players[i];
      const helper = w.players[1 - i];
      if (!p.downed || !helper) { this.progress[i] = 0; w.ui.reviveMarker(i, null, 0, false); continue; }
      const near = helper.alive() && helper.dist(p) < CONFIG.coop.reviveRange;
      if (near && helper.cmd?.interact) {
        this.progress[i] += (dt / CONFIG.coop.reviveTime) * w.coop.reviveSpeed;
        if (Math.random() < 0.5) w.particles.burst(p.x, p.y + 0.4, p.z, 0x7dff9a, 1, 1, 0.08, 0.4, 2);
        if (this.progress[i] >= 1) {
          this.progress[i] = 0;
          p.revive(w, CONFIG.coop.reviveHpRatio);
          w.stats.revives[helper.index]++;
          w.onBark('revived', p, true);
          w.onBond('revive');
        }
      } else this.progress[i] = Math.max(0, this.progress[i] - dt * 0.5);
      w.ui.reviveMarker(i, p, this.progress[i], near);
    }
    if (a && b && a.downed && b.downed) {
      this.gameOverT += dt;
      return this.gameOverT > 1.2;
    }
    this.gameOverT = 0;
    return false;
  }
}
