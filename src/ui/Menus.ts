import { settings, saveSettings } from './Settings';
import { relations } from '../progression/Relations';
import { pairBond, REL_REWARDS } from '../content/pairs';
import { pairCardHtml } from './PairCard';
import { skillTreeHtml } from './SkillTreeScreen';
import { createPlayer } from '../content/characters';
import { regionOf } from '../dungeon/Generator';
import { PASSIVES } from '../content/passives';
import { defaultStaff, staffById, staffsFor } from '../content/staffs';
import { VARIANTS, parseStaff } from '../content/variants';
import { CHARACTERS, type CharacterId } from '../content/characters';
import { sfx } from '../core/Audio';
import { REACTION_DEFS } from '../content/reactions';
import { codex } from '../progression/Codex';
import { josa } from './josa';
import { unlocks } from '../progression/Unlocks';
import { RARITY_INFO, SET_INFO, type RolledUpgrade } from '../progression/Upgrades';
import { CONFIG } from '../config';
import { meta, type MetaId } from '../progression/Meta';
import { records, fmtTime, type RecordKey } from '../progression/Records';
import type { Player } from '../players/Player';
import type { Stats } from '../core/World';

const h = (tag: string, cls = '', html = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};

/** 방 클리어 후 강화 선택: 두 사람이 각자 고른다 */
export class UpgradeMenu {
  el = h('div', 'overlay upgrade hidden');
  private cols: { el: HTMLElement; cards: HTMLElement[]; status: HTMLElement }[] = [];
  choices: RolledUpgrade[][] = [];
  sel = [1, 1];
  done = [false, false];
  onConfirm: (i: number, u: RolledUpgrade) => void = () => {};
  /** 🎲 동전으로 다시 뽑기·빼기 (강화 카드일 때만 버튼이 보인다) */
  onTool: (i: number, act: 'reroll' | 'ban', sel: number) => void = () => {};
  private tools = false;
  private toolEls: HTMLElement[] = [];
  private players: Player[] = [];
  private keyHint: string[] = [];
  private solo = false;
  private title = '';
  /** 온라인: 이 기기가 고르는 칸 (null이면 둘 다 이 기기) */
  localCol: number | null = null;

  constructor(parent: HTMLElement) { parent.appendChild(this.el); }

  /** 온라인: 상대가 고른 것을 반영 (강화 적용은 방장이 한다) */
  setRemote(i: number, sel: number, done: boolean) {
    if (this.done[i]) return;
    this.sel[i] = sel;
    this.done[i] = done;
    this.render();
  }

  open(players: Player[], choices: RolledUpgrade[][], keyHint: string[], solo = false, title = '강화 선택', tools = false) {
    this.players = players; this.keyHint = keyHint; this.solo = solo; this.title = title; this.tools = tools;
    this.toolEls = [];
    this.choices = choices;
    this.sel = [Math.min(1, choices[0].length - 1), Math.min(1, (choices[1]?.length ?? 1) - 1)];
    this.done = [false, false];
    this.el.innerHTML = `<h2>${title}</h2>`;
    const row = h('div', 'up-row');
    this.cols = players.map((p, i) => {
      const col = h('div', `up-col ${p.kind}`);
      col.append(h('div', 'up-title', `${solo ? '' : `P${i + 1} `}${p.displayName}`), h('div', 'up-keys', keyHint[i]));
      const cards = choices[i].map((u) => {
        const R = RARITY_INFO[u.rarity], times = CONFIG.upgradeRarity.times[u.rarity] ?? 1;
        const badge = u.legendOf ? `<span class="rbadge legend">전설 카드</span>` : u.pair ? `<span class="rbadge duo">짝꿍 카드</span>` : R.name ? `<span class="rbadge ${R.css}">${R.name} · 효과 ×${times}</span>` : '';
        const need = CONFIG.upgradeRarity.setNeed;
        const set = u.set ? `<div class="cset${u.have + 1 === need ? ' complete' : u.have >= need ? ' done' : ''}">${SET_INFO[u.set].name} 세트 ${Math.min(need, u.have + 1)}/${need}${u.have + 1 === need ? ` — 완성! ${SET_INFO[u.set].bonus}` : ''}</div>` : '';
        const c = h('div', `card${u.coop ? ' coop' : ''} ${R.css}`, `<div class="cname">${u.name}${badge}</div><div class="cdesc">${u.desc}</div>${set}`);
        c.addEventListener('click', () => {
          if (this.localCol !== null && i !== this.localCol) return;
          if (this.done[i]) return;
          this.sel[i] = choices[i].indexOf(u);
          this.confirm(i);
        });
        col.append(c);
        return c;
      });
      if (this.tools) {
        const bar = h('div', 'up-tools');
        const rr = h('button', 'up-tool reroll'), bn = h('button', 'up-tool ban');
        rr.addEventListener('click', (e) => { e.stopPropagation(); if (!this.done[i] && (this.localCol === null || this.localCol === i)) this.onTool(i, 'reroll', this.sel[i]); });
        bn.addEventListener('click', (e) => { e.stopPropagation(); if (!this.done[i] && (this.localCol === null || this.localCol === i)) this.onTool(i, 'ban', this.sel[i]); });
        bar.append(rr, bn);
        col.append(bar);
        this.toolEls[i] = bar;
      }
      const status = h('div', 'up-status');
      col.append(status);
      row.append(col);
      return { el: col, cards, status };
    });
    this.el.append(row);
    this.el.classList.remove('hidden');
    this.render();
  }

  move(i: number, d: number) {
    if (this.done[i]) return;
    const n = this.choices[i].length;
    this.sel[i] = (this.sel[i] + d + n) % n;
    sfx('ui');
    this.render();
  }

  confirm(i: number): RolledUpgrade | null {
    if (this.done[i]) return null;
    this.done[i] = true;
    this.render();
    const u = this.choices[i][this.sel[i]];
    sfx('pick');
    this.onConfirm(i, u);
    return u;
  }

  /** 한 칸의 카드를 새로 바꾼다 (다시 뽑기·빼기) */
  replaceCol(i: number, cards: RolledUpgrade[]) {
    const keep = this.done.slice(), sel = this.sel.slice();
    this.choices[i] = cards;
    this.open(this.players, this.choices, this.keyHint, this.solo, this.title, this.tools);
    this.done = keep; this.sel = sel; this.sel[i] = Math.min(this.sel[i], cards.length - 1);
    this.render();
    this.onRebuilt();
  }
  onRebuilt: () => void = () => {};
  /** 버튼에 가격·남은 동전 표시 */
  setCosts(reroll: number, ban: number, coins: number) {
    for (const bar of this.toolEls) {
      if (!bar) continue;
      const [rr, bn] = Array.from(bar.children) as HTMLElement[];
      rr.textContent = `🎲 다시 뽑기 ${reroll}🪙`;
      bn.textContent = `✖ 고른 카드 빼기 ${ban}🪙`;
      rr.classList.toggle('poor', coins < reroll);
      bn.classList.toggle('poor', coins < ban);
    }
  }

  allDone() { return this.done.every(Boolean); }
  close() { this.el.classList.add('hidden'); }

  private render() {
    this.cols.forEach((c, i) => {
      c.cards.forEach((card, k) => card.classList.toggle('sel', k === this.sel[i]));
      c.status.textContent = this.done[i] ? '✔ 선택 완료 — 동료를 기다리는 중' : '';
      c.el.classList.toggle('done', this.done[i]);
    });
  }
}

export type Mode = 'duo' | 'solo';
export type Kind = CharacterId;

/** 캐릭터 선택: 두 사람이 서로 다른 캐릭터를 고른다 (1인: 나 + AI 동료) */
export class CharSelect {
  el = h('div', 'overlay charsel');
  sel = [0, 1];
  done = [false, false];
  private cols: { el: HTMLElement; cards: HTMLElement[]; status: HTMLElement }[] = [];
  onDone: (kinds: Kind[]) => void = () => {};
  /** 온라인: 이 기기가 고르는 칸 (null이면 둘 다 이 기기) */
  localCol: number | null = null;
  /** 온라인: 내 칸이 바뀌면 상대에게 알린다 */
  onLocalChange: (i: number, sel: number, done: boolean, staff: string) => void = () => {};
  /** 칸마다, 캐릭터마다 고른 지팡이 */
  staff: Record<string, string>[] = [0, 1].map(() => ({ fire: defaultStaff('fire'), ice: defaultStaff('ice') }));
  /** 🎨 캐릭터 변형 (칸마다 캐릭터별 켜짐) */
  variant: Record<string, boolean>[] = [{}, {}];
  private vchips: HTMLElement[][] = [[], []];
  private chips: HTMLElement[][] = [[], []];
  private sdesc: HTMLElement[][] = [[], []];

  constructor(parent: HTMLElement, solo: boolean, keyHint: string[], prev?: Kind[], titles?: string[], prevStaffs?: string[]) {
    if (prev) this.sel = prev.map((k) => CHARACTERS.findIndex((c) => c.id === k));
    prevStaffs?.forEach((raw, i) => { const [id, v] = parseStaff(raw); const st = staffById(id); if (st) this.staff[i][st.for] = id; if (v && prev?.[i]) this.variant[i][prev[i]] = true; });
    this.el.innerHTML = `<h2>캐릭터 선택</h2><div class="sub">${solo ? '내 캐릭터를 고르고, 함께할 AI 동료를 고른다' : '서로 다른 캐릭터를 고른다'}</div>`;
    const row = h('div', 'up-row');
    this.cols = [0, 1].map((i) => {
      const col = h('div', `up-col sel-col p${i}`);
      col.append(h('div', 'up-title', titles ? titles[i] : solo ? (i ? 'AI 동료' : '나') : `P${i + 1}`), h('div', 'up-keys', keyHint[i]));
      const cards = CHARACTERS.map((c, k) => {
        const card = h('div', `card char ${c.id}`, `<div class="cicon">${c.icon}</div><div><div class="cname">${c.name} <small>${c.title} · ${c.role}</small></div><div class="cdesc">${c.desc}</div><div class="cpass">✨ 패시브 · <b>${PASSIVES[c.id].icon} ${PASSIVES[c.id].name}</b><span class="ptx"> — ${PASSIVES[c.id].desc}</span></div>${c.unlock ? `<div class="clock">🔒 ${c.unlock.text}</div>` : ''}</div>`);
        // 지팡이 고르기 (불·얼음 마법사)
        const staffs = staffsFor(c.id);
        if (staffs.length) {
          const row = h('div', 'staffs');
          for (const st of staffs) {
            const chip = h('span', 'schip', `${st.icon}`);
            chip.dataset.s = st.id;
            chip.title = st.title;
            chip.addEventListener('click', (e) => {
              e.stopPropagation();
              if ((this.localCol !== null && i !== this.localCol) || this.done[i]) return;
              this.staff[i][c.id] = st.id;
              sfx('ui');
              this.render();
              this.notify(i);
            });
            row.append(chip);
            this.chips[i].push(chip);
          }
          const d = h('div', 'sdesc');
          this.sdesc[i].push(d);
          card.querySelector('.cdesc')!.after(row, d);
        }
        // 🎨 변형: 같은 동물·원소, 다른 패시브·색
        const vd = VARIANTS[c.id as CharacterId];
        if (vd) {
          const vc = h('span', 'schip vchip', '🎨');
          vc.dataset.k = c.id;
          vc.title = `${vd.icon} ${vd.name} — ${vd.desc}`;
          vc.addEventListener('click', (e) => {
            e.stopPropagation();
            if ((this.localCol !== null && i !== this.localCol) || this.done[i]) return;
            this.variant[i][c.id] = !this.variant[i][c.id];
            sfx('ui');
            this.render();
            this.notify(i);
          });
          card.querySelector('.cpass')?.append(vc);
          this.vchips[i].push(vc);
        }
        card.addEventListener('click', () => {
          if (this.localCol !== null && i !== this.localCol) return;
          if (this.done[i] || this.taken(i, k) || this.locked(i, k)) return;
          if (solo && i === 1 && !this.done[0]) return;
          this.sel[i] = k;
          this.confirm(i);
        });
        col.append(card);
        return card;
      });
      const status = h('div', 'up-status');
      col.append(status);
      row.append(col);
      return { el: col, cards, status };
    });
    this.el.append(row);
    // 출발 전: 둘의 반응 카드 + 스킬트리 미리보기
    const pre = h('div', 'predepart');
    pre.innerHTML = `<div class="pd-card"></div><button class="pbtn pd-tree">🌳 스킬트리 미리보기</button><div class="pd-treebox" hidden></div>`;
    this.pairEl = pre.querySelector('.pd-card')!;
    this.treeEl = pre.querySelector('.pd-treebox')!;
    pre.querySelector('.pd-tree')!.addEventListener('click', (e) => { e.stopPropagation(); sfx('ui'); this.treeEl.hidden = !this.treeEl.hidden; this.renderPre(); });
    this.el.append(pre);
    parent.appendChild(this.el);
    // 지난번 고른 캐릭터가 없거나 잠겨 있으면 열린 캐릭터로
    [0, 1].forEach((i) => { if (this.sel[i] < 0 || this.locked(i, this.sel[i]) || (i === 1 && this.sel[1] === this.sel[0])) this.sel[i] = this.nextFree(i, -1, 1, this.sel[1 - i]); });
    this.render();
  }

  private pairEl!: HTMLElement;
  private treeEl!: HTMLElement;
  private preKey = '';
  private static treePlayers = new Map<string, Player>();
  /** 지금 가리킨 두 캐릭터의 반응 카드·스킬트리 (바뀔 때만 다시 그림) */
  private renderPre() {
    const kinds = this.sel.map((k) => CHARACTERS[k]?.id).filter(Boolean) as Kind[];
    const key = kinds.join('+') + (this.treeEl.hidden ? '' : '+t');
    if (key === this.preKey) return;
    this.preKey = key;
    if (kinds.length === 2 && kinds[0] !== kinds[1]) {
      // 💞 관계 단계 보상 + 짝 전용 패시브 (단짝이 되면 켜짐)
      const lv = relations.level(kinds[0], kinds[1]), pb = pairBond(kinds[0], kinds[1]);
      const rw = REL_REWARDS.slice(1).map((t, i) => `<span class="${lv >= i + 1 ? 'on' : 'off'}">${t}</span>`).join(' · ');
      this.pairEl.innerHTML = pairCardHtml(kinds) + `<div class="pd-bond">관계 ${lv}단계 · ${rw}${pb ? `<br>짝 전용 패시브: <b>${pb.name}</b> — ${pb.desc}${lv >= 3 ? ' ✔' : ' (단짝이 되면)'}</div>` : '</div>'}`;
    } else this.pairEl.innerHTML = '';
    if (!this.treeEl.hidden) {
      const ps = kinds.map((k, i) => {
        let p = CharSelect.treePlayers.get(k);
        if (!p) { p = createPlayer(k, i); CharSelect.treePlayers.set(k, p); }
        return p;
      });
      this.treeEl.innerHTML = skillTreeHtml(ps, 1, true);
    }
  }

  private taken(i: number, k: number) { return this.done[1 - i] && this.sel[1 - i] === k; }
  /** 이 기기에서 아직 열리지 않은 캐릭터 (온라인에서 친구 칸은 친구 기기가 판단) */
  locked(i: number, k: number) { return (this.localCol === null || this.localCol === i) && !unlocks.has(CHARACTERS[k].id); }
  /** k 다음(d 방향)의 고를 수 있는 캐릭터 */
  private nextFree(i: number, k: number, d: number, avoid = -1) {
    const n = CHARACTERS.length;
    for (let t = 0; t < n; t++) {
      k = (k + d + n) % n;
      if (!this.taken(i, k) && !this.locked(i, k) && k !== avoid) return k;
    }
    return Math.max(0, k);
  }

  move(i: number, d: number) {
    if (this.done[i]) return;
    const k = this.nextFree(i, this.sel[i], d);
    this.sel[i] = k;
    sfx('ui');
    this.render();
    this.notify(i);
  }

  private notify(i: number) { if (this.localCol === i) this.onLocalChange(i, this.sel[i], this.done[i], this.chosenStaff(i)); }

  /** 이 칸이 고른 캐릭터의 지팡이 ('' = 지팡이 없는 캐릭터) */
  chosenStaff(i: number) { const id = CHARACTERS[this.sel[i]].id; return (this.staff[i][id] ?? '') + (this.variant[i][id] ? '|v' : ''); }
  chosenStaffs() { return [0, 1].map((i) => this.chosenStaff(i)); }

  /** 온라인: 상대가 고른 것을 반영 */
  setRemote(i: number, sel: number, done: boolean, staff = '') {
    if (this.done[i]) return;
    this.sel[i] = sel;
    const [sid, v] = parseStaff(staff);
    const st = staffById(sid);
    if (st) this.staff[i][st.for] = st.id;
    const cid = CHARACTERS[sel]?.id;
    if (cid) this.variant[i][cid] = v;
    if (done) this.confirm(i);
    else this.render();
  }

  confirm(i: number) {
    if (this.done[i]) return;
    if (this.taken(i, this.sel[i]) || this.locked(i, this.sel[i])) return;
    this.done[i] = true;
    sfx('pick');
    // 상대가 같은 캐릭터를 가리키고 있으면 옆으로 옮긴다
    const o = 1 - i;
    if (!this.done[o] && this.sel[o] === this.sel[i]) this.sel[o] = this.nextFree(o, this.sel[i], 1);
    this.render();
    this.notify(i);
    if (this.localCol === o && !this.done[o]) this.notify(o);
    if (this.done.every(Boolean)) {
      setTimeout(() => { this.el.remove(); this.onDone(this.sel.map((k) => CHARACTERS[k].id)); }, 350);
    }
  }

  private render() {
    this.cols.forEach((c, i) => {
      c.cards.forEach((card, k) => {
        card.classList.toggle('sel', k === this.sel[i]);
        card.classList.toggle('taken', this.taken(i, k));
        card.classList.toggle('locked', this.locked(i, k));
        card.classList.toggle('unlocked', !!CHARACTERS[k].unlock && !this.locked(i, k));
      });
      const [sid, isV] = parseStaff(this.chosenStaff(i));
      const st = staffById(sid);
      c.status.textContent = this.done[i] ? `✔ ${CHARACTERS[this.sel[i]].name}${isV ? ' 🎨' : ''}${st ? ` · ${st.title}` : ''}` : '';
      for (const vc of this.vchips[i]) {
        const k = vc.dataset.k as CharacterId, on = !!this.variant[i][k];
        vc.classList.toggle('on', on);
        const pass = vc.closest('.cpass');
        const b = pass?.querySelector('b');
        if (b) b.textContent = on ? `${VARIANTS[k].icon} ${VARIANTS[k].name}` : `${PASSIVES[k].icon} ${PASSIVES[k].name}`;
        const tx = pass?.querySelector('.ptx');
        if (tx) tx.textContent = ` — ${on ? VARIANTS[k].desc : PASSIVES[k].desc}`;
      }
      c.el.classList.toggle('done', this.done[i]);
      for (const chip of this.chips[i]) {
        const s2 = staffById(chip.dataset.s)!;
        chip.classList.toggle('on', this.staff[i][s2.for] === s2.id);
      }
      for (const d of this.sdesc[i]) {
        const kind = d.closest('.card')!.classList.contains('fire') ? 'fire' : 'ice';
        const cur = staffById(this.staff[i][kind])!;
        d.textContent = `${cur.title} — ${cur.desc}`;
      }
    });
    this.renderPre();
  }
}

/** 온라인 대기실: 방 만들기 / 코드로 참가 */
export class Lobby {
  el = h('div', 'overlay lobby');
  private status: HTMLElement;
  constructor(parent: HTMLElement, onHost: () => void, onJoin: (code: string) => void, onBack: () => void) {
    this.el.innerHTML = `
      <h2>온라인 같이하기</h2>
      <div class="sub">각자 자기 폰으로 함께 플레이 — 같은 와이파이에서 가장 잘 된다</div>
      <div class="lobby-row">
        <div class="lobby-box"><b>방 만들기</b><small>내가 방장. 코드를 친구에게 알려 준다</small><button class="mode lhost">방 만들기</button></div>
        <div class="lobby-box"><b>참가하기</b><small>친구가 알려 준 4자리 코드</small>
          <input class="lcode" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="0000" autocomplete="off">
          <button class="mode ljoin">참가</button></div>
      </div>
      <div class="lobby-status"></div>
      <button class="lback">← 처음으로</button>`;
    this.status = this.el.querySelector('.lobby-status')!;
    const code = this.el.querySelector<HTMLInputElement>('.lcode')!;
    this.el.querySelector('.lhost')!.addEventListener('click', () => onHost());
    const join = () => { const c = code.value.replace(/\D/g, ''); if (c.length === 4) onJoin(c); else this.say('코드 4자리를 넣어 주세요', true); };
    this.el.querySelector('.ljoin')!.addEventListener('click', join);
    code.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') join(); });
    this.el.querySelector('.lback')!.addEventListener('click', () => onBack());
    parent.appendChild(this.el);
  }
  say(html: string, err = false) { this.status.innerHTML = html; this.status.classList.toggle('err', err); }
  busy(on: boolean) { this.el.querySelectorAll('button.mode').forEach((b) => ((b as HTMLButtonElement).disabled = on)); }
  remove() { this.el.remove(); }
}

/** 타이틀 화면의 최고 기록 한 줄 (한 판도 안 했으면 비움) */
function recordLine() {
  const R = records.get();
  if (!R.runs) return '';
  return `<div class="records">🏆 최고 기록${R.clears ? ` · 클리어 ${R.clears}회 (최단 ${fmtTime(R.fastestClear)})` : ''} · 지역 ${R.bestFloor}곳 · 처치 ${R.mostKills} · 연속 처치 ${R.maxStreak} · 산산조각 ${R.maxChain}연쇄${R.fastestFloor ? ` · 최단 지역 돌파 ${fmtTime(R.fastestFloor)}` : ''} <small>(${R.runs}판)</small></div>`;
}

/** 이어하기 버튼에 보여 줄 저장 요약 */
export interface SaveInfo { label: string; pair: string; time: number; mode: string }

export function titleScreen(parent: HTMLElement, dev: boolean, touch: boolean, onStart: (m: Mode | 'online' | 'codex' | 'meta' | 'hard' | 'continue' | 'opening' | 'ending') => void, save: SaveInfo | null = null) {
  const el = h('div', 'overlay title');
  const ctl = touch ? `
    <div class="ctl">
      <div class="c"><b>터치 조작</b><br>
        왼쪽 아래 끌기 = 이동 · 오른쪽 아래 조준 스틱을 끌면 그 방향으로 계속 공격 (살짝 누르기만 하면 자동 조준)<br>
        스킬 버튼 · 궁극기는 게이지가 차면 · 쓰러진 동료 옆에서 <b>조준 스틱을 꾹</b> = 부활</div>
      <div class="c"><b>1인 플레이</b>: ⇄ 버튼으로 내 캐릭터 ↔ 동료 전환. 나머지는 AI 동료가 따라오며 싸운다.<br>
        <b>2인 플레이</b>: 한 기기를 가로로 놓고 왼쪽 절반 = P1, 오른쪽 절반 = P2 (자동 조준).</div>
    </div>` : `
    <div class="ctl">
      <div class="c fire"><b>P1 (키보드 + 마우스)</b><br>
        이동 WASD · 마우스 조준 · 좌클릭 기본 공격 · Q / E / C 스킬 · R 궁극기 · T 같이 궁(한 명만 눌러도 함께) · Y 합체 변신(합체 중 꾹 누르면 풀기) · Space 회피 · F 부활(누르기)<br>
        <small>1인 플레이: Tab 캐릭터 전환 · G 동료 따라오기/대기</small></div>
      <div class="c ice"><b>P2 (게임패드 / 키보드 오른쪽)</b><br>
        패드: 왼스틱 이동 · 오른스틱 조준 · RT 기본 공격 · LB/RB/X 스킬 · Y 궁극기 · A 회피 · RT 꾹 부활<br>
        키보드: 방향키 이동(조준 자동) · 넘패드 1 공격 · 2 / 3 / 6 스킬 · 5 궁극기 · 0 회피 · Enter 부활<br>
        <small>(넘패드가 없으면 , . / ' ; 와 오른쪽 Shift)</small></div>
    </div>`;
  el.innerHTML = `
    <h1><span class="tf">불</span>과 <span class="ti">얼음</span></h1>
    <div class="sub">2인 협동 쿼터뷰 복셀 던전 액션 — 원소 영웅 ${CHARACTERS.filter((c) => unlocks.has(c.id)).length}/${CHARACTERS.length}명 중 둘을 골라 함께${CONFIG.unlockAll ? '' : ' · 보스를 쓰러뜨리면 새 동료가 합류한다'}</div>
    <div class="namebox">✏️ 내 이름 <input class="name-in" maxlength="8" placeholder="이름을 적어 주세요" autocomplete="off"></div>
    ${save ? `<button class="mode continue">▶ 이어하기<small>${save.label} · ${save.pair} · ${save.mode} · ${fmtTime(save.time)}${touch ? '' : ' · C 키'}</small></button>` : ''}
    <div class="modes">
      <button class="mode solo">1인 플레이<small>${touch ? 'AI 동료와 함께' : 'K 키'}</small></button>
      <button class="mode duo">2인 플레이<small>${touch ? '한 기기에서 같이' : 'Enter / 패드 A'}</small></button>
      <button class="mode online">온라인 같이하기<small>각자 자기 폰으로</small></button>
    </div>
    <div class="extras"><button class="xbtn openbtn">🎬 오프닝</button>${records.get().clears > 0 ? '<button class="xbtn endbtn">🎬 엔딩</button>' : ''}<button class="xbtn codexbtn">📖 반응 도감 <small>${codex.count}/${REACTION_DEFS.length}</small></button>${records.get().clears > 0 ? `<button class="xbtn hardbtn${meta.hard ? ' on' : ''}">😈 어려움 <small>${meta.hard ? '켜짐' : '꺼짐'}</small></button>` : ''}</div>
    ${recordLine()}
    ${ctl}
    <div class="tips">핵심 콤보: 얼음 고양이가 냉기 줄기로 <b>빙결</b>🧊 → 불꽃 강아지가 쏘면 <b>산산조각</b> (일반 적 즉사, 파편이 옆 적을 얼려 연쇄) · 반쯤 언 적에게 불 = <b>증기 폭발</b> · 화상 적에게 얼음 = 증기 폭발 · 화상 적에게 전사 강타 = <b>화염 분쇄</b><br>
      반응으로 협동 게이지를 채우고, 붙어서 <b>둘이 동시에 궁극기</b> → 합체 궁극기 <b>극한의 소용돌이</b></div>
    ${dev && !touch ? '<div class="tips dev">[개발 모드] Tab: 키보드+마우스가 조작할 캐릭터 전환 · F2: 방의 적 제거 · F3: 다음 방 · F4: 게이지 가득</div>' : ''}
`;
  // 🏷️ 이름: 적는 동안 게임 단축키가 눌리지 않게
  const nameIn = el.querySelector('.name-in') as HTMLInputElement;
  nameIn.value = settings.name;
  nameIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') nameIn.blur(); });
  nameIn.addEventListener('keyup', (e) => e.stopPropagation());
  nameIn.addEventListener('input', () => { settings.name = nameIn.value.trim().slice(0, 8); saveSettings(); });
  el.querySelector('.continue')?.addEventListener('click', () => onStart('continue'));
  el.querySelector('.solo')!.addEventListener('click', () => onStart('solo'));
  el.querySelector('.duo')!.addEventListener('click', () => onStart('duo'));
  el.querySelector('.online')!.addEventListener('click', () => onStart('online'));
  el.querySelector('.codexbtn')!.addEventListener('click', () => onStart('codex'));
  el.querySelector('.openbtn')!.addEventListener('click', () => onStart('opening'));
  el.querySelector('.endbtn')?.addEventListener('click', () => onStart('ending'));
  el.querySelector('.metabtn')?.addEventListener('click', () => onStart('meta'));
  el.querySelector('.hardbtn')?.addEventListener('click', () => onStart('hard'));
  parent.appendChild(el);
  return el;
}

export function resultScreen(parent: HTMLElement, s: Stats, players: Player[], cleared: boolean, touch: boolean, best: Set<RecordKey>, onRestart: () => void, stars = 0) {
  const nb = (k: RecordKey) => (best.has(k) ? ' <span class="newrec">신기록!</span>' : '');
  const R = records.get();
  const el = h('div', 'overlay result');
  const t = Math.floor(s.time);
  // 이번 판에 일어난 반응만 (반응 종류가 많아서)
  const rows = REACTION_DEFS.filter((d) => s.reactions[d.id] > 0).map((d) => `<tr class="rr ${d.cls}"><td>${d.kr} <small>${d.name}</small></td><td>${s.reactions[d.id]}회</td></tr>`).join('') || '<tr><td>원소 반응</td><td>0회</td></tr>';
  el.innerHTML = `
    <h1>${cleared ? '승리!' : '게임 오버'}</h1>
    ${cleared ? `<div class="ending">악마의 문이 닫혔다. 공명의 샘이 다시 맑게 흐르기 시작했다.<br><small>클리어 시간 ${fmtTime(s.time)}${nb('fastestClear')}</small></div>` : ''}
    <table>
      <tr><td>도달 지역</td><td>${regionOf(s.floor).name} <small>(${s.floor}곳째)</small>${nb('bestFloor')}</td></tr>
      <tr><td>처치 수</td><td>${s.kills}${nb('mostKills')}</td></tr>
      <tr><td>최대 연속 처치</td><td>${s.maxStreak ?? 0}${nb('maxStreak')}</td></tr>
      <tr><td>모은 동전</td><td>${s.coinsEarned ?? 0}${nb('mostCoins')}</td></tr>
      ${s.bestFloorTime ? `<tr><td>가장 빨리 돌파한 지역</td><td>${fmtTime(s.bestFloorTime)}${nb('fastestFloor')}</td></tr>` : ''}
      ${rows}
      <tr><td>${josa(players[0]?.displayName ?? 'P1', '이/가')} 부활시킨 횟수</td><td>${s.revives[0]}</td></tr>
      <tr><td>${josa(players[1]?.displayName ?? 'P2', '이/가')} 부활시킨 횟수</td><td>${s.revives[1]}</td></tr>
      <tr><td>최대 산산조각 연쇄</td><td>${s.maxChain ?? 0}연쇄${nb('maxChain')}</td></tr>
      <tr><td>플레이 시간</td><td>${Math.floor(t / 60)}분 ${t % 60}초</td></tr>
    </table>
    <div class="stars">🔮 공명 조각 +${stars} <small>(보유 ${meta.stars} · 학교 마을의 공명의 샘과 가게에서 쓴다)</small></div>
    <div class="records">이 기기 최고 기록 · 지역 ${R.bestFloor}곳 · 처치 ${R.mostKills} · 연속 ${R.maxStreak} · 동전 ${R.mostCoins}${R.fastestFloor ? ` · 최단 지역 돌파 ${fmtTime(R.fastestFloor)}` : ''}</div>
    <div class="start">${touch ? '화면을 눌러 다시 시작' : 'Space / 패드 A 를 눌러 다시 시작'}</div>`;
  setTimeout(() => el.addEventListener('click', onRestart), 600);
  parent.appendChild(el);
  return el;
}

/** 🔮 공명의 샘: 공명 조각으로 다음 판부터 계속 남는 능력을 산다 */
export function metaScreen(parent: HTMLElement, onClose: () => void) {
  const el = h('div', 'overlay codex meta');
  const draw = () => {
    const items = (Object.keys(CONFIG.meta.items) as MetaId[]).map((id) => {
      const it = CONFIG.meta.items[id];
      const lv = meta.level(id), max = it.costs.length, cost = meta.nextCost(id);
      const val = it.unit === '%' ? `+${Math.round(it.per * lv * 100)}%` : it.unit ? `+${it.per * lv}${it.unit}` : lv ? '있음' : '없음';
      const pips = Array.from({ length: max }, (_, i) => `<i class="${i < lv ? 'on' : ''}"></i>`).join('');
      return `<div class="mcard${cost === null ? ' max' : ''}" data-id="${id}">
        <div class="micon">${it.icon}</div>
        <div class="mbody"><div class="cname">${it.name} <span class="pips">${pips}</span></div><div class="cdesc">${it.desc} · 지금 ${val}</div></div>
        <button class="mbuy"${cost === null || cost > meta.stars ? ' disabled' : ''}>${cost === null ? '최대' : `🔮 ${cost}`}</button></div>`;
    }).join('');
    el.innerHTML = `<h2>⛲ 공명의 샘 <small>🔮 공명 조각 ${meta.stars}</small></h2>
      <div class="sub">판이 끝날 때마다 공명 조각을 받는다 (지나온 지역 · 처치 · 동전 · 클리어). 샘에 바친 힘은 다음 판부터 계속 남는다. 조각은 마을 가게에서도 쓴다</div>
      <div class="mlist">${items}</div>
      <button class="mode cclose">닫기</button>`;
    el.querySelectorAll<HTMLElement>('.mcard').forEach((c) => c.querySelector('.mbuy')!.addEventListener('click', () => {
      if (meta.buy(c.dataset.id as MetaId)) { sfx('pick'); draw(); } else sfx('blocked', 0.5);
    }));
    el.querySelector('.cclose')!.addEventListener('click', close);
  };
  const close = () => { el.remove(); onClose(); };
  draw();
  parent.appendChild(el);
  return { el, close };
}

/** 예/아니오 확인 창 (새로하기 덮어쓰기 등). Esc·아니오 = 취소 */
export function confirmBox(parent: HTMLElement, text: string, yes: string, onYes: () => void, onNo: () => void = () => {}) {
  const el = h('div', 'overlay confirm');
  el.innerHTML = `<div class="confirm-box"><p>${text}</p><div class="row"><button class="mode cyes">${yes}</button><button class="mode cno">취소</button></div></div>`;
  const close = (ok: boolean) => {
    el.remove();
    window.removeEventListener('keydown', key, true);
    sfx('ui');
    if (ok) onYes(); else onNo();
  };
  const key = (e: KeyboardEvent) => {
    if (e.code === 'Escape') { e.stopPropagation(); close(false); }
    else if (e.code === 'Enter' || e.code === 'Space') { e.stopPropagation(); e.preventDefault(); close(true); }
  };
  el.querySelector('.cyes')!.addEventListener('click', () => close(true));
  el.querySelector('.cno')!.addEventListener('click', () => close(false));
  window.addEventListener('keydown', key, true);
  parent.appendChild(el);
  return el;
}
