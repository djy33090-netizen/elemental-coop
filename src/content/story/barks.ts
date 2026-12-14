import type { CharacterId } from '../characters/types';
import type { Bark, BarkEvent } from './types';

/**
 * 전투 중 말풍선 (머리 위 1.5초). 같은 줄은 30초에 한 번만 — 수치는 config.story.
 * {p} = 동료 이름, {p:이/가}처럼 쓰면 조사까지 알맞게 붙는다. { rel } 이상일 때만 나오는 줄도 있다.
 */
export const BARKS: Record<CharacterId, Partial<Record<BarkEvent, Bark[]>>> = {
  // 루카: 다혈질, 밝음
  fire: {
    reaction: ['봤지? 완벽해!', '하하, 터졌다!', { text: '{p}, 우리 최고야!', rel: 2 }],
    shatter: ['산산조각!', '얼려 줘서 고마워, 깨는 건 내 몫!'],
    partnerDown: ['{p}! 버텨!', '{p:을/를} 건드리지 마!', { text: '{p}, 지금 일으켜 줄게!', rel: 1 }],
    revived: ['헤헤, 살았다!', { text: '역시 {p}밖에 없어.', rel: 2 }],
    lowHp: ['뜨, 뜨겁긴 내가 더 뜨거운데...', '좀 위험한데?!'],
    roomClear: ['다 태웠다!', '다음! 다음 방!'],
    bossAppear: ['덤벼!', '크다... 그래도 탄다!'],
    puzzle: ['머리 쓰는 건 {p} 담당이지?', '불 붙일 데 없나?'],
  },
  // 시엘: 차분, 건조
  ice: {
    reaction: ['계산대로.', '나쁘지 않네.', { text: '...호흡이 맞아, {p}.', rel: 2 }],
    shatter: ['깨졌네.', '얼린 보람이 있어.'],
    partnerDown: ['{p}, 일어나.', '...또야?', { text: '{p}! 지금 갈게.', rel: 2 }],
    revived: ['...고마워.', { text: '빚진 걸로 할게.', rel: 1 }],
    lowHp: ['조금 곤란하네.', '거리 벌릴게.'],
    roomClear: ['정리 끝.', '다음 방.'],
    bossAppear: ['패턴부터 볼게.', '서두르지 마.'],
    puzzle: ['장치부터 확인해.', '적부터 막고 풀자.'],
  },
  // 브론: 과묵한 노병
  warrior: {
    reaction: ['좋다.', '그거다.'],
    shatter: ['부숴라.', '박살.'],
    partnerDown: ['내 뒤로 와라, {p}.', '버텨라.'],
    revived: ['...신세 졌군.'],
    lowHp: ['아직이다.', '방패는 안 깨졌다.'],
    roomClear: ['끝났군.', '전진.'],
    bossAppear: ['내가 앞에 선다.', '십 년 만이군.'],
    puzzle: ['적은 내가 맡지.'],
  },
  // 노바: 장난스럽고 말이 빠름
  nova: {
    reaction: ['펑! 봤어 봤어?', '찌릿찌릿~!', { text: '{p}, 우리 합 미쳤다!', rel: 2 }],
    shatter: ['와 다 깨졌다!', '번개보다 빨랐어!'],
    partnerDown: ['{p}! 안 돼 안 돼 안 돼!', '잠깐만 기다려, 금방 가!'],
    revived: ['살았다! 고마워 고마워!', '다시 충전 완료!'],
    lowHp: ['어, 이거 좀 아픈데?', '배터리 부족!'],
    roomClear: ['끝! 다음은? 다음은?', '쉬운데?'],
    bossAppear: ['우와 크다! 빨리 해치우자!', '번쩍번쩍하게 가 볼까!'],
    puzzle: ['이거 누르면 뭐 돼? 눌러 볼래!'],
  },
  // 테라: 상냥하지만 고집
  terra: {
    reaction: ['땅이 기뻐해요.', '좋은 흐름이에요.', { text: '{p}, 함께라서 든든해요.', rel: 2 }],
    shatter: ['무너졌어요.', '조금 아팠겠네요.'],
    partnerDown: ['{p}, 제가 지킬게요!', '물러서지 않아요.'],
    revived: ['고마워요. 잊지 않을게요.'],
    lowHp: ['괜찮아요... 아직 버틸 수 있어요.', '뿌리는 안 뽑혀요.'],
    roomClear: ['조용해졌네요.', '다음 길로 가요.'],
    bossAppear: ['물러서지 않을 거예요.', '땅이 떨고 있어요.'],
    puzzle: ['천천히 해도 돼요. 적은 제가 막을게요.'],
  },
};
