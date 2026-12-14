import type { Player } from '../players/Player';
import { sfx } from '../core/Audio';

/** 조작 방식별 글자 */
type Mode = 'mouse' | 'keys' | 'pad' | 'touch';
const KEY = 'ef-tutorial-done';

interface Step {
  id: string;
  text: Record<Mode, string>;
  /** 이 단계를 해냈나 */
  done: (c: Ctx) => boolean;
  /** 이 조건일 때만 보여 준다 (아니면 기다림) */
  when?: (c: Ctx) => boolean;
  /** 이 시간(초)이 지나면 저절로 넘어간다 */
  timeout?: number;
}

export interface Ctx {
  p: Player;
  moved: number;
  reactions: number;
  inCombat: boolean;
}

const same = (t: string): Record<Mode, string> => ({ mouse: t, keys: t, pad: t, touch: t });

const STEPS: Step[] = [
  { id: 'move', text: { mouse: '<b>WASD</b>로 움직여 보세요', keys: '<b>방향키</b>로 움직여 보세요', pad: '<b>왼쪽 스틱</b>으로 움직여 보세요', touch: '화면 <b>왼쪽</b>을 끌어서 움직여 보세요' },
    done: (c) => c.moved > 3 },
  { id: 'fire', text: { mouse: '<b>마우스로 조준</b>하고 <b>클릭</b>해서 공격', keys: '<b>넘패드 1</b>로 공격', pad: '<b>오른쪽 스틱</b>으로 조준, <b>RT</b>로 공격', touch: '오른쪽 <b>큰 버튼</b>으로 공격 (끌면 조준)' },
    done: (c) => c.p.slots[0].cd > 0 || c.p.swing > 0.5 },
  { id: 'skill', text: { mouse: '<b>Q</b> · <b>E</b>로 스킬을 써 보세요', keys: '<b>넘패드 2 · 3</b>으로 스킬', pad: '<b>LB · RB</b>로 스킬', touch: '오른쪽 <b>작은 버튼</b>으로 스킬' },
    done: (c) => c.p.slots.slice(1).some((s) => s.cd > 0) },
  { id: 'dodge', text: { mouse: '<b>Space</b>로 회피 — 잠깐 무적이에요', keys: '<b>넘패드 0</b>으로 회피 — 잠깐 무적', pad: '<b>A</b>로 회피 — 잠깐 무적', touch: '<b>↯</b> 버튼으로 회피 — 잠깐 무적' },
    done: (c) => c.p.dodgeT > 0 },
  { id: 'react', text: same('적에게 <b>두 원소</b>를 겹쳐 맞히면 <b>원소 반응</b>! (불+얼음 = 증기 폭발)<br><small>얼린 적을 불로 치면 산산조각</small>'),
    when: (c) => c.inCombat, done: (c) => c.reactions > 0, timeout: 45 },
  { id: 'end', text: { mouse: '좋아요! <b>ESC</b>로 메뉴 · <b>M</b>으로 지도', keys: '좋아요! <b>ESC</b>로 메뉴 · <b>M</b>으로 지도', pad: '좋아요! <b>Start</b>로 메뉴 · <b>Back</b>으로 지도', touch: '좋아요! 위쪽 <b>⏸ 메뉴</b>에서 설정을 바꿀 수 있어요' },
    done: () => false, timeout: 4 },
];

/** 처음 하는 사람용 안내: 해 보면 다음 단계로 넘어간다. 한 번 끝내면 다시 안 나온다 */
export class Tutorial {
  el = document.createElement('div');
  private i = 0;
  private t = 0;
  private shown = -1;
  active: boolean;

  constructor(parent: HTMLElement) {
    this.el.className = 'tutorial';
    this.el.style.display = 'none';
    parent.appendChild(this.el);
    this.active = !Tutorial.isDone();
  }

  static isDone() { try { return localStorage.getItem(KEY) === '1'; } catch { return true; } }
  static reset() { try { localStorage.removeItem(KEY); } catch { /* 없음 */ } }

  private finish() {
    this.active = false;
    this.el.style.display = 'none';
    try { localStorage.setItem(KEY, '1'); } catch { /* 저장 못 해도 이번 판은 끝 */ }
  }

  /** 새 판: 아직 안 끝냈으면 처음부터 */
  restart() { this.active = !Tutorial.isDone(); this.i = 0; this.t = 0; this.shown = -1; }

  update(dt: number, c: Ctx | null, mode: Mode, visible: boolean) {
    if (!this.active || !c || !visible) { this.el.style.display = 'none'; return; }
    const s = STEPS[this.i];
    if (s.when && !s.when(c)) { this.el.style.display = 'none'; return; }
    this.t += dt;
    if (this.shown !== this.i) {
      this.shown = this.i;
      this.el.innerHTML = `<div class="tut-step">${this.i + 1} / ${STEPS.length}</div><div class="tut-text">${s.text[mode]}</div><button class="tut-skip">안내 건너뛰기</button>`;
      this.el.querySelector('button')!.addEventListener('click', (e) => { e.stopPropagation(); this.finish(); });
      this.el.classList.remove('ok');
    }
    this.el.style.display = '';
    if (s.done(c) || (s.timeout && this.t > s.timeout)) {
      if (s.id !== 'end') sfx('pick', 0.6);
      this.el.classList.add('ok');
      this.i++;
      this.t = 0;
      if (this.i >= STEPS.length) this.finish();
    }
  }
}
