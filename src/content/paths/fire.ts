// 🔥 불멍의 두 갈래 길: A 태우는 불(공격) · B 데우는 불(지키기·지원). docs/skilltree.md 표 그대로.
import { CONFIG } from '../../config';
import { fireball, flameDash, meteor } from '../../skills/fireSkills';
import { emberShield, bonfire, phoenixWings } from '../../skills/fireTree';
import type { CharPath, PathOpt, Side } from './index';
import type { Player } from '../../players/Player';
import type { TreeFlag } from '../skilltree';

const pc = (m: number) => `${Math.round(Math.abs(m - 1) * 100)}%`;
const pick = (p: Player, lv: number): Side | null => (p.tree.has(`L${lv}a` as TreeFlag) ? 'a' : p.tree.has(`L${lv}b` as TreeFlag) ? 'b' : null);

/** 짝의 원소에 따라 바뀌는 말: [짝이 거는 상태, 터지는 반응] */
const MATE_WORD: Record<string, [string, string]> = {
  ice: ['냉기', '증기 폭발'], lightning: ['감전', '플라스마 연쇄'], earth: ['압박', '용암화'], wind: ['휩쓸림', '화염 회오리'], none: ['강타', '화염 분쇄'],
};

export const FIRE_PATH: CharPath = {
  names: ['태우는 불', '데우는 불'],
  icons: ['🔥', '🧡'],
  ally: 'a',
  full: ['메테오 뒤 유성우 / 불사조의 불길 2배', '궁극기를 쓰는 동안 쓰러진 짝 즉시 부활'],
  opt(lv, side, p, mate): PathOpt {
    const F = CONFIG.paths.fire, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '화염구', icon: '☄️', desc: '터지는 불덩이, 범위 화상', skill: fireball }
        : { name: '불씨 방패', icon: '🛡️', desc: '짝에게 불꽃 보호막. 막을 때 주변 적 화상', skill: emberShield };
      case 2: return A
        ? { name: '불길 대시', icon: '💨', desc: '지나간 자리에 불길', skill: flameDash }
        : { name: '모닥불', icon: '🏕️', desc: '놓은 자리에서 둘 다 천천히 회복, 들어온 적 화상', skill: bonfire };
      case 3: {
        const shield = pick(p, 1) === 'b';
        return A
          ? shield ? { name: '둘 다 방패', icon: '🛡️', desc: '불씨 방패를 짝과 나 둘 다 받는다' } : { name: '화염구 2연발', icon: '☄️', desc: '화염구가 두 발 나간다' }
          : shield ? { name: '터지는 방패', icon: '💥', desc: '불씨 방패가 깨질 때 폭발한다' } : { name: '불장판', icon: '🔥', desc: `화염구가 터진 자리에 ${CONFIG.tree.fire.pitTime}초 불장판` };
      }
      case 4: return A
        ? { name: '점화', icon: '💥', desc: '화상 걸린 적을 쓰러뜨리면 폭발' }
        : { name: '온기', icon: '🧡', desc: `내 근처 짝이 받는 피해 ${pc(F.warm.mul)} 감소` };
      case 5: return A
        ? { name: '메테오', icon: '🌋', desc: '거대한 운석', skill: meteor }
        : { name: '불사조의 날개', icon: '🐦‍🔥', desc: `불새가 둘을 감싸 ${F.phoenix.time}초 무적, 지나간 길에 불길`, skill: phoenixWings };
      case 6: {
        const fire = pick(p, 2) === 'b';
        return A
          ? fire ? { name: '모닥불 둘', icon: '🏕️', desc: '모닥불을 두 개까지 놓을 수 있다' } : { name: '대시 2회 충전', icon: '💨', desc: '불길 대시를 연달아 두 번' }
          : fire ? { name: '지키는 모닥불', icon: '🔥', desc: '모닥불이 다가오는 적을 밀어낸다' } : { name: '대시 끝 폭발', icon: '💥', desc: '불길 대시가 끝나는 자리에서 폭발' };
      }
      case 7: return A
        ? { name: '관통 화염탄', icon: '🔥', desc: '불꽃탄이 적을 뚫고 지나간다' }
        : { name: '따뜻한 불티', icon: '✨', desc: `불꽃탄이 짝을 스치면 체력 ${F.spark.heal} 회복` };
      case 8: {
        const [st, re] = MATE_WORD[mate?.element ?? 'none'] ?? MATE_WORD.none;
        const who = mate?.displayName ?? '짝';
        return A
          ? { name: '시동', icon: '🔥', desc: `내가 불을 건 적에게 ${who}의 ${re} 피해 +${pc(F.starter)}` }
          : { name: '기폭', icon: '💥', desc: `${who}의 ${st} 위에 내 불이 닿으면 ${re} 범위 +${pc(F.detonator)}` };
      }
      case 9: return A
        ? { name: '중심', icon: '🌀', desc: '삼중 공명 때 불기둥이 적을 끌어모은다 (3·4인)' }
        : { name: '마무리', icon: '✴️', desc: `삼중 공명 피해 +${pc(F.resonance.damage)} (3·4인)` };
      default: return A
        ? { name: '불타는 마음', icon: '❤️‍🔥', desc: `궁극기 위력 +${pc(F.ultPow)}` }
        : { name: '데우는 마음', icon: '🧡', desc: `궁극기를 쓰면 짝의 궁극기 게이지 ${Math.round(F.ultGift * 100)}% 채움` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    const s1 = pick(p, 1), s2 = pick(p, 2);
    if (s1 === 'a' && p.tree.has('L3a')) out.push('up1');
    if (s1 === 'a' && p.tree.has('L3b')) out.push('v1b');
    if (s2 === 'a' && p.tree.has('L6b')) out.push('v2b');
    if (p.fullA && p.tree.has('L5a')) out.push('ult+');
    return out;
  },
};
