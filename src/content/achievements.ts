// 📜 업적: 까옥이 편지로 전해 준다. 보상은 🔮 공명 조각. 조건은 저장된 기록(ctx)만 본다.

export interface AchCtx {
  runs: number; clears: number; fastestClear: number; maxStreak: number; maxChain: number; mostCoins: number;
  rescued: number; kills: number; reactions: number; triples: number; highFives: number; revives: number;
  relMax: number; rel2Pairs: number; pairsTried: number;
  arts: number; artMax: number; skins: number; pets: number;
  wellRuns: number; wellBest: number; deep: number; rushDone: boolean; dailyDone: boolean;
}
export interface AchDef { id: string; icon: string; name: string; desc: string; reward: number; ok: (c: AchCtx) => boolean }

const A = (id: string, icon: string, name: string, desc: string, reward: number, ok: (c: AchCtx) => boolean): AchDef => ({ id, icon, name, desc, reward, ok });

export const ACHIEVEMENTS: AchDef[] = [
  // 이야기
  A('run1', '👣', '첫 발걸음', '첫 모험을 마친다', 5, (c) => c.runs >= 1),
  A('run10', '🎒', '단골 모험가', '모험을 10번 마친다', 15, (c) => c.runs >= 10),
  A('rescue1', '🏡', '첫 치유', '마물이 된 주민을 처음 구한다', 10, (c) => c.rescued >= 1),
  A('rescue3', '🕯️', '돌아온 이웃', '주민 3명을 구한다', 15, (c) => c.rescued >= 3),
  A('rescue6', '🏮', '마을의 불빛', '주민 6명을 구한다', 25, (c) => c.rescued >= 6),
  A('rescue8', '🌅', '모두 집으로', '주민 8명을 모두 구한다', 40, (c) => c.rescued >= 8),
  A('ending', '🚪', '문을 닫다', '악마의 문을 닫는다', 40, (c) => c.clears >= 1),
  A('clear3', '🔁', '다시, 함께', '악마의 문을 3번 닫는다', 30, (c) => c.clears >= 3),
  A('fast', '💨', '바람처럼', '30분 안에 문을 닫는다', 30, (c) => c.fastestClear > 0 && c.fastestClear < 1800),
  // 싸움
  A('kill100', '⚔️', '마물 백', '마물 100마리를 쓰러뜨린다 (모든 판 합)', 10, (c) => c.kills >= 100),
  A('kill1000', '🗡️', '마물 천', '마물 1000마리를 쓰러뜨린다 (모든 판 합)', 30, (c) => c.kills >= 1000),
  A('streak20', '🔥', '멈추지 않는 손', '한 판에서 연속 처치 20', 15, (c) => c.maxStreak >= 20),
  A('chain8', '💥', '산산조각', '산산조각 연쇄 8번', 15, (c) => c.maxChain >= 8),
  A('react100', '⚗️', '원소 실험', '원소 반응 100번 (모든 판 합)', 10, (c) => c.reactions >= 100),
  A('react1000', '🧪', '원소 박사', '원소 반응 1000번 (모든 판 합)', 30, (c) => c.reactions >= 1000),
  A('triple1', '✨', '세 겹의 울림', '삼중 공명을 처음 일으킨다', 10, (c) => c.triples >= 1),
  A('triple30', '🌟', '울림의 달인', '삼중 공명 30번 (모든 판 합)', 25, (c) => c.triples >= 30),
  A('coins500', '🪙', '두둑한 주머니', '한 판에서 동전 500개를 모은다', 15, (c) => c.mostCoins >= 500),
  // 함께
  A('hf1', '🙌', '짝!', '처음으로 하이파이브', 5, (c) => c.highFives >= 1),
  A('hf50', '👏', '손바닥이 얼얼', '하이파이브 50번', 20, (c) => c.highFives >= 50),
  A('revive10', '🤲', '일어나!', '서로 10번 일으킨다 (모든 판 합)', 10, (c) => c.revives >= 10),
  A('revive50', '💗', '끝까지 함께', '서로 50번 일으킨다 (모든 판 합)', 25, (c) => c.revives >= 50),
  A('rel1', '🤝', '믿음', '어떤 짝과 관계 "믿음"이 된다', 10, (c) => c.relMax >= 1),
  A('rel3', '💞', '단짝', '어떤 짝과 관계 "단짝"이 된다', 30, (c) => c.relMax >= 3),
  A('rel5', '🎶', '모두와 호흡', '5쌍과 관계 "호흡"이 된다', 30, (c) => c.rel2Pairs >= 5),
  A('pairs15', '🧩', '열다섯 짝꿍', '15가지 짝 모두와 출발해 본다', 40, (c) => c.pairsTried >= 15),
  // 모으기
  A('arts8', '🎒', '수집가', '아티팩트 8종을 모은다', 15, (c) => c.arts >= 8),
  A('arts16', '🏺', '보물 창고', '아티팩트 16종을 모두 모은다', 40, (c) => c.arts >= 16),
  A('artmax', '⚒️', '명품', '아티팩트 하나를 최고 레벨로', 20, (c) => c.artMax >= 5),
  A('skin1', '💎', '새 옷', '꾸미기를 처음 산다', 5, (c) => c.skins >= 1),
  A('skin9', '👗', '옷장 부자', '꾸미기 9벌을 모은다', 25, (c) => c.skins >= 9),
  A('pet1', '🐾', '작은 친구', '펫을 처음 데려온다', 5, (c) => c.pets >= 1),
  A('pet5', '🌷', '정원 가득', '펫 5마리를 모두 데려온다', 30, (c) => c.pets >= 5),
  // 깊은 우물
  A('well1', '🕳️', '더 깊은 곳으로', '깊은 우물에 처음 들어간다', 10, (c) => c.wellRuns >= 1),
  A('well5', '😈', '위협 5', '깊은 우물 위협 5단계를 깬다', 30, (c) => c.wellBest >= 5),
  A('well10', '👁️', '우물의 끝', '깊은 우물 위협 10단계를 깬다', 60, (c) => c.wellBest >= 10),
  A('deep10', '🌊', '끝없이', '끝없는 우물에서 지역 10곳을 지난다', 30, (c) => c.deep >= 10),
  A('rush', '👑', '왕들의 행진', '보스 러시를 끝까지 해낸다', 30, (c) => c.rushDone),
  A('daily', '📅', '오늘의 기록', '오늘의 우물을 끝까지 해낸다', 15, (c) => c.dailyDone),
];
