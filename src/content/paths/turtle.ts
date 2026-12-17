// 🐢 토닥의 두 갈래 길: A 샘물(낫게 하기) · B 등껍질(지켜 주기). 수치는 config.paths.turtle.
import { CONFIG } from '../../config';
import { healingSpring, shellRoll, waterGuard, shellHide, lifeRain, turtleFort } from '../../skills/turtleSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const TURTLE_PATH: CharPath = {
  names: ['샘물', '등껍질'],
  icons: ['⛲', '🐚'],
  ally: 'a',
  full: ['치유 방울이 적을 꿰뚫고 지나간다', '치유 방울 회복량이 두 배'],
  opt(lv, side, p, mate): PathOpt {
    const O = CONFIG.paths.turtle, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '치유의 샘', icon: '⛲', desc: '원 안 동료는 낫고, 적은 젖으며 피해', skill: healingSpring }
        : { name: '등껍질 굴리기', icon: '🐢', desc: '앞으로 굴러가며 부딪힌 적을 밀어낸다', skill: shellRoll };
      case 2: return A
        ? { name: '물 방패', icon: '🛡️', desc: '나와 가까운 짝에게 보호막', skill: waterGuard }
        : { name: '등껍질 숨기', icon: '🐚', desc: '나에게 큰 보호막 + 주변 적 밀어내기', skill: shellHide };
      case 3: {
        const spring = pick(p, 1) !== 'b';
        return A
          ? { name: '더 세게', icon: '💥', desc: `${spring ? '샘 회복·피해' : '굴리기 피해'} +${pc(O.power3)}` }
          : { name: '더 크게', icon: '↔️', desc: `${spring ? '샘 반지름' : '굴러가는 거리'} ×${O.big3}` };
      }
      case 4: return A
        ? { name: '진한 방울', icon: '💧', desc: `치유 방울 회복량 ×${O.heal4}` }
        : { name: '느긋한 곁', icon: '🌿', desc: `토닥 ${CONFIG.passives.turtle.range}칸 안 짝은 초당 ${CONFIG.passives.turtle.heal} 회복` };
      case 5: return A
        ? { name: '생명의 비', icon: '🌧️', desc: '주변 동료 크게 회복, 쓰러진 동료는 일으킨다', skill: lifeRain }
        : { name: '거북 요새', icon: '🏯', desc: '모든 동료에게 보호막 + 주변 적 밀어내기·기절', skill: turtleFort };
      case 6: return A
        ? { name: '두꺼운 막', icon: '🛡️', desc: `보호막 양 ×${O.shield6}` }
        : { name: '단단하게', icon: '💪', desc: `${pick(p, 2) !== 'b' ? '물 방패 시간' : '등껍질 밀어내기 피해'} ×${O.power6}` };
      case 7: return A
        ? { name: '두 방울', icon: '💧', desc: '치유 방울이 한 번에 두 발' }
        : { name: '넓은 방울', icon: '🫧', desc: `치유 방울이 짝을 스치는 거리 ×${O.reach7}` };
      case 8: {
        const [who, st2] = mateWord(mate);
        return A
          ? { name: '틈 노리기', icon: '🔍', desc: `${who}의 ${st2}에 걸린 적에게 토닥 피해 +${pc(O.mate8)}` }
          : { name: '응원', icon: '📣', desc: `토닥에게 회복받은 ${who}의 피해 +${pc(O.cheer8.mul)} (${O.cheer8.time}초)` };
      }
      case 9: return A
        ? { name: '흠뻑', icon: '💦', desc: `젖은 적에게 토닥 피해 +${pc(O.wet9)}` }
        : { name: '마음 잇기', icon: '🤝', desc: '짝을 회복시킨 만큼 토닥 궁극기 게이지가 찬다' };
      default: return A
        ? { name: '큰 축복', icon: '✨', desc: `궁극기 효과 ×${O.ult10}` }
        : { name: '오래 가는 축복', icon: '⏳', desc: `궁극기 크기·지속 ×${O.long10}` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    if (p.tree.has('L4b')) out.push('passive');
    return out;
  },
};
