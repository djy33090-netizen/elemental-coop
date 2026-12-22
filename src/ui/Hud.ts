import { ARTIFACTS, artCd, artPower, type ArtifactId } from '../content/artifacts';
import { settings } from './Settings';
import { regionOf } from '../dungeon/Generator';
import { MAX_LEVEL } from '../content/skilltree';
import { AFFIX_INFO } from '../entities/Elite';
import * as THREE from 'three';
import { CONFIG } from '../config';
import { PASSIVES, passiveActive } from '../content/passives';
import { PATHS, hasPath, pickOf } from '../content/paths';
import type { CharacterId } from '../content/characters/types';
import type { Player } from '../players/Player';
import type { Enemy } from '../entities/Enemy';
import type { BossBar } from '../entities/Bosses';
import type { World } from '../core/World';
import { Minimap } from './Minimap';
import { reactionChips, ELEMENT_COLOR } from '../status/Status';
import { audio } from '../core/Audio';

interface Floating { el: HTMLElement; x: number; y: number; z: number; t: number; life: number; rise: number; pop: number }

export type KeyMode = 'mouse' | 'pad' | 'keys' | 'touch';
const KEYS: Record<KeyMode, string[]> = {
  mouse: ['클릭', 'Q', 'E', 'C', 'R', 'Space', '1', '2'],
  keys: ['1', '2', '3', '6', '5', '0', '4', '7'],
  pad: ['RT', 'LB', 'RB', 'X', 'Y', 'A', 'LT', 'B'],
  touch: ['', '', '', '', '', '', '', ''],
};

/** HUD 칸 순서: 기본 공격·스킬1·스킬2·스킬3 → 궁극기 → 회피 */
const ULT_I = 4;

const h = (tag: string, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

/** HTML 오버레이 HUD */
/** 값이 바뀔 때만 DOM에 쓴다 (같은 값을 매 프레임 다시 쓰면 아이폰에서 스타일 계산이 다시 돈다) */
type Cached = HTMLElement & { _t?: string; _s?: Record<string, string> };
function txt(el: HTMLElement, v: string) { const c = el as Cached; if (c._t !== v) { c._t = v; el.textContent = v; } }
function sty(el: HTMLElement, k: string, v: string) {
  const c = el as Cached, m = c._s ?? (c._s = {});
  if (m[k] !== v) { m[k] = v; (el.style as unknown as Record<string, string>)[k] = v; }
}

/** 사용자가 정한 이름을 HTML에 넣을 때 */
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class Hud {
  root = h('div', 'hud');
  private panels: { el: HTMLElement; hp: HTMLElement; hpText: HTMLElement; skills: { el: HTMLElement; cd: HTMLElement; key: HTMLElement; lock: HTMLElement }[]; name: HTMLElement; ultFill: HTMLElement; pass: HTMLElement; ver: number; arts: { el: HTMLElement; icon: HTMLElement; cd: HTMLElement; key: HTMLElement; lv: HTMLElement; id: string }[] }[] = [];
  private floats: Floating[] = [];
  private bannerEl = h('div', 'banner');
  private bannerT = 0;
  /** 큰 알림이 떠 있는 중인가 */
  get bannerOn() { return this.bannerT > 0; }
  private bossWrap = h('div', 'bosses');
  /** ⚔️ 레이드 진행 (화면 위쪽 고정) */
  private raidEl = h('div', 'raid-hud');
  private raidKey = '';
  private floorHtml = '';
  private bosses: { e: BossBar; fill: HTMLElement; el: HTMLElement }[] = [];
  private arrows: HTMLElement[] = [];
  /** 🏷️ 캐릭터 머리 위 이름표: 이름 · 레벨 + 체력바 */
  private plates: { el: HTMLElement; name: HTMLElement; fill: HTMLElement; key: string; ult: boolean }[] = [];
  /** 칸마다 이름표에 쓸 이름과 내 캐릭터인지 (Game이 정한다) */
  plateInfo: (i: number) => { name: string; me: boolean } = () => ({ name: '', me: false });
  private revive: HTMLElement[] = [];
  private floorEl = h('div', 'floor');
  /** 위험할 때 화면 가장자리가 붉게 맥박 친다 */
  private dangerEl = h('div', 'danger-vignette');
  private screenEl = h('div', 'screen-flash');
  /** 어둠의 숲: 캐릭터 둘레만 보이는 어둠 */
  private darkEl = h('div', 'darkness');
  private darkKey = '';
  private streakEl = h('div', 'streak');
  private devEl = h('div', 'dev');
  private coopEl = h('div', 'coopbar', '<div class="team-lv"><b class="tl-n">Lv 1</b><div class="tl-bar"><div class="tl-fill"></div></div></div><div class="coop-label">협동 게이지</div><div class="coop-bar"><div class="coop-fill"></div></div><div class="ally-n"></div>');
  /** ✨ 공명 이름 (화면 가운데 큰 글씨) · 화면 테두리 빛 */
  private resEl = h('div', 'res-name');
  private glowEl = h('div', 'res-glow');
  private resT = 0;
  /** ⚔️ 전황 한 줄 · 가장자리 연기와 재 */
  private warEl = h('div', 'warbar');
  private ashEl = h('div', 'ashfx', '<i></i><i></i><i></i>');
  private warKey = '';
  private allyKey = '';
  private lvShown = -1;
  minimap = new Minimap();
  private camera: THREE.Camera | null = null;
  private v = new THREE.Vector3();
  keyModes: KeyMode[] = ['mouse', 'keys'];
  touch = false;
  /** ✨ 궁극기: 화면 가장자리부터 원소 색으로 번쩍 */
  screenFlash(color: number, strength: number, life: number) {
    const c = `#${color.toString(16).padStart(6, '0')}`, el = this.screenEl;
    el.style.transition = 'none';
    el.style.background = `radial-gradient(ellipse at center, ${c}00 25%, ${c}cc 100%)`;
    el.style.opacity = String(strength);
    void el.offsetWidth;
    el.style.transition = `opacity ${life}s cubic-bezier(.6,0,.8,1)`;
    el.style.opacity = '0';
  }
  private activeIdx = -1;
  setActive(i: number) { this.activeIdx = i; }

  constructor(parent: HTMLElement) {
    parent.appendChild(this.root);
    this.root.append(this.darkEl, this.dangerEl, this.streakEl, this.bannerEl, this.bossWrap, this.raidEl, this.floorEl, this.devEl, this.coopEl, this.minimap.canvas, this.glowEl, this.resEl, this.warEl);
    this.root.prepend(this.ashEl);
    this.root.append(this.screenEl);
    for (let i = 0; i < 2; i++) {
      const a = h('div', `ally-arrow p${i}`, '▲');
      a.style.display = 'none';
      this.arrows.push(a);
      const pl = h('div', `nameplate p${i}`, '<div class="np-row"><div class="np-name"></div><b class="np-ult"></b></div><div class="np-hp"><i></i></div>');
      pl.style.display = 'none';
      this.root.append(pl);
      this.plates.push({ el: pl, name: pl.querySelector('.np-name') as HTMLElement, fill: pl.querySelector('.np-hp i') as HTMLElement, key: '', ult: false });
      const r = h('div', 'revive', '<div class="ring"></div><div class="txt"></div>');
      r.style.display = 'none';
      this.revive.push(r);
      this.root.append(a, r);
    }
  }

  setCamera(c: THREE.Camera) { this.camera = c; }

  /** 연속 처치 수 (0이면 숨김). 숫자가 바뀔 때마다 튀어 오른다 */
  /** 연속 처치 n + 원소 반응 연계 chain (둘 중 하나만 있어도 보인다) */
  streak(n: number, chain = 0) {
    if (n <= 0 && chain <= 0) { this.streakEl.classList.remove('on'); return; }
    this.streakEl.innerHTML = (n > 0 ? `<b>${n}</b> 연속 처치` : '') + (chain > 0 ? `<em class="chain">연계 <b>×${chain}</b></em>` : '');
    this.streakEl.classList.add('on');
    this.streakEl.classList.toggle('hot', n >= 10);
    this.streakEl.classList.remove('pop'); void this.streakEl.offsetWidth; this.streakEl.classList.add('pop');
  }

  /** 위험 표시: level 0(없음) ~ 1(아주 위험) */
  danger(level: number) {
    this.dangerEl.style.setProperty('--dv', level.toFixed(2));
    this.dangerEl.classList.toggle('on', level > 0);
  }

  buildPanels(players: Player[]) {
    this.panels.forEach((p) => p.el.remove());
    this.panels = [];
    for (const p of players) {
      const el = h('div', `panel ${p.kind} p${p.index}`);
      const name = h('div', 'pname');
      const bar = h('div', 'hpbar');
      const hp = h('div', 'hpfill');
      const hpText = h('div', 'hptext');
      bar.append(hp, hpText);
      const row = h('div', 'skills');
      let ultFill = h('div');
      const defs = [...p.slots.map((s) => s.def), p.ultDef, { name: '회피', icon: '↯' }];
      const skills = defs.map((d, k) => {
        const s = h('div', `skill${k === ULT_I ? ' ult' : ''}`);
        const icon = h('div', 'icon', d.icon);
        const cd = h('div', 'cd');
        const key = h('div', 'key');
        const label = h('div', 'label', d.name);
        if (k === ULT_I) { ultFill = h('div', 'ultfill'); s.append(ultFill); }
        const lock = h('div', 'lock');
        s.append(icon, cd, key, label, lock);
        row.append(s);
        return { el: s, cd, key, lock };
      });
      // 🛤️ 길 캐릭터: 4레벨에 고른 패시브
      const p4 = hasPath(p.kind) ? pickOf(p, 4) : null;
      const pd = hasPath(p.kind) ? (p4 ? PATHS[p.kind]!.opt(4, p4, p) : { icon: '✨', name: '패시브 Lv 4', desc: '4레벨에 고른다' }) : PASSIVES[p.kind as CharacterId];
      const pass = h('div', 'ppass', pd ? `${pd.icon} ${pd.name}` : '');
      if (pd) pass.title = pd.desc;
      // 🎒 아티팩트 두 칸
      const arts = [0, 1].map(() => {
        const s = h('div', 'skill art');
        const icon = h('div', 'icon'), cd = h('div', 'cd'), key = h('div', 'key'), lv = h('div', 'label');
        s.append(icon, cd, key, lv);
        row.append(s);
        return { el: s, icon, cd, key, lv, id: '' as string };
      });
      el.append(name, pass, bar, row);
      this.root.append(el);
      this.panels.push({ el, hp, hpText, skills, name, ultFill, pass, ver: p.loadoutVer, arts });
    }
  }

  /** 지역 입장: 큰 글씨 지역 이름 + 작은 부제 */
  regionTitle(name: string, area: string, sub: string) {
    const el = this.regionEl ?? (this.regionEl = Object.assign(document.createElement('div'), { className: 'region-title' }));
    if (!el.parentElement) this.root.appendChild(el);
    void area; void sub; // 🎨 글자는 지역 이름 한 줄만
    el.innerHTML = `<div class="rt-name">${name}</div>`;
    // 원형 와이프: 까만 화면이 가운데부터 동그랗게 열린다
    const wp = document.createElement('div');
    wp.className = 'region-wipe';
    this.root.appendChild(wp);
    wp.animate?.([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1)' }], { duration: CONFIG.view.wipe * 1000, easing: 'ease-in' }).finished.then(() => wp.remove(), () => wp.remove());
    if (!wp.animate) wp.remove();
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
  }
  private regionEl: HTMLDivElement | null = null;

  /** 🎬 보스 등장: 위아래 검은 띠 (t초) */
  letterbox(t: number) {
    const el = document.createElement('div');
    el.className = 'letterbox';
    el.innerHTML = '<i></i><i></i>';
    this.root.appendChild(el);
    const k = Math.min(0.45, 0.3 / t);
    el.animate?.([{ opacity: 1, '--lb': '0' } as Keyframe, { '--lb': '1', offset: k } as Keyframe, { '--lb': '1', offset: 1 - k } as Keyframe, { '--lb': '0' } as Keyframe], { duration: t * 1000 }).finished.then(() => el.remove(), () => el.remove());
    if (!el.animate) setTimeout(() => el.remove(), t * 1000);
  }

  banner(text: string, dur = 3) {
    this.bannerEl.innerHTML = text.replace(/\n/g, '<br>');
    this.bannerEl.classList.add('show');
    this.bannerT = dur;
  }

  /** 지금 떠 있는 알림 아래에 작은 줄을 덧붙인다 */
  bannerNote(text: string) {
    if (!this.bannerEl.classList.contains('show')) { this.banner(text, 2); return; }
    this.bannerEl.querySelectorAll('.bnote, .bnote-br').forEach((e) => e.remove());
    this.bannerEl.insertAdjacentHTML('beforeend', `<br class="bnote-br"><small class="bnote">${text}</small>`);
  }

  /** 어둠: level 0~1, 보이는 곳 (화면 좌표 px)과 반지름 */
  setDarkness(level: number, x: number, y: number, r: number) {
    const key = level < 0.01 ? '0' : `${level.toFixed(2)}|${Math.round(x / 4)}|${Math.round(y / 4)}|${Math.round(r / 4)}`;
    if (key === this.darkKey) return;
    this.darkKey = key;
    if (key === '0') { this.darkEl.style.opacity = '0'; return; }
    this.darkEl.style.opacity = '1';
    this.darkEl.style.background = `radial-gradient(circle at ${Math.round(x)}px ${Math.round(y)}px, transparent ${Math.round(r * 0.45)}px, rgba(2,3,6,${(level * 0.7).toFixed(2)}) ${Math.round(r * 0.8)}px, rgba(2,3,6,${level.toFixed(2)}) ${Math.round(r * 1.25)}px)`;
  }

  setBosses(list: BossBar[]) {
    this.bossWrap.innerHTML = '';
    this.bosses = list.map((e) => {
      const el = h('div', `boss ${e.css}`, `<div class="boss-name">${e.name}</div><div class="boss-bar"><div class="boss-fill"></div></div>`);
      this.bossWrap.append(el);
      return { e, el, fill: el.querySelector('.boss-fill') as HTMLElement };
    });
  }

  /** 방장: 떠오르는 글자(피해 숫자 등)를 친구 화면에도 (온라인일 때만 설정) */
  relay: ((text: string, x: number, y: number, z: number, cls: string) => void) | null = null;

  floatText(text: string, x: number, y: number, z: number, cls: string) {
    this.relay?.(text, x, y, z, cls);
    this.addFloat(text, x, y, z, cls);
  }

  /** 🍃 이번 판 축복 아이콘 (화면 위 작게) */
  private blessEl: HTMLElement | null = null;
  blessIcon(icon: string) {
    if (!this.blessEl) { this.blessEl = h('div', 'bless-icon', ''); this.root.append(this.blessEl); }
    this.blessEl.textContent = icon;
    this.blessEl.style.display = icon ? '' : 'none';
  }
  /** 📍 핑 기호 (각자 화면에서만) */
  ping(icon: string, x: number, y: number, z: number) { this.addFloat(icon, x, y, z, 'ping'); }

  private addFloat(text: string, x: number, y: number, z: number, cls: string) {
    const el = h('div', `float ${cls}`, text);
    this.root.append(el);
    const long = cls.startsWith('r-') || cls === 'hint' || cls === 'fusion-call' || cls === 'ping';
    const F = CONFIG.feel, num = cls.includes('dmg') || cls.includes('weak') || cls.includes('resist');
    this.floats.push({ el, x, y, z, t: 0, life: long ? 1.6 : 0.9, rise: long ? 0.6 : 1.2, pop: num ? (cls.includes('big') ? F.numPop[1] : F.numPop[0]) : 1 });
    if (this.floats.length > 90) { const f = this.floats.shift()!; f.el.remove(); }
  }

  /** ✨ 삼중 공명 이름 (반응보다 크게) */
  resonance(name: string, els: string) {
    this.resEl.innerHTML = `<b>✨ ${name}</b><span>${els}</span>`;
    this.resEl.classList.remove('show'); void this.resEl.offsetWidth; this.resEl.classList.add('show');
    this.resT = Math.max(this.resT, 2);
  }
  /** 화면 테두리 빛 (원소 색) */
  edgeGlow(colors: number[]) {
    const c = colors.map((x) => '#' + x.toString(16).padStart(6, '0'));
    this.glowEl.style.boxShadow = c.map((col, i) => `inset 0 0 ${40 + i * 30}px ${col}`).join(',');
    this.glowEl.classList.remove('show'); void this.glowEl.offsetWidth; this.glowEl.classList.add('show');
    this.resT = Math.max(this.resT, 1.6);
  }

  /** 원소 반응 이름 (큰 글씨) */
  private reactionSeen = new Map<string, number>();
  reaction(name: string, kr: string, x: number, y: number, z: number, cls: string) {
    const now = performance.now() / 1000, last = this.reactionSeen.get(cls);
    if (cls !== 'r-fusion' && last !== undefined && now - last < CONFIG.feel.reactionNameGap) return;
    this.reactionSeen.set(cls, now);
    this.addFloat(`<b>${name}</b><span>${kr}</span>`, x, y, z, `reaction ${cls}`); // 친구 화면에는 'rx'로 따로 간다
  }

  reviveMarker(i: number, p: Player | null, progress: number, near: boolean) {
    const el = this.revive[i];
    if (!p) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    const s = this.project(p.x, p.y + 1.2, p.z);
    el.style.left = `${s.x}px`; el.style.top = `${s.y}px`;
    (el.firstChild as HTMLElement).style.background = `conic-gradient(#7dff9a ${progress * 360}deg, rgba(255,255,255,0.15) 0)`;
    const helperMode = this.keyModes[1 - i];
    const btn = this.touch ? '발사(조준) 꾹' : helperMode === 'mouse' ? 'F' : helperMode === 'pad' ? 'X' : 'Enter';
    (el.lastChild as HTMLElement).textContent = near ? `${btn} 누르고 있기` : '부활 필요!';
  }

  private project(x: number, y: number, z: number) {
    this.v.set(x, y, z).project(this.camera!);
    return { x: (this.v.x * 0.5 + 0.5) * window.innerWidth, y: (-this.v.y * 0.5 + 0.5) * window.innerHeight, nx: this.v.x, ny: this.v.y };
  }

  setDev(text: string) { this.devEl.textContent = text; }

  // 월드에 고정된 이름표 (상태이상 아이콘 등)
  private labels = new Map<string, { el: HTMLElement; x: number; y: number; z: number; seen: boolean; last: string }>();
  label(id: string, text: string, x: number, y: number, z: number, cls = '', html = false) {
    let l = this.labels.get(id);
    if (!l) { l = { el: h('div', 'wlabel'), x, y, z, seen: true, last: '' }; this.root.append(l.el); this.labels.set(id, l); }
    if (l.last !== text) { l.last = text; if (html) l.el.innerHTML = text; else l.el.textContent = text; }
    if (l.el.className !== `wlabel ${cls}`) l.el.className = `wlabel ${cls}`;
    l.x = x; l.y = y; l.z = z; l.seen = true;
  }
  clearLabels() { this.labels.forEach((l) => l.el.remove()); this.labels.clear(); this.barks = [null, null]; }

  /** 전투 말풍선: 캐릭터 머리 위에 잠깐 */
  private barks: ({ text: string; t: number } | null)[] = [null, null];
  bark(i: number, text: string) { this.barks[i] = { text, t: CONFIG.story.barkTime }; }

  /** 적 머리 위 냉기 게이지 바 (빙결 중엔 반짝, 면역 중엔 금 간 얼음) */
  private gauge(e: Enemy) {
    const s = e.status;
    const immune = s.freezeImmune > 0 || s.chillImmune > 0;
    if (s.chill <= 0 && s.frozen <= 0 && s.weak <= 0 && !immune) return;
    const id = `cg${e.id}`;
    let l = this.labels.get(id);
    if (!l) {
      l = { el: h('div', 'wlabel cgauge', '<div class="cbar"><div class="cfill"></div></div><span class="crk">🧊</span>'), x: 0, y: 0, z: 0, seen: true, last: '' };
      this.root.append(l.el);
      this.labels.set(id, l);
    }
    const fill = l.el.querySelector('.cfill') as HTMLElement;
    const k = s.frozen > 0 ? s.frozen / Math.max(0.01, s.frozenMax) : s.weak > 0 ? s.weak / CONFIG.chill.bossWeakTime : s.chill / CONFIG.chill.max;
    fill.style.width = `${Math.round(k * 100)}%`;
    l.el.classList.toggle('frozen', s.frozen > 0 || s.weak > 0);
    l.el.classList.toggle('immune', immune && s.frozen <= 0);
    l.x = e.x; l.y = e.y + e.height + 0.15; l.z = e.z; l.seen = true;
  }

  update(dt: number, w: World) {
    if (!this.camera) return;
    // 🛤️ 길을 고르면 스킬 칸·궁극기가 바뀐다: 다시 그린다
    if (w.players.some((p, i) => this.panels[i] && this.panels[i].ver !== p.loadoutVer)) this.buildPanels(w.players);
    w.players.forEach((p, i) => {
      const P = this.panels[i];
      if (!P) return;
      const keys = KEYS[this.touch ? 'touch' : this.keyModes[i] ?? 'keys'];
      const solo = this.activeIdx >= 0;
      txt(P.name, `${solo ? '' : `P${p.index + 1} `}${p.displayName}${solo ? (i === this.activeIdx ? ' ◀ 조작 중' : ' · 동료') : ''}${p.downed ? ' — 쓰러짐' : ''}`);
      P.el.classList.toggle('active', solo && i === this.activeIdx);
      sty(P.hp, 'width', `${Math.max(0, p.hp / p.maxHp) * 100}%`);
      txt(P.hpText, `${Math.max(0, Math.ceil(p.hp))} / ${p.maxHp}`);
      P.el.classList.toggle('downed', p.downed);
      P.pass.classList.toggle('on', passiveActive(p, w));
      // 🌳 아직 배우지 않은 것: 어둡게 + 배우는 레벨
      P.pass.classList.toggle('locked', hasPath(p.kind) ? !pickOf(p, 4) : !p.has('passive'));
      p.slots.forEach((s, k) => {
        const lk = p.locked(k);
        P.skills[k].el.classList.toggle('locked', lk);
        if (lk) txt(P.skills[k].lock, `Lv ${p.lockLv(k)}`);
        const tot = p.cooldownOf(k);
        // 냉기 줄기: 기본 공격 칸이 자원 게이지 (과열이면 빨강)
        const res = k === 0 && s.def.id === 'stream' ? 1 - p.frost.v / CONFIG.ice.stream.resource : 0;
        sty(P.skills[k].cd, 'height', `${k === 0 ? res * 100 : tot > 0 ? (s.cd / tot) * 100 : 0}%`);
        P.skills[k].el.classList.toggle('over', k === 0 && p.frost.over > 0 && s.def.id === 'stream');
        txt(P.skills[k].key, keys[k]);
      });
      const ult = P.skills[ULT_I];
      sty(P.ultFill, 'height', `${(p.ult / CONFIG.ult.max) * 100}%`);
      ult.el.classList.toggle('ready', p.ultReady());
      ult.el.classList.toggle('locked', !p.has('ult'));
      if (!p.has('ult')) txt(ult.lock, 'Lv 5');
      txt(ult.key, keys[ULT_I]);
      const dk = P.skills[ULT_I + 1];
      sty(dk.cd, 'height', `${(p.dodgeCd / CONFIG.dodge.cooldown) * 100}%`);
      txt(dk.key, keys[ULT_I + 1]);
      P.arts.forEach((A, j) => {
        const a = p.arts[j];
        const id = a?.id ?? '';
        if (A.id !== id) {
          A.id = id;
          const d = id ? ARTIFACTS[id as ArtifactId] : null;
          txt(A.icon, d ? d.icon : '·');
          A.el.className = `skill art${d ? ` r-${d.rarity}` : ' empty'}`;
          A.el.title = d ? `${d.name} — ${d.desc(artPower(d.id, a.lv))}` : '빈 칸 (일시정지 → 🎒 아티팩트)';
        }
        txt(A.lv, id ? `Lv${a.lv}` : '');
        sty(A.cd, 'height', `${id ? Math.min(1, a.cd / artCd(id as ArtifactId)) * 100 : 0}%`);
        txt(A.key, keys[ULT_I + 2 + j] ?? '');
      });
    });
    // 🌳 팀 레벨 · 경험치
    const need = w.xpNeed();
    (this.coopEl.querySelector('.tl-fill') as HTMLElement).style.width = `${need ? Math.min(100, (w.team.xp / need) * 100) : 100}%`;
    if (this.lvShown !== w.team.level) {
      this.lvShown = w.team.level;
      const n = this.coopEl.querySelector('.tl-n') as HTMLElement;
      txt(n, w.team.level > MAX_LEVEL ? `Lv ${w.team.level} ⭐` : `Lv ${w.team.level}`);
      n.classList.remove('pop'); void n.offsetWidth; n.classList.add('pop');
    }
    // 협동 게이지
    const full = w.coopGauge >= CONFIG.fusion.gaugeMax;
    (this.coopEl.querySelector('.coop-fill') as HTMLElement).style.width = `${(w.coopGauge / CONFIG.fusion.gaugeMax) * 100}%`;
    this.coopEl.classList.toggle('full', full);
    const lab = this.coopEl.querySelector('.coop-label') as HTMLElement;
    // 🤝 근처 동료 수와 사중 합심기 가능 여부
    const [a, b] = w.players;
    const cx = a && b ? (a.x + b.x) / 2 : a?.x ?? 0, cz = a && b ? (a.z + b.z) / 2 : a?.z ?? 0;
    const near = w.allies.nearCount(cx, cz), total = w.allies.list.filter((q) => q.state !== 'gone' && q.state !== 'leave').length;
    const quad = full && near >= 2;
    // 합체 궁극기 안내 글은 화면을 가려서 띄우지 않는다 (게이지가 빛나는 것으로 충분)
    const t = '';
    if (lab.textContent !== t) { txt(lab, t); sty(lab, 'display', t ? '' : 'none'); }
    this.coopEl.classList.toggle('quad', quad || (w.sixReady && full));
    // 동료가 곁에 있을 때만
    const ak = total && near ? `🤝 동료 ${near}/${total}${quad ? ' · 합심 가능' : ''}` : '';
    if (ak !== this.allyKey) { this.allyKey = ak; const an = this.coopEl.querySelector('.ally-n') as HTMLElement; txt(an, ak); sty(an, 'display', ak ? '' : 'none'); }
    const wt = w.war.hudText();
    if (wt !== this.warKey) { this.warKey = wt; txt(this.warEl, wt); sty(this.warEl, 'display', wt ? '' : 'none'); this.warEl.classList.toggle('stable', w.war.front === 'stable'); }
    sty(this.ashEl, 'display', settings.ash && wt && w.war.front !== 'stable' ? '' : 'none');
    if (this.resT > 0 && (this.resT -= dt) <= 0) { this.resEl.classList.remove('show'); this.glowEl.classList.remove('show'); }
    // 보스 바
    for (const b of this.bosses) {
      sty(b.fill, 'width', `${Math.max(0, b.e.hp / b.e.maxHp) * 100}%`);
      b.el.classList.toggle('dead', b.e.dead);
      b.el.classList.toggle('enraged', b.e.enraged);
    }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.bannerEl.classList.remove('show'); }
    this.floats = this.floats.filter((f) => {
      f.t += dt;
      if (f.t > f.life) { f.el.remove(); return false; }
      const s = this.project(f.x, f.y + f.t * f.rise, f.z);
      // 피해 숫자: 크게 튀어나왔다가 제 크기로
      const k = f.pop > 1 ? 1 + (f.pop - 1) * Math.max(0, 1 - f.t / CONFIG.feel.numPopTime) : 1;
      sty(f.el, 'transform', `translate(-50%, -50%) translate(${s.x}px, ${s.y}px)${k !== 1 ? ` scale(${k.toFixed(3)})` : ''}`);
      sty(f.el, 'opacity', String(Math.min(1, (f.life - f.t) * 4)));
      return true;
    });
    // 🏷️ 머리 위 이름표 (이름 · 레벨 · 체력바)
    this.plates.forEach((pl, i) => {
      const p = w.players[i];
      if (!p || p.dead || p.riding || !this.camera) { sty(pl.el, 'display', 'none'); return; }
      const mb = w.merge.body === p && w.merge.def; // 🤝 합체체: 합체 이름 + 남은 초
      const s = this.project(p.x, p.y + CONFIG.view.plateY * (mb ? CONFIG.merge.scale : 1), p.z);
      const off = Math.abs(s.nx) > 1 || Math.abs(s.ny) > 1;
      sty(pl.el, 'display', off ? 'none' : '');
      if (off) return;
      const info = this.plateInfo(i);
      const mt = mb ? Math.max(0, Math.ceil(w.merge.t)) : 0;
      const key = `${info.name}|${w.team.level}|${info.me ? 1 : 0}|${p.downed ? 1 : 0}|${mb ? mb.name + mt : ''}`;
      if (key !== pl.key) {
        pl.key = key;
        pl.name.innerHTML = mb ? `🤝 ${esc(mb.name)} <small>${mt}초</small>` : `${info.me ? '▼ ' : ''}${esc(info.name || p.displayName)} <small>Lv ${w.team.level}</small>`;
        pl.el.classList.toggle('merged', !!mb);
        pl.el.classList.toggle('me', info.me);
        pl.el.classList.toggle('down', p.downed);
        pl.el.style.setProperty('--uc', `#${(p.element === 'none' ? 0xffd890 : ELEMENT_COLOR[p.element]).toString(16).padStart(6, '0')}`);
      }
      // 💥 궁극기 준비: 이름표 옆 원소 색 불꽃 + 작은 '딩' (내 것·친구 것 모두, 각자 화면에서)
      const ready = p.ultReady() && !p.downed;
      if (ready !== pl.ult) {
        pl.ult = ready;
        pl.el.classList.toggle('ultok', ready);
        if (ready) audio.playLocal('ultReady', 0.7);
      }
      sty(pl.fill, 'width', `${Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100)).toFixed(0)}%`);
      sty(pl.el, 'transform', `translate(-50%, -100%) translate(${s.x.toFixed(0)}px, ${s.y.toFixed(0)}px)`);
    });
    // 화면 밖 동료 화살표
    w.players.forEach((p, i) => {
      const s = this.project(p.x, p.y + 0.6, p.z);
      const a = this.arrows[i];
      const off = Math.abs(s.nx) > 0.96 || Math.abs(s.ny) > 0.92;
      sty(a, 'display', off ? 'block' : 'none');
      if (off) {
        const cx = Math.max(-0.92, Math.min(0.92, s.nx)), cy = Math.max(-0.86, Math.min(0.86, s.ny));
        sty(a, 'left', `${(cx * 0.5 + 0.5) * window.innerWidth}px`);
        sty(a, 'top', `${(-cy * 0.5 + 0.5) * window.innerHeight}px`);
        sty(a, 'transform', `translate(-50%,-50%) rotate(${Math.atan2(s.nx, s.ny)}rad)`);
      }
    });
    // 깔끔하게: 평소엔 비워 두고, 저주·상점방(동전)일 때만 짧게
    const inShop = !!w.dungeon?.rooms.some((r) => r.special === 'shop' && w.players.some((p) => w.grid.room(Math.round(p.x), Math.round(p.z)) === r.id));
    const fl = [inShop ? `<span class="rcoin">🪙 ${w.stats.coins}</span>` : '', w.curse > 1 ? `<span class="rcurse">☠ 받는 피해 +${Math.round((w.curse - 1) * 100)}%</span>` : ''].filter(Boolean).join(' · ');
    if (fl !== this.floorHtml) { this.floorHtml = fl; this.floorEl.innerHTML = fl; }
    // 적 머리 위 상태 아이콘
    this.labels.forEach((l) => (l.seen = false));
    for (const e of w.enemies) {
      if (e.dead) continue;
      const chips = reactionChips(e as Enemy);
      if (chips) this.label(`st${e.id}`, chips, e.x, e.y + e.height + 0.5, e.z, 'status', true);
      const en = e as Enemy;
      if (en.affix) this.label(`el${e.id}`, `정예 · ${AFFIX_INFO[en.affix].name}${en.enragedElite ? '!' : ''}`, e.x, e.y + e.height * en.sizeMul + 0.95, e.z, `elite ${AFFIX_INFO[en.affix].css}`);
      this.gauge(e as Enemy);
    }
    // 특별한 방: 제단 안내 · 도전 남은 시간
    const d = w.dungeon;
    if (d) {
      for (const al of d.altars) {
        if (al.used || !d.rooms[al.a.room].explored) continue;
        this.label(`alt${al.i}`, d.altarText(al, w), al.a.x, 2.4, al.a.z, `altar ${al.a.kind}`);
      }
      const ch = d.challengeLeft();
      const rd = d.raidInfo(w);
      const rk = rd ? `${rd[0]}/${rd[1]}/${rd[2]}` : '';
      if (rk !== this.raidKey) {
        this.raidKey = rk;
        sty(this.raidEl, 'display', rd ? 'block' : 'none');
        if (rd) this.raidEl.innerHTML = `⚔️ 레이드 <b>웨이브 ${rd[0]}/${rd[1]}</b> · 남은 적 <b>${rd[2]}</b>`;
      }
      if (ch) this.label('chal', `남은 시간 ${Math.ceil(ch.t)}초`, ch.x, 3.4, ch.z, `altar challenge timer${ch.t <= 10 ? ' hurry' : ''}`);
    }
    w.players.forEach((p, i) => {
      const b = this.barks[i];
      if (!b) return;
      b.t -= dt;
      if (b.t <= 0) { this.barks[i] = null; return; }
      this.label(`bark${i}`, b.text, p.x, p.y + 2.5, p.z, `bark p-${p.kind}`);
    });
    this.labels.forEach((l, id) => {
      if (!l.seen) { l.el.remove(); this.labels.delete(id); return; }
      const s = this.project(l.x, l.y, l.z);
      sty(l.el, 'transform', `translate(-50%, -50%) translate(${s.x}px, ${s.y}px)`);
    });
    // 미니맵은 1초에 15번이면 충분하다 (매 프레임 그리면 폰에서 아깝다)
    if ((this.mapT -= dt) <= 0) { this.mapT = CONFIG.perf.minimapEvery; this.minimap.draw(w); }
  }
  private mapT = 0;

  clearFloats() { this.floats.forEach((f) => f.el.remove()); this.floats = []; }
}
