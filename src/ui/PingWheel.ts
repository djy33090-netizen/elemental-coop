/**
 * 📍 핑 휠: 글자 없이 기호 4개 (여기로! / 이 적 먼저! / 도와줘! / 궁극기 준비됨)
 * 버튼을 꾹 누르고 끌어서 고르고 떼면 보낸다. 톡 누르면 '여기로'. PC는 숫자 3·4·5·6.
 */
export const PING_ICONS = ['📍', '🎯', '🆘', '💥'];
const DIRS: [number, number][] = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 위·오른쪽·아래·왼쪽

export class PingWheel {
  readonly el: HTMLDivElement;
  private wheel: HTMLDivElement;
  private items: HTMLDivElement[] = [];
  private sel = 0;
  private sx = 0;
  private sy = 0;
  private pid = -1;

  constructor(parent: HTMLElement, private onPick: (k: number) => void) {
    this.el = document.createElement('div');
    this.el.className = 'pingbtn';
    this.el.textContent = '📍';
    this.wheel = document.createElement('div');
    this.wheel.className = 'pingwheel';
    PING_ICONS.forEach((ic, i) => {
      const d = document.createElement('div');
      d.className = 'pw-item';
      d.textContent = ic;
      d.style.transform = `translate(${DIRS[i][0] * 54}px, ${DIRS[i][1] * 54}px)`;
      this.wheel.append(d);
      this.items.push(d);
    });
    this.el.append(this.wheel);
    parent.append(this.el);
    this.el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      this.pid = e.pointerId; this.sx = e.clientX; this.sy = e.clientY; this.pick(0);
      try { this.el.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
      this.el.classList.add('open');
    });
    this.el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pid) return;
      const dx = e.clientX - this.sx, dy = e.clientY - this.sy;
      if (Math.hypot(dx, dy) < 18) return;
      this.pick(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.pid) return;
      this.pid = -1;
      this.el.classList.remove('open');
      this.onPick(this.sel);
    };
    this.el.addEventListener('pointerup', end);
    this.el.addEventListener('pointercancel', (e) => { if (e.pointerId === this.pid) { this.pid = -1; this.el.classList.remove('open'); } });
  }

  private pick(k: number) {
    this.sel = k;
    this.items.forEach((d, i) => d.classList.toggle('on', i === k));
  }

  show(on: boolean) { this.el.style.display = on ? '' : 'none'; }
}
