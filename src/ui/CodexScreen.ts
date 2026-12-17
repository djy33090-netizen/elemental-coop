import { CONFIG } from '../config';
import { achievements } from '../progression/Achievements';
import { ACHIEVEMENTS } from '../content/achievements';
import { cosmetics } from '../progression/Cosmetics';
import { SKINS, PETS, PATH_SKINS } from '../content/cosmetics';
import { PATHS } from '../content/paths';
import { pathLog } from '../progression/PathLog';
import { CHARACTERS } from '../content/characters';
import { relations } from '../progression/Relations';
import { pairBond } from '../content/pairs';
import { armory } from '../progression/Armory';
import { ARTIFACTS, ARTIFACT_IDS, RARITY_NAME, artCd, artPower } from '../content/artifacts';
import { REACTION_DEFS } from '../content/reactions';
import { codex } from '../progression/Codex';
import { JOURNAL } from '../content/story/scenes';
import { REGIONS, type RegionId } from '../content/regions';
import { worldSave } from '../progression/RunSave';
import { NOTES } from '../content/buildings';
import { FOES, FOE_IDS, bossSeenKey } from '../content/foes';
import { BOSS_TEXT } from '../entities/BossFactory';
import { TRIPLES, RES_EL_COLOR, RES_EL_NAME } from '../content/resonance';
import { MID_INFO, MID_KINDS } from '../content/midbosses';
import { MERGES, mergeKey } from '../content/merges';
import { charDef } from '../content/characters';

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
  const found = NOTES.filter((n) => W.notes.includes(n.id));
  const notes = found.map((n) => `<div class="jcard note"><div class="jnum">📜 ${n.title}</div><div class="cdesc">${n.text}</div></div>`).join('');
  return `<div class="sub">토리가 적은 일지. 단서 ${clues} / ${list.length} · 구한 주민 ${saved} / ${list.length}</div><div class="cgrid jgrid">${items}</div>
    <div class="sub">📜 건물에서 찾은 쪽지 ${found.length} / ${NOTES.length}</div><div class="cgrid jgrid">${notes || '<div class="cdesc">아직 없다 — 마을 집 안의 서랍·상자·책장을 조사해 보자</div>'}</div>`;
}

/** 🤝 합체 도감: 처음 합체해 본 조합만 이름·모습·기술이 보인다 */
function mergesHtml() {
  const seen = worldSave.data.merges;
  const got = MERGES.filter((m) => seen.includes(mergeKey(m.pair[0], m.pair[1]))).length;
  const cards = MERGES.map((m) => {
    const [a, b] = m.pair.map((k) => charDef(k));
    const who = `${a.icon} ${a.name} + ${b.icon} ${b.name}`;
    if (!seen.includes(mergeKey(m.pair[0], m.pair[1]))) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">${who}</div><div class="cdesc">아직 합체해 보지 않은 조합</div></div>`;
    return `<div class="ccard"><div class="cname">🤝 ${m.name}</div><div class="ccombo">${who}</div><div class="cdesc">${m.look}</div>
      <div class="cdesc">👊 ${m.basic.desc}<br>✨ ${m.skill.name} — ${m.skill.desc}<br>🌟 ${m.ult.name} — ${m.ult.desc}</div></div>`;
  }).join('');
  return `<div class="sub">협동 게이지가 차면 🤝 합체! 둘이 한 몸이 되어 싸운다. 발견 ${got} / ${MERGES.length}</div><div class="cgrid">${cards}</div>`;
}

const hex = (c: number) => '#' + c.toString(16).padStart(6, '0');

/** ✨ 공명 목록: 발견한 삼중 공명만 이름·설명이 보인다 (사중 합심기는 짝마다 이름) */
function resonanceHtml() {
  const seen = worldSave.data.res;
  const cards = TRIPLES.map((t) => seen.includes(t.id)
    ? `<div class="ccard" style="--c:${hex(RES_EL_COLOR[t.els[0]])}"><div class="cname">✨ ${t.name}</div><div class="ccombo">${t.els.map((k) => RES_EL_NAME[k]).join(' + ')}</div><div class="cdesc">${t.desc}</div></div>`
    : `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">? + ? + ?</div><div class="cdesc">아직 일으킨 적 없는 공명</div></div>`).join('');
  return `<div class="sub">서로 다른 셋(동료 포함)의 원소 셋이 한 적에게 겹치면 터진다. 발견 ${TRIPLES.filter((t) => seen.includes(t.id)).length} / ${TRIPLES.length}</div><div class="cgrid">${cards}</div>`;
}

/** 👾 마물 도감: 만나 본 마물만 보인다 (지역 전용은 지역 이름도) */
function foesHtml() {
  const seen = worldSave.data.foes;
  const cards = FOE_IDS.map((id) => {
    const f = FOES[id];
    if (!seen.includes(id)) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">${f.group}</div><div class="cdesc">아직 만나지 못한 마물</div></div>`;
    const where = f.region ? ` · ${REGIONS.find((r) => r.id === f.region)?.name ?? ''}` : '';
    return `<div class="ccard"><div class="cname">${f.icon} ${f.name}</div><div class="ccombo">${f.group}${where}</div><div class="cdesc">${f.desc}</div></div>`;
  }).join('');
  // 👑 지역 보스: 만나 본 보스만, 원래 주민과 협동 기믹을 보여 준다
  const bosses = REGIONS.map((r) => {
    if (!seen.includes(bossSeenKey(r.boss))) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">👑 ${r.name}의 보스</div><div class="cdesc">아직 만나지 못한 보스</div></div>`;
    const how = r.boss === 'twins' ? '🤝 불 쪽은 얼음으로, 얼음 쪽은 불로 — 서로 바꿔 맡기' : BOSS_TEXT[r.boss].intro.slice(BOSS_TEXT[r.boss].intro.indexOf('—') + 1).trim();
    const who = r.resident ? `원래 주민: ${r.resident.icon} ${r.resident.name} (${r.resident.who})` : r.name;
    return `<div class="ccard"><div class="cname">👑 ${r.bossName}</div><div class="ccombo">${who}</div><div class="cdesc">${how}</div></div>`;
  }).join('');
  const bossSeen = REGIONS.filter((r) => seen.includes(bossSeenKey(r.boss))).length;
  // ⚔️ 중간보스: 만나면 공략법, 처치해서 전용 아티팩트를 얻으면 그것도 보인다
  const mids = MID_KINDS.map((k) => {
    const m = MID_INFO[k], a = ARTIFACTS[m.art], lv = armory.level(m.art);
    if (!seen.includes(bossSeenKey(k))) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">⚔️ 중간보스 · ${m.where}</div><div class="cdesc">아직 만나지 못한 중간보스</div></div>`;
    const reward = lv ? `🎒 ${a.icon} ${a.name} Lv${lv}` : '🎒 처치하면 전용 아티팩트 ❔';
    return `<div class="ccard mid"><div class="cname">${m.icon} ${m.name}</div><div class="ccombo">⚔️ 중간보스 · ${m.where}</div><div class="cdesc">${m.weak}</div><div class="cdesc mreward">${reward}</div></div>`;
  }).join('');
  const midSeen = MID_KINDS.filter((k) => seen.includes(bossSeenKey(k))).length;
  return `<div class="sub">👑 보스 ${bossSeen} / ${REGIONS.length}</div><div class="cgrid">${bosses}</div>
    <div class="sub">⚔️ 중간보스 ${midSeen} / ${MID_KINDS.length} — 층마다 전투방 하나에 지역에 맞는 녀석이 나온다</div><div class="cgrid">${mids}</div><div class="sub">모두 마물이 된 주민들 — 쓰러뜨리면 원래 모습으로 돌아온다. 만난 마물 ${FOE_IDS.filter((i) => seen.includes(i)).length} / ${FOE_IDS.length}</div><div class="cgrid">${cards}</div>`;
}

/** 🎒 아티팩트 도감: 가진 것만 이름·설명·레벨 */
function artsHtml() {
  const own = armory.owned();
  const cards = ARTIFACT_IDS.map((id) => {
    const d = ARTIFACTS[id], lv = armory.level(id);
    if (!lv) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">${RARITY_NAME[d.rarity]}</div><div class="cdesc">${d.rarity === 'mid' ? '어느 중간보스가 지니고 있다' : '아직 얻지 못한 아티팩트'}</div></div>`;
    return `<div class="ccard"><div class="cname">${d.icon} ${d.name} <small>Lv${lv}</small></div><div class="ccombo">${RARITY_NAME[d.rarity]} · 쿨타임 ${artCd(id)}초</div><div class="cdesc">${d.desc(artPower(id, lv))}</div></div>`;
  }).join('');
  return `<div class="sub">누구나 두 칸에 끼는 쿨타임 아이템. 모은 것 ${own.length} / ${ARTIFACT_IDS.length}</div><div class="cgrid">${cards}</div>`;
}

/** 📜 업적·💎 꾸미기·🐾 펫·💞 짝 패시브 */
function achHtml() {
  const got = achievements.data.got;
  const cards = ACHIEVEMENTS.map((a) => got.includes(a.id)
    ? `<div class="ccard"><div class="cname">${a.icon} ${a.name}</div><div class="ccombo">🔮 ${a.reward}</div><div class="cdesc">${a.desc}</div></div>`
    : `<div class="ccard unseen"><div class="cname">${a.icon} ???</div><div class="ccombo">🔮 ${a.reward}</div><div class="cdesc">${a.desc}</div></div>`).join('');
  const skins = CHARACTERS.map((c) => `${c.icon} ${[...SKINS[c.id], ...PATH_SKINS[c.id]].map((s) => cosmetics.data.skins.includes(s.id) ? `${s.icon} ${s.name}` : '❔').join(' · ')}`).join('<br>');
  const pets = PETS.map((p) => cosmetics.data.pets.includes(p.id) ? `${p.icon} <b>${p.name}</b> — ${p.desc}` : '❔ ???').join('<br>');
  const ids = CHARACTERS.map((c) => c.id), bonds: string[] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const lv = relations.level(ids[i], ids[j]), pb = pairBond(ids[i], ids[j]);
    bonds.push(`${CHARACTERS[i].icon}${CHARACTERS[j].icon} ${lv >= 3 ? `<b>${pb.name}</b> — ${pb.desc}` : `관계 ${lv}단계 (단짝이 되면 열림)`}`);
  }
  return `<div class="sub">까옥 우체통에서 보상을 받는다. 얻은 업적 ${got.length} / ${ACHIEVEMENTS.length}</div><div class="cgrid">${cards}</div>
    <div class="sub">💎 꾸미기 ${cosmetics.data.skins.length} / ${CHARACTERS.length * 5}</div><div class="cdesc">${skins}</div>
    <div class="sub">🐾 펫 ${cosmetics.data.pets.length} / ${PETS.length}</div><div class="cdesc">${pets}</div>
    <div class="sub">💞 짝 전용 패시브</div><div class="cdesc">${bonds.join('<br>')}</div>`;
}

/** 🛤️ 길 기록: 캐릭터마다 두 길을 Lv10까지 몇 번 걸었는지, 완전 각성과 그 꾸미기 */
function pathsHtml() {
  const cards = CHARACTERS.map((c) => {
    const P = PATHS[c.id];
    if (!P) return '';
    const t = pathLog.data.took[c.id] ?? [0, 0];
    const side = (k: 0 | 1) => {
      const full = pathLog.isFull(c.id, k ? 'b' : 'a'), sk = PATH_SKINS[c.id][k];
      return `<div class="cdesc">${P.icons[k]} <b>${P.names[k]}</b> — 끝까지 ${t[k]}번${full ? ` · ✨ 완주 · ${sk.icon} ${sk.name}` : ` · 완주 보상 🔒 ${sk.icon}`}</div>`;
    };
    return `<div class="ccard${t[0] + t[1] ? '' : ' unseen'}"><div class="cname">${c.icon} ${c.name}</div>${side(0)}${side(1)}</div>`;
  }).join('');
  return `<div class="sub">레벨 10까지 걸은 길. 한 길로 완전 각성(같은 쪽 ${CONFIG.paths.fullNeed}번 이상 + Lv10)하면 그 길의 꾸미기를 받는다 · 완주 ${pathLog.data.full.length} / ${CHARACTERS.length * 2}</div><div class="cgrid">${cards}</div>`;
}

/** 📖 반응 도감: 일으켜 본 반응만 이름·설명이 보이고, 나머지는 ??? */
export function codexScreen(parent: HTMLElement, onClose: () => void) {
  const el = document.createElement('div');
  el.className = 'overlay codex';
  const cards = REACTION_DEFS.map((d) => {
    if (!codex.has(d.id)) return `<div class="ccard unseen"><div class="cname">???</div><div class="ccombo">? + ?</div><div class="cdesc">아직 일으킨 적 없는 반응</div></div>`;
    return `<div class="ccard" style="--c:${hex(d.color)}"><div class="cname">${d.kr} <small>${d.name}</small></div><div class="ccombo">${d.combo}</div><div class="cdesc">${d.desc}</div></div>`;
  }).join('');
  el.innerHTML = `<div class="ctabs"><button class="ctab on" data-t="rx">📖 반응 도감 <small>${codex.count} / ${REACTION_DEFS.length}</small></button><button class="ctab" data-t="rs">✨ 공명 <small>${worldSave.data.res.length} / ${TRIPLES.length}</small></button><button class="ctab" data-t="mg">🤝 합체 <small>${MERGES.filter((m) => worldSave.data.merges.includes(mergeKey(m.pair[0], m.pair[1]))).length} / ${MERGES.length}</small></button><button class="ctab" data-t="fo">👾 마물 <small>${FOE_IDS.filter((i) => worldSave.data.foes.includes(i)).length} / ${FOE_IDS.length}</small></button><button class="ctab" data-t="ar">🎒 아티팩트 <small>${armory.owned().length} / ${ARTIFACT_IDS.length}</small></button><button class="ctab" data-t="ac">📜 업적 <small>${achievements.data.got.length} / ${ACHIEVEMENTS.length}</small></button><button class="ctab" data-t="pa">🛤️ 길 <small>${pathLog.data.full.length} / ${CHARACTERS.length * 2}</small></button><button class="ctab" data-t="jr">🔎 토리의 관찰 일지</button></div>
    <div class="cpage" data-p="rx"><div class="sub">서로 다른 두 캐릭터의 원소가 만나면 반응이 일어난다. 혼자서는 일으킬 수 없다</div>
    <div class="cgrid">${cards}</div></div>
    <div class="cpage" data-p="rs" style="display:none">${resonanceHtml()}</div>
    <div class="cpage" data-p="mg" style="display:none">${mergesHtml()}</div>
 <div class="cpage" data-p="fo" style="display:none">${foesHtml()}</div>
    <div class="cpage" data-p="ar" style="display:none">${artsHtml()}</div>
    <div class="cpage" data-p="ac" style="display:none">${achHtml()}</div>
    <div class="cpage" data-p="pa" style="display:none">${pathsHtml()}</div>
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
