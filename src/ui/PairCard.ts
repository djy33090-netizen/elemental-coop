// 짝 반응 안내 카드: 이번 짝이 낼 수 있는 원소 반응을 '누가 먼저 걸고 → 누가 터뜨리는지' 그림으로 보여 준다.
// 일시정지 메뉴와 야영(출발 전) 화면에 나온다. 반응 목록은 content/reactions.ts의 PAIR_REACTIONS 데이터에서 온다.
import { charDef, type CharacterId } from '../content/characters';
import { REACTIONS, pairReactions, type IceHitter, type ReactionId } from '../content/reactions';
import type { Element } from '../status/Status';
import { josa } from './josa';

const ICON: Record<string, string> = { fire: '🔥', ice: '❄️', lightning: '⚡', earth: '🪨', wind: '🌀', water: '💧', heavy: '🛡️' };
/** 원소마다 적에게 거는 상태이상 이름 */
const STATUS: Record<string, string> = { fire: '화상', ice: '냉기', lightning: '감전', earth: '압박', wind: '휩쓸림', water: '젖음' };

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** 반응 하나를 '먼저 → 다음' 줄로 */
function howTo(id: ReactionId, a: { name: string; tag: IceHitter }, b: { name: string; tag: IceHitter }) {
  const who = (x: { name: string; tag: IceHitter }) => `${ICON[x.tag]} <b>${x.name}</b>`;
  // 곰돌 강타는 언제나 터뜨리는 쪽
  const [first, second] = a.tag === 'heavy' ? [b, a] : [a, b];
  if (id === 'shatter') {
    const ice = first.tag === 'ice' ? first : second, other = ice === first ? second : first;
    return `${who(ice)} 빙결(얼리기) → ${who(other)} ${other.tag === 'heavy' ? '강타' : '불'}로 깨기`;
  }
  if (id === 'frostbreak') return `${who(first)} 냉기(얼기 전) → ${who(second)} 강타`;
  if (id === 'vapor') {
    const fire = first.tag === 'fire' ? first : second, ice = fire === first ? second : first;
    return `${who(fire)} 불길 바닥 → ${who(ice)} 서리 폭발`;
  }
  if (second.tag === 'heavy') return `${who(first)} ${STATUS[first.tag]} → ${who(second)} 강타로 터뜨리기`;
  return `${who(first)} ${STATUS[first.tag]} → ${who(second)} 맞히기 <small>(반대 순서도 OK)</small>`;
}

export function pairCardHtml(kinds: CharacterId[]) {
  if (kinds.length < 2) return '';
  const [A, B] = kinds.map((k) => charDef(k));
  const tag = (id: CharacterId, el: Element): IceHitter => (id === 'warrior' || id === 'owl' || id === 'raccoon' ? 'heavy' : el);
  const a = { name: A.name, tag: tag(A.id, A.element) }, b = { name: B.name, tag: tag(B.id, B.element) };
  const ids = pairReactions(a.tag, b.tag);
  if (!ids.length) return '';
  const rows = ids.map((id) => {
    const R = REACTIONS[id];
    return `<div class="pc-row"><span class="pc-name" style="color:${hex(R.color)}">${R.kr}</span><span class="pc-how">${howTo(id, a, b)}</span></div>`;
  }).join('');
  return `<div class="paircard"><div class="pc-title">${josa(A.name, '과/와')} ${josa(B.name, '이/가')} 낼 수 있는 반응</div>${rows}<div class="pc-foot">한 사람이 상태이상을 걸고, 다른 사람이 맞혀야 터진다 · 적 머리 위 테두리가 남은 시간</div></div>`;
}
