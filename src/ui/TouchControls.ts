import { ARTIFACTS, artCd } from '../content/artifacts';
import { emptyCommand, type InputSource, type PlayerCommand } from '../core/Input';
import { CHARACTERS } from '../content/characters';
import type { Player } from '../players/Player';
import { CONFIG } from '../config';

type BtnId = 'fire' | 'skill1' | 'skill2' | 'ult' | 'dodge' | 'swap' | 'follow' | 'art1' | 'art2';

export function isTouchDevice() {
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/** 손가락으로 끄는 가상 스틱 */
class Stick {
  id: number | null = null;
  x = 0; y = 0;
  held = false;
  private ox = 0; private oy = 0;
  constructor(zone: HTMLElement, private base: HTMLElement, private knob: HTMLElement, floating: boolean, private R = 55) {
    const reset = (e: PointerEvent) => {
      if (e.pointerId !== this.id) return;
      this.id = null; this.x = this.y = 0; this.held = false;
      this.base.classList.remove('on');
      this.knob.style.transform = '';
    };
    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.id !== null) return;
      this.id = e.pointerId;
      this.held = true;
      const r = zone.getBoundingClientRect();
      if (floating) {
        this.ox = e.clientX; this.oy = e.clientY;
        this.base.style.left = `${e.clientX - r.left}px`;
        this.base.style.top = `${e.clientY - r.top}px`;
      } else {
        const b = this.base.getBoundingClientRect();
        this.ox = b.left + b.width / 2; this.oy = b.top + b.height / 2;
        this.drag(e.clientX, e.clientY);
      }
      try { zone.setPointerCapture(e.pointerId); } catch { /* 캡처 실패해도 동작 */ }
      this.base.classList.add('on');
      navigator.vibrate?.(6);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) this.drag(e.clientX, e.clientY); });
    zone.addEventListener('pointerup', reset);
    zone.addEventListener('pointercancel', reset);
  }
  private drag(cx: number, cy: number) {
    let dx = cx - this.ox, dy = cy - this.oy;
    const len = Math.hypot(dx, dy);
    if (len > this.R) { dx = (dx / len) * this.R; dy = (dy / len) * this.R; }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    const k = Math.hypot(dx, dy) / this.R;
    this.x = k < 0.2 ? 0 : dx / this.R;
    this.y = k < 0.2 ? 0 : -dy / this.R;
  }
  release() { this.id = null; this.x = this.y = 0; this.held = false; this.base.classList.remove('on'); this.knob.style.transform = ''; }
}

const div = (cls: string, parent?: HTMLElement) => { const e = document.createElement('div'); e.className = cls; parent?.appendChild(e); return e; };

/**
 * 화면 터치 조작. InputSource를 구현하므로 게임 로직 입장에서는 키보드/패드와 똑같다.
 * solo: 왼쪽 이동 스틱 + 오른쪽 조준 스틱(끄는 동안 발사) / p1·p2: 화면 반쪽씩, 발사는 자동 조준
 */
export class TouchPad implements InputSource {
  readonly label = 'Touch';
  readonly el: HTMLElement;
  private move: Stick;
  private aim: Stick | null = null;
  private held = new Set<BtnId>();
  private pressed = new Set<BtnId>();
  private btns = new Map<BtnId, { el: HTMLElement; icon: HTMLElement; cd: HTMLElement; fill?: HTMLElement }>();

  constructor(parent: HTMLElement, readonly layout: 'solo' | 'p1' | 'p2') {
    this.el = div(`tpad ${layout}`, parent);
    const zone = div('tzone', this.el);
    const base = div('tbase', zone), knob = div('tknob', base);
    this.move = new Stick(zone, base, knob, true);
    if (layout === 'solo') {
      const az = div('taim', this.el);
      const ab = div('tbase fixed', az), ak = div('tknob', ab);
      ab.classList.add('show');
      div('tlabel', ab).textContent = '조준';
      this.aim = new Stick(az, ab, ak, false, 50);
    }
    const ids: BtnId[] = layout === 'solo' ? ['skill1', 'skill2', 'ult', 'dodge', 'swap', 'follow', 'art1', 'art2'] : ['fire', 'skill1', 'skill2', 'ult', 'dodge', 'art1', 'art2'];
    for (const id of ids) {
      const b = div(`tbtn ${id}`, this.el);
      const fill = id === 'ult' ? div('tfill', b) : undefined;
      const cd = div('tcd', b);
      const icon = div('ticon', b);
      this.bindButton(b, id);
      this.btns.set(id, { el: b, icon, cd, fill });
    }
    this.btns.get('dodge')!.icon.textContent = '↯';
    this.btns.get('swap')?.icon.replaceChildren('⇄');
  }

  private bindButton(b: HTMLElement, id: BtnId) {
    const up = () => { this.held.delete(id); b.classList.remove('down'); };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.held.add(id); this.pressed.add(id);
      try { b.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
      b.classList.add('down');
      navigator.vibrate?.(8);
    });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
  }

  read(): PlayerCommand {
    const c = emptyCommand();
    c.moveX = this.move.x; c.moveY = this.move.y;
    if (this.aim) { c.aimX = this.aim.x; c.aimY = this.aim.y; }
    c.fire = (this.aim?.held ?? false) || this.held.has('fire');
    c.interact = c.fire; // 발사를 누르고 있으면 부활
    c.skill1 = this.pressed.has('skill1');
    c.skill2 = this.pressed.has('skill2');
    c.ult = this.pressed.has('ult');
    c.dodge = this.pressed.has('dodge');
    c.swap = this.pressed.has('swap');
    c.follow = this.pressed.has('follow');
    c.art1 = this.pressed.has('art1');
    c.art2 = this.pressed.has('art2');
    c.confirm = this.pressed.has('fire');
    this.pressed.clear();
    return c;
  }

  /** 버튼 아이콘/쿨타임/색을 조작 중인 캐릭터에 맞춘다 */
  sync(p: Player | null, follow?: boolean) {
    if (!p) return;
    for (const c of CHARACTERS) this.el.classList.toggle(c.id, p.kind === c.id);
    const map: [BtnId, number][] = [['fire', 0], ['skill1', 1], ['skill2', 2]];
    for (const [id, i] of map) {
      const b = this.btns.get(id);
      if (!b) continue;
      const s = p.slots[i];
      if (b.icon.textContent !== s.def.icon) b.icon.textContent = s.def.icon;
      const tot = p.cooldownOf(i);
      b.cd.style.height = `${tot > 0 && i > 0 ? (s.cd / tot) * 100 : 0}%`;
      b.el.classList.toggle('locked', p.locked(i));
    }
    const u = this.btns.get('ult')!;
    if (u.icon.textContent !== p.ultDef.icon) u.icon.textContent = p.ultDef.icon;
    u.fill!.style.height = `${(p.ult / CONFIG.ult.max) * 100}%`;
    u.el.classList.toggle('ready', p.ultReady());
    u.el.classList.toggle('locked', !p.has('ult'));
    this.btns.get('dodge')!.cd.style.height = `${(p.dodgeCd / CONFIG.dodge.cooldown) * 100}%`;
    // 🎒 아티팩트 버튼: 아이콘 + 쿨타임 (빈 칸은 숨김)
    (['art1', 'art2'] as const).forEach((bid, j) => {
      const b = this.btns.get(bid)!, a = p.arts[j];
      const d = a?.id ? ARTIFACTS[a.id] : null;
      b.el.style.display = d ? '' : 'none';
      if (!d) return;
      if (b.icon.textContent !== d.icon) b.icon.textContent = d.icon;
      b.cd.style.height = `${Math.min(1, a.cd / artCd(d.id)) * 100}%`;
    });
    const f = this.btns.get('follow');
    if (f) { const t = follow ? '함께' : '대기'; if (f.icon.textContent !== t) f.icon.textContent = t; f.el.classList.toggle('on', !!follow); }
  }

  show(v: boolean) {
    this.el.style.display = v ? '' : 'none';
    if (!v) { this.held.clear(); this.move.release(); this.aim?.release(); }
  }
  destroy() { this.el.remove(); }
}
