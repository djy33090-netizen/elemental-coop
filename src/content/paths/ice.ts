// ❄️ 빙냥의 두 갈래 길: A 얼음 칼날(저격) · B 얼음 방패(통제·지키기). docs/skilltree.md 표 그대로.
import { CONFIG } from '../../config';
import { iceSpear, iceWall, blizzard } from '../../skills/iceSkills';
import { frostLeap, icePrison, iceFort } from '../../skills/pathSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const ICE_PATH: CharPath = {
  names: ['얼음 칼날', '얼음 방패'],
  icons: ['🗡️', '🛡️'],
  ally: 'b',
  full: ['빙결된 적을 맞히면 얼음창 재사용 대기 초기화', '짝이 체력 30% 아래로 떨어지면 자동으로 얼음 보호막'],
  opt(lv, side, p, mate): PathOpt {
    const I = CONFIG.paths.ice, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '얼음창', icon: '🗡️', desc: '멀리 날아가 크게 찌름, 냉기', skill: iceSpear }
        : { name: '얼음벽', icon: '🧱', desc: '적을 막는 벽, 닿으면 냉기', skill: iceWall };
      case 2: return A
        ? { name: '서리 도약', icon: '🐾', desc: '뒤로 물러나며 발밑 빙판', skill: frostLeap }
        : { name: '얼음 감옥', icon: '🧊', desc: `한 적을 ${I.prison.time}초 가둠 (갇힌 적은 피해 +${pc(I.prison.mul)})`, skill: icePrison };
      case 3: {
        const wall = pick(p, 1) === 'b';
        return A
          ? wall ? { name: '벽 2개', icon: '🧱', desc: '얼음벽이 옆으로 하나 더 선다' } : { name: '얼음창 3갈래', icon: '🗡️', desc: '얼음창이 세 갈래로 나간다' }
          : wall ? { name: '반사벽', icon: '🪞', desc: '얼음벽에 맞은 적 투사체가 되돌아간다' } : { name: '관통 얼음창', icon: '🗡️', desc: '얼음창이 더 멀리, 더 세게 뚫고 간다' };
      }
      case 4: return A
        ? { name: '칼날 같은 추위', icon: '❄️', desc: `냉기·빙결 걸린 적에게 치명타 (피해 +${pc(I.crit)})` }
        : { name: '함께 있을 때', icon: '🤝', desc: `짝이 가까우면 냉기가 ${I.together.chill}배로 쌓여 빨리 빙결` };
      case 5: return A
        ? { name: '눈보라', icon: '🌨️', desc: '넓은 범위 냉기 폭풍', skill: blizzard }
        : { name: '얼음 성채', icon: '🏰', desc: `둘을 둘러싼 얼음 성벽 ${I.fort.time}초, 안에서 얼음·번개·바람 공격은 나감`, skill: iceFort };
      case 6: {
        const jail = pick(p, 2) === 'b';
        return A
          ? jail ? { name: '감옥 2개', icon: '🧊', desc: '한 번에 두 적을 가둔다' } : { name: '도약 2회', icon: '🐾', desc: '서리 도약을 연달아 두 번' }
          : jail ? { name: '얼음 파편', icon: '💠', desc: '감옥이 깨질 때 주변에 얼음 파편' } : { name: '도약 뒤 얼음창', icon: '🗡️', desc: '서리 도약 뒤 얼음창 하나 공짜' };
      }
      case 7: return A
        ? { name: '서리 총알', icon: '🎯', desc: `냉기 줄기가 한 줄로 좁아지고 냉기 ${I.stream.narrowChill}배` }
        : { name: '서리 안개', icon: '🌫️', desc: '냉기 줄기가 짧고 넓은 부채꼴' };
      case 8: {
        const [who, st] = mateWord(mate);
        return A
          ? { name: '시동', icon: '❄️', desc: `내가 얼린 적은 ${who}의 공격을 ${pc(I.frozenMul)} 더 아프게 받음` }
          : { name: '기폭', icon: '💥', desc: `${who}의 ${st} 위에 내 얼음이 닿으면 반응 + 즉시 빙결` };
      }
      case 9: return A
        ? { name: '마무리', icon: '💠', desc: '삼중 공명 뒤 얼음이 산산조각 폭발 (3·4인)' }
        : { name: '중심', icon: '🧊', desc: '삼중 공명 범위의 적을 모두 얼려 묶음 (3·4인)' };
      default: return A
        ? { name: '절대영도', icon: '🥶', desc: '궁극기가 끝날 때 범위 안의 적 전체 빙결' }
        : { name: '녹지 않는 성', icon: '🏰', desc: `궁극기 지속 시간 ${CONFIG.paths.ultLong}배` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    const s1 = pick(p, 1);
    if (s1 === 'a' && p.tree.has('L3a')) out.push('up1');
    if (s1 === 'a' && p.tree.has('L3b')) out.push('v1a');
    if (s1 === 'b' && p.tree.has('L3b')) out.push('v2b');
    if (pick(p, 5) === 'a' && p.tree.has('L10a')) out.push('ult+');
    return out;
  },
};
