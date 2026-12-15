import type { Scene } from './types';

/**
 * 큐비아 이야기: 사원소탑과 원소의 유적, 침묵한 원소의 왕.
 * 장면은 불멍·빙냥이 함께일 때 대화로, 다른 조합이면 summary 한 줄로 보여 준다.
 * 같은 장면은 처음 한 번만 (이 기기에 기억).
 */
const LC = ['fire', 'ice'] as Scene['cast'];

export const SCENES: Scene[] = [
  {
    id: 'f1_start', trigger: 'floorStart', floor: 1, cast: LC,
    summary: '큐비아의 사원소탑이 깨어났다. 원소의 왕이 침묵한 이유를 찾아, 두 꼬마 동물 영웅이 원소의 유적으로 들어선다.',
    lines: [
      { speaker: 'narrator', text: '큐비아 — 모든 것이 네모난 블록으로 이루어진 세계.' },
      { speaker: 'narrator', text: '세계 한가운데 선 사원소탑이 깨어나자, 불·얼음·번개·대지의 힘이 땅 위로 새어 나오기 시작했다.' },
      { speaker: 'fire', emotion: 'happy', text: '드디어 원소의 유적 입구야! 빙냥, 떨려?' },
      { speaker: 'ice', text: '떨리는 건 네 목소리야, 불멍.' },
      { speaker: 'fire', emotion: 'angry', text: '아니거든! ...조금 신났을 뿐이야.' },
      { speaker: 'ice', text: '탑 꼭대기의 원소의 왕이 침묵한 지 석 달. 수호자들이 날뛰는 이유를 알아내는 게 우리 일이야.' },
      { speaker: 'fire', emotion: 'smug', text: '그리고 가는 길에 전부 태워 버리는 게 내 일이고.' },
      { speaker: 'ice', emotion: 'tired', text: '...얼려 둘게. 네가 태울 수 있게.' },
      { speaker: 'fire', emotion: 'happy', text: '역시 너랑 오길 잘했어.', condition: (c) => c.rel >= 2 },
      { speaker: 'ice', text: '...알아.', condition: (c) => c.rel >= 2 },
    ],
  },
  {
    id: 'f1_boss', trigger: 'bossIntro', floor: 1, cast: LC,
    summary: '탑의 문지기, 쌍둥이 원소 수호자가 길을 막는다. 불은 얼음으로, 얼음은 불로!',
    lines: [
      { speaker: 'narrator', text: '탑의 문지기 — 쌍둥이 원소 수호자.' },
      { speaker: 'ice', emotion: 'surprised', text: '불과 얼음이 한 몸처럼 움직여... 우리랑 닮았네.' },
      { speaker: 'fire', emotion: 'smug', text: '그럼 우리가 더 잘 맞는다는 걸 보여 주면 되지!' },
      { speaker: 'ice', text: '불 수호자는 내가, 얼음 수호자는 네가. 서로 바꿔서 맡아.' },
    ],
  },
  {
    id: 'f1_clear', trigger: 'bossClear', floor: 1, cast: LC,
    summary: '수호자를 쓰러뜨리자, 십 년 전 이 탑에서 동료를 잃은 늙은 곰 전사 곰돌이 모습을 드러냈다.',
    lines: [
      { speaker: 'narrator', text: '수호자가 무너진 자리로, 낡은 방패를 든 커다란 곰이 걸어 나왔다.' },
      { speaker: 'warrior', text: '...수호자를 쓰러뜨렸군. 꼬마들이.' },
      { speaker: 'fire', emotion: 'angry', text: '꼬마라니! 곰 아저씨는 누군데?' },
      { speaker: 'warrior', text: '곰돌. 십 년 전 이 탑을 오르다 멈춘 곰이다.' },
      { speaker: 'ice', text: '왜 멈췄죠?' },
      { speaker: 'warrior', emotion: 'sad', text: '동료를 잃었다. 혼자서는 원소를 섞을 수 없으니까.' },
      { speaker: 'warrior', text: '너희라면 내 검에 원소를 입혀 줄 수 있겠지. 필요하면 불러라.' },
    ],
  },
  {
    id: 'f2_start', trigger: 'floorStart', floor: 2, cast: LC,
    summary: "유적의 벽에서 오래된 문구를 찾았다 — '네 원소가 하나일 때, 왕은 노래한다.'",
    lines: [
      { speaker: 'ice', text: "벽에 새겨진 글자... '네 원소가 하나일 때, 왕은 노래한다.'" },
      { speaker: 'fire', emotion: 'surprised', text: '왕이 노래를 해? 그럼 지금은 왜 조용한 건데?' },
      { speaker: 'ice', text: '누군가 원소를 떼어 놓은 거겠지. 노래하지 못하게.' },
      { speaker: 'fire', emotion: 'angry', text: '누가 그런 짓을!' },
      { speaker: 'ice', emotion: 'tired', text: '그걸 알아내러 온 거잖아.' },
    ],
  },
  {
    id: 'f3_start', trigger: 'floorStart', floor: 3, cast: LC,
    summary: '세 번째 지역. 공기가 점점 무거워진다.',
    lines: [
      { speaker: 'fire', emotion: 'tired', text: '빙냥... 너 손 차갑더라.' },
      { speaker: 'ice', text: '얼음 고양이니까.' },
      { speaker: 'fire', text: '아니 그게 아니라, 아까 쓰러졌을 때 일으켜 준 거. 고마워.' },
      { speaker: 'ice', emotion: 'surprised', text: '...네가 고맙다는 말을 할 줄 알았구나.', condition: (c) => c.rel >= 1 },
      { speaker: 'ice', text: '다음엔 쓰러지지 마. 무거워.', condition: (c) => c.rel < 1 },
      { speaker: 'fire', emotion: 'happy', text: '헤헤.' },
    ],
  },
  {
    id: 'f4_start', trigger: 'floorStart', floor: 4, cast: LC,
    summary: "탑 깊은 곳에서 원소의 왕의 목소리가 울렸다 — '돌아가라.'",
    lines: [
      { speaker: 'king', text: '……돌아…… 가라……' },
      { speaker: 'fire', emotion: 'surprised', text: '방금 그거 들었어?!' },
      { speaker: 'ice', emotion: 'surprised', text: '탑 전체가 말한 것 같았어.' },
      { speaker: 'ice', text: '원소의 왕... 아직 살아 있어.' },
      { speaker: 'fire', emotion: 'smug', text: '좋아, 그럼 직접 물어보면 되겠네!' },
    ],
  },
  {
    id: 'f5_clear', trigger: 'bossClear', floor: 5, cast: LC,
    summary: '다섯 번째 지역의 번개 우리에서 수다스러운 번개 여우 찌릿을 구했다.',
    lines: [
      { speaker: 'narrator', text: '번개 우리 안에서 누군가 발을 동동 구르고 있었다.' },
      { speaker: 'nova', emotion: 'happy', text: '와! 드디어 누가 왔다! 나 여기 갇힌 지 사흘, 아니 나흘? 아무튼 엄청 오래됐어!' },
      { speaker: 'fire', emotion: 'surprised', text: '누, 누구야?' },
      { speaker: 'nova', emotion: 'happy', text: '찌릿! 번개 여우! 너희가 수호자 쓰러뜨렸지? 대단해! 나도 데려가! 빠르고, 시끄럽고, 쓸모 있어!' },
      { speaker: 'ice', emotion: 'tired', text: '시끄러운 건 인정.' },
      { speaker: 'nova', emotion: 'smug', text: '번개는 반응이 빠르거든. 둘 사이에 끼면 플라즈마가 펑! 보여 줄까?' },
    ],
  },
  {
    id: 'f6_clear', trigger: 'bossClear', floor: 6, cast: LC,
    summary: '여섯 번째 지역의 정원에서 대지 다람쥐 토리를 만났다. 누군가 원소의 왕의 심장에서 원소 하나를 빼 갔다고 한다.',
    lines: [
      { speaker: 'narrator', text: '무너진 정원 한가운데, 작은 돌기둥을 쌓던 다람쥐가 꼬리를 세우며 고개를 들었다.' },
      { speaker: 'terra', text: '...여기까지 올라온 친구들은 오랜만이에요.' },
      { speaker: 'terra', text: '토리예요. 유적의 정원을 지켜요. 왕께서 잠드신 뒤로 땅이 자꾸 울어서요.' },
      { speaker: 'ice', emotion: 'surprised', text: '잠들었다고요? 침묵이 아니라?' },
      { speaker: 'terra', emotion: 'sad', text: '누군가 왕의 심장에서 원소 하나를 빼 갔어요. 그래서 노래가 멈췄어요.' },
      { speaker: 'fire', emotion: 'angry', text: '누가?!' },
      { speaker: 'terra', text: '그건 더 올라가야 알 수 있어요. 저도 같이 갈게요. 싫다고 해도 갈 거예요.' },
    ],
  },
  {
    id: 'f7_start', trigger: 'floorStart', floor: 7, cast: LC,
    summary: '왕의 목소리가 다시 들렸다. 왕의 심장까지, 이제 한 곳.',
    lines: [
      { speaker: 'king', text: '……어째서…… 다시 오는가……' },
      { speaker: 'ice', text: '우리가 여기 온 이유는 하나예요.' },
      { speaker: 'fire', emotion: 'happy', text: '당신 노래, 다시 듣고 싶거든!' },
      { speaker: 'narrator', text: '왕의 심장까지, 이제 한 곳.' },
    ],
  },
  {
    id: 'f8_start', trigger: 'floorStart', floor: 8, cast: LC,
    summary: '탑 꼭대기, 왕의 심장. 공기가 네 가지 색으로 일렁인다.',
    lines: [
      { speaker: 'narrator', text: '탑 꼭대기 — 왕의 심장. 공기가 네 가지 색으로 일렁인다.' },
      { speaker: 'ice', emotion: 'surprised', text: '불, 얼음, 번개, 대지... 그런데 하나가 자꾸 끊겨.' },
      { speaker: 'fire', text: '빼앗긴 원소 때문이지? 그래서 노래가 멈춘 거고.' },
      { speaker: 'ice', text: '왕이 원소를 붙잡지 못하고 있어. 이대로면 폭주할 거야.' },
      { speaker: 'fire', emotion: 'smug', text: '그럼 우리가 붙잡아 주면 되지. 둘이서.' },
    ],
  },
  {
    id: 'f8_boss', trigger: 'bossIntro', floor: 8, cast: LC,
    summary: '원소의 왕이 깨어났다. 왕관의 원소가 바뀔 때마다 반대 원소로 맞서야 한다!',
    lines: [
      { speaker: 'king', text: '……누구도…… 내 노래에 다가오지 마라……' },
      { speaker: 'ice', text: '왕관 색을 봐. 지금 쓰고 있는 원소는 안 통해.' },
      { speaker: 'fire', text: '불이면 네가, 얼음이면 내가! 번개랑 대지도 서로 반대야!' },
      { speaker: 'ice', emotion: 'happy', text: '...우리가 늘 하던 대로네.' },
    ],
  },
  {
    id: 'f8_clear', trigger: 'bossClear', floor: 8, cast: LC,
    summary: '원소의 왕이 깨어나 다시 노래했다. 탑에 네 원소가 돌아왔다.',
    lines: [
      { speaker: 'narrator', text: '왕관이 조용히 빛을 되찾았다. 그리고 — 아주 오래된 노래가 시작됐다.' },
      { speaker: 'king', text: '……두 개의 원소가 하나처럼 움직이는 것을, 오랜만에 보았다.' },
      { speaker: 'king', text: '빼앗긴 원소는 너희가 채워 주었다. 고맙다, 작은 친구들.' },
      { speaker: 'fire', emotion: 'happy', text: '들었어? 노래한다! 진짜로!' },
      { speaker: 'ice', emotion: 'happy', text: '응. ...같이 와서 다행이야.' },
      { speaker: 'fire', emotion: 'smug', text: '당연하지. 우리 둘이니까.' },
    ],
  },
];
