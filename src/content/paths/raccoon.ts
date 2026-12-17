// 🦝 까불의 두 갈래 길: A 함정꾼(함정·깜짝 상자) · B 폭죽꾼(연막·재주넘기). 수치는 config.paths.raccoon.
import { CONFIG } from '../../config';
import { bananaTrap, smokeBomb, surpriseBox, flipFlop, fireworks, parade } from '../../skills/raccoonSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const RACCOON_PATH: CharPath = {
  names: ['함정꾼', '폭죽꾼'],
  icons: ['🍌', '🎆'],
  ally: 'b',
  full: ['폭죽이 맞은 자리에서 한 번 더 터진다', '짝의 반응을 터뜨릴 때마다 궁극기 게이지가 찬다'],
  opt(lv, side, p, mate): PathOpt {
    const O = CONFIG.paths.raccoon, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '바나나 함정', icon: '🍌', desc: '밟은 적이 미끄러져 기절하고 폭죽이 터진다', skill: bananaTrap }
        : { name: '연막탄', icon: '💨', desc: '원 안 적이 앞을 못 보고 헤맨다', skill: smokeBomb };
      case 2: return A
        ? { name: '깜짝 상자', icon: '🎁', desc: '잠시 뒤 열리며 주변 적을 끌어당기고 터진다', skill: surpriseBox }
        : { name: '재주넘기', icon: '🤸', desc: '뒤로 넘으며 떠난 자리에 폭죽을 남긴다', skill: flipFlop };
      case 3: {
        const trap = pick(p, 1) !== 'b';
        return A
          ? { name: '더 세게', icon: '💥', desc: `${trap ? '바나나 함정' : '연막탄'} 피해 +${pc(O.power3)}` }
          : trap ? { name: '함정 하나 더', icon: '➕', desc: `바나나 함정을 ${O.more3}개 더 놓는다` } : { name: '넓은 연막', icon: '⭕', desc: `연막 범위 ×${O.area3}` };
      }
      case 4: return A
        ? { name: '큰 폭죽', icon: '🧨', desc: `폭죽 ${O.big4.every}발마다 한 발은 크게 터진다` }
        : { name: '약 올리기', icon: '😜', desc: `기절했거나 앞을 못 보는 적에게 까불 피해 +${pc(CONFIG.passives.raccoon.mul)}` };
      case 5: return A
        ? { name: '불꽃놀이', icon: '🎆', desc: '원 안에 폭죽이 쏟아져 터진다', skill: fireworks }
        : { name: '폭죽 행진', icon: '🎊', desc: '한동안 가까운 적에게 폭죽을 계속 던진다', skill: parade };
      case 6: {
        const box = pick(p, 2) !== 'b';
        return A
          ? { name: '넓게', icon: '⭕', desc: `${box ? '깜짝 상자 범위' : '재주넘기 폭죽 개수'} ×${O.area6}` }
          : { name: '세게', icon: '💪', desc: `${box ? '깜짝 상자' : '재주넘기 폭죽'} 피해 ×${O.power6}` };
      }
      case 7: return A
        ? { name: '두 발', icon: '🎉', desc: '폭죽이 한 번에 두 발' }
        : { name: '튕기는 폭죽', icon: '↪️', desc: `폭죽이 다른 적에게 ${O.bounce7}번 튕긴다` };
      case 8: {
        const [who, st2] = mateWord(mate);
        return A
          ? { name: '틈 노리기', icon: '🔍', desc: `${who}의 ${st2}에 걸린 적에게 까불 피해 +${pc(O.mate8)}` }
          : { name: '오래 넘어지기', icon: '🍌', desc: `까불이 주는 기절 시간 ×${O.stun8}` };
      }
      case 9: return A
        ? { name: '불티', icon: '✨', desc: `폭죽 터짐 피해 +${O.spark9}` }
        : { name: '마음 잇기', icon: '🤝', desc: `${mateWord(mate)[0]}의 반응을 터뜨리면 궁극기 게이지 +${O.ult9}` };
      default: return A
        ? { name: '대축제', icon: '🎇', desc: `궁극기 피해 ×${O.ult10}` }
        : { name: '끝없는 축제', icon: '🎊', desc: `궁극기 발수·지속 ×${O.long10}` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    if (p.tree.has('L4b')) out.push('passive');
    return out;
  },
};
