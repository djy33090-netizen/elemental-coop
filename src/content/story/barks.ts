import type { CharacterId } from '../characters/types';
import type { Bark, BarkEvent } from './types';

/**
 * 전투 말풍선 (머리 위 1.5초). 같은 줄은 30초에 한 번만 — 수치는 config.story.
 * 지금은 전쟁 중이다: 마물은 모두 이웃이고, 쓰러뜨리는 것이 곧 치유다. 말투는 부록 C.
 * {p} = 동료 이름, {p:이/가}처럼 쓰면 조사까지 알맞게 붙는다. { rel } 이상일 때만 나오는 줄도 있다.
 */
const COMMON: Partial<Record<BarkEvent, Bark[]>> = {
  allyJoin: ['와 줬구나! 같이 막자!', '여긴 우리가 지켰어, 앞으로 가!'],
  defense: ['서쪽 방어선 뚫렸어!', '바리케이드 조금만 더 버텨!', '습격이 또 와!'],
  rescue: ['아이들이 아직 안에 있어!', '이쪽으로! 내 뒤에 붙어!'],
  heal: ['돌아와… 제발 돌아와.', '괜찮아, 이제 괜찮아.'],
  triple: ['셋이 맞췄어!', '이게 공명이야!'],
  rage: ['…진정해. 내 손 잡아.'],
};

const own: Record<CharacterId, Partial<Record<BarkEvent, Bark[]>>> = {
  // 불멍: 반말, 짧고 힘참
  fire: {
    reaction: ['지금! 같이!', '{p}, 네 원소에 맞출게!', { text: '{p}, 우리 불 따뜻하지?!', rel: 2 }],
    shatter: ['깨졌어! 이제 돌아와!', '얼려 줘서 고마워!'],
    partnerDown: ['{p}! 일어나, 혼자 두지 마!', '{p:을/를} 건드리지 마!'],
    revived: ['살았다! 고마워!', { text: '역시 {p}밖에 없어!', rel: 2 }],
    lowHp: ['아직… 아직 괜찮아!', '불이 꺼지면 안 돼…!'],
    roomClear: ['다들 돌아왔지? 그렇지?!', '다음 마을! 서두르자!'],
    bossAppear: ['…저 사람도 우리 이웃이야.', '꼭 데려갈 거야!'],
    puzzle: ['길만 열면 돼! 빨리!', '불 붙일 데 없어?!'],
  },
  // 빙냥: 짧고 담담
  ice: {
    reaction: ['…맞췄어.', '…지금.', { text: '…호흡이 맞아, {p}.', rel: 2 }],
    shatter: ['…돌아와.', '얼음이 풀릴 거야.'],
    partnerDown: ['{p}. 일어나.', '…혼자 두지 마.', { text: '{p}! 지금 갈게.', rel: 2 }],
    revived: ['…고마워.', { text: '…빚진 걸로 할게.', rel: 1 }],
    lowHp: ['…아직 괜찮아.', '거리 벌릴게.'],
    roomClear: ['…다음.', '…다친 데 없어?'],
    bossAppear: ['…패턴부터 볼게.', '…저 안에 누가 있어.'],
    puzzle: ['…장치부터 확인해.', '적부터 막고 풀자.'],
  },
  // 곰돌: 느긋하고 다정, 조심스럽게
  warrior: {
    reaction: ['같이 하니까 되네…', '{p}, 고마워.'],
    shatter: ['조금만 참아요, 금방 풀려요.', '미안해요… 금방 끝나요.'],
    partnerDown: ['{p}, 내 뒤로 와. 내가 막을게.', '{p}! 일어날 수 있겠어?'],
    revived: ['…고마워. 정말로.'],
    lowHp: ['아직… 아직 괜찮아.', '방패는 아직 안 깨졌어.'],
    roomClear: ['다들 괜찮아요?', '어디 아픈 데는 없어?'],
    bossAppear: ['내가 앞에 서도 될까?', '…원소가 없어도 막을 수는 있어.'],
    puzzle: ['적은 내가 맡을게. 천천히 해.'],
  },
  // 찌릿: 장난스럽고 빠름. 슬플 땐 말을 멈춘다
  nova: {
    reaction: ['펑! 봤지 봤지?', '{p}, 네 원소에 맞출게!', { text: '헤헤, 우리 합 좋다!', rel: 2 }],
    shatter: ['에이, 금방 풀려… 풀릴 거야.', '번개보다 빨랐지?'],
    partnerDown: ['{p}! 안 돼, 일어나!', '에이, 농담이지? {p}!'],
    revived: ['살았다! 고마워 고마워!', '헤헤… 다시 충전 완료.'],
    lowHp: ['에이, 이 정도는… 아, 아프다.', '배터리 부족…'],
    roomClear: ['다음! 빨리 다음!', '헤헤… 다들 괜찮은 거 맞지?'],
    bossAppear: ['에이, 저렇게 클 필요는… 없는데.', '번쩍하게 데려오자!'],
    puzzle: ['이거 누르면 뭐 돼? 눌러 볼래!'],
  },
  // 토리: 꼼꼼하고 걱정 많음
  terra: {
    reaction: ['조, 좋아! 지금 흐름 좋아!', '{p}, 네 원소에 맞출게!', { text: '{p}, 같이라서 덜 무서워.', rel: 2 }],
    shatter: ['다, 다친 데 없게… 조심히.', '돌아올 거야. 기록해 둘게.'],
    partnerDown: ['{p}! 자, 잠깐만, 지금 갈게!', '{p}, 혼자 두지 않을 거야!'],
    revived: ['고마워… 진짜로.'],
    lowHp: ['괘, 괜찮아… 아직 버틸 수 있어.', '뿌리는 안 뽑혀.'],
    roomClear: ['자, 잠깐만. 다친 데 없지? 확인해 볼게.', '다음 길은 왼쪽이 안전해.'],
    bossAppear: ['저, 저 사람… 일지에 적어 둔 사람이야.', '무서워도… 안 물러서.'],
    puzzle: ['자, 잠깐만. 순서대로 하자.', '적은 내가 막을게, 천천히 해.'],
  },
  // 산들: 밝고 부드러움, 바람·노래 비유
  wind: {
    reaction: ['바람 타고 퍼졌어!', '{p}, 네 원소에 맞출게!', { text: '{p}, 우리 노래가 잘 맞네.', rel: 2 }],
    shatter: ['바람아, 데려와 줘.', '괜찮아, 이제 괜찮아.'],
    partnerDown: ['{p}! 일어나, 혼자 두지 마!', '바람아, {p:을/를} 지켜 줘!'],
    revived: ['바람처럼 돌아왔어.', { text: '{p}, 고마워. 진짜로.', rel: 2 }],
    lowHp: ['바람이… 조금 차가워.', '아직… 아직 괜찮아.'],
    roomClear: ['괜찮아, 바람이 아직 따뜻해.', '콩이도… 어디선가 듣고 있겠지.'],
    bossAppear: ['…노래가 하나도 안 들려.', '바람 따라가자, 데려올 수 있어.'],
    puzzle: ['바람으로 풀 수 있으면 좋을 텐데~', '{p}, 이건 네 차례야!'],
  },
};

export const BARKS: Record<CharacterId, Partial<Record<BarkEvent, Bark[]>>> = Object.fromEntries(
  (Object.keys(own) as CharacterId[]).map((k) => [k, { ...COMMON, ...own[k] }]),
) as Record<CharacterId, Partial<Record<BarkEvent, Bark[]>>>;
