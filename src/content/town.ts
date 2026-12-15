import type { RegionId } from './regions';

// 🏫 학교 마을: 구한 주민이 돌아와 가게를 연다. 아직 못 구한 주민의 가게는 불이 꺼져 있다.

export type StallKind = 'portal' | 'forge' | 'shop' | 'skins' | 'ice' | 'garden' | 'mail' | 'observatory' | 'fountain' | 'well';

export interface StallDef {
  kind: StallKind;
  /** 이 가게를 여는 주민의 지역 (없으면 처음부터 열려 있음) */
  region?: RegionId;
  title: string;
  icon: string;
  /** 바닥 위치 (마을 한가운데 = 공명의 샘) */
  x: number; z: number;
  color: number;
  /** 불이 켜졌을 때 인사 / 꺼졌을 때 안내 */
  hello: string;
  dark: string;
}

export const STALLS: StallDef[] = [
  { kind: 'fountain', title: '공명의 샘', icon: '⛲', x: 0, z: 0, color: 0x6ad0ff,
    hello: '판이 끝날 때마다 모이는 공명 조각으로, 다음 판의 우리를 조금씩 강하게 만든다.', dark: '' },
  { kind: 'portal', region: 'temple', title: '출발 포탈', icon: '🌀', x: 0, z: -8, color: 0xb080ff,
    hello: '해: 준비됐니? 달: 둘이 함께 들어가. 손 놓지 말고.', dark: '포탈은 혼자서도 돌아간다. 지키던 너구리 남매는 아직 신전에 있다.' },
  { kind: 'forge', region: 'forge', title: '고쇠 대장간', icon: '⚒️', x: -6.5, z: -4.5, color: 0xff8a3a,
    hello: '고쇠: …곰돌이는 잘 지내니. 아티팩트를 가져와라. 이번엔 제대로 두드려 주마.', dark: '불 꺼진 대장간. 망치가 그대로 걸려 있다.' },
  { kind: 'shop', region: 'oasis', title: '해바라기 상점', icon: '🛍️', x: 6.5, z: -4.5, color: 0xffd060,
    hello: '해바라기: 대상단이 모은 물건이야. 무서워하지 말고 골라 봐… 다들 나를 무서워하지만.', dark: '천막이 접혀 있다. 모래 냄새만 남았다.' },
  { kind: 'skins', region: 'crystal', title: '찬란 꾸미기 가게', icon: '💎', x: -8.5, z: 1.5, color: 0xd890ff,
    hello: '찬란: 이번엔 아무도 다치지 않는 것만 만들어. 예쁜 것만.', dark: '깨진 거울 조각이 진열대에 흩어져 있다.' },
  { kind: 'ice', region: 'icehouse', title: '꽁꽁 빙수 가게', icon: '🍧', x: 8.5, z: 1.5, color: 0x9ae0ff,
    hello: '꽁꽁: 빙수 한 그릇 가져가렴. 위험할 때 먹으면 힘이 날 거다. 아내가 좋아하던 맛이지.', dark: '얼음 상자가 닫혀 있다. 성에가 잔뜩 꼈다.' },
  { kind: 'garden', region: 'rabbit', title: '보름의 정원', icon: '🌷', x: -6, z: 6.5, color: 0x90e070,
    hello: '보름: 콩이가 돌아오면 앉을 자리를 만들어 두는 중이야. 너희도 쉬었다 가.', dark: '가시덩굴이 말라 붙은 빈 정원.' },
  { kind: 'mail', region: 'crow', title: '까옥 우체통', icon: '📮', x: 6, z: 6.5, color: 0x6a7aa0,
    hello: '까옥: 날개는 다쳤지만 편지는 모을 수 있어. 너희 앞으로 온 게 있다.', dark: '우체통 입구가 거미줄로 막혀 있다.' },
  { kind: 'well', title: '깊은 우물', icon: '🕳️', x: 11, z: -8.5, color: 0x4a3a6a,
    hello: '샘 아래로 이어진 검은 우물. 그 안에서 또 하나의 눈이 우리를 보고 있다. 더 깊이 내려갈수록 위험하지만, 얻는 것도 크다.',
    dark: '돌 뚜껑이 단단히 덮여 있다. 아래에서 아주 작은 물소리가 난다… (악마의 문을 닫고 나면 열린다)' },
  { kind: 'observatory', region: 'crane', title: '두루 관측실', icon: '🔭', x: -11, z: -8.5, color: 0x8ab0e0,
    hello: '두루: (깊이 잠들어 있다. 숨소리가 고르다.)', dark: '관측실 문이 잠겨 있다. 폭풍 탑 쪽 하늘이 어둡다.' },
];

/** 📮 까옥 우체통: 구한 주민이 보낸 편지 (지역마다 하나) */
export const LETTERS: Partial<Record<RegionId, { from: string; text: string }>> = {
  rabbit: { from: '보름', text: '산들아, 친구들아. 엄마는 이제 덩굴을 무서워하지 않아. 콩이 이름을 바람에 실어 보내 줘서 고마워. 언젠가 꼭 같이 정원에 앉자.' },
  icehouse: { from: '꽁꽁', text: '거짓 목소리를 믿은 늙은이를 구해 줘서 고맙다. 얼음창고는 다시 차갑다. 그게 맞는 거겠지.' },
  forge: { from: '고쇠', text: '곰돌아. 원소가 없는 건 약점이 아니었다. 아빠가 틀렸다. 네 방패가 제일 단단하다.' },
  temple: { from: '해와 달', text: '(두 글씨체가 번갈아 쓰여 있다) 아직 서로 얼굴을 잘 못 봐. 그래도 편지는 같이 써. 고마워.' },
  crane: { from: '두루 (토리가 대신 씀)', text: '스승님은 아직 주무세요. 하지만 기록장 마지막 장에 "토리라면 끝까지 볼 것이다"라고 적혀 있었어요.' },
  oasis: { from: '해바라기', text: '가족들이 조금씩 다시 말을 걸어. 너희 덕분이야. 상점에 좋은 걸 남겨 둘게.' },
  crystal: { from: '찬란', text: '내가 만든 열쇠로 문이 열렸다는 걸 알아. 그래서 이번엔 너희를 지키는 것만 만들 거야.' },
  crow: { from: '까옥', text: '찌릿, 이제 내가 못 나는 대신 네가 날아 줘. 마지막 편지는 직접 전해 줄게.' },
};
