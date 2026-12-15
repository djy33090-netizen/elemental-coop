// ⚡ 찌릿의 두 갈래 길: A 번개 속도(휘젓기) · B 전기 함정(설치·장악). docs/skilltree.md 표 그대로.
import { CONFIG } from '../../config';
import { lightningStrike, blink, chainStorm } from '../../skills/lightningSkills';
import { shockTrap, lightningRod, stormFence } from '../../skills/pathSkills';
import { pc, pick, mateWord } from './common';
import type { CharPath, PathOpt } from './index';
import type { TreeFlag } from '../skilltree';

export const NOVA_PATH: CharPath = {
  names: ['번개 속도', '전기 함정'],
  icons: ['⚡', '🪤'],
  ally: 'a',
  full: ['적을 처치할 때마다 점멸 재사용 대기 절반', '설치물(덫·피뢰침) 최대 수 2배'],
  opt(lv, side, p, mate): PathOpt {
    const N = CONFIG.paths.nova, A = side === 'a';
    switch (lv) {
      case 1: return A
        ? { name: '낙뢰', icon: '🌩️', desc: '지정한 곳에 번개 한 줄기, 감전', skill: lightningStrike }
        : { name: '전기 덫', icon: '🪤', desc: `밟으면 터지는 덫 설치 (최대 ${N.trap.max}개)`, skill: shockTrap };
      case 2: return A
        ? { name: '점멸', icon: '✨', desc: '짧은 거리 순간이동 (강을 건널 수 있음)', skill: blink }
        : { name: '피뢰침', icon: '📍', desc: '꽂아 두면 주변에 번개가 주기적으로 떨어짐', skill: lightningRod };
      case 3: {
        const trap = pick(p, 1) === 'b';
        return A
          ? trap ? { name: '덫 5개', icon: '🪤', desc: `덫을 ${N.trap.max3a}개까지 깔 수 있다` } : { name: '낙뢰 2줄기', icon: '🌩️', desc: '낙뢰가 옆에 한 번 더 떨어진다' }
          : trap ? { name: '끌어당기는 덫', icon: '🧲', desc: '덫이 터지면 주변 적을 끌어당김' } : { name: '연쇄 낙뢰', icon: '⛓️', desc: '낙뢰가 감전된 적에게 두 배로 튀어 연쇄' };
      }
      case 4: return A
        ? { name: '과충전', icon: '🔋', desc: `${N.overcharge.dist}칸 움직이면 다음 공격 피해 +${pc(N.overcharge.mul)}` }
        : { name: '정전기장', icon: '🔌', desc: '설치물 근처에서 짝이 때린 적은 감전' };
      case 5: return A
        ? { name: '번개 폭풍', icon: '⛈️', desc: '번개가 무작위로 쏟아지는 폭풍', skill: chainStorm }
        : { name: '뇌운 기둥', icon: '🌩️', desc: `설치물과 찌릿을 잇는 전기 울타리 ${N.fence.time}초`, skill: stormFence };
      case 6: {
        const rod = pick(p, 2) === 'b';
        return A
          ? rod ? { name: '피뢰침 2개', icon: '📍', desc: '피뢰침을 두 개까지 꽂는다' } : { name: '점멸 2회', icon: '✨', desc: '점멸을 연달아 두 번' }
          : rod ? { name: '번개 실어 주기', icon: '⚡', desc: '피뢰침 범위에서 짝이 때린 적은 감전' } : { name: '점멸 자리 덫', icon: '🪤', desc: '점멸로 떠난 자리에 전기 덫' };
      }
      case 7: return A
        ? { name: '튀는 스파크', icon: '⚡', desc: `번개 구슬이 옆 적에게 ${N.bounce}번 더 튄다` }
        : { name: '돌아다니는 구슬', icon: '🔮', desc: '느리고 멀리 가며 적을 뚫는 전기 구슬' };
      case 8: {
        const [who, st] = mateWord(mate);
        return A
          ? { name: '기폭', icon: '💥', desc: `${who}의 ${st} 위에 내 번개가 닿으면 반응이 옆 적에게도 번짐` }
          : { name: '시동', icon: '🪤', desc: `내 설치물 근처에서 ${who}가 일으킨 반응은 한 번 더 터짐` };
      }
      case 9: return A
        ? { name: '마무리', icon: '⛓️', desc: `삼중 공명 뒤 번개가 다른 적 ${N.chain9}에게 연쇄 (3·4인)` }
        : { name: '중심', icon: '📍', desc: '합심기 자리에 피뢰침 자동 설치' };
      default: return A
        ? { name: '질주하는 번개', icon: '⚡', desc: '궁극기 번개 수 2배 (울타리는 피해 2배)' }
        : { name: '끝나지 않는 폭풍', icon: '⛈️', desc: `궁극기 지속 시간 ${CONFIG.paths.ultLong}배` };
    }
  },
  derive(p) {
    const out: TreeFlag[] = [];
    const s1 = pick(p, 1), s2 = pick(p, 2);
    if (s1 === 'a' && p.tree.has('L3a')) out.push('up1');
    if (s2 === 'a' && p.tree.has('L6a')) out.push('v2b');
    if (s2 === 'a' && p.tree.has('L6b')) out.push('up2');
    if (pick(p, 5) === 'a' && p.tree.has('L10a')) out.push('ult+');
    return out;
  },
};
