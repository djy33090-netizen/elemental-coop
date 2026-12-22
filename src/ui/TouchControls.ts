import { ARTIFACTS, artCd } from '../content/artifacts';
import { LEVEL_KIND } from '../content/paths';
import { emptyCommand, type InputSource, type PlayerCommand } from '../core/Input';
import { CHARACTERS } from '../content/characters';
import type { Player } from '../players/Player';
import { CONFIG } from '../config';
import { audio } from '../core/Audio';

/** 🤝 합체 중 버튼 모양 */
export interface MergeView { role: 'body' | 'rider'; auto: boolean; skillCd: number; blockCd: number; ultUsed: boolean }
type BtnId = 'fire' | 'skill1' | 'skill2' | 'skill3' | 'ult' | 'dodge' | 'swap' | 'follow' | 'art1' | 'art2' | 'fuse' | 'merge';

export function isTouchDevice() {
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/** 손가락으로 끄는 가상 스틱 */
class Stick {
  id: number | null = null;
  x = 0; y = 0;
  held = false;
  private ox = 0; private oy = 0;
  constructor(zone: HTMLElement, private base: HTMLElement, private knob: HTMLElement, floating: boolean, private R = CONFIG.feel.stick.R) {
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
    const dead = CONFIG.feel.stick.dead;
    this.x = k < dead ? 0 : dx / this.R;
    this.y = k < dead ? 0 : -dy / this.R;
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
  private btns = new Map<BtnId, { el: HTMLElement; icon: HTMLElement; cd: HTMLElement; fill?: HTMLElement; ring?: HTMLElement; num: HTMLElement }>();
  /** 🎯 스킬 버튼을 누른 채 끈 방향·거리 (-1..1, y는 화면 위쪽이 +) */
  private skillAim = { x: 0, y: 0, id: null as BtnId | null, ox: 0, oy: 0 };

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
    const ids: BtnId[] = layout === 'solo' ? ['skill1', 'skill2', 'skill3', 'ult', 'dodge', 'swap', 'follow', 'art1', 'art2', 'fuse', 'merge'] : ['fire', 'skill1', 'skill2', 'skill3', 'ult', 'dodge', 'art1', 'art2', 'fuse', 'merge'];
    for (const id of ids) {
      const b = div(`tbtn ${id}`, this.el);
      const fill = id === 'ult' ? div('tfill', b) : undefined;
      // 궁극기: 버튼 둘레를 시계 방향으로 채우는 고리 + 몇 % 찼는지
      const ring = id === 'ult' ? div('tring', b) : undefined;
      const cd = div('tcd', b);
      const icon = div('ticon', b);
      const num = div('tnum', b);
      this.bindButton(b, id);
      this.btns.set(id, { el: b, icon, cd, fill, ring, num });
    }
    this.btns.get('dodge')!.icon.textContent = '↯';
    this.btns.get('fuse')!.icon.textContent = '같이궁';
    this.btns.get('fuse')!.el.style.display = 'none';
    this.btns.get('merge')!.icon.textContent = '합체';
    this.btns.get('merge')!.el.style.display = 'none';
    this.btns.get('swap')?.icon.replaceChildren('⇄');
  }

  private bindButton(b: HTMLElement, id: BtnId) {
    const aimable = id === 'skill1' || id === 'skill2' || id === 'skill3' || id === 'ult';
    const sa = this.skillAim;
    const up = () => {
      this.held.delete(id); b.classList.remove('down', 'aiming');
      if (sa.id === id) { sa.id = null; sa.x = sa.y = 0; b.style.removeProperty('--ax'); b.style.removeProperty('--ay'); }
    };
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.held.add(id); this.pressed.add(id);
      try { b.setPointerCapture(e.pointerId); } catch { /* 무시 */ }
      b.classList.add('down');
      if (aimable) { const r = b.getBoundingClientRect(); sa.id = id; sa.ox = r.left + r.width / 2; sa.oy = r.top + r.height / 2; sa.x = sa.y = 0; }
      navigator.vibrate?.(8);
    });
    // 누른 채 끌면 그 방향·거리로 조준 (버튼 반지름의 aimDrag배를 끌면 최대 거리)
    if (aimable) b.addEventListener('pointermove', (e) => {
      if (sa.id !== id || !this.held.has(id)) return;
      const R = (b.getBoundingClientRect().width / 2) * CONFIG.aim.touchDrag;
      let dx = e.clientX - sa.ox, dy = e.clientY - sa.oy;
      const len = Math.hypot(dx, dy);
      if (len > R) { dx = (dx / len) * R; dy = (dy / len) * R; }
      sa.x = dx / R; sa.y = -dy / R;
      b.classList.toggle('aiming', Math.hypot(sa.x, sa.y) > CONFIG.aim.touchDead);
      b.style.setProperty('--ax', `${dx}px`); b.style.setProperty('--ay', `${dy}px`);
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
    c.skill3 = this.pressed.has('skill3');
    c.ult = this.pressed.has('ult');
    c.hold1 = this.held.has('skill1'); c.hold2 = this.held.has('skill2'); c.hold3 = this.held.has('skill3'); c.holdU = this.held.has('ult');
    // 스킬 버튼을 끌고 있으면 그게 조준 (조준 스틱보다 먼저)
    const sa = this.skillAim;
    if (sa.id && Math.hypot(sa.x, sa.y) > CONFIG.aim.touchDead) { c.aimX = sa.x; c.aimY = sa.y; }
    c.dodge = this.pressed.has('dodge');
    c.swap = this.pressed.has('swap');
    c.follow = this.pressed.has('follow');
    c.art1 = this.pressed.has('art1');
    c.art2 = this.pressed.has('art2');
    c.fuse = this.pressed.has('fuse');
    c.fuseHeld = this.held.has('fuse');
    c.merge = this.pressed.has('merge');
    c.mergeHeld = this.held.has('merge');
    c.confirm = this.pressed.has('fire');
    this.pressed.clear();
    return c;
  }

  /** 버튼 아이콘/쿨타임/색을 조작 중인 캐릭터에 맞춘다 */
  /** fuse: 합체 궁극기를 지금 쓸 수 있으면 '합체' 버튼을 보여 준다 */
  sync(p: Player | null, follow?: boolean, fuse = false, mv: MergeView | null = null) {
    if (!p) return;
    // 🌟 같이궁: 게이지가 차면 (합체 중엔 숨김) · 🤝 합체: 게이지가 차면, 합체 중 몸(1P)에겐 '풀기'
    const fb = this.btns.get('fuse'), mb = this.btns.get('merge');
    if (fb) { const d = fuse && !mv ? '' : 'none'; if (fb.el.style.display !== d) fb.el.style.display = d; }
    if (mb) {
      const d = (fuse && !mv) || mv?.role === 'body' ? '' : 'none';
      if (mb.el.style.display !== d) mb.el.style.display = d;
      const t = mv?.role === 'body' ? '꾹 풀기' : '합체';
      if (mb.icon.textContent !== t) mb.icon.textContent = t;
    }
    for (const c of CHARACTERS) this.el.classList.toggle(c.id, p.kind === c.id);
    this.el.classList.toggle('merge-body', mv?.role === 'body');
    this.el.classList.toggle('merge-rider', mv?.role === 'rider');
    this.el.classList.toggle('merge-auto', !!mv?.auto);
    if (mv) { this.syncMerge(mv); return; }
    const map: [BtnId, number][] = [['fire', 0], ['skill1', 1], ['skill2', 2], ['skill3', 3]];
    for (const [id, i] of map) {
      const b = this.btns.get(id);
      if (!b) continue;
      const s = p.slots[i];
      if (b.icon.textContent !== s.def.icon) b.icon.textContent = s.def.icon;
      const tot = p.cooldownOf(i), lk = p.locked(i);
      b.el.classList.toggle('locked', lk);
      // 🔒 아직 안 배운 스킬: 몇 레벨에 배우는지 버튼 위에 (궁극기와 같은 모양)
      if (lk) { const t = `🔒Lv${p.lockLv(i)}`; if (b.num.textContent !== t) b.num.textContent = t; }
      else this.cdShow(id, b, tot > 0 && i > 0 ? s.cd / tot : 0, i > 0 ? s.cd : 0);
    }
    const u = this.btns.get('ult')!;
    if (u.icon.textContent !== p.ultDef.icon) u.icon.textContent = p.ultDef.icon;
    const uk = Math.max(0, Math.min(1, p.ult / CONFIG.ult.max));
    u.fill!.style.height = `${uk * 100}%`;
    u.ring!.style.setProperty('--u', uk.toFixed(3));
    // 잠겨 있으면 몇 레벨에 열리는지, 열렸으면 몇 % 찼는지
    const ut = !p.has('ult') ? `🔒Lv${LEVEL_KIND.indexOf('ult') + 1}` : p.ultReady() ? '' : `${Math.floor(uk * 100)}%`;
    if (u.num.textContent !== ut) u.num.textContent = ut;
    u.el.classList.toggle('ready', p.ultReady());
    u.el.classList.toggle('locked', !p.has('ult'));
    if (this.iconBack) { this.iconBack = ''; const d = this.btns.get('dodge')!; d.icon.textContent = '↯'; }
    // 🌟 '서두르는 별' 축복: 회피가 꺼진 판이면 버튼에 그렇게 보여 준다
    const dg = this.btns.get('dodge')!;
    dg.el.classList.toggle('locked', p.noDodge);
    if (p.noDodge) { if (dg.num.textContent !== '회피 없음') dg.num.textContent = '회피 없음'; }
    else this.cdShow('dodge', dg, p.dodgeCd / CONFIG.dodge.cooldown, p.dodgeCd);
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

  /** 🤝 합체 중: 몸은 평타·합체 스킬·구르기·풀기, 탄 사람은 막기·궁극기 두 개만 크게 */
  private iconBack = '';
  private syncMerge(mv: MergeView) {
    const C = CONFIG.merge;
    const set = (id: BtnId, t: string) => { const b = this.btns.get(id); if (b && b.icon.textContent !== t) b.icon.textContent = t; };
    const u = this.btns.get('ult')!;
    set('ult', '🌟');
    u.fill!.style.height = mv.ultUsed ? '0%' : '100%';
    u.ring!.style.setProperty('--u', mv.ultUsed ? '0' : '1');
    const ut = mv.ultUsed ? '사용함' : '';
    if (u.num.textContent !== ut) u.num.textContent = ut;
    u.el.classList.toggle('ready', !mv.ultUsed);
    u.el.classList.remove('locked');
    if (mv.role === 'body') {
      set('skill1', '✨');
      const b = this.btns.get('skill1')!;
      this.cdShow('skill1', b, mv.skillCd / C.skillCd, mv.skillCd);
      b.el.classList.remove('locked');
    } else {
      set('dodge', '🛡️');
      this.cdShow('dodge', this.btns.get('dodge')!, mv.blockCd / C.block.cd, mv.blockCd);
    }
    this.iconBack = mv.role;
  }

  /** ✋ 쿨다운은 버튼 자체에: 시계 방향으로 차오르고 남은 초를 보여 주며, 다 차면 0.2초 반짝 + 작은 딩 */
  private cdLeft = new Map<BtnId, number>();
  private cdShow(id: BtnId, b: { el: HTMLElement; cd: HTMLElement; num: HTMLElement }, k: number, sec = 0) {
    k = Math.max(0, Math.min(1, k));
    // ⏱ 남은 초를 크게 (1초 아래는 소수 한 자리) + 쿨타임 중에는 아이콘을 흐리게
    const t = k > 0 && sec > 0.05 ? (sec < 1 ? sec.toFixed(1) : String(Math.ceil(sec))) : '';
    if (b.num.textContent !== t) b.num.textContent = t;
    b.el.classList.toggle('cooling', t !== '');
    const prev = this.cdLeft.get(id) ?? 0;
    if (Math.abs(prev - k) > 0.004 || (k === 0 && prev !== 0)) {
      b.cd.classList.add('cc');
      b.cd.style.setProperty('--p', k.toFixed(3));
      this.cdLeft.set(id, k);
      if (k === 0 && prev > 0.02) {
        b.el.classList.remove('cdok'); void b.el.offsetWidth; b.el.classList.add('cdok');
        audio.playLocal('cdReady', 0.6);
      }
    }
  }

  show(v: boolean) {
    this.el.style.display = v ? '' : 'none';
    if (!v) { this.held.clear(); this.move.release(); this.aim?.release(); }
  }
  destroy() { this.el.remove(); }
}
