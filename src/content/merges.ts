// 🤝 합체 캐릭터 45종 (docs: 불과얼음-합체-시스템-기획).
// 조합마다 이름·외형 설명·특수 부품 + 평타·합체 스킬·합체 궁극기를 '기술 틀'로 적는다.
// 기술 틀의 실제 동작은 coop/mergeMoves.ts, 수치는 config.merge.
// 새 캐릭터를 추가하면 여기에 짝 줄만 더하면 된다 (없으면 기본 조합으로 자동 생성).
import type { CharacterId } from './characters/types';
import type { Element } from '../status/Status';

/** 평타 틀: 투사체 · 근접 베기 · 포물선 폭탄 · 조준점에 내리치기 */
export interface MergeBasic {
  t: 'shot' | 'melee' | 'lob' | 'strike';
  desc: string;
  n?: number; // 투사체 갈래 수 · 근접 연타 수
  spread?: number;
  pierce?: boolean;
  bounce?: number;
  /** 맞은 자리 작은 폭발 반경 배율 */
  pop?: number;
  /** 합체체 회복 (토닥) */
  heal?: boolean;
  /** 근접: 밀어내기 */
  push?: boolean;
  /** 근접: 마지막 타에 땅에서 가시 (반경 배율) */
  finisher?: number;
}

/** 합체 스킬·궁극기 틀 */
export type MoveT =
  | 'burst' | 'dash' | 'blink' | 'line' | 'cone' | 'zone' | 'chain' | 'pull' | 'spin' | 'mines' | 'boulder' | 'leap' | 'backleap'
  | 'rain' | 'beam' | 'storm' | 'fort' | 'quake' | 'vortex' | 'tornado';

export interface MergeMove {
  t: MoveT;
  name: string;
  desc: string;
  /** 반경 배율 · 개수 · 시간 배율 */
  r?: number; n?: number; time?: number;
  at?: 'self' | 'aim';
  pull?: boolean; push?: boolean; stun?: number; heal?: boolean; invuln?: boolean; taunt?: boolean;
  /** 지나간 자리·맞은 자리에 남는 장판 */
  linger?: boolean;
  /** 합체체를 따라다님 */
  follow?: boolean;
  /** 받는 피해 배율 (fort) */
  cut?: number;
  /** 피해 배율 */
  pow?: number;
  /** 맞은 자리 폭발 반경 배율 (boulder) */
  pop?: number;
}

export interface MergeDef {
  pair: [CharacterId, CharacterId];
  name: string;
  look: string;
  /** 특수 부품 (외형) */
  parts: string[];
  basic: MergeBasic;
  skill: MergeMove;
  ult: MergeMove;
}

export const RAINBOW: Element[] = ['fire', 'ice', 'lightning', 'earth', 'wind', 'water'];

const D = (pair: [CharacterId, CharacterId], name: string, look: string, parts: string[], basic: MergeBasic, skill: MergeMove, ult: MergeMove): MergeDef => ({ pair, name, look, parts, basic, skill, ult });

export const MERGES: MergeDef[] = [
  // ── 처음부터 있던 6명끼리 ──
  D(['fire', 'ice'], '아지랑', '몸 왼쪽은 불꽃 주황 털, 오른쪽은 서리 하늘색 털. 꼬리 끝에서 김이 피어오름', ['steam'],
    { t: 'shot', desc: '뜨거운 탄과 차가운 탄을 번갈아 쏜다 (같은 적에 둘 다 맞으면 증기 폭발)' },
    { t: 'burst', at: 'aim', n: 2, name: '온도 뒤집기', desc: '원 안 적에 불과 얼음을 연달아 → 즉시 증기 폭발' },
    { t: 'vortex', name: '극한의 소용돌이', desc: '불과 얼음이 뒤섞인 거대한 소용돌이 (원래 있던 합체 궁극기)' }),
  D(['fire', 'warrior'], '화산곰멍', '큰 곰 몸에 시바 얼굴, 등에 연기 나는 작은 화산', ['volcano'],
    { t: 'melee', n: 2, desc: '용암 주먹 2연타' },
    { t: 'dash', linger: true, name: '용암 돌진', desc: '앞으로 돌진하며 지나간 길에 용암' },
    { t: 'rain', n: 14, name: '분화', desc: '등의 화산이 터져 불덩이가 비처럼 떨어진다' }),
  D(['fire', 'nova'], '플라즈멍', '금빛과 주황이 섞인 불꽃 털, 꼬리가 번개 모양', ['bolt-tail'],
    { t: 'shot', bounce: 1, desc: '빠른 불꽃 전기탄, 맞으면 옆 적에게 튄다' },
    { t: 'blink', name: '플라즈마 점멸', desc: '순간이동, 떠난 자리와 도착한 자리가 터진다' },
    { t: 'beam', r: 1.2, name: '플라즈마 포', desc: '일직선으로 가로지르는 두꺼운 빔' }),
  D(['fire', 'terra'], '마그마다람', '금이 간 바위 갑옷, 틈새로 용암 빛', ['lava-cracks'],
    { t: 'lob', desc: '땅을 굴러가는 용암 덩이' },
    { t: 'line', n: 3, name: '마그마 기둥', desc: '앞쪽에 용암 기둥 세 개가 차례로 솟는다' },
    { t: 'beam', linger: true, name: '용암강', desc: '앞쪽에 용암 길을 깔아 닿는 적을 태운다' }),
  D(['fire', 'wind'], '화풍멍', '하얀 토끼 귀에 불꽃, 발 주변에 불 선풍', ['flame-ears'],
    { t: 'shot', pierce: true, desc: '휘어지며 날아가는 불 부메랑 (꿰뚫음)' },
    { t: 'burst', push: true, name: '불 선풍', desc: '제자리에서 돌며 불바람으로 주변 적을 밀어낸다' },
    { t: 'tornado', n: 3, name: '화염 회오리', desc: '적을 빨아들이는 불 토네이도 3개' }),
  D(['ice', 'warrior'], '빙하곰냥', '하얀 북극곰 몸에 고양이 귀, 어깨에 얼음 갑옷', ['ice-pads'],
    { t: 'melee', n: 3, finisher: 1, desc: '얼음 주먹, 마지막 타에 고드름이 솟는다' },
    { t: 'leap', name: '빙판 내려찍기', desc: '뛰어올랐다 내려찍어 주변 적을 얼린다' },
    { t: 'dash', r: 1.6, time: 2, name: '빙하 구르기', desc: '거대한 눈덩이가 되어 굴러가며 적을 얼린다' }),
  D(['ice', 'nova'], '오로라냥', '하얀 털에 초록·보라 오로라 줄무늬, 여우 꼬리 2개', ['aurora'],
    { t: 'shot', bounce: 2, desc: '얼음 바늘이 맞은 적을 전기로 이어 묶는다' },
    { t: 'chain', n: 5, name: '오로라 사슬', desc: '가까운 적 5명을 빛 사슬로 묶어 냉기와 감전' },
    { t: 'storm', stun: 0.6, name: '오로라 커튼', desc: '하늘에서 빛의 커튼이 내려와 닿는 적을 멈춘다' }),
  D(['ice', 'terra'], '서리바위', '얼음 수정이 돋은 다람쥐 꼬리, 발자국마다 서리', ['crystals'],
    { t: 'strike', desc: '땅에서 얼음 가시가 솟는다' },
    { t: 'line', n: 5, stun: 0.5, name: '얼음 가시벽', desc: '앞에 얼음 가시 벽을 세워 적을 막는다' },
    { t: 'storm', r: 1.2, name: '영구동토', desc: '넓은 바닥을 얼음 가시밭으로 바꾼다' }),
  D(['ice', 'wind'], '눈보라토냥', '길고 하얀 귀와 긴 고양이 꼬리, 몸 주변에 눈송이', ['snowflakes'],
    { t: 'shot', n: 5, spread: 0.16, desc: '부채꼴로 퍼지는 눈 화살 5개' },
    { t: 'tornado', n: 1, name: '눈 회오리', desc: '움직이는 눈 회오리가 적을 빨아들이며 냉기' },
    { t: 'storm', r: 1.6, follow: true, name: '눈보라', desc: '화면 가득 눈보라, 적이 느려진다' }),
  D(['nova', 'warrior'], '천둥곰', '금빛 줄무늬 곰, 양손에 번개 장갑', ['gloves'],
    { t: 'melee', n: 2, pop: 1, desc: '내리치면 주변에 전기 파장' },
    { t: 'dash', name: '번개 돌진', desc: '번개처럼 돌진하고 지나간 적을 감전' },
    { t: 'quake', n: 8, name: '천둥 내리치기', desc: '뛰어올랐다 내려찍으며 번개 8갈래' }),
  D(['terra', 'warrior'], '산맥곰', '이끼와 바위로 덮인 곰 골렘, 어깨에 다람쥐 귀', ['moss'],
    { t: 'melee', n: 1, push: true, desc: '느리고 무거운 바위 주먹, 작은 적은 튕겨난다' },
    { t: 'boulder', name: '바위 굴리기', desc: '큰 바위를 굴려 줄 위의 적을 쓰러뜨린다' },
    { t: 'beam', r: 1.6, stun: 1, name: '산사태', desc: '땅이 솟아나며 앞쪽 적을 누른다' }),
  D(['warrior', 'wind'], '태풍곰', '곰 몸에 길게 늘어진 토끼 귀, 배 주위에 바람의 띠', ['wind-belt'],
    { t: 'melee', n: 2, push: true, desc: '휘두르면 바람이 일며 적을 밀쳐낸다' },
    { t: 'spin', name: '회전 베기', desc: '3초 동안 돌며 움직이고 닿는 적을 벤다' },
    { t: 'pull', r: 1.3, name: '태풍의 눈', desc: '제자리에서 돌며 주변 적을 모아 터뜨린다' }),
  D(['nova', 'terra'], '자석여우', '금속 광택 털, 몸 주위에 돌멩이가 떠다님', ['stones'],
    { t: 'shot', desc: '떠다니는 돌을 자기로 날려 보낸다' },
    { t: 'pull', at: 'aim', name: '자석 끌기', desc: '원 안 적을 한가운데로 끌어당긴다' },
    { t: 'pull', r: 1.6, pow: 2, name: '자기장', desc: '적을 한 곳으로 끌어당긴 뒤 바위와 함께 터뜨린다' }),
  D(['nova', 'wind'], '폭풍여우', '하얀 토끼 귀에 금빛 번개, 발밑에 작은 먹구름', ['cloud'],
    { t: 'strike', desc: '구름에서 떨어지는 번개 연타' },
    { t: 'zone', at: 'aim', name: '번개 구름 놓기', desc: '놓은 자리 구름이 3초 동안 번개를 떨어뜨린다' },
    { t: 'storm', follow: true, time: 1.4, name: '뇌운', desc: '큰 먹구름이 8초 동안 따라다니며 번개' }),
  D(['terra', 'wind'], '모래날다람', '모래색 다람쥐 몸에 토끼 귀, 바람에 날리는 모래 망토', ['sand-cape'],
    { t: 'shot', pop: 0.8, desc: '모래 회오리를 던져 적의 시야를 가린다' },
    { t: 'blink', invuln: true, name: '모래 숨기', desc: '모래 속으로 숨어 이동하고 나올 때 모래 폭발' },
    { t: 'storm', r: 1.3, name: '모래폭풍', desc: '넓은 범위에 모래바람, 안의 적은 계속 피해' }),

  // ── 콕콕 ──
  D(['owl', 'fire'], '불깃멍', '시바 몸에 부엉이 날개, 날개깃 끝이 불꽃', ['wings'],
    { t: 'shot', pierce: true, desc: '불붙은 깃털 화살이 적을 꿰뚫으며 화상' },
    { t: 'backleap', name: '불꽃 날개 도약', desc: '뒤로 뛰어오르고 떠난 자리의 불 깃털이 터진다' },
    { t: 'rain', n: 12, r: 0.8, pow: 1.3, name: '유성 화살', desc: '하늘로 쏜 불화살이 운석처럼 쏟아진다' }),
  D(['owl', 'ice'], '서리깃냥', '하얀 고양이에 은빛 날개, 눈가에 부엉이 무늬', ['wings'],
    { t: 'shot', pop: 0.7, desc: '얼음 화살, 맞은 자리에 얼음꽃' },
    { t: 'burst', at: 'aim', name: '서리 표식', desc: '원 안 적에 표식과 냉기, 받는 피해 +30%' },
    { t: 'beam', pow: 1.4, name: '빙정 저격', desc: '한 줄로 꿰뚫은 적을 모두 얼린 뒤 산산조각' }),
  D(['owl', 'warrior'], '곰부엉', '큰 곰 몸에 부엉이 날개, 등에 거대한 활 (무지개)', ['wings', 'bow'],
    { t: 'shot', desc: '통나무 화살, 쏠 때마다 원소가 바뀐다' },
    { t: 'boulder', name: '통나무 부메랑', desc: '적을 꿰뚫고 날아가는 통나무' },
    { t: 'quake', n: 6, r: 1.3, name: '하늘 강타', desc: '날아올랐다 내리꽂으며 무지개 충격파' }),
  D(['owl', 'nova'], '번개깃여우', '금빛 여우에 부엉이 날개, 화살촉이 번개 모양', ['wings'],
    { t: 'shot', bounce: 1, desc: '맞으면 옆 적에게 튀는 번개 화살' },
    { t: 'beam', r: 0.7, name: '번개 저격', desc: '모아 쏘는 화살이 줄 위 적을 꿰뚫고 연쇄' },
    { t: 'rain', n: 16, name: '천둥 화살비', desc: '원 안에 번개 화살이 쏟아지며 연쇄' }),
  D(['owl', 'terra'], '도토리포수', '다람쥐 몸에 부엉이 눈, 도토리 화살통', ['quiver'],
    { t: 'shot', pop: 0.6, desc: '돌화살이 맞은 자리에 돌가시' },
    { t: 'mines', n: 4, name: '도토리 지뢰', desc: '꽂힌 화살이 2초 뒤 돌가시로 터진다' },
    { t: 'rain', n: 3, r: 0.7, pow: 3, name: '바위 포격', desc: '큰 바위 화살 3발이 포물선으로 떨어진다' }),
  D(['owl', 'wind'], '바람깃토끼', '토끼 귀가 깃털, 어깨에 바람 망토', ['wings'],
    { t: 'shot', n: 2, spread: 0.12, desc: '휘어서 적을 따라가는 화살' },
    { t: 'tornado', n: 1, at: 'aim', name: '회오리 화살', desc: '맞은 자리에 적을 빨아들이는 회오리' },
    { t: 'storm', follow: true, name: '하늘길', desc: '바람을 타고 날며 원 안을 화살로 휩쓴다' }),
  D(['owl', 'octo'], '먹물부엉', '부엉이 눈에 문어 다리, 다리 끝에 깃털', ['tentacles'],
    { t: 'shot', desc: '물화살이 적을 적신다' },
    { t: 'burst', at: 'aim', stun: 1, name: '먹물 화살', desc: '터진 자리 적이 앞을 못 보고 젖는다' },
    { t: 'rain', n: 14, push: true, name: '물보라 화살비', desc: '원 안 적을 모두 적시고 넘어뜨린다' }),
  D(['owl', 'turtle'], '등껍질부엉', '거북 등껍질에 부엉이 날개', ['shell', 'wings'],
    { t: 'shot', heal: true, desc: '치유 화살: 적은 젖고 합체체는 조금 회복' },
    { t: 'burst', heal: true, name: '치유 깃털', desc: '주변에 깃털을 뿌려 합체체를 회복' },
    { t: 'rain', n: 10, heal: true, name: '생명의 화살비', desc: '화살이 꽂힌 자리마다 회복 샘' }),
  D(['owl', 'raccoon'], '장난깃', '너구리 몸에 부엉이 날개, 폭죽 화살통 (무지개)', ['wings', 'crackers'],
    { t: 'shot', pop: 0.6, desc: '터질 때마다 원소가 바뀌는 폭죽 화살' },
    { t: 'pull', at: 'aim', name: '깜짝 화살', desc: '꽂힌 곳에 적을 끌어당기고 터지는 깜짝 상자' },
    { t: 'rain', n: 16, name: '축제 화살비', desc: '무지개색 폭죽 화살이 원 안에 쏟아진다' }),

  // ── 말랑 ──
  D(['octo', 'fire'], '김멍문', '시바 몸에 문어 다리 꼬리, 털에서 김이 오름', ['tentacles', 'steam'],
    { t: 'shot', pop: 0.6, desc: '뜨거운 물방울, 맞으면 작은 끓는 안개' },
    { t: 'cone', name: '증기 분사', desc: '앞쪽 부채꼴에 끓는 안개를 뿜는다' },
    { t: 'rain', n: 9, r: 0.8, pow: 1.4, name: '온천 폭발', desc: '땅에서 뜨거운 물기둥이 여러 개 솟는다' }),
  D(['octo', 'ice'], '얼음문냥', '고양이 몸에 투명한 얼음 촉수', ['tentacles'],
    { t: 'shot', desc: '물방울에 맞은 적이 바로 작게 순간 빙결' },
    { t: 'cone', stun: 0.5, name: '얼음 촉수', desc: '촉수로 앞의 적을 잡아 얼린다' },
    { t: 'beam', r: 1.8, push: true, name: '빙하 해일', desc: '물벽이 밀고 나가다 그대로 언다' }),
  D(['octo', 'warrior'], '물곰', '곰 몸에 문어 다리, 물로 된 대검', ['tentacles'],
    { t: 'melee', n: 3, desc: '물보라 강타 3연베기' },
    { t: 'dash', push: true, name: '파도 돌진', desc: '물을 타고 돌진하며 적을 적시고 넘어뜨린다' },
    { t: 'beam', r: 1.4, name: '해일 가르기', desc: '앞쪽 일직선으로 물기둥 균열' }),
  D(['octo', 'nova'], '찌릿문어', '금빛 여우 꼬리가 전기 촉수로 바뀜', ['tentacles'],
    { t: 'shot', pop: 0.7, desc: '전기 물방울, 맞으면 주변까지 감전' },
    { t: 'zone', at: 'aim', name: '전기 웅덩이', desc: '밟은 적을 계속 감전시키는 물웅덩이' },
    { t: 'storm', r: 1.4, name: '뇌우 바다', desc: '바닥에 넓은 물웅덩이를 깔고 전기를 흘린다' }),
  D(['octo', 'terra'], '진흙다람', '진흙 갑옷을 입은 다람쥐, 문어 다리', ['mud'],
    { t: 'lob', pop: 1.3, desc: '느리지만 큰 진흙 덩이' },
    { t: 'line', n: 4, linger: true, name: '진흙 벽', desc: '닿은 적을 느리게 하는 진흙 벽' },
    { t: 'storm', r: 1.4, stun: 0.3, name: '늪', desc: '넓은 진흙탕, 안의 적은 거의 못 움직인다' }),
  D(['octo', 'wind'], '소나기토끼', '토끼 귀 끝에 물방울, 머리 위 작은 비구름', ['cloud'],
    { t: 'shot', n: 3, spread: 0.2, desc: '부채꼴로 퍼지는 빗방울' },
    { t: 'zone', follow: true, time: 1.6, name: '비구름 부르기', desc: '5초 동안 따라다니며 주변 적을 적시는 구름' },
    { t: 'beam', r: 2, push: true, name: '태풍 소나기', desc: '비바람이 적을 적시며 한쪽으로 쓸어 낸다' }),
  D(['octo', 'turtle'], '깊은바다', '거북 등껍질에 산호, 문어 다리 (흠뻑)', ['shell', 'coral'],
    { t: 'shot', heal: true, pop: 0.8, desc: '큰 물방울, 적은 젖고 합체체는 회복' },
    { t: 'pull', at: 'aim', heal: true, stun: 1.2, name: '거품 감옥', desc: '원 안 적을 가두고 갇힌 만큼 회복' },
    { t: 'fort', cut: 0.4, heal: true, push: true, name: '바다 요새', desc: '물 돔 보호막을 친 뒤 해일로 밀어낸다' }),
  D(['octo', 'raccoon'], '물풍선너구리', '너구리 몸에 문어 다리, 물풍선 꾸러미', ['balloons'],
    { t: 'lob', desc: '터지며 적시는 물풍선' },
    { t: 'boulder', pop: 2, name: '거대 물풍선', desc: '굴러가다 적에 닿으면 크게 터진다' },
    { t: 'rain', n: 16, name: '물풍선 대잔치', desc: '하늘에서 물풍선이 쏟아져 모두 젖는다' }),

  // ── 토닥 ──
  D(['turtle', 'fire'], '온천거북멍', '등껍질 위에 작은 온천, 시바 얼굴', ['shell', 'spring'],
    { t: 'shot', heal: true, desc: '뜨거운 치유 방울, 적은 젖고 화상' },
    { t: 'zone', at: 'self', heal: true, name: '뜨거운 샘', desc: '합체체는 회복, 들어온 적은 화상' },
    { t: 'storm', heal: true, name: '온천', desc: '회복 장판을 깔고 그 위 적에게 끓는 안개' }),
  D(['turtle', 'ice'], '빙산거북냥', '등껍질이 빙산, 고양이 귀', ['iceberg'],
    { t: 'shot', desc: '얼음 방울, 맞은 적에 냉기' },
    { t: 'fort', time: 0.4, cut: 0.2, name: '빙산 방패', desc: '빙산 벽이 적 공격을 막아 준다' },
    { t: 'fort', invuln: true, name: '얼음 등껍질', desc: '6초 무적, 주변 적 빙결' }),
  D(['turtle', 'warrior'], '철갑곰', '곰 몸에 거대한 거북 등껍질 방패', ['shell'],
    { t: 'melee', n: 1, push: true, desc: '방패 강타, 물보라로 넘어뜨린다' },
    { t: 'dash', push: true, name: '등껍질 회전', desc: '등껍질로 굴러 돌진하며 적을 밀어낸다' },
    { t: 'fort', cut: 0.3, heal: true, taunt: true, time: 1.3, name: '불침번', desc: '8초 받는 피해 70% 감소, 회복, 주변 적 도발' }),
  D(['turtle', 'nova'], '피뢰거북', '등껍질에 피뢰침, 여우 꼬리', ['rod'],
    { t: 'shot', desc: '전기 방울, 젖은 적에게 감전' },
    { t: 'burst', heal: true, name: '피뢰침 꽂기', desc: '주변 적을 감전시키고 맞힌 만큼 회복' },
    { t: 'quake', n: 10, name: '뇌운 등껍질', desc: '등껍질에서 사방으로 번개' }),
  D(['turtle', 'terra'], '산거북', '등껍질이 작은 언덕, 위에 나무가 자람', ['tree'],
    { t: 'shot', desc: '굴러가는 돌 방울' },
    { t: 'zone', at: 'aim', heal: true, stun: 0.6, name: '나무 심기', desc: '회복하는 나무, 주변 적은 뿌리로 묶는다' },
    { t: 'fort', cut: 0.5, heal: true, name: '숲의 요새', desc: '둘레에 바위벽, 안에서 계속 회복' }),
  D(['turtle', 'wind'], '구름거북', '등껍질 위에 구름, 토끼 귀', ['cloud'],
    { t: 'shot', pop: 0.6, desc: '둥둥 떠다니다 터지는 방울' },
    { t: 'dash', invuln: true, name: '구름 타기', desc: '떠올라 1초 무적으로 이동' },
    { t: 'beam', r: 2.2, heal: true, push: true, name: '생명의 바람', desc: '회복 바람이 쓸고 적은 밀려난다' }),
  D(['turtle', 'raccoon'], '깜짝거북', '상자 모양 등껍질, 너구리 꼬리', ['box'],
    { t: 'lob', heal: true, desc: '반창고 폭죽: 적은 터지고 합체체는 회복' },
    { t: 'burst', heal: true, at: 'self', name: '반창고 상자', desc: '상자가 터지며 회복' },
    { t: 'rain', n: 12, heal: true, name: '선물 상자 비', desc: '회복 상자와 폭탄 상자가 섞여 떨어진다' }),

  // ── 까불 ──
  D(['raccoon', 'fire'], '불꽃놀이멍', '너구리 꼬리에 불꽃 줄무늬, 시바 얼굴', ['crackers'],
    { t: 'lob', desc: '화염 폭죽이 화상을 터뜨린다' },
    { t: 'mines', n: 3, name: '화염 바나나', desc: '밟은 적이 미끄러지며 불이 터진다' },
    { t: 'rain', n: 18, name: '대축제 불꽃', desc: '하늘 가득 불꽃놀이가 터진다' }),
  D(['raccoon', 'ice'], '눈꽃너구냥', '하얀 너구리 고양이, 목에 눈꽃 목도리', ['scarf'],
    { t: 'lob', desc: '눈덩이 폭죽, 냉기' },
    { t: 'pull', at: 'aim', name: '눈사람 미끼', desc: '적을 끌어모으는 눈사람, 터지면 빙결' },
    { t: 'rain', n: 16, name: '눈싸움 대잔치', desc: '눈덩이 폭탄이 쏟아지고 빙결' }),
  D(['raccoon', 'warrior'], '대장곰너구리', '곰 몸에 너구리 가면, 폭죽 대검 (무지개)', ['mask'],
    { t: 'melee', n: 2, pop: 0.8, desc: '베면 무지개 폭죽이 터진다' },
    { t: 'dash', linger: true, name: '폭죽 돌진', desc: '돌진한 길을 따라 폭죽이 차례로 터진다' },
    { t: 'leap', r: 1.8, pow: 3, name: '왕폭죽', desc: '거대한 폭죽을 들어 내리찍는다' }),
  D(['raccoon', 'nova'], '번쩍너구리', '금빛 너구리, 꼬리에 번개 줄무늬', ['bolt-tail'],
    { t: 'shot', bounce: 1, desc: '옆 적에게 튀는 전기 폭죽' },
    { t: 'burst', at: 'aim', stun: 1, name: '번쩍 연막', desc: '원 안 적이 앞을 못 보고 감전' },
    { t: 'mines', n: 10, name: '번쩍 쇼', desc: '사방에 전기 바나나 함정' }),
  D(['raccoon', 'terra'], '도토리폭탄', '다람쥐와 너구리를 섞은 몸, 도토리 폭탄 주머니', ['pouch'],
    { t: 'lob', desc: '통통 튀는 도토리 폭탄' },
    { t: 'mines', n: 5, at: 'aim', name: '도토리 주머니', desc: '던지면 도토리 폭탄 다섯 개가 흩어진다' },
    { t: 'boulder', pop: 3, pow: 3, name: '도토리 산사태', desc: '큰 도토리가 굴러 내려온다' }),
  D(['raccoon', 'wind'], '바람개비너구리', '꼬리가 바람개비, 토끼 귀', ['pinwheel'],
    { t: 'shot', n: 3, spread: 0.25, desc: '바람에 여러 갈래로 날리는 폭죽' },
    { t: 'zone', at: 'self', push: true, name: '바람개비 세우기', desc: '주변 적을 밀어내며 폭죽을 쏘는 바람개비' },
    { t: 'tornado', n: 2, name: '회오리 축제', desc: '폭죽이 섞인 회오리' }),
];

export const mergeKey = (a: CharacterId, b: CharacterId) => [a, b].sort().join('+');
const BY_KEY = new Map(MERGES.map((m) => [mergeKey(m.pair[0], m.pair[1]), m]));

/** 두 캐릭터의 합체 정의 (같은 캐릭터 둘이면 첫 캐릭터의 원소로 기본 합체) */
export function mergeFor(a: CharacterId, b: CharacterId): MergeDef {
  return BY_KEY.get(mergeKey(a, b)) ?? D([a, b], '합체', '두 친구가 하나로', [],
    { t: 'shot', desc: '두 원소를 번갈아 쏜다' },
    { t: 'burst', at: 'aim', name: '합체 일격', desc: '조준한 자리에 두 원소 폭발' },
    { t: 'rain', n: 12, name: '합체 궁극기', desc: '두 원소가 비처럼 쏟아진다' });
}

/** 합체체가 쓰는 원소 목록 (차례로 돌려 쓴다) */
export function mergeElements(ea: Element, eb: Element): { els: Element[]; rainbow: boolean; soak: boolean } {
  if (ea === 'none' && eb === 'none') return { els: RAINBOW, rainbow: true, soak: false };
  // 원소 없는 쪽은 '강타'(짝의 상태이상을 터뜨림)로 번갈아 → 혼자서도 분쇄 반응
  if (ea === 'none') return { els: [eb, 'none'], rainbow: false, soak: false };
  if (eb === 'none') return { els: [ea, 'none'], rainbow: false, soak: false };
  if (ea === eb) return { els: [ea], rainbow: false, soak: ea === 'water' };
  return { els: [ea, eb], rainbow: false, soak: false };
}
