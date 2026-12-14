import { REACTION_DEFS } from '../content/reactions';
import { codex } from '../progression/Codex';

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** 📖 반응 도감: 일으켜 본 반응만 이름·설명이 보이고, 나머지는 ??? */
export function codexScreen(parent: HTMLElement, onClose: () => void) {
  const el = document.createElement('div');
  el.className = 'overlay codex';
  const cards = REACTION_DEFS.map((d) => {
    if (!codex.has(d.id)) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">? + ?</div><div class="cdesc">아직 일으킨 적 없는 반응</div></div>`;
    return `<div class="ccard" style="--c:${hex(d.color)}"><div class="cname">${d.kr} <small>${d.name}</small></div><div class="ccombo">${d.combo}</div><div class="cdesc">${d.desc}</div></div>`;
  }).join('');
  el.innerHTML = `<h2>📖 반응 도감 <small>${codex.count} / ${REACTION_DEFS.length}</small></h2>
    <div class="sub">서로 다른 두 캐릭터의 원소가 만나면 반응이 일어난다. 혼자서는 일으킬 수 없다</div>
    <div class="cgrid">${cards}</div>
    <button class="mode cclose">닫기</button>`;
  const close = () => { el.remove(); onClose(); };
  el.querySelector('.cclose')!.addEventListener('click', close);
  parent.appendChild(el);
  return { el, close };
}
