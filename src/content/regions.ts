// 지역 데이터: 화면에는 층 번호 대신 지역 이름만 보인다.
// 판의 순서: 토끼굴 마을(고정) → 가운데 7곳 중 5곳(무작위) → 무너진 원소 학교 → 악마의 문
// 내부에서는 여전히 floor(1~8)로 난이도·저장을 센다.

export type RegionId = 'rabbit' | 'icehouse' | 'forge' | 'temple' | 'crane' | 'oasis' | 'crystal' | 'crow' | 'school' | 'gate';
export type RegionBoss = 'twins' | 'colossus' | 'magma' | 'warden' | 'king' | 'thorn' | 'sandqueen' | 'mirrorlord' | 'shade' | 'principal';

export interface RegionDef {
  id: RegionId;
  /** 마을 이름 (큰 글씨) */
  name: string;
  /** 던전 지형 이름 */
  area: string;
  /** 입장 배너의 작은 부제 */
  subtitle: string;
  /** 지형: CONFIG.dungeon.floorStyles의 번호, 또는 학교·악마의 문 전용 스타일 */
  style: number | 'school' | 'final';
  /** 이 지역 보스의 이름 (이야기 속) */
  bossName: string;
  /** 지금 쓰는 보스 (10단계 전까지 아직 없는 보스는 기존 보스가 대신한다) */
  boss: RegionBoss;
  /** 이 지역의 주민 (치유하면 지도 위에 뜬다) */
  resident?: { name: string; icon: string; who: string };
  /** 지도 위 위치 (%) */
  map: [number, number];
  /** 보스전 음악 파일 (없으면 일반 보스 곡) */
  music: string;
}

export const REGIONS: RegionDef[] = [
  { id: 'rabbit', name: '토끼굴 마을', area: '이끼 숲길', subtitle: '마물이 된 이웃들이 숲을 막고 있다', style: 0, bossName: '가시덩굴 어미', boss: 'thorn',
    resident: { name: '보름', icon: '🐰', who: '하얀 토끼, 산들의 엄마' }, map: [20, 76], music: 'boss_thorn' },
  { id: 'icehouse', name: '얼음창고 포구', area: '얼어붙은 동굴', subtitle: '얼어붙은 바다 위로 누군가의 울음이 들린다', style: 1, bossName: '서리 거인', boss: 'colossus',
    resident: { name: '꽁꽁', icon: '🦭', who: '바다코끼리 얼음창고지기' }, map: [9, 46], music: 'boss_frost' },
  { id: 'forge', name: '대장간 마을', area: '불타는 심층', subtitle: '꺼지지 않는 불이 마을을 삼키고 있다', style: 2, bossName: '마그마 군주', boss: 'magma',
    resident: { name: '고쇠', icon: '🐻', who: '갈색 곰 대장장이, 곰돌의 아빠' }, map: [22, 17], music: 'boss_magma' },
  { id: 'temple', name: '해달 신전', area: '무너진 신전', subtitle: '서로를 지키던 남매가 서로를 겨눈다', style: 3, bossName: '쌍둥이 수호자', boss: 'twins',
    resident: { name: '해와 달', icon: '🦝', who: '너구리 남매 신전지기' }, map: [42, 12], music: 'boss_twins' },
  { id: 'crane', name: '두루미 기상탑', area: '폭풍 탑', subtitle: '멈추지 않는 폭풍이 탑을 감싸고 있다', style: 4, bossName: '폭풍 감시자', boss: 'warden',
    resident: { name: '두루', icon: '🕊️', who: '두루미 기상관, 토리의 스승' }, map: [66, 14], music: 'boss_storm' },
  { id: 'oasis', name: '오아시스 대상촌', area: '모래 유적', subtitle: '모래 아래에서 가족을 부르는 소리가 난다', style: 5, bossName: '모래 벌레 여왕', boss: 'sandqueen',
    resident: { name: '해바라기', icon: '🌻', who: '미어캣 대상단 대장' }, map: [89, 40], music: 'boss_sand' },
  { id: 'crystal', name: '수정 세공 골목', area: '수정 동굴', subtitle: '깨진 거울마다 같은 얼굴이 비친다', style: 6, bossName: '수정 거울 군주', boss: 'mirrorlord',
    resident: { name: '찬란', icon: '🦚', who: '공작 보석세공사' }, map: [80, 74], music: 'boss_crystal' },
  { id: 'crow', name: '까마귀 우체국 숲', area: '어둠의 숲', subtitle: '배달되지 못한 편지들이 어둠 속에 흩어져 있다', style: 7, bossName: '그림자 사냥꾼', boss: 'shade',
    resident: { name: '까옥', icon: '🐦', who: '까마귀 우체부, 찌릿의 형 같은 친구' }, map: [55, 88], music: 'boss_shadow' },
  { id: 'school', name: '무너진 원소 학교', area: '갈라진 교정', subtitle: '우리가 떠나온 곳. 하늘이 검게 갈라져 있다', style: 'school', bossName: '노을 교장', boss: 'principal', map: [50, 50], music: 'boss_principal' },
  { id: 'gate', name: '악마의 문', area: '공허의 끝', subtitle: '여섯 개의 핵이 문을 열었다', style: 'final', bossName: '공허의 악마 녹타르', boss: 'king', map: [93, 8], music: 'final' },
];

export const regionById = (id: string) => REGIONS.find((r) => r.id === id);

/** 판마다 섞는 가운데 지역 */
export const MIDDLE_REGIONS: RegionId[] = ['icehouse', 'forge', 'temple', 'crane', 'oasis', 'crystal', 'crow'];
