// 🦉 콕콕의 두 갈래 길: A 명사수(꿰뚫고 정조준) · B 깃털 바람(짝의 원소를 실어 함께). 수치는 config.paths.owl.
import { CONFIG } from '../../config';
import { pierceShot, tripleVolley, owlEye, wingLeap, moonShot, arrowRain } from '../../skills/owlSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const OWL_PATH: CharPath = {
  names: ['명사수', '깃털 바람'],
  icons: ['🎯', '🪶'],
  ally: 'b',
  full: ['기본 화살이 적을 꿰뚫고 지나간다', '모든 화살이 늘 짝의 원소를 싣는다'],
  opt(lv, side, p, mate): PathOpt {
    const O = CONFIG.paths.owl, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '꿰뚫는 화살', icon: '🏹', desc: '모아 쏜 화살이 줄 위의 적을 모두 꿰뚫는다', skill: pierceShot }
        : { name: '세 갈래 화살', icon: '🎯', desc: '부채꼴로 화살 여러 발', skill: tripleVolley };
      case 2: return A
        ? { name: '올빼미 눈', icon: '👁️', desc: `원 안 적에 표식 — 모두의 공격에 +${pc(CONFIG.owl.mark.taken)} 아프다`, skill: owlEye }
        : { name: '날개 도약', icon: '🪽', desc: '뒤로 뛰어오르고, 떠난 자리 깃털이 짝의 원소로 터진다', skill: wingLeap };
      case 3: {
        const v = pick(p, 1) === 'b';
        return A
          ? { name: '더 센 화살', icon: '💥', desc: `${v ? '세 갈래' : '꿰뚫는'} 화살 피해 +${pc(O.power3)}` }
          : { name: '화살 더', icon: '➕', desc: `${v ? '세 갈래' : '꿰뚫는'} 화살이 ${O.more3}발 더` };
      }
      case 4: return A
        ? { name: '정조준', icon: '🎯', desc: `기본 화살 ${O.aim4.every}발마다 한 발은 치명타 ×${O.aim4.crit}` }
        : { name: '원소 깃', icon: '🪶', desc: `짝이 스킬을 쓰면 다음 화살 ${CONFIG.passives.owl.charges}발에 짝의 원소가 실린다` };
      case 5: return A
        ? { name: '달빛 저격', icon: '🌙', desc: '짝의 원소를 실은 아주 센 관통 화살 여러 발', skill: moonShot }
        : { name: '화살비', icon: '🌧️', desc: '원 안에 화살이 쏟아진다 (두 발에 한 발은 짝의 원소)', skill: arrowRain };
      case 6: {
        const eye = pick(p, 2) !== 'b';
        return A
          ? { name: '넓게', icon: '⭕', desc: `${eye ? '올빼미 눈' : '날개 도약 깃털'} 범위 ×${O.area6}` }
          : { name: '세게', icon: '💪', desc: `${eye ? '표식 효과' : '깃털 피해'} ×${O.power6}` };
      }
      case 7: return A
        ? { name: '쌍화살', icon: '🪶', desc: '기본 화살이 한 번에 두 발' }
        : { name: '튕기는 화살', icon: '↪️', desc: `기본 화살이 다른 적에게 ${O.bounce7}번 튕긴다` };
      case 8: {
        const [who, st2] = mateWord(mate);
        return A
          ? { name: '틈 노리기', icon: '🔍', desc: `${who}의 ${st2}에 걸린 적에게 화살 피해 +${pc(O.mate8)}` }
          : { name: '바람 타기', icon: '🌬️', desc: `${who} 곁을 지나는 거리 ×${O.carry8.radius} · 실린 화살 피해 +${pc(O.carry8.damage)}` };
      }
      case 9: return A
        ? { name: '원소 폭발', icon: '💥', desc: '원소가 실린 화살이 맞은 자리에 작은 원소 폭발' }
        : { name: '마음 잇기', icon: '🤝', desc: `원소가 실린 화살이 맞으면 그 원소의 짝 궁극기 게이지 +${O.ult9}` };
      default: return A
        ? { name: '보름달', icon: '🌕', desc: `궁극기 피해 ×${O.ult10}` }
        : { name: '끝없는 깃털', icon: '🪶', desc: `궁극기 지속·발수 ×${O.long10}` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    if (p.tree.has('L4b')) out.push('passive');
    return out;
  },
};
