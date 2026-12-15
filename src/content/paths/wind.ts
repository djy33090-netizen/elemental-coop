// 🍃 산들의 두 갈래 길: A 칼바람(베고 끌어당기기) · B 순풍(짝을 빠르게). docs/skilltree.md 표 그대로.
import { CONFIG } from '../../config';
import { gale, tornado, stormEye } from '../../skills/windSkills';
import { windPath, featherJump, songOfWind } from '../../skills/pathSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const WIND_PATH: CharPath = {
  names: ['칼바람', '순풍'],
  icons: ['🌪️', '🎐'],
  ally: 'b',
  full: ['회오리가 적의 상태이상을 빨아들여 그 원소로 물듦', `쓰러진 짝을 일으킬 때 부활 속도 ${CONFIG.paths.wind.revive}배`],
  opt(lv, side, p, mate): PathOpt {
    const W = CONFIG.paths.wind, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '돌풍', icon: '💨', desc: '앞쪽 부채꼴 바람, 밀침', skill: gale }
        : { name: '순풍의 길', icon: '🎐', desc: `바람 길을 깔아 지나가는 짝이 빨라짐 (+${pc(W.path.speed)})`, skill: windPath };
      case 2: return A
        ? { name: '회오리', icon: '🌪️', desc: '움직이는 회오리가 적을 빨아들임', skill: tornado }
        : { name: '깃털 도약', icon: '🪶', desc: `둘 다 ${W.feather.time}초 떠올라 피해 무시`, skill: featherJump };
      case 3: {
        const lane = pick(p, 1) === 'b';
        return A
          ? lane ? { name: '바람 길 2개', icon: '🎐', desc: '바람 길을 두 개까지 깔 수 있다' } : { name: '돌풍 2연타', icon: '💨', desc: '돌풍이 한 번 더 분다' }
          : lane ? { name: '흘리는 바람', icon: '🍃', desc: '바람 길이 적의 투사체를 흘려보냄' } : { name: '끌어당기는 돌풍', icon: '🧲', desc: '돌풍이 적을 끌어당긴다' };
      }
      case 4: return A
        ? { name: '칼날 바람', icon: '🗡️', desc: '밀려난 적이 벽에 부딪히면 추가 피해' }
        : { name: '순풍', icon: '🍃', desc: `내 곁의 짝 이동 속도와 공격 속도 +${pc(W.breeze.atk)}` };
      case 5: return A
        ? { name: '폭풍의 눈', icon: '🌀', desc: '거대한 회오리가 주변을 썰어 냄', skill: stormEye }
        : { name: '바람의 노래', icon: '🎶', desc: `${W.song.time}초간 둘 다 재사용 대기 절반 + 빠름`, skill: songOfWind };
      case 6: {
        const fea = pick(p, 2) === 'b';
        return A
          ? fea ? { name: '도약 2회', icon: '🪶', desc: '깃털 도약을 연달아 두 번' } : { name: '회오리 2개', icon: '🌪️', desc: '회오리가 두 개 나간다' }
          : fea ? { name: '착지 충격파', icon: '💥', desc: '깃털 도약 끝에 둘 다 충격파' } : { name: '칼바람 자국', icon: '🍃', desc: '회오리가 지나간 길에 칼바람' };
      }
      case 7: return A
        ? { name: '부메랑 칼날', icon: '🪃', desc: '바람 칼날이 돌아오면서 한 번 더 벤다' }
        : { name: '느슨한 바람', icon: '🌬️', desc: '맞은 적을 짝 쪽으로 밀어 보냄' };
      case 8: {
        const [who, st] = mateWord(mate);
        return A
          ? { name: '기폭', icon: '💥', desc: `${who}의 ${st} 위에 내 바람이 닿으면 반응 범위 +${pc(W.spread8)}` }
          : { name: '시동', icon: '🎈', desc: `바람에 뜬 적은 ${who}의 공격을 치명타로 받음 (+${pc(W.crit8)})` };
      }
      case 9: return A
        ? { name: '마무리', icon: '🌬️', desc: '삼중 공명 효과를 바람이 주변 적에게 한 번 더 (3·4인)' }
        : { name: '중심', icon: '🤝', desc: '궁극기를 누르면 동료를 내 옆으로 끌어와 합심기를 바로' };
      default: return A
        ? { name: '하늘을 가르는 바람', icon: '🌀', desc: `궁극기 범위 ${W.area10}배` }
        : { name: '이름을 실은 바람', icon: '🎐', desc: `궁극기 동안 동료 모두 피해 +${pc(W.dmg10)}` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    const s1 = pick(p, 1), s2 = pick(p, 2);
    if (s1 === 'a' && p.tree.has('L3a')) out.push('up1');
    if (s1 === 'a' && p.tree.has('L3b')) out.push('v1a');
    if (s2 === 'a' && p.tree.has('L6a')) out.push('up2');
    if (p.tree.has('L4b')) out.push('passive');
    return out;
  },
};
