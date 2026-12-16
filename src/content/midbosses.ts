import type { ArtifactId } from './artifacts';

// 👑 중간보스 정보 (도감·안내·전용 아티팩트). 실제 행동은 entities/MidBosses.ts, 수치는 CONFIG.mid
export type MidBossKind = 'vinehunter' | 'frostalpha' | 'magmaturtle';

export interface MidBossInfo { name: string; icon: string; where: string; tip: string; weak: string; art: ArtifactId }

export const MID_INFO: Record<MidBossKind, MidBossInfo> = {
  vinehunter: {
    name: '덩굴 사냥꾼', icon: '🌿', where: '숲 · 수정 지역',
    tip: '🌿 중간보스 덩굴 사냥꾼! 발밑 초록 원은 피하고, 기습 뒤 휘청일 때 때려라',
    weak: '땅속에 숨었다가 등 뒤에서 기습 — 기습 직후 어지러워 휘청일 때가 기회', art: 'vineHeart',
  },
  frostalpha: {
    name: '서리 늑대 우두머리', icon: '🐺', where: '얼음 · 폭풍 지역',
    tip: '🐺 중간보스 서리 늑대 우두머리! 돌진은 옆으로 — 세 번 달린 뒤 지칠 때가 기회',
    weak: '세 번 연속 돌진은 옆으로 피하고, 헉헉대며 지쳤을 때 몰아치기', art: 'wolfFang',
  },
  magmaturtle: {
    name: '용암 거북', icon: '🐢', where: '용암 · 사막 · 어둠 · 학교 지역',
    tip: '🐢 중간보스 용암 거북! 구를 땐 단단하다 — 뒤집혔을 때 몰아쳐라',
    weak: '구르는 동안은 거의 안 아프다 — 멈추고 뒤집히면 피해 2배', art: 'magmaShell',
  },
};
export const MID_KINDS = Object.keys(MID_INFO) as MidBossKind[];
