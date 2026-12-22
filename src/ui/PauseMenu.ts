import { pairCardHtml } from './PairCard';
import { armory } from '../progression/Armory';
import { ARTIFACTS, ARTIFACT_IDS, RARITY_NAME, artPower } from '../content/artifacts';
import { CHARACTERS } from '../content/characters';

const CHAR_NAME: Record<string, string> = Object.fromEntries(CHARACTERS.map((c) => [c.id, c.name]));
import type { CharacterId } from '../content/characters';
import { settings, saveSettings, type Quality, type Light } from './Settings';

const h = (tag: string, cls: string, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };

const KEY_HELP = `
<div class="kh-col"><b>키보드 + 마우스</b>
WASD 이동 · 클릭 기본 공격 · 마우스 조준<br>Q / E / C 스킬 · R 궁극기 · T 같이 궁 · Y 합체 변신(꾹: 풀기)<br>Space 회피 · F 꾹 눌러 부활 · Tab 캐릭터 전환(1인)<br>1 / 2 🎒 아티팩트<br>M 지도 · N 소리 · ESC 일시정지<br>🎯 Q·E·C·R 꾹 누르면 마우스로 위치를 정하고 떼면 쓴다</div>
<div class="kh-col"><b>2P 키보드</b>
방향키 이동 · 넘패드 1 기본 공격<br>넘패드 2 / 3 / 6 스킬 · 5 궁극기 · 0 회피<br>넘패드 4 / 7 🎒 아티팩트 (노트북: [ / ])<br>🎯 스킬 꾹 누른 채 방향키로 위치 옮기기</div>
<div class="kh-col"><b>게임패드</b>
왼스틱 이동 · 오른스틱 조준 · RT 공격<br>LB / RB / X 스킬 · Y 궁극기 · A 회피 · RT·X 꾹 부활<br>LT / B 🎒 아티팩트<br>Back 지도 · Start 일시정지<br>🎯 LB·RB·X·Y 꾹 누른 채 오른스틱으로 위치 정하기</div>
<div class="kh-col"><b>터치</b>
왼쪽 조이스틱 이동 · 오른쪽 버튼으로 공격·스킬<br>⇄ 캐릭터 전환 · ⏸ 일시정지<br>금색 테두리 작은 버튼 = 🎒 아티팩트<br>🎯 스킬 버튼을 누른 채 끌면 그 방향·거리에 쓴다</div>`;

/**
 * 일시정지 메뉴: 계속하기 · 설정 · 처음으로.
 * 키보드(↑↓ Enter ESC)·패드(십자 A B Start)·마우스·터치 모두로 조작한다.
 */
export class PauseMenu {
  el = h('div', 'pause');
  private items: HTMLElement[] = [];
  private sel = 0;
  private page: 'main' | 'settings' | 'keys' | 'tree' | 'arts' = 'main';
  /** 🎒 아티팩트 화면에서 고른 칸 (사람, 칸) */
  private artSel: [number, number] = [0, 0];
  open = false;

  constructor(
    parent: HTMLElement,
    private cb: { resume: () => void; quit: () => void; apply: () => void; tutorial: () => void; arts?: () => void; artsLocked?: () => boolean },
    private online: () => boolean,
    private pair: () => CharacterId[] = () => [],
    /** 🌳 스킬트리 화면 내용 (게임 중이 아니면 빈 문자열) */
    private tree: () => string = () => '',
  ) {
    parent.appendChild(this.el);
    this.el.style.display = 'none';
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
  }

  show() {
    this.open = true;
    this.el.style.display = '';
    this.render('main');
  }

  hide() {
    this.open = false;
    this.el.style.display = 'none';
  }

  private render(page: PauseMenu['page']) {
    this.page = page;
    this.sel = 0;
    this.el.innerHTML = '';
    const box = h('div', 'pause-box');
    this.el.appendChild(box);
    this.items = [];
    const btn = (text: string, fn: () => void, cls = '') => {
      const b = h('button', `pbtn ${cls}`, text);
      b.addEventListener('click', () => fn());
      box.appendChild(b);
      this.items.push(b);
      return b;
    };
    if (page === 'main') {
      box.appendChild(h('div', 'pause-title', '일시정지'));
      if (this.online()) box.appendChild(h('div', 'pause-note', '온라인 플레이 중에는 게임이 멈추지 않아요'));
      btn('계속하기', () => this.cb.resume());
      if (this.tree()) btn('🌳 스킬트리', () => this.render('tree'));
      btn('🎒 아티팩트', () => this.render('arts'));
      btn('설정', () => this.render('settings'));
      btn('처음으로', () => this.cb.quit(), 'danger');
      // 이 짝이 낼 수 있는 반응
      const card = pairCardHtml(this.pair());
      if (card) box.appendChild(h('div', 'pause-pair', card));
    } else if (page === 'settings') {
      box.appendChild(h('div', 'pause-title', '설정'));
      const slider = (label: string, key: 'sfx' | 'music' | 'ui') => {
        const row = h('div', 'pbtn prow');
        row.innerHTML = `<span>${label}</span><input type="range" min="0" max="100" step="5" value="${Math.round(settings[key] * 100)}"><em>${Math.round(settings[key] * 100)}</em>`;
        const input = row.querySelector('input')!, out = row.querySelector('em')!;
        const set = (v: number) => { settings[key] = Math.max(0, Math.min(1, Math.round(v * 20) / 20)); input.value = String(Math.round(settings[key] * 100)); out.textContent = input.value; saveSettings(); this.cb.apply(); };
        input.addEventListener('input', () => set(Number(input.value) / 100));
        (row as HTMLElement & { nudge?: (d: number) => void }).nudge = (d) => set(settings[key] + d * 0.1);
        box.appendChild(row);
        this.items.push(row);
      };
      slider('효과음', 'sfx');
      slider('배경음', 'music');
      slider('메뉴 소리', 'ui');
      const qs: Quality[] = ['low', 'mid', 'high'];
      const qName = { low: '낮음', mid: '중간', high: '높음' };
      const q = btn('', () => setQ(1));
      const setQ = (d: number) => {
        settings.quality = qs[(qs.indexOf(settings.quality) + d + 3) % 3];
        q.innerHTML = `<span>그래픽 품질</span><b>◀ ${qName[settings.quality]} ▶</b>`;
        saveSettings(); this.cb.apply();
      };
      q.classList.add('prow');
      q.innerHTML = `<span>그래픽 품질</span><b>◀ ${qName[settings.quality]} ▶</b>`;
      (q as HTMLElement & { nudge?: (d: number) => void }).nudge = (d) => setQ(d);
      // 🌞 밝기: 기본 · 밝게 · 대낮
      const ls: Light[] = ['base', 'bright', 'day'];
      const lName = { base: '기본 (어둑)', bright: '밝게', day: '🌞 대낮' };
      const lb = btn('', () => setL(1));
      const lTxt = () => `<span>화면 밝기</span><b>◀ ${lName[settings.light]} ▶</b>`;
      const setL = (d: number) => { settings.light = ls[(ls.indexOf(settings.light) + d + 3) % 3]; lb.innerHTML = lTxt(); saveSettings(); this.cb.apply(); };
      lb.classList.add('prow');
      lb.innerHTML = lTxt();
      (lb as HTMLElement & { nudge?: (d: number) => void }).nudge = (d) => setL(d);
      const s = btn('', () => setS());
      const setS = () => { settings.shake = !settings.shake; s.innerHTML = `<span>화면 흔들림</span><b>${settings.shake ? '켜짐' : '꺼짐'}</b>`; saveSettings(); this.cb.apply(); };
      s.classList.add('prow');
      s.innerHTML = `<span>화면 흔들림</span><b>${settings.shake ? '켜짐' : '꺼짐'}</b>`;
      (s as HTMLElement & { nudge?: (d: number) => void }).nudge = () => setS();
      const cu = btn('', () => setCu());
      const cuTxt = () => `<span>궁극기 컷인</span><b>${settings.cutin ? '켜짐' : '꺼짐'}</b>`;
      const setCu = () => { settings.cutin = !settings.cutin; cu.innerHTML = cuTxt(); saveSettings(); };
      cu.classList.add('prow');
      cu.innerHTML = cuTxt();
      (cu as HTMLElement & { nudge?: (d: number) => void }).nudge = () => setCu();
      const co = btn('', () => setCo());
      const coTxt = () => `<span>협동 장치</span><b>${settings.coop ? '켜짐' : '꺼짐'}</b>`;
      const setCo = () => { settings.coop = !settings.coop; co.innerHTML = coTxt(); saveSettings(); };
      co.classList.add('prow');
      co.innerHTML = coTxt();
      (co as HTMLElement & { nudge?: (d: number) => void }).nudge = () => setCo();
      const a = btn('', () => setA());
      const aTxt = () => `<span>연기·재 날림</span><b>${settings.ash ? '켜짐' : '꺼짐'}</b>`;
      const setA = () => { settings.ash = !settings.ash; a.innerHTML = aTxt(); saveSettings(); this.cb.apply(); };
      a.classList.add('prow');
      a.innerHTML = aTxt();
      (a as HTMLElement & { nudge?: (d: number) => void }).nudge = () => setA();
      btn('키 설정 보기', () => this.render('keys'));
      btn('처음 안내 다시 보기', () => this.cb.tutorial());
      btn('뒤로', () => this.render('main'));
    } else if (page === 'arts') {
      box.classList.add('wide');
      box.appendChild(h('div', 'pause-title', '🎒 아티팩트'));
      const locked = this.cb.artsLocked?.() ?? false;
      box.appendChild(h('div', 'pause-note', locked ? '친구 화면에서는 볼 수만 있어요 — 방장 화면에서 바꿔 주세요' : '칸을 고르고 → 아래에서 끼울 아티팩트를 누르세요. 쿨타임 아이템이라 누르면 바로 써요'));
      const names = this.pair();
      const slots = h('div', 'art-slots');
      box.appendChild(slots);
      [0, 1].forEach((pi) => {
        const col = h('div', 'art-col', `<b>P${pi + 1} ${names[pi] ? CHAR_NAME[names[pi]] ?? '' : ''}</b>`);
        slots.appendChild(col);
        [0, 1].forEach((si) => {
          const id = armory.data.eq[pi]?.[si] ?? null;
          const d = id ? ARTIFACTS[id] : null;
          const on = this.artSel[0] === pi && this.artSel[1] === si;
          const b = h('button', `pbtn art-slot${on ? ' on' : ''}${d ? ` r-${d.rarity}` : ''}`, d ? `${d.icon} ${d.name} <small>Lv${armory.level(d.id)}</small>` : `빈 칸 ${si + 1}`);
          b.addEventListener('click', () => { this.artSel = [pi, si]; this.render('arts'); });
          col.appendChild(b);
          this.items.push(b);
        });
      });
      const grid = h('div', 'art-grid');
      box.appendChild(grid);
      for (const id of armory.owned()) {
        const d = ARTIFACTS[id], lv = armory.level(id);
        const b = h('button', `pbtn art-card r-${d.rarity}`, `<span class="ai">${d.icon}</span><span><b>${d.name}</b> <small>${RARITY_NAME[d.rarity]} · Lv${lv}</small><br><em>${d.desc(artPower(id, lv))}</em></span>`);
        b.addEventListener('click', () => { if (locked) return; armory.equip(this.artSel[0], this.artSel[1], id); this.cb.arts?.(); this.render('arts'); });
        grid.appendChild(b);
        this.items.push(b);
      }
      box.appendChild(h('div', 'pause-note', `모은 아티팩트 ${armory.owned().length} / ${ARTIFACT_IDS.length} · 보스는 꼭, 중간보스는 자기 전용 아티팩트를, 보물 상자·정예는 가끔 떨어뜨려요. 같은 걸 또 얻으면 레벨 업`));
      if (!locked) btn('이 칸 비우기', () => { armory.equip(this.artSel[0], this.artSel[1], null); this.cb.arts?.(); this.render('arts'); });
      btn('뒤로', () => this.render('main'));
    } else if (page === 'tree') {
      box.classList.add('wide');
      box.appendChild(h('div', 'pause-title', '스킬트리'));
      box.appendChild(h('div', 'skilltree', this.tree()));
      btn('뒤로', () => this.render('main'));
    } else {
      box.appendChild(h('div', 'pause-title', '키 설정'));
      box.appendChild(h('div', 'keyhelp', KEY_HELP));
      btn('뒤로', () => this.render('settings'));
    }
    this.mark();
  }

  private mark() { this.items.forEach((b, i) => b.classList.toggle('sel', i === this.sel)); }

  /** 키보드·패드 입력 (up/down: 고르기, left/right: 값 바꾸기, ok: 누르기, back: 뒤로) */
  input(k: { up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean }) {
    if (!this.open) return;
    const n = this.items.length;
    if (k.up) { this.sel = (this.sel - 1 + n) % n; this.mark(); }
    if (k.down) { this.sel = (this.sel + 1) % n; this.mark(); }
    const cur = this.items[this.sel] as HTMLElement & { nudge?: (d: number) => void };
    if ((k.left || k.right) && cur?.nudge) cur.nudge(k.left ? -1 : 1);
    if (k.ok && cur) { if (cur.tagName === 'BUTTON') cur.click(); else cur.nudge?.(1); }
    if (k.back) { if (this.page === 'main') this.cb.resume(); else this.render(this.page === 'keys' ? 'settings' : 'main'); }
  }
}
