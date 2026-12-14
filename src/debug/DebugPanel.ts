import GUI from 'lil-gui';
import { CONFIG } from '../config';

/**
 * 개발 모드 전용 조절 패널 (` 키로 열고 닫기). config 수치를 바로 바꾼다.
 * 지금은 냉기·빙결 수치만. 나머지 디버그 도구는 이 패널에 이어서 붙인다.
 */
export class DebugPanel {
  private gui: GUI;
  constructor() {
    this.gui = new GUI({ title: '개발 패널 ( ` )' });
    const chill = this.gui.addFolder('냉기 · 빙결');
    chill.add(CONFIG.ice.stream, 'chillPerSec', 10, 200, 5).name('냉기 줄기 초당 냉기');
    chill.add(CONFIG.chill, 'decay', 0, 100, 5).name('초당 냉기 감소');
    chill.add(CONFIG.chill, 'freezeTime', 0.5, 6, 0.1).name('빙결 시간(초)');
    chill.add(CONFIG.chill, 'eliteFreezeTime', 0.2, 4, 0.1).name('엘리트 빙결(초)');
    chill.add(CONFIG.chill, 'immuneTime', 0, 10, 0.5).name('빙결 면역(초)');
    chill.add(CONFIG.chill, 'bossWeakTime', 1, 10, 0.5).name('보스 약점(초)');
    const stream = this.gui.addFolder('냉기 줄기 자원');
    stream.add(CONFIG.ice.stream, 'drain', 5, 80, 1).name('초당 소모');
    stream.add(CONFIG.ice.stream, 'regen', 5, 120, 1).name('초당 회복');
    stream.add(CONFIG.ice.stream, 'overheat', 0, 5, 0.1).name('과열(초)');
    this.gui.hide();
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Backquote') return;
      e.preventDefault();
      if (this.gui._hidden) this.gui.show(); else this.gui.hide();
    });
  }
}
