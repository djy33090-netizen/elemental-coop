import { charDef } from '../content/characters';
import type { Emotion } from '../content/story/types';
import type { PlayLine, ScenePlay } from '../story/Director';
import { portraits } from './Portraits';
import { sfx } from '../core/Audio';

const BADGE: Record<Emotion, string> = { normal: '', happy: '✨', angry: '💢', sad: '💧', surprised: '❗', smug: '😏', tired: '💤' };
/** 글자가 나오는 속도 (초당 글자) — 화면 연출 값 */
const CPS = 45;

/**
 * 대화 장면: 아래쪽 말풍선 + 복셀 초상화. 탭/Space로 다음, 건너뛰기 버튼으로 끝.
 * 다른 조합이면 해설 한 줄(요약)만 보여 준다.
 */
export class Cutscene {
  readonly el = document.createElement('div');
  private lines: PlayLine[];
  private i = -1;
  private shown = 0;
  private box: HTMLElement;
  done = false;
  onEnd: () => void = () => {};

  /** control=false: 온라인 친구 화면 (방장이 넘긴다) */
  constructor(parent: HTMLElement, readonly play: ScenePlay, private control: boolean, touch: boolean) {
    this.lines = play.lines;
    const summary = false;
    this.el.className = `cutscene${summary ? ' summary' : ''}`;
    this.el.innerHTML = `
      <div class="cs-box">
        <div class="cs-por"></div>
        <div class="cs-body"><div class="cs-name"></div><div class="cs-text"></div></div>
      </div>
      <div class="cs-hint">${control ? `${touch ? '화면을 눌러' : 'Space · 클릭으로'} 다음${summary ? '' : ' · '}` : '방장이 넘기는 중'}${control && !summary ? `<button class="cs-skip${play.seen ? '' : ' later'}">건너뛰기 ▶▶</button>` : ''}</div>`;
    this.box = this.el.querySelector('.cs-box')!;
    parent.appendChild(this.el);
    if (control) {
      this.el.addEventListener('click', (e) => {
        if ((e.target as HTMLElement).classList.contains('cs-skip')) { e.stopPropagation(); this.skip(); return; }
        this.next();
      });
    }
    this.music = play.music ?? '';
    this.next();
  }

  /** 다음 줄 (글자가 아직 나오는 중이면 한 번에 다 보여 준다) */
  next() {
    if (this.done) return;
    const cur = this.lines[this.i];
    if (cur && this.shown < cur.text.length) { this.shown = cur.text.length; this.paint(); return; }
    this.i++;
    if (this.i >= this.lines.length) { this.end(); return; }
    // 처음 보는 장면: 건너뛰기는 몇 줄 뒤에 보인다
    if (this.i >= 3) this.el.querySelector('.cs-skip')?.classList.remove('later');
    if (this.lines[this.i].music) this.music = this.lines[this.i].music!;
    this.shown = 0;
    this.setSpeaker(this.lines[this.i]);
    sfx('ui', 0.4);
  }

  /** 온라인 친구 화면: 방장이 보고 있는 줄로 */
  goto(i: number) {
    if (this.done || i === this.i) return;
    this.i = i - 1;
    this.shown = Infinity;
    this.next();
  }
  get index() { return this.i; }
  /** 지금 나와야 할 곡 (줄마다 바뀔 수 있다) */
  music = '';

  skip() { this.end(); }

  private end() {
    if (this.done) return;
    this.done = true;
    this.el.classList.add('out');
    setTimeout(() => this.el.remove(), 250);
    this.onEnd();
  }

  update(dt: number) {
    const cur = this.lines[this.i];
    if (!cur || this.shown >= cur.text.length) return;
    this.shown = Math.min(cur.text.length, this.shown + dt * CPS);
    this.paint();
  }

  private setSpeaker(l: PlayLine) {
    const por = this.el.querySelector('.cs-por') as HTMLElement;
    const name = this.el.querySelector('.cs-name') as HTMLElement;
    const badge = l.emotion ? BADGE[l.emotion] : '';
    this.box.className = `cs-box sp-${l.speaker} em-${l.emotion ?? 'normal'}`;
    if (l.speaker === 'narrator') { por.innerHTML = ''; name.textContent = ''; }
    else if (l.speaker === 'principal' || l.speaker === 'demon' || l.speaker === 'resident') {
      const who = l.speaker === 'principal' ? { n: '노을 교장', i: '🦉' } : l.speaker === 'demon' ? { n: '녹타르', i: '👁️' } : { n: l.name ?? '주민', i: l.icon ?? '🐾' };
      por.innerHTML = `<div class="cs-icon np ${l.speaker}">${who.i}</div>`;
      name.innerHTML = `${who.n}${badge ? ` <span class="cs-badge">${badge}</span>` : ''}`;
    } else {
      const d = charDef(l.speaker);
      const img = portraits().get(l.speaker);
      por.innerHTML = img ? `<img src="${img}" alt="">` : `<div class="cs-icon">${d.icon}</div>`;
      name.innerHTML = `${d.name}${l.ally ? ' <span class="cs-ally">동료</span>' : ''}${badge ? ` <span class="cs-badge">${badge}</span>` : ''}`;
    }
    this.paint();
  }

  private paint() {
    const cur = this.lines[this.i];
    if (!cur) return;
    (this.el.querySelector('.cs-text') as HTMLElement).textContent = cur.text.slice(0, Math.floor(this.shown));
  }
}
