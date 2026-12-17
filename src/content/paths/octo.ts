// 🐙 말랑의 두 갈래 길: A 물대포(세게 꿰뚫고 가리기) · B 물결(밀어내고 가두기). 수치는 config.paths.octo.
import { CONFIG } from '../../config';
import { waterJet, bigWave, inkCloud, bubbleTrap, tidalWave, whirlpool } from '../../skills/octoSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const OCTO_PATH: CharPath = {
  names: ['물대포', '물결'],
  icons: ['🌊', '🫧'],
  ally: 'b',
  full: ['기본 물방울이 적을 꿰뚫고 지나간다', '젖은 적이 짝에게 맞으면 말랑 궁극기가 더 빨리 찬다'],
  opt(lv, side, p, mate): PathOpt {
    const O = CONFIG.paths.octo, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '물대포', icon: '🌊', desc: '줄 위의 적을 모두 꿰뚫고 밀어내는 굵은 물줄기', skill: waterJet }
        : { name: '큰 물결', icon: '🌊', desc: '앞쪽 부채꼴 적을 적시며 밀어낸다', skill: bigWave };
      case 2: return A
        ? { name: '먹물', icon: '🦑', desc: '원 안 적이 앞을 못 보고 젖는다', skill: inkCloud }
        : { name: '거품 감옥', icon: '🫧', desc: '원 안 적을 거품에 가둬 잠깐 못 움직이게', skill: bubbleTrap };
      case 3: {
        const jet = pick(p, 1) !== 'b';
        return A
          ? { name: '더 센 물', icon: '💥', desc: `${jet ? '물대포' : '큰 물결'} 피해 +${pc(O.power3)}` }
          : jet ? { name: '물대포 한 줄 더', icon: '➕', desc: `물대포가 ${O.more3}줄 더 나간다` } : { name: '먼 물결', icon: '↔️', desc: `큰 물결 거리 ×${O.far3}` };
      }
      case 4: return A
        ? { name: '물보라', icon: '💦', desc: `물방울 ${O.spray4.every}발마다 한 발은 맞은 자리에 물보라` }
        : { name: '촉촉함', icon: '💧', desc: `말랑이 적신 적은 짝에게 맞을 때 피해 +${pc(CONFIG.passives.octo.mul)}` };
      case 5: return A
        ? { name: '해일', icon: '🌊', desc: '큰 물벽이 앞으로 밀고 나가며 모두 적신다', skill: tidalWave }
        : { name: '소용돌이', icon: '🌀', desc: '원 안 적을 가운데로 끌어당기며 계속 피해', skill: whirlpool };
      case 6: {
        const ink = pick(p, 2) !== 'b';
        return A
          ? { name: '넓게', icon: '⭕', desc: `${ink ? '먹물' : '거품 감옥'} 범위 ×${O.area6}` }
          : { name: '진하게', icon: '💪', desc: `${ink ? '먹물 시간·피해' : '거품 피해'} ×${O.power6}` };
      }
      case 7: return A
        ? { name: '두 방울', icon: '💧', desc: '물방울이 한 번에 두 발' }
        : { name: '큰 방울', icon: '🫧', desc: `물방울 크기·피해 ×${O.big7}` };
      case 8: {
        const [who, st2] = mateWord(mate);
        return A
          ? { name: '틈 노리기', icon: '🔍', desc: `${who}의 ${st2}에 걸린 적에게 말랑 피해 +${pc(O.mate8)}` }
          : { name: '깊은 물', icon: '🌊', desc: `젖음 시간 ×${O.wet8} — ${who}의 반응을 더 쉽게` };
      }
      case 9: return A
        ? { name: '흠뻑', icon: '💦', desc: `젖은 적에게 말랑 피해 +${pc(O.wet9)}` }
        : { name: '마음 잇기', icon: '🤝', desc: `젖은 적을 짝이 때리면 말랑 궁극기 게이지 +${O.ult9}` };
      default: return A
        ? { name: '큰 파도', icon: '🌊', desc: `궁극기 피해 ×${O.ult10}` }
        : { name: '긴 물결', icon: '🫧', desc: `궁극기 크기·지속 ×${O.long10}` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    if (p.tree.has('L4b')) out.push('passive');
    return out;
  },
};
