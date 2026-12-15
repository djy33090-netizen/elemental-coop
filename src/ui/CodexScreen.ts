import { REACTION_DEFS } from '../content/reactions';
import { codex } from '../progression/Codex';
import { JOURNAL } from '../content/story/scenes';
import { REGIONS, type RegionId } from '../content/regions';
import { worldSave } from '../progression/RunSave';

/** 🔎 토리의 관찰 일지: 단서 8개 · 구한 주민 · 주민별 사연 (판을 넘어 쌓인다) */
function journalHtml() {
  const W = worldSave.data;
  const list = REGIONS.filter((r) => JOURNAL[r.id as RegionId]);
  const clues = list.filter((r) => W.clues.includes(r.id)).length, saved = list.filter((r) => W.rescued.includes(r.id)).length;
  const items = list.map((r, i) => {
    const j = JOURNAL[r.id as RegionId]!, got = W.clues.includes(r.id), res = W.rescued.includes(r.id);
    if (!got && !res) return `<div class="jcard unseen"><div class="jnum">단서 ${i + 1}</div><div class="cname">???</div><div class="cdesc">${r.name}에 가 보지 못했다</div></div>`;
    return `<div class="jcard"><div class="jnum">단서 ${i + 1} · ${r.name}</div>
      <div class="cname">${r.resident?.icon ?? ''} ${r.resident?.name ?? ''} <small>${r.resident?.who ?? ''}</small></div>
      <div class="jclue">🔎 ${j.clue}</div>
      <div class="cdesc">${j.story}</div><div class="cdesc after">${j.after}</div></div>`;
  }).join('');
  return `<div class="sub">토리가 적은 일지. 단서 ${clues} / ${list.length} · 구한 주민 ${saved} / ${list.length}</div><div class="cgrid jgrid">${items}</div>`;
}

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** 📖 반응 도감: 일으켜 본 반응만 이름·설명이 보이고, 나머지는 ??? */
export function codexScreen(parent: HTMLElement, onClose: () => void) {
  const el = document.createElement('div');
  el.className = 'overlay codex';
  const cards = REACTION_DEFS.map((d) => {
    if (!codex.has(d.id)) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">? + ?</div><div class="cdesc">아직 일으킨 적 없는 반응</div></div>`;
    return `<div class="ccard" style="--c:${hex(d.color)}"><div class="cname">${d.kr} <small>${d.name}</small></div><div class="ccombo">${d.combo}</div><div class="cdesc">${d.desc}</div></div>`;
  }).join('');
  el.innerHTML = `<div class="ctabs"><button class="ctab on" data-t="rx">📖 반응 도감 <small>${codex.count} / ${REACTION_DEFS.length}</small></button><button class="ctab" data-t="jr">🔎 토리의 관찰 일지</button></div>
    <div class="cpage" data-p="rx"><div class="sub">서로 다른 두 캐릭터의 원소가 만나면 반응이 일어난다. 혼자서는 일으킬 수 없다</div>
    <div class="cgrid">${cards}</div></div>
    <div class="cpage" data-p="jr" style="display:none">${journalHtml()}</div>
    <button class="mode cclose">닫기</button>`;
  el.querySelectorAll<HTMLElement>('.ctab').forEach((b) => b.addEventListener('click', () => {
    el.querySelectorAll('.ctab').forEach((x) => x.classList.toggle('on', x === b));
    el.querySelectorAll<HTMLElement>('.cpage').forEach((pg) => { pg.style.display = pg.dataset.p === b.dataset.t ? '' : 'none'; });
  }));
  const close = () => { el.remove(); onClose(); };
  el.querySelector('.cclose')!.addEventListener('click', close);
  parent.appendChild(el);
  return { el, close };
}
