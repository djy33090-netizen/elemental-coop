// (곰돌 스킬은 Player를 상속하는 Warrior.ts에 있어 순환 import를 피하려고 p.def에서 꺼낸다)
// 🐻 곰돌의 두 갈래 길: A 돌격(뛰어들어 부수기) · B 수호(대신 받아내기). docs/skilltree.md 표 그대로.
import { CONFIG } from '../../config';
import { shieldUp, slam, guardRoar } from '../../skills/pathSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const WARRIOR_PATH: CharPath = {
  names: ['돌격', '수호'],
  icons: ['🐗', '🛡️'],
  ally: 'b',
  full: ['체력 절반 아래에서는 돌진 재사용 대기가 거의 없음', '곁의 짝은 원소가 뒤집히는 파동(역공명)에서 보호'],
  opt(lv, side, p, mate): PathOpt {
    const W = CONFIG.paths.warrior, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '돌진', icon: '🐗', desc: '앞으로 돌진해 밀쳐냄', skill: p.def.skills[1] }
        : { name: '방패 들기', icon: '🛡️', desc: `${W.guard.time}초 동안 앞쪽 공격을 막음, 막으면 다음 베기가 강타`, skill: shieldUp };
      case 2: return A
        ? { name: '내려찍기', icon: '🔨', desc: '뛰어올랐다 내려찍는 범위 공격', skill: slam }
        : { name: '도발', icon: '📣', desc: '주변 적이 나만 노림', skill: p.def.skills[2] };
      case 3: {
        const guard = pick(p, 1) === 'b';
        return A
          ? guard ? { name: '짝까지 가림', icon: '🛡️', desc: `방패를 든 동안 곁의 짝도 피해 ${pc(W.guard.mateMul)} 감소` } : { name: '돌진 2회', icon: '🐗', desc: '돌진을 연달아 두 번' }
          : guard ? { name: '되돌려 보내기', icon: '↩️', desc: '방패를 든 동안 막은 투사체를 되돌려 보냄' } : { name: '돌진 끝 기절', icon: '💫', desc: '돌진 끝에 앞쪽 적을 밀치고 기절' };
      }
      case 4: return A
        ? { name: '맹수', icon: '🐻', desc: `체력이 낮을수록 강타 피해 증가 (최대 +${Math.round(W.beast * 100)}%)` }
        : { name: '든든한 등', icon: '🧸', desc: `내 곁의 짝은 받는 피해 ${pc(W.back.mul)} 감소` };
      case 5: return A
        ? { name: '대지 가르기', icon: '⛰️', desc: '앞쪽 일직선 대균열', skill: p.def.ult }
        : { name: '수호의 포효', icon: '🦁', desc: `${W.roar.time}초간 둘 다 받는 피해 절반, 주변 적 기절`, skill: guardRoar };
      case 6: {
        const tnt = pick(p, 2) === 'b';
        return A
          ? tnt ? { name: '넓은 도발', icon: '📣', desc: `도발 범위 ${W.tauntWide}배` } : { name: '두 번 찍기', icon: '🔨', desc: '내려찍기가 한 번 더' }
          : tnt ? { name: '버티기', icon: '🛡️', desc: '도발 중 받는 피해 더 감소' } : { name: '균열', icon: '🪨', desc: `내려찍은 자리가 ${W.slam.crackT}초 갈라져 압박` };
      }
      case 7: return A
        ? { name: '연속 베기', icon: '⚔️', desc: `3타째 강타 피해 +${pc(W.finisher)}` }
        : { name: '방패 밀치기', icon: '🫸', desc: '베기가 적을 짝 쪽으로 밀어 보냄' };
      case 8: {
        const [who, st] = mateWord(mate);
        return A
          ? { name: '기폭', icon: '💥', desc: `${who}의 ${st}을(를) 강타로 터뜨릴 때 피해 +${pc(W.heavy8)}` }
          : { name: '시동', icon: '💫', desc: `기절시킨 적에게 ${who}의 원소가 ${W.stunned8}배로 쌓임` };
      }
      case 9: return A
        ? { name: '마무리', icon: '💥', desc: '삼중 공명 뒤 강타 폭발 한 번 더 (3·4인)' }
        : { name: '중심', icon: '🛡️', desc: `합심기 동안 동료 모두 ${W.fusionGuard}초 무적` };
      default: return A
        ? { name: '부수는 자', icon: '⛰️', desc: `궁극기 길이 ${CONFIG.paths.ultLong}배 (대지 가르기는 세 갈래)` }
        : { name: '지키는 자', icon: '💚', desc: `궁극기가 끝날 때 둘 다 체력 ${W.ultHeal} 회복` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    const s1 = pick(p, 1), s2 = pick(p, 2);
    if (s1 === 'a' && p.tree.has('L3a')) out.push('up1');
    if (s1 === 'a' && p.tree.has('L3b')) out.push('v1b');
    if (s2 === 'b' && p.tree.has('L6b')) out.push('up2');
    if (pick(p, 5) === 'a' && p.tree.has('L10a')) out.push('ult+');
    return out;
  },
};
