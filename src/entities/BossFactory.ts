import { FrostColossus, MagmaLord, StormWarden, type FloorBoss } from './Bosses';
import { makeNewBoss, type NewBossKind } from './Bosses2';
import { Noctar } from './Noctar';
import { CONFIG } from '../config';
import type { Enemy } from './Enemy';

// 보스 만들기 (Bosses.ts ↔ Bosses2.ts가 서로 부르지 않게 따로 둔다)

export type FloorBossKind = 'colossus' | 'magma' | 'warden' | 'king' | NewBossKind;
export const FLOOR_BOSS_KINDS: FloorBossKind[] = ['colossus', 'magma', 'warden', 'king', 'thorn', 'sandqueen', 'mirrorlord', 'shade', 'principal'];
export function makeFloorBoss(kind: FloorBossKind): FloorBoss {
  const b = ((): FloorBoss => {
    switch (kind) {
      case 'colossus': return new FrostColossus();
      case 'magma': return new MagmaLord();
      case 'warden': return new StormWarden();
      case 'king': return new Noctar();
      default: return makeNewBoss(kind);
    }
  })();
  growBoss(b);
  return b;
}

/** 보스는 크게: 모습·높이는 config.bosses.size배, 몸 반지름은 sizeRadius배 */
export function growBoss(b: Enemy) {
  b.sizeMul *= CONFIG.bosses.size;
  b.height *= CONFIG.bosses.size;
  b.radius *= CONFIG.bosses.sizeRadius;
}

/** 보스방 문구 (🤝 = 둘이 나눠 맡는 협동 기믹) */
export const BOSS_TEXT: Record<FloorBossKind, { intro: string; clear: string }> = {
  colossus: { intro: '서리 거인 — 🤝 얼음 갑옷! 불·대지로 금을 내고, 짝이 강타·번개로 깨라', clear: '서리 거인 격파!' },
  magma: { intro: '용암 군주 — 🤝 용암 심장! 한 명이 식히는 동안 다른 한 명이 때려라', clear: '용암 군주 격파!' },
  warden: { intro: '폭풍 감시자 — 🤝 피뢰침 두 개를 둘이 동시에 밟아 접지하면 보호막이 꺼진다', clear: '폭풍 감시자 격파!' },
  king: { intro: '녹타르 — 여섯 원소를 모두 쓴다! 눈의 원소는 안 통하고, 반대 원소가 약점', clear: '녹타르가 쓰러졌다!' },
  thorn: { intro: '가시덩굴 어미 — 🤝 덩굴 둥지 두 개를 동시에 태우거나 베어야 본체가 드러난다', clear: '가시덩굴 어미 치유!' },
  sandqueen: { intro: '모래 벌레 여왕 — 🤝 🎯미끼가 된 쪽이 솟아오름을 피하면 여왕이 끌려 나온다. 그때 짝이 공격!', clear: '모래 벌레 여왕 치유!' },
  mirrorlord: { intro: '수정 거울 군주 — 🤝 공격을 되쏜다! 거울 둘을 동시에 깨라', clear: '수정 거울 군주 치유!' },
  shade: { intro: '그림자 사냥꾼 — 🤝 빛 안에서만 보인다. 한 명이 비추고 한 명이 공격!', clear: '그림자 사냥꾼 치유!' },
  principal: { intro: '노을 교장 — 🤝 날개의 사슬 여섯은 둘의 원소 반응으로만 끊긴다', clear: '노을 교장이 무릎을 꿇었다' },
};
