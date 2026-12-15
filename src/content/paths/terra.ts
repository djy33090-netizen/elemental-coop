// 🌰 토리의 두 갈래 길: A 지진(넓게 무너뜨리기) · B 뿌리(버티며 지형 만들기). docs/skilltree.md 표 그대로.
import { CONFIG } from '../../config';
import { fissure, earthArmor, collapse } from '../../skills/earthSkills';
import { stonePillar, rockfall, stoneFortress } from '../../skills/pathSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const TERRA_PATH: CharPath = {
  names: ['지진', '뿌리'],
  icons: ['⛰️', '🌱'],
  ally: 'b',
  full: ['균열이 지나간 자리에 잠깐 뜨거운 틈 (불이 없어도)', '바위 기둥 곁에 서 있으면 적의 투사체가 닿지 않음'],
  opt(lv, side, p, mate): PathOpt {
    const T = CONFIG.paths.terra, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '균열', icon: '⛰️', desc: '앞으로 나아가는 땅 갈라짐, 압박', skill: fissure }
        : { name: '바위 기둥', icon: '🗿', desc: '원하는 곳에 바위 (벽·디딤돌, 강에는 징검다리)', skill: stonePillar };
      case 2: return A
        ? { name: '바위 낙하', icon: '☄️', desc: '하늘에서 큰 바위', skill: rockfall }
        : { name: '대지 갑옷', icon: '🛡️', desc: '나와 곁의 짝에게 돌 갑옷', skill: earthArmor };
      case 3: {
        const pil = pick(p, 1) === 'b';
        return A
          ? pil ? { name: '기둥 2개', icon: '🗿', desc: '바위 기둥이 두 개씩 솟는다' } : { name: '균열 2갈래', icon: '⛰️', desc: '균열이 두 갈래로 갈라진다' }
          : pil ? { name: '띄우는 기둥', icon: '🚀', desc: '기둥이 솟을 때 위의 적을 띄우고 기절' } : { name: '끝에서 폭발', icon: '💥', desc: '균열 끝에서 바위가 둥글게 터진다' };
      }
      case 4: return A
        ? { name: '땅울림', icon: '📳', desc: `압박 걸린 적이 많을수록 피해 증가 (하나마다 +${Math.round(T.quake.per * 100)}%)` }
        : { name: '뿌리내리기', icon: '🌱', desc: '멈춰 있으면 받는 피해 감소, 곁의 짝도' };
      case 5: return A
        ? { name: '붕괴', icon: '🏔️', desc: '넓은 범위 지진', skill: collapse }
        : { name: '돌의 요새', icon: '🏯', desc: `둘을 감싸는 바위벽 ${T.fortress.time}초, 안의 적 기절`, skill: stoneFortress };
      case 6: {
        const armor = pick(p, 2) === 'b';
        return A
          ? armor ? { name: '둘 다 갑옷', icon: '🛡️', desc: '갑옷을 짝도 같은 크기로, 더 멀리' } : { name: '바위 3개', icon: '☄️', desc: '바위가 세 개 떨어진다' }
          : armor ? { name: '갑옷 파편', icon: '💥', desc: '갑옷이 끝날 때 돌 파편이 터진다' } : { name: '굴러가는 바위', icon: '🪨', desc: '떨어진 바위가 앞으로 굴러간다' };
      }
      case 7: return A
        ? { name: '바위 산탄', icon: '🪨', desc: `짧은 거리에 작은 돌 ${T.shotgun.count}개` }
        : { name: '씨앗 탄', icon: '🌰', desc: '떨어진 자리에 가시 덩굴, 밟은 적 압박' };
      case 8: {
        const [who, st] = mateWord(mate);
        return A
          ? { name: '기폭', icon: '💥', desc: `${who}의 ${st} 위에 내 땅이 닿으면 반응 피해 +${pc(T.react8)}` }
          : { name: '시동', icon: '🪨', desc: `압박 걸린 적은 ${who}의 공격을 ${pc(T.press8)} 더 받음` };
      }
      case 9: return A
        ? { name: '마무리', icon: '🕳️', desc: '삼중 공명 자리가 무너져 움푹 패임 (3·4인)' }
        : { name: '중심', icon: '🪨', desc: '삼중 공명 둘레를 바위로 둘러 적을 묶음 (3·4인)' };
      default: return A
        ? { name: '무너지는 땅', icon: '🏔️', desc: '궁극기 두 번 (요새는 기절 2배)' }
        : { name: '꺾이지 않는 뿌리', icon: '💚', desc: `궁극기를 쓴 뒤 ${T.heal10.time}초 동안 둘 다 회복` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    const s1 = pick(p, 1), s2 = pick(p, 2);
    if (s1 === 'a' && p.tree.has('L3a')) out.push('up1');
    if (s1 === 'a' && p.tree.has('L3b')) out.push('v1a');
    if (s2 === 'b' && p.tree.has('L6a')) out.push('v2b');
    if (s2 === 'b' && p.tree.has('L6b')) out.push('up2');
    if (p.tree.has('L4b')) out.push('passive');
    if (pick(p, 5) === 'a' && p.tree.has('L10a')) out.push('ult+');
    return out;
  },
};
