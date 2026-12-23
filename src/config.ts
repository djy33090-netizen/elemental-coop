/** 층 스타일 (CONFIG.dungeon.floorStyles) */
export interface FloorStyle {
  name: string;
  themes: ('forest' | 'ice' | 'lava' | 'storm' | 'desert' | 'crystal' | 'dark' | 'school')[];
  /** 메인 경로 방 수 (시작·보스 포함) */
  mainRooms: [number, number];
  /** 방 사이 빈 칸 (복도 길이) */
  gap: [number, number];
  /** 순환 통로(지름길) 수 */
  loops: [number, number];
  bend: number;
  puzzle: number;
  weights: Record<string, number>;
  /** 걷는 방식: rooms 방과 복도 · field 탁 트인 들판(울퉁불퉁한 빈터 + 넓은 오솔길) · march 한 방향으로 나아가는 행군 길 */
  layout?: 'rooms' | 'field' | 'march';
  /** 복도(길) 폭, 홀수 (없으면 dungeon.corridorWidth) */
  corridorWidth?: number;
  /** 행군 길 양옆의 위험 지형 */
  trail?: 'lava' | 'water' | 'pit';
  /** (예전 값, 지금은 bossByFloor를 쓴다) */
  boss?: 'twins' | 'colossus' | 'magma' | 'warden' | 'king';
}

// 모든 밸런스 수치는 이 파일 한 곳에서 조정한다.
export const CONFIG = {
  camera: {
    yawDeg: 45,
    pitchDeg: 55, // 위에서 내려다보는 각도
    fovDeg: 30, // 원근 카메라 시야각 (작을수록 평평함)
    /** 세로 below px보다 짧은 화면(가로 폰)은 보이는 범위 × mul (1보다 크면 더 멀리·넓게) */
    smallScreen: { below: 520, mul: 1.12 },
    baseViewHeight: 12, // 두 캐릭터가 붙어 있을 때 초점 높이에서 화면 세로에 보이는 월드 단위
    maxViewHeight: 17.5,
    zoomPerDistance: 0.6,
    followLerp: 6,
    /** 방 크기 등급별 줌 (보이는 범위 배율). 방 템플릿에 zoom이 있으면 그것을 쓴다 */
    roomZoom: { small: 1, medium: 1.12, large: 1.32, boss: 1.45 } as Record<string, number>,
    zoomLerp: 1.5,
    /** 보스방 들어갈 때 방 전체를 보여 주는 시간(초) */
    bossOverview: 2.2,
  },
  /** 시야: 가림 벽 반투명 · 안 가 본 방 어둡게 */
  view: { wipe: 0.7, letterbox: 0.6, 
    /** 🏷️ 머리 위 이름표 높이 (캐릭터 발에서) */
    plateY: 1.75,
    /** 미니어처 흐림: amount(픽셀 단위 흐림 세기), focus(또렷한 가로 띠 위치 0~1) */
    tilt: { amount: 2.2, focus: 0.5 },
    cutRadius: 1.7,
    cutKeep: 0.3,
    darkUnexplored: true,
    darkLevel: 0.22,
    /** 지형에 가려졌을 때 실루엣 색 (P1 주황, P2 하늘색) */
    silhouette: [0xff8a3a, 0x5ac8ff],
  },
  coop: {
    maxDistance: 12, // 두 캐릭터 최대 거리 (방 줌 배율만큼 늘어난다)
    reviveTime: 2.0,
    reviveRange: 1.7,
    reviveHpRatio: 0.4,
    aiRepath: 0.5, // AI 동료가 강 건널 길을 다시 찾는 간격(초)
    /** AI 동료 끼임 풀기: dist보다 멀고 1/60초에 move보다 덜 움직이는 시간이 time초 넘거나, far보다 먼 채로 farTime초 지나면 곁으로 옮긴다 */
    unstick: { dist: 6, move: 0.01, time: 2.5, far: 9, farTime: 4 },
  },
  feel: {
    /** 마지막 보스를 쓰러뜨린 뒤 승리 화면까지 (초, 엔딩 대화가 끝난 뒤부터) */
    victoryDelay: 2.5,
    hitstop: 0.04,
    /** ✋ 손맛 (4단계) — 맞은 적만 잠깐 멈춤(세상은 안 멈춤): 기본 · 강타/반응 · 보스 페이즈 */
    stop: { basic: 0.03, big: 0.06, boss: 0.15 },
    /** 맞은 적 살짝 밀림 세기 */
    nudge: 1.6,
    /** 입력 저장: 쿨다운·동작이 끝나기 이 시간(초) 전에 눌러도 끝나는 순간 발동 */
    buffer: 0.15,
    /** 톡 쳤을 때 앞에 적이 없으면 이 거리 안 가장 가까운 적(짝이 때리던 적 먼저) */
    assistRange: 8,
    /** 🎯 조준 스틱 보정: 스틱 방향에서 cone(라디안) 안·range 안의 적이 있으면 그 적 쪽으로 방향을 맞춰 준다
     *  (방향이 가까운 적을 먼저, 거리는 덜 따진다) */
    stickAssist: { cone: 0.55, range: 11, distWeight: 0.35 },
    /** 저스트 회피: 회피 시작 뒤 이 시간 안에 공격을 피하면 잔상 */
    justWindow: 0.25,
    /** 연타 음높이: window초 안에 이어 맞히면 반음씩 (최대 max) */
    comboPitch: { window: 0.6, max: 5 },
    /** 카메라 앞당기기: 이동 방향으로 화면 폭의 몇 배 · 따라가는 빠르기 */
    camLead: 0.08, camLeadLerp: 3,
    /** 떠다니는 스틱: 데드존(비율) · 최대 반경(pt) */
    stick: { dead: 0.08, R: 60 },
    flashTime: 0.08,
    /** 맞을 때 몸이 눌리는 정도 (보스는 1/3) */
    squash: 0.22,
    /** 피해 숫자가 튀어나오는 크기 배율 (보통·큰 타격)과 시간 */
    numPop: [1.35, 1.8] as [number, number],
    numPopTime: 0.14,
    /** 적을 쓰러뜨릴 때 짧은 멈춤(초). 0 = 멈추지 않음 (흐름이 끊기지 않게) */
    killStop: 0,
    /** 💥 쓰러진 적: 맞은 반대쪽으로 날아가며 돌고 하얗게 번쩍이다 작아져 터진다 (보스 제외). time초 · 가로/위 속도 · 회전 · 중력 */
    fling: { time: 0.32, speed: 6, up: 5.5, spin: 14, gravity: 30, max: 24 },
    /** 반응·공명·큰 타격 때 화면이 잠깐 멈추거나 느려지는 연출. false = 모두 끔 (흐름이 끊기지 않게) */
    freeze: false,
    slowMo: false,
    shakeDecay: 6,
    /** 방의 마지막 적·보스를 쓰러뜨리면 느린 화면: 시간(초, 실제 시간. 보통 방은 0 = 느려지지 않음) · 느려지는 배율 · 화면 당김 */
    finisher: { time: 0, bossTime: 1.4, scale: 0.25, punch: 0.16 },
    /** 연속 처치: window초 안에 다음 처치를 하면 이어진다. every마다 협동 게이지 보상 */
    streak: { window: 2.5, show: 3, every: 10, gauge: 15 },
    /** 원소 반응 연계: window초 안에 다음 반응이 터지면 이어진다 */
    chain: { window: 4 },
    /** 원소 반응이 터질 때 짧은 슬로모션 (실제 시간) */
    reactionSlow: 0.16,
    /** 같은 원소 반응 이름 글자는 이 시간(초)에 한 번만 (이펙트·소리는 매번). 합심기는 항상 */
    reactionNameGap: 8,
  },
  world: {
    /** 걸어서 오를 수 있는 높이: 1단(블록 1개)까지. 2단 이상은 계단·경사로 */
    stepUp: 1.05,
    /** 높은 곳(바닥 1단 이상)에서 쏘면 사거리 +20% */
    highGroundRange: 0.2,
    highGroundLevel: 1,
    fallDamage: 10,
    /** 벽에 파묻혔을 때 밀어내는 속도 (초당 칸) */
    unstickSpeed: 6,
    lavaDamage: 18,
  },
  dodge: { cooldown: 0.9, distance: 3.2, duration: 0.18, iframes: 0.3 },

  // ── 캐릭터 ──
  fire: {
    hp: 70,
    speed: 5.6,
    color: 0xff6a2a,
    bolt: { cooldown: 0.15, damage: 5, speed: 19, range: 11, burn: 3 },
    fireball: { cooldown: 4, damage: 30, radius: 1.9, speed: 10, range: 10 },
    dash: { cooldown: 5, distance: 5.5, time: 0.24, trail: 3, trailDps: 16 },
    meteor: { damage: 90, radius: 3.2, delay: 1.0, range: 10, flames: 3 },
    ultPerDamage: 0.12, // 준 피해 1당 궁극기 게이지
  },
  ice: {
    hp: 130,
    speed: 4.7,
    color: 0x4ab8ff,
    arrow: { cooldown: 0.38, damage: 7, speed: 17, range: 12 },
    /** 기본 공격 냉기 줄기: 피해는 아주 낮고 '얼리기'가 역할 */
    stream: { range: 6, width: 0.3, spread: 0.1, chillPerSec: 70, tick: 0.6, damage: 15, resource: 100, drain: 25, regen: 35, overheat: 1.5 },
    /** 스킬1 고드름 창: 먼 적에게 냉기를 한 번에 */
    spear: { cooldown: 4, damage: 12, chill: 50, speed: 22, range: 14 },
    nova: { cooldown: 6, damage: 10, radius: 2.3, push: 8 },
    wall: { cooldown: 8, duration: 6, width: 3, hp: 45 },
    blizzard: { duration: 5, radius: 4.5, range: 9, tick: 0.5, damage: 4, chillEvery: 2 },
    ultPerDamage: 0.22,
  },
  /** 🛡️ 곰돌 (전사): 느리지만 한 방이 무겁다. 근접 연속 베기 + 기절 + 도발 */
  warrior: {
    hp: 160,
    speed: 4.4,
    color: 0xe0a040,
    armor: 0.8, // 받는 피해 배율
    cleave: { cooldown: 0.38, finisherCooldown: 0.8, damage: [14, 16, 34], range: 2.0, arc: 2.0, knock: [3, 4, 9], stun: [0, 0, 0.8], windup: 0.09, comboWindow: 0.9 },
    charge: { cooldown: 6, distance: 6, time: 0.34, damage: 40, stun: 1.0, knock: 9 },
    /** 스킬2 도발: 주변 적이 곰돌만 노린다 + 받는 피해 감소 */
    taunt: { cooldown: 9, duration: 4, radius: 5, guard: 0.6 },
    /** 궁극기 대지 가르기: 조준 방향으로 땅이 차례로 갈라진다 (상태이상 폭발) */
    split: { length: 9, width: 1.3, damage: 48, stun: 1.2, knock: 6, step: 0.05, windup: 0.3 },
    /** 동료의 원소 범위(불길·눈보라·빙판 등) 안에 들어가면 무기에 원소가 붙는다 */
    imbue: { duration: 8, burn: 2.5, chill: 20 },
    iceDamage: 1.6, // 얼음 장벽에 주는 피해 배율
    ultPerDamage: 0.16,
  },
  /** ⚡ 찌릿: 가장 빠르고 가장 약하다. 튕기는 번개 구슬로 감전 */
  nova: {
    hp: 60,
    speed: 6.2,
    color: 0xffd84a,
    spark: { cooldown: 0.34, damage: 5.3, speed: 16, range: 10, bounces: 3, bounceRange: 4.5 },
    blink: { cooldown: 5, distance: 5, radius: 1.4, damage: 12 },
    cloud: { cooldown: 9, duration: 5, radius: 3.5, range: 8, every: 0.6, damage: 11 },
    /** 낙뢰: delay초 예고 뒤 radius 안 피해 + 감전, 가운데 적에서 jumps번 연쇄 (피해 chainRatio배) */
    strike: { cooldown: 6, range: 9, radius: 1.5, delay: 0.35, damage: 24, stun: 0.3, jumps: 4, chainRatio: 0.6 },
    /** 궁극기 번개 폭풍: duration초 동안 every초마다 bolts개, radius 안에 무작위 (targetChance 확률로 적을 노림), warn초 표시 뒤 hitRadius 범위 피해 */
    storm: { duration: 4, every: 0.2, bolts: 1, radius: 6.5, hitRadius: 1.4, damage: 22, warn: 0.3, targetChance: 0.6 },
    ultPerDamage: 0.16,
  },
  /** 🪨 토리: 느리고 단단하다. 무거운 바위로 압박, 바위 기둥으로 길을 막는다 */
  terra: {
    hp: 140,
    speed: 4.2,
    color: 0xb08850,
    armor: 0.9,
    rock: { cooldown: 0.6, damage: 15, speed: 11, range: 9, knock: 4 },
    pillar: { cooldown: 3, range: 7, max: 4, duration: 12, hp: 80, damage: 14, knock: 6 },
    /** 대지 갑옷: 토리 + range 안 동료에게 보호막 (동료는 allyRatio배) */
    armor2: { cooldown: 10, duration: 4, shield: 45, range: 7, allyRatio: 0.8 },
    /** 땅 가르기: count개 돌가시가 gap칸 간격, every초마다 솟는다 */
    fissure: { cooldown: 5, count: 7, gap: 1.05, every: 0.06, width: 0.9, damage: 18, stun: 0.4, knock: 3 },
    collapse: { delay: 0.8, radius: 4, range: 8, damage: 60, stun: 1.5 },
    ultPerDamage: 0.18,
  },
  /** 🌀 산들 (바람 마법사): 빠르고 가볍다. 꿰뚫는 바람 칼날로 휩쓸고, 다른 원소를 주변에 퍼뜨린다 */
  wind: {
    hp: 85,
    speed: 5.8,
    color: 0x6ee0a8,
    /** 기본 공격 바람 칼날: 적을 꿰뚫고 지나간다 */
    blade: { cooldown: 0.28, damage: 6, speed: 20, range: 10 },
    /** 스킬1 돌풍: 앞쪽 부채꼴로 밀쳐 내고 적 투사체를 날려 버린다 (arc = 한쪽 각도, 라디안) */
    gale: { cooldown: 5, range: 4.2, arc: 0.75, damage: 10, knock: 8 },
    /** 스킬2 회오리: 천천히 나아가며 주변 적을 끌어당기고 tick초마다 피해 */
    tornado: { cooldown: 8, speed: 3, range: 9, radius: 0.9, damage: 5, tick: 0.35, pull: 3.5, pullRange: 2.1 },
    /** 궁극기 폭풍의 눈: 조준한 자리에 큰 소용돌이 (끌어당김 + 피해) */
    eye: { duration: 5, radius: 4.5, range: 9, every: 0.35, damage: 8, pull: 4.5 },
    ultPerDamage: 0.16,
  },
  /** 🦉 부엉이 궁수: 원소가 없다. 화살이 짝 곁(carry.radius칸)을 지나가면 짝의 원소를 싣고 날아간다 (피해 ×carry.bonus) */
  owl: {
    hp: 80,
    speed: 5.5,
    color: 0xc89a5a,
    /** 기본 공격 깃털 화살 */
    arrow: { cooldown: 0.34, damage: 9, speed: 24, range: 12 },
    /** 원소 싣기: 짝과 이 거리 안을 지나면 · 실린 화살 피해 배율 · 상태이상 시간 배율 */
    carry: { radius: 1.6, bonus: 1.2, status: 1 },
    /** 꿰뚫는 화살 (모아 쏘기): 줄 위 적을 모두 꿰뚫는다 */
    pierce: { cooldown: 6, damage: 30, speed: 32, range: 16, width: 0.45, spread: 0.12 },
    /** 세 갈래 화살: count발을 부채꼴로 */
    volley: { cooldown: 5, count: 3, spread: 0.2, damage: 11, speed: 22, range: 10 },
    /** 올빼미 눈: 원 안 적에 표식 (time초 동안 받는 피해 ×taken) */
    mark: { cooldown: 9, radius: 2.6, range: 9, time: 5, taken: 1.3 },
    /** 날개 도약: 뒤로 dist칸 뛰고 제자리에 깃털 count개 (radius 안 적에게 피해) */
    leap: { cooldown: 7, dist: 3.5, time: 0.22, feathers: 3, radius: 1.4, damage: 16, delay: 0.5 },
    /** 궁극기 달빛 저격: shots발, gap초마다 아주 센 관통 화살 */
    moon: { shots: 3, gap: 0.4, damage: 70, speed: 36, range: 22, width: 0.6 },
    /** 궁극기 화살비: duration초 동안 원 안에 every초마다 화살 하나 */
    rain: { duration: 4, radius: 3.6, range: 9, every: 0.1, damage: 9, hit: 0.9 },
    ultPerDamage: 0.17,
  },
  /** 🐙 말랑 (문어 물 마법사): 적을 적시고, 짝의 원소와 물 반응을 터뜨린다 */
  octo: {
    hp: 85,
    speed: 5.4,
    color: 0xc06aa8,
    /** 기본 공격 물방울 (맞으면 젖음 wet초) */
    shot: { cooldown: 0.36, damage: 9, speed: 17, range: 10, wet: 3 },
    /** 물대포: 앞으로 꿰뚫는 굵은 물줄기 (밀어내기) */
    jet: { cooldown: 6, damage: 26, speed: 26, range: 12, width: 0.6, knock: 4, wet: 4, spread: 0.18 },
    /** 거품 감옥: 조준한 원 안 적을 거품에 가둔다 (stun초 기절) */
    bubble: { cooldown: 8, radius: 2.2, range: 8, damage: 14, stun: 1.4, wet: 4, boss: 0.3 }, // boss: 보스 기절 배율
    /** 큰 물결: 부채꼴로 밀어내는 물결 */
    wave: { cooldown: 7, range: 5, arc: 0.7, damage: 18, knock: 6, wet: 4 },
    /** 먹물: 원 안 적이 time초 동안 앞을 못 보고 느려진다 */
    ink: { cooldown: 9, radius: 2.6, range: 8, damage: 10, time: 4, wet: 4 },
    /** 궁극기 해일: 큰 물벽이 앞으로 밀고 나간다 */
    tide: { damage: 40, width: 4, range: 13, speed: 10, knock: 8, wet: 6 },
    /** 궁극기 소용돌이: 원 안 적을 가운데로 끌어당기며 every초마다 피해 */
    whirl: { duration: 4, radius: 3.4, range: 9, every: 0.4, damage: 10, pull: 5, wet: 4 },
    ultPerDamage: 0.17,
  },
  /** 🐢 토닥 (거북이 치유사): 💧 물 원소. 짝을 낫게 하고 지켜 준다 */
  turtle: {
    hp: 115,
    speed: 4.9,
    color: 0x5aa86a,
    /** 기본 공격 치유 방울: 적은 적시고, 지나가다 짝을 스치면 heal만큼 회복 (radius) */
    shot: { cooldown: 0.42, damage: 8, speed: 15, range: 9, wet: 2.5, heal: 4, radius: 1.3 },
    /** 치유의 샘: time초 동안 원 안 동료 초당 heal 회복, 적은 every초마다 피해 */
    spring: { cooldown: 10, radius: 2.4, range: 8, time: 5, heal: 6, every: 0.5, damage: 6, wet: 2 },
    /** 등껍질 굴리기: 앞으로 dist칸 굴러가며 부딪힌 적 피해·밀기 */
    roll: { cooldown: 6, dist: 5, time: 0.35, damage: 22, radius: 1, knock: 5, wet: 3 },
    /** 물 방패: 나와 range칸 안 짝에게 보호막 (time초) */
    guard: { cooldown: 11, shield: 30, time: 6, range: 8 },
    /** 등껍질 숨기: 나에게 큰 보호막 + 주변 적 밀어내기 */
    hide: { cooldown: 9, shield: 55, time: 4, radius: 2.2, knock: 6, damage: 12, wet: 2 },
    /** 궁극기 생명의 비: 원 안 동료 크게 회복 + 쓰러진 동료 일으키기 */
    rain: { radius: 5, heal: 60, revive: 0.5, wet: 4, damage: 20 },
    /** 궁극기 거북 요새: 모든 동료 보호막 + 주변 적 밀어내기·기절 */
    fort: { shield: 60, time: 6, radius: 3.5, knock: 8, stun: 1.2, damage: 24, wet: 3, boss: 0.3 }, // boss: 보스 기절 배율
    ultPerDamage: 0.2,
  },
  /** 🦝 까불 (너구리 장난꾼): 원소가 없다. 폭죽으로 짝이 건 상태이상을 터뜨리고, 함정·연막으로 적을 골탕 먹인다 */
  raccoon: {
    hp: 85,
    speed: 5.8,
    color: 0x8a7a6a,
    /** 기본 공격 폭죽: 맞은 자리에서 작게 터진다 */
    cracker: { cooldown: 0.4, damage: 8, speed: 16, range: 9, radius: 1, pop: 5 },
    /** 바나나 함정: 밟은 적은 미끄러져 기절 + 폭죽 (time초 동안 남는다) */
    trap: { cooldown: 7, range: 8, radius: 0.9, time: 8, stun: 1.6, damage: 20, blast: 1.6, boss: 0.3, gap: 1.6 }, // boss: 보스 기절 배율, gap: 함정 사이 거리
    /** 연막탄: 원 안 적이 time초 동안 앞을 못 본다 */
    smoke: { cooldown: 9, range: 8, radius: 2.6, time: 4, damage: 8 },
    /** 깜짝 상자: delay초 뒤 상자가 열리며 주변 적을 끌어당기고 터진다 */
    box: { cooldown: 8, range: 8, radius: 2.8, delay: 0.8, pull: 2.2, damage: 26, knock: 4 },
    /** 재주넘기: 뒤로 dist칸 넘고, 떠난 자리에 폭죽 count개 (delay초 뒤 터짐) */
    flip: { cooldown: 6, dist: 3.5, time: 0.25, count: 3, radius: 1.3, damage: 15, delay: 0.45 },
    /** 궁극기 불꽃놀이: 원 안에 폭죽 rockets발이 떨어져 터진다 */
    fireworks: { rockets: 14, radius: 4, range: 9, every: 0.12, blast: 1.6, damage: 24 },
    /** 궁극기 폭죽 행진: duration초 동안 every초마다 가까운 적에게 폭죽 (range칸) */
    parade: { duration: 5, every: 0.18, range: 8, damage: 12 },
    ultPerDamage: 0.17,
  },
  /** lock: 궁극기를 쓰고 이 시간(× 궁극기 길이) 동안은 주는 피해로 게이지가 차지 않는다 (궁극기가 스스로 다시 채워 끝없이 이어지지 않게) */
  ult: { max: 100, passive: 1.2 /* 초당 자연 충전 */, lock: 6 },
  /** ✨ 부드러운 이펙트: 입자를 동그란 빛으로 · 모양 이펙트(고리·빔·부채꼴·반구·빛기둥)
   *  size: 빛 크기 배율(큐브보다 가장자리가 흐려서 크게) · darkLum: 이보다 어두운 색은 보통 섞기(연기·먹물)
   *  ringDots: 고리를 그릴 때 입자 수 배율 · flashMin: 이 개수 이상 터지면 바닥 번쩍 · poolPerKind: 모양마다 최대 개수 */
  softFx: { soft: true, fadeIn: 0.08, size: 1.9, darkLum: 0.22, ringDots: 0.45, flashMin: 10, ringLife: 0.45, poolPerKind: 24,
    /** 타격에 저절로 붙는 고리·번쩍임 동시 최대 수 (폰·렉 줄이기 단계에선 파티클 배율만큼 더 줄어든다) */
    autoMax: 14,
    /** 스킬을 쓴 순간 보이는 조준 모양: 지속 · 줄 넓이 배율 · 돌진 줄 넓이 · 원 크기 배율 */
    cast: { life: 0.55, lineWidth: 1.8, dashWidth: 0.9, circle: 0.9, core: 0.35, burst: 0.9,
      /** 떨어진 자리에 남는 자국(진하기·지속) · 원소 꽃(입자 수) · 궁극기: 화면 번쩍임(세기·지속)·고리 수·빛기둥 높이 */
      mark: 0.32, markLife: 2.2, motes: 14, ultFlash: 0.6, ultFlashLife: 0.8, ultRings: 3, ultPillar: 6 } },
  /** 🎨 가볍게 예쁘게: 가짜 그림자(진하기·최대 수·캐릭터 반지름) · 빛 점(최대·크기·밝기) · 풀 흔들림 · 테두리 빛 · 외곽선(두께·이보다 큰 부위만) */
  cheapFx: { shadowAlpha: 0.6, shadowMax: 80, shadowPlayer: 0.5, glowMax: 120, glowSize: 1.6, glowGain: 0.7, sway: 0.25, rim: 0.55, outline: 0.035, outlineMin: 0.3,
    /** 폰: 실시간 그림자·진짜 블룸 대신 가짜 그림자·빛 점 (더 가볍다) */
    touchCheap: true },
  /** 🌱 모양이 바뀌는 성장 (5단계, 고르지 않고 저절로): Lv8 반응 각성 · Lv10 궁극기 진화 · Lv12 길 각성 */
  growth: {
    reactLv: 8, reactDmg: 1.25, // 반응 피해 +25%, 반응 이펙트 한 단계 크게
    evoLv: 10, evoLen: 1.5, // 궁극기 진화 (A 궁극기는 강화판, B 궁극기는 지속 1.5배)
    pathLv: 12, // 많이 고른 길(A/B)에 따라 패시브 하나
    pathA: { damage: 1.12, area: 1.1 }, // 공격의 길: 피해·범위
    pathB: { taken: 0.88, cd: 0.9 }, // 지킴의 길: 받는 피해·쿨다운
    ring: 0.14, slow: 0.4, evoFx: 1.5, // 단계마다 발밑 고리 굵기 · 진화 순간 느려짐(슬로우 설정이 꺼져 있으면 무시)
  },
  /** 🤝 협동 장치 (끄려면 on:false, 설정 '협동 장치'로도 끈다)
   *  ring: 짝이 건 상태이상 링 (길이 min~max초) · 마지막 perfect초 안에 반응 → 피해 ×mult · 협동 게이지 +gauge · 링 커짐 grow
   *  baton: 짝 궁극기가 끝나고 window초 안에 이어 쓰면 두 번째 궁극기 동안 피해 ×mult (최소 min초)
   *  tether: 둘 사이 min~max칸이면 원소 줄 · every초마다 · 줄 폭 · 적 하나당 perEnemy초에 한 번 · 피해 · 상태이상 시간 · 냉기
   *  back: range칸 안 + 바라보는 방향 cos ≤ dot (반대쪽) 이 delay초 이어지면 받는 피해 ×taken
   *  toss: 곰돌·토리가 range칸 안 짝을 dist칸 던진다 · 날아가는 시간 air · 높이 · 착지 반지름·피해 · 쿨다운 · near칸 안에 적이 있어야 */
  coopMech: {
    on: true,
    ring: { on: true, min: 1.2, max: 3, perfect: 0.3, mult: 1.5, gauge: 8, grow: 1.4 },
    baton: { on: true, window: 0.5, mult: 1.5, min: 2 },
    tether: { on: true, min: 3, max: 6, every: 0.4, width: 0.45, perEnemy: 0.8, damage: 4, status: 1.2, chill: 18 },
    back: { on: true, range: 1.6, dot: -0.3, delay: 1, taken: 0.7 },
    toss: { on: true, kinds: ['warrior', 'terra'] as string[], range: 1.8, dist: 6, air: 0.55, height: 2.6, radius: 2.4, damage: 32, cd: 6, near: 12 },
    ping: { life: 3, cd: 0.6 },
    /** 갈라진 방(퍼즐): 출구 벽에서 wall칸 떨어진 곳에 가로벽 */
    split: { on: true, wall: 4 },
  },
  /** 🍃 바람의 축복: 판 시작 때 pick장 중 1장, 판 전체 적용. v: 축복마다 수치 (content/blessings.ts) */
  bless: {
    on: true, pick: 3,
    v: {
      burst: { area: 1.5, hp: 0.8 }, gust: { radius: 2.2, damage: 14 }, rush: { ult: 2 }, close: { near: 4, far: 8, up: 1.3, down: 0.7 },
      glass: { dmg: 1.35, taken: 1.35 }, iron: { taken: 0.75, dmg: 0.9 }, swift: { speed: 1.2 }, quick: { cd: 0.8, hp: 0.9 },
      big: { hp: 1.4, speed: 0.9 }, spring: { regen: 1 }, gauge: { gauge: 1.5 }, linger: { status: 1.5 },
      shatter: { mult: 1.5 }, mend: { heal: 2 }, lift: { revive: 2 }, fusion: { mult: 1.4 }, steam: { radius: 1.5 },
      flurry: { atk: 1.2, dmg: 0.95 }, charge: { ult: 1.4 }, multi: { shot: 1, dmg: 0.85 },
    },
  },
  /** 🎲 이벤트 방 10종의 수치 (content/events.ts) */
  events: {
    chest: { coins: 30, curse: 1.2, heal: 0.3 }, captive: { xp: 3, coins: 10, heal: 0.4 }, mirror: { hp: 0.75 }, spring: { xp: 2 },
    gamble: { bet: 15, win: 30, chance: 0.5 }, mushroom: { hp: 1.1, poison: 0.7, chance: 0.5, coins: 8 },
    totem: { dmg: 1.08, taken: 1.08, guard: 0.92, weak: 0.96 }, sleeper: { elites: 2, coins: 25, xp: 1 }, shrine: { xp: 2 }, feather: { cost: 10, coins: 12 },
  },
  /** 🌠 야영 미니게임 (별똥별 잡기): time초 · every초마다 하나 · 낙하 속도(화면 높이/초) · 목표 · 다음 지역 피해 ×buff */
  camp: { stars: { time: 10, every: 0.55, speed: [0.35, 0.6] as [number, number], goal: 8, buff: 1.06 } },
  /** 🎨 캐릭터 변형 (content/variants.ts) */
  variants: { fire: { burn: 1.3 }, ice: { freeze: 1.25 }, warrior: { armor: 0.9 }, nova: { atk: 1.12 }, terra: { hp: 1.15 }, wind: { speed: 1.12 }, owl: { basic: 1.15 }, octo: { wet: 1.5 }, turtle: { hp: 1.15 }, raccoon: { speed: 1.12 } },
  /** 👑 보스 EX (어려움 모드·진엔딩 후): 체력 at 아래에서 first초 뒤부터 every초마다 EX 패턴. 예고 warn초 */
  bossEx: { on: true, at: 0.5, first: 2, every: 7, warn: 1.1, damage: 22, rain: 3, rainR: 1.4, rainSpread: 2.4, crossLen: 14, crossW: 1.6, novaR: 5.5, chaseR: 1.5, chaseGap: 0.7 },
  /** 💞 짝 숙련도: 함께 깬 지역 수가 tiers에 닿으면 [합체 궁극기 커짐, 합체 궁극기 무지개, 짝 꾸미기] */
  pairMastery: { tiers: [3, 10, 25], fxScale: 1.4 },
  /** 🔁 캠프에서 캐릭터를 바꾼 직후 첫 방: 반응 피해 ×mult */
  swapBonus: { mult: 1.3 },
  /** 📊 재미 기록: 최근 몇 판 · 판당 전투 수 · 웨이브 사이 빈틈(초) · 이보다 짧은 전투는 빼기 · 프레임 묶음(초) · 떨어짐 거리(칸) · 목표치 */
  telemetry: { keep: 20, maxSegs: 120, gap: 2.5, minFight: 3, window: 0.5, apart: 7,
    goal: { normal: [20, 40], raid: [60, 90], boss: [90, 150], fps: 50 } },
  /** 💥 궁극기 연출 (두 화면 똑같이): 시전 자세 → 화면 신호·컷인 → 범위 예고 → 본 이펙트 */
  ultFx: {
    pre: 0.3, // 시전 자세 시간 (본 이펙트가 터지는 기본 시점)
    glow: 0.6, ringScale: 3, ringTime: 0.8, // 몸 빛 · 발밑 고리 3배
    flash: 0.25, flashMine: 0.8, flashMate: 0.4, // 화면 가장자리 번쩍 (내 궁 진하게 / 친구 궁 연하게)
    camPull: 0.06, camShift: 0.12, camTime: 0.5, // 카메라 6% 당김
    cutin: 1.1, fusionCutin: 1.3, // 컷인(초상화) 시간 — 짧다는 말에 늘림
    fall: 0.4, // 하늘에서 떨어지는 것이 땅에 닿는 시간
    life: 1.2, // 본 이펙트 길이
    duck: { depth: 0.35, hold: 0.5 }, // 배경음악 낮추기
    squeeze: 0.5, busy: 1.5, // 궁극기 중 일반 파티클 수 배율 · 그 시간
    preHold: 0.8, // 친구 폰: 먼저 보여 준 시전 연출과 방장 이벤트를 겹치지 않게
    decal: 0.1, // 지속 범위 바닥 표시 진하기
    chunks: 64, // 돌·불덩이·결정 조각 최대 수
  },
  /** ✨ 캐릭터 패시브 (늘 켜져 있는 고유 능력) */
  passives: {
    fire: { radius: 2.2, burn: 3 }, // 화상 입은 적이 쓰러지면 radius 안 적에게 burn초 화상
    ice: { radius: 2.2, chill: 35 }, // 빙냥이 맞으면 radius 안 적에게 냉기
    warrior: { below: 0.35, mul: 0.7 }, // HP below 비율 아래에서 받는 피해 배율
    nova: { cut: 0.6 }, // 감전된 적이 쓰러질 때 찌릿 스킬 쿨타임 감소(초)
    terra: { still: 0.6, mul: 0.75 }, // still초 제자리면 받는 피해 배율
    wind: { range: 7, speed: 1.12 }, // 산들 주변 range칸 안 동료(+산들) 이동 속도 배율
    owl: { charges: 3 }, // 짝이 스킬을 쓰면 부엉이의 다음 화살 charges발에 짝 원소가 실린다
    octo: { mul: 1.15 },
    turtle: { range: 4, heal: 1.5 },
    raccoon: { mul: 1.3 }, // 기절·앞을 못 보는 적에게 까불 피해 배율 // 토닥 range칸 안 짝은 초당 heal 회복
 // 말랑이 적신 적은 짝에게 맞을 때 피해 배율
  },

  // ── 상태이상 ──
  status: {
    shockTime: 3, // ⚡ 감전 유지 시간
    shockStagger: 0.3, // 감전될 때 경직
    shockStaggerCd: 1.2,
    shockChain: { range: 3.2, ratio: 0.5 }, // 감전된 적이 번개를 또 맞으면 옆 적 하나에게 튄다 (피해 비율)
    pressTime: 4, // 🪨 압박 유지 시간
    pressSlow: 0.7, // 압박 중 이동 속도 배율
    pressDamage: 1.25, // 압박 중 받는 피해 배율
    gustTime: 3, // 🌀 휩쓸림 유지 시간
    gustSlow: 0.85, // 휩쓸린 적 속도 배율
    wetTime: 4, // 💧 젖음 유지 시간
    wetSlow: 0.9, // 젖은 적 속도 배율
    burnTime: 3,
    burnDps: 6,
  },
  /** 냉기 게이지 (적마다 0~100). 100이 되면 빙결 */
  chill: {
    max: 100,
    decay: 20, // 맞지 않으면 초당 감소 (30이면 짝이 맞히기 전에 냉기가 풀려 반응이 잘 안 터졌다)
    decayDelay: 1.0, // 마지막으로 맞은 뒤 이 시간이 지나야 줄기 시작
    slow: [0.8, 0.5, 0.12], // 1~33 / 34~66 / 67~99 일 때 속도 배율
    perHit: 34, // 서리 폭발 등 '한 번 냉기'의 양
    freezeTime: 2,
    eliteFreezeTime: 1,
    immuneTime: 3, // 빙결이 풀린 뒤 빙결 면역
    bossWeakTime: 4, // 보스: 게이지 100 → 얼어붙은 약점
    bossWeakFireMult: 2.5,
    bossWeakSlow: 0.5,
    bossImmuneTime: 8,
  },

  // ── 원소 반응 (src/coop/reactions.ts) ──
  reactions: {
    steam: { damage: 30, radius: 2.3, knock: 5, gauge: 12, minScale: 0.5, maxScale: 1.5 }, // 냉기 게이지에 비례한 범위
    shatter: { eliteRatio: 0.4, bossMult: 3, shardDamage: 16, radius: 2, shardChill: 30, gauge: 18, chainWindow: 2.5 },
    vapor: { radius: 3, duration: 3, gauge: 15 },
    frostbreak: { damage: 14, radius: 2.4, chill: 45, gauge: 14, minMult: 1.3, maxMult: 2 }, // ❄️ 냉기 + 곰돌 강타: 냉기가 많을수록 세게
    crush: { damage: 26, radius: 2.4, knock: 6, burn: 3, gauge: 14 }, // 화염 분쇄: 화상 적을 전사가 강타
    plasma: { damage: 18, jumps: 4, range: 4, burn: 3, gauge: 14 }, // 🔥+⚡ 플라스마 연쇄
    lava: { damage: 20, radius: 2, time: 4, gauge: 14 }, // 🔥+🪨 용암화: 주변 바닥이 용암(불길)
    conduct: { damage: 16, range: 6, stun: 1, gauge: 14 }, // ❄️+⚡ 전도: 냉기 걸린 적 모두에게 전기
    permafrost: { damage: 18, radius: 2.6, chill: 60, gauge: 14 }, // ❄️+🪨 영구 동토
    magnet: { radius: 3.2, time: 3, pull: 3.5, every: 0.5, damage: 6, gauge: 14 }, // ⚡+🪨 자기 폭풍
    overload: { damage: 30, radius: 2.6, stun: 1.2, gauge: 14 }, // ⚡ 감전 + 곰돌 강타
    rupture: { damage: 34, radius: 3, stun: 1, knock: 7, gauge: 14 }, // 🪨 압박 + 곰돌 강타
    firewhirl: { damage: 16, radius: 3, burn: 4, gauge: 14 }, // 🌀+🔥 화염 회오리: 화상이 주변으로 번진다
    frostgale: { damage: 14, radius: 3.2, chill: 45, gauge: 14 }, // 🌀+❄️ 서리 돌풍: 주변에 큰 냉기
    thunderhead: { damage: 14, radius: 3.4, stun: 0.6, gauge: 14 }, // 🌀+⚡ 뇌운: 주변 모두 감전
    sandstorm: { damage: 12, radius: 3.2, blind: 3, gauge: 14 }, // 🌀+🪨 모래 폭풍: 압박 + 앞을 못 봄
    tempest: { damage: 28, radius: 3, knock: 8, stun: 0.6, gauge: 14 }, // 🌀 휩쓸림 + 곰돌 강타
    // 💧 물 반응
    boil: { damage: 18, radius: 2.8, blind: 2.5, burn: 2, gauge: 14 }, // 💧+🔥 끓는 안개: 주변 화상 조금 + 앞을 못 봄
    flashfreeze: { damage: 14, radius: 3.2, chill: 100, gauge: 14 }, // 💧+❄️ 순간 빙결: 반지름 안 젖은 적은 바로 언다 (chill = 냉기)
    surge: { damage: 16, radius: 4.5, shock: 3, gauge: 14 }, // 💧+⚡ 물결 감전: 반지름 안 모두 감전 (젖은 적은 두 배)
    mud: { damage: 14, radius: 3, stun: 1.2, press: 4, gauge: 14 }, // 💧+🪨 진흙탕: 기절 + 압박
    squall: { damage: 12, radius: 3.4, knock: 5, wet: 3, gauge: 14 }, // 💧+🌀 소나기 폭풍: 주변 적을 적시고 밀어냄
    splash: { damage: 26, radius: 2.8, knock: 6, stun: 0.5, gauge: 14 }, // 💧 젖음 + 강타
    deluge: { damage: 20, radius: 3.2, knock: 5, wet: 6, gauge: 14 }, // 💧+💧 큰 물난리: 주변 적을 쓸어내고 오래 적심
    unison: { damage: 40, radius: 5, pulses: 3, every: 0.5 }, // 불멍+빙냥 말고 다른 두 사람의 합체 궁극기
    lockout: 0.25, // 같은 적에게 반응이 연달아 터지지 않는 시간
  },
  fusion: {
    gaugeMax: 100,
    /** 🎯 같이궁 조준: 두 사람 가운데에서 이 거리 안의 적이 가장 많이 몰린 곳에 떨어진다 */
    aimRange: 11,
    /** 같이궁 연출: 두 사람에게서 뻗는 빛줄기 → 떨어지는 곳에 빛기둥·충격파 */
    fx: { beamW: 0.7, travel: 0.22, pillarR: 2.2, pillarH: 14, rings: 3, ringGap: 0.12, burst: 70, screen: 0.55, hitstop: 0.12 },
    window: 0.7, // 두 사람이 궁극기를 '동시에' 누른 것으로 보는 시간
    range: 4, // 두 사람 사이 거리
    radius: 6.5,
    duration: 3,
    tick: 0.25,
    tickDamage: 14,
    finalDamage: 140,
    pull: 7,
  },
  /** 🤝 합체 변신: 합체 버튼으로 둘이 한 몸이 된다 (1P 몸 · 2P 막기·궁극기). 기술 모양은 content/merges.ts */
  merge: {
    /** 합체체가 보스에게 주는 피해 배율 (반응 포함) */
    bossTaken: 0.85,
    time: 20, maxTime: 30, perReact: 1, // 지속 · 최대 · 반응 1번에 늘어나는 시간
    /** 둘이 하나가 되니 피해는 둘 몫보다 조금 더 (합체할 이유가 있게) */
    hp: 1.3, damage: 2.8, speed: 1.2, taken: 0.65, scale: 1.35, radius: 1.15,
    intro: 1.3, // 합체 연출 (이 동안 무적)
    splitIframes: 1.5, koHp: 0.3, koStun: 1, // 해제 뒤 무적 · 쓰러져 풀릴 때 체력 비율 · 기절
    unfuseHold: 1.5, // 1P가 합체 버튼을 이만큼 누르면 풀림
    cooldown: 60, bossMax: 2, // 해제 뒤 게이지가 안 차는 시간 · 보스전 최대 횟수
    skillCd: 4,
    block: { time: 0.6, cut: 0.9, cd: 5, perfect: 0.2, perfectCd: 2, push: 2.2, pushForce: 4, strong: 2, stun: 0.6 },
    flinchUnder: 25, // 이 피해보다 작은 공격에는 밀리지 않는다
    soak: 0.5, // 물+물 '흠뻑': 젖은 적이 받는 피해 +50%
    healMul: 0.5, // 토닥이 들어간 합체: 치유 방울 회복량 배율
    /** 템플릿 기본 수치 (피해에는 damage 배율이 곱해진다) */
    basic: {
      shot: { cd: 0.32, damage: 9, speed: 18, range: 11 },
      melee: { cd: 0.42, damage: 14, radius: 1.7, arc: 1.3 },
      lob: { cd: 0.5, damage: 12, radius: 1.3, speed: 12, range: 9 },
    },
    skill: { damage: 30, radius: 2.6, range: 7, zoneTime: 3, tick: 0.5, dashTime: 0.28, dashDist: 5.5 },
    ult: { damage: 42, radius: 6, hits: 12, time: 6, every: 0.45 },
    rider: { blockNear: 2.4, ultAfter: 2.5, ultCrowd: 3, ultRange: 7 }, // 혼자 할 때 AI 2P
    auraMax: 40,
  },

  // ── 적 ──
  enemies: {
    slime: { hp: 30, speed: 2.7, damage: 9, attackRange: 1.0, cooldown: 1.1 },
    archer: { hp: 26, speed: 2.4, damage: 10, keepDistance: 6.5, cooldown: 2.0, arrowSpeed: 11 },
    spirit: { hp: 38, speed: 3.0, damage: 11, keepDistance: 5, cooldown: 2.2, shotSpeed: 7.5 },
    golem: { hp: 80, speed: 1.6, damage: 18, attackRange: 1.8, cooldown: 2.4, slamRadius: 2.0 },
    /** 폭탄 딱정벌레: 가까이 오면 심지(fuse초) 뒤 폭발. 먼저 잡으면 주변 적이 chainDamage를 받는다 */
    bomber: { hp: 22, speed: 3.6, damage: 20, triggerRange: 1.8, fuse: 0.9, fuseSlow: 0.35, radius: 2.2, chainDamage: 30 },
    /** 고블린 주술사: castEvery초마다 가까운 동료 castTargets명에게 barrier만큼 보호막 */
    shaman: { hp: 34, speed: 2.2, damage: 9, keepDistance: 7, cooldown: 2.6, shotSpeed: 6, castEvery: 6, castTime: 0.8, castRange: 7, castTargets: 3, barrier: 30 },
    /** 공격 예고 시간 (슬라임 몸통 박치기) */
    slimeWarn: 0.45,
    /** 원소 보호막병: 원소 반응이 일어나야만 보호막이 깨진다. 깨지면 broken초 동안 받는 피해 brokenMul배 */
    warded: { duoWindow: 1.2, hp: 46, speed: 2.2, damage: 11, attackRange: 1.2, cooldown: 1.6, warn: 0.55, broken: 6, brokenMul: 1.4, regrow: 9 },
    /** 쌍둥이 망령: 하나가 쓰러져도 window초 안에 다른 하나를 못 잡으면 revive 비율로 되살아난다 */
    twin: { hp: 30, speed: 2.6, damage: 9, keepDistance: 5, cooldown: 2.4, shotSpeed: 6.5, window: 3, revive: 0.6 },
    /** 연결 수호병: 둘 사이 광선 (닿으면 beamDamage/초). 이어진 동안 받는 피해 linkedMul배. 빙결·감전되면 끊긴다 */
    linker: { hp: 52, speed: 1.4, damage: 10, beamDamage: 16, linkRange: 9, linkedMul: 0.2, cutTime: 4, attackRange: 1.3, cooldown: 2 },
    /** 돌격 멧돼지: warn초 예고 뒤 dashSpeed로 돌진. 벽에 박으면 stunTime초 기절 + 받는 피해 stunMul배 */
    boar: { hp: 58, speed: 2.2, damage: 18, triggerRange: 8, warn: 0.85, dashSpeed: 12, dashTime: 0.9, stunTime: 2.2, stunMul: 1.5, cooldown: 2.6, knock: 9 },
    /** 소환사: every초마다 count마리 소환 (방 안 최대 max) */
    summoner: { hp: 40, speed: 2.0, keepDistance: 8, every: 7, castTime: 1.0, count: 2, max: 3 },
    /** 방패병: 정면 frontArc 안에서 온 피해 frontMul배 (뒤·옆은 그대로) */
    shielder: { hp: 64, speed: 1.9, damage: 14, attackRange: 1.4, cooldown: 1.8, warn: 0.6, frontArc: 1.9, frontMul: 0, turn: 2.2 },
    /** 흡혈 박쥐 떼: swarm마리가 함께 온다. 물면 피해의 leech 비율만큼 회복 */
    bat: { hp: 12, speed: 4.2, damage: 5, attackRange: 0.8, cooldown: 1.2, warn: 0.3, swarm: 3, leech: 1.5 },
    /** 짐을 멘 너구리 상인: life초 동안 도망치다 사라진다. 잡으면 coins 동전 + 하트 + xp */
    raccoon: { hp: 70, speed: 3.6, life: 14, coins: 25, xp: 3, chance: 0.18 },
    /** 🎁 미믹 상자: minFloor층부터 보물 상자가 chance 확률로 가짜. wake칸 안에 오면 입을 벌리고 덤빈다.
     *  쓰러뜨리면 보통 상자 보상 + coins 동전 + xp, 아티팩트 확률 art */
    mimic: { hp: 110, speed: 3.3, damage: 14, attackRange: 1.3, cooldown: 1.5, warn: 0.5, lunge: 7, wake: 2.2, chance: 0.22, minFloor: 2, coins: 30, xp: 4, art: 0.6 },
    /** 지역 전용 마물 (행동 4가지) */
    burrow: { hp: 40, speed: 3.2, damage: 15, hideTime: 2.2, warn: 0.75, radius: 1.5, surfaceTime: 2.4 },
    mirror: { hp: 44, speed: 1.6, damage: 10, reflectCd: 0.8, shotSpeed: 7, keepDistance: 6, cooldown: 3, spin: 6 },
    stalker: { hp: 36, speed: 3.4, damage: 14, revealRange: 3.2, lungeWarn: 0.45, lungeSpeed: 10, lungeTime: 0.35, cooldown: 2.2, hidden: 0.12 },
    rod: { hp: 48, speed: 1.8, damage: 14, every: 4, warn: 1.1, radius: 1.4, strikes: 2, keepDistance: 6, absorbHeal: 0.5 },
  },
  /**
   * 🗺️ 지역별 마물 등장표 [종류, 가중치]. 짝(쌍둥이·연결)은 둘씩, 박쥐는 떼로 나온다.
   * 처음 방(tier 0)에서는 앞쪽 easy개만 나온다.
   */
  foes: {
    easy: 3,
    table: {
      rabbit: [['slime', 4], ['archer', 3], ['mole', 2], ['bat', 0.6], ['boar', 1], ['bomber', 1]],
      icehouse: [['slime', 3], ['archer', 3], ['icemirror', 2], ['golem', 1.8], ['shielder', 1.2], ['warded', 1], ['spirit', 1.4]],
      forge: [['slime', 3], ['spirit', 2.4], ['cinder', 2], ['golem', 1.6], ['boar', 1.4], ['bomber', 1.4], ['summoner', 0.6]],
      temple: [['archer', 3], ['slime', 3], ['tidemirror', 2], ['twin', 1.4], ['shielder', 1.2], ['shaman', 1], ['linker', 1]],
      crane: [['archer', 3], ['slime', 3], ['rod', 2], ['bat', 0.8], ['linker', 1.2], ['warded', 1.2], ['shaman', 1]],
      oasis: [['slime', 3], ['archer', 2.6], ['lurker', 2.2], ['boar', 1.6], ['summoner', 0.6], ['bomber', 1.2], ['twin', 1]],
      crystal: [['archer', 3], ['golem', 1.6], ['mirror', 2.2], ['warded', 1.4], ['linker', 1.2], ['spirit', 1.4], ['shielder', 1]],
      crow: [['slime', 3], ['bat', 1], ['stalker', 2.2], ['twin', 1.4], ['summoner', 0.6], ['archer', 2], ['shaman', 1]],
      school: [['slime', 2.4], ['archer', 2.4], ['chalk', 2], ['warded', 1.4], ['shielder', 1.4], ['boar', 1.2], ['linker', 1], ['summoner', 0.6]],
      gate: [['slime', 2], ['archer', 2], ['voidrod', 2], ['twin', 1.2], ['linker', 1.2], ['warded', 1.2], ['boar', 1], ['spirit', 1.2], ['golem', 1.2]],
    } as Record<string, [string, number][]>,
  },
  boss: {
    hp: 700,
    speed: 2.0,
    weakMult: 1.4, // 반대 원소에게 받는 피해
    resistMult: 0.15, // 같은 원소에게 받는 피해
    linkRange: 5, // 이 거리 안에 붙어 있으면 서로 회복
    linkHeal: 0.03, // 초당 최대 체력 비율
    volleyDamage: 12,
    burstDamage: 16,
    spikeDamage: 15,
    novaDamage: 16,
    bulletDamage: 10,
    rainDamage: 18,
    enrageSpeed: 1.35,
  },
  /** 층마다 다른 보스 (2~4층). hp는 1층 기준이고 층마다 scaling이 곱해진다 */
  bosses: {
    /** 보스 덩치 (모습·높이 배율), 몸 충돌 반지름 배율 (길이 막히지 않게 모습보다 덜 키운다) */
    size: 1.8,
    sizeRadius: 1.3,
    /** 체력이 이 비율 아래로 내려가면 격노 */
    enrageAt: 0.5,
    /** 모든 지역 보스 체력 배율 (보스방에서 나올 때) */
    hpMul: 1.5,
    /** 층별 보스 체력 추가 배율 (1층 첫 보스가 너무 약하다는 말에 ×1.8. 없는 층은 1) */
    floorHp: [1.8] as number[],
    /** 5층부터 다시 나오는 보스는 '고대' 강화판: 더 일찍 격노하고 더 아프다 */
    ancientEnrageAt: 0.75, ancientDamage: 1.15,
    /** 최종 보스: 원소의 왕. phaseTime초마다 왕관(원소)을 바꾼다 */
    king: {
      hp: 2400, speed: 1.9, resistSame: 0.15, weakOpp: 1.6,
      phaseTime: 11, enragePhaseTime: 7, summon: 2,
      volley: 7, volleyDamage: 12, volleySpeed: 9,
      rain: 8, rainRadius: 1.5, rainDamage: 18,
      spikeDamage: 17, novaRadius: 3.6, novaDamage: 20, quakeDamage: 18,
      /** 추적 문장: 플레이어가 서 있던 자리에 every초마다 문장이 찍히고 delay초 뒤 터진다 */
      stalk: { chance: 0.22, count: 4, every: 0.42, delay: 0.9, radius: 1.6, damage: 16 },
    },
    colossus: {
      hp: 1500, speed: 1.7, resistIce: 0.25, weakFire: 1.4,
      chargeWind: 0.9, chargeSpeed: 13, chargeTime: 2.6, chargeLine: 14, chargeDamage: 22, chargeWidth: 1.4,
      wallStun: 2.6, exposedMult: 1.8,
      slamWind: 0.8, slamRadius: 3.4, slamDamage: 18,
      icicles: 6, icicleRadius: 1.3, icicleDamage: 16,
      summon: 2, ringBullets: 16, bulletDamage: 10,
      /** 도약 내려찍기: 표적 자리로 뛰어올라 내려찍는다 (격노하면 착지 때 얼음 탄막) */
      leap: { chance: 0.2, wind: 1.1, radius: 3, damage: 22, height: 5 },
    },
    magma: {
      hp: 1450, speed: 2.1, resistFire: 0.2, weakIce: 1.45,
      diveTime: 1.4, diveRadius: 2.6, diveDamage: 22,
      sweepTime: 1.4, sweepShots: 22, sweepArc: 2.4, sweepDamage: 10,
      meteors: 7, meteorRadius: 1.5, meteorDamage: 17,
      summon: 2, enrageMeteors: 11,
      /** 분화 고리: 보스 둘레로 불기둥 고리가 차례로 퍼진다. 고리마다 gap개 빈칸(안전한 길)이 돌아간다 */
      eruption: { chance: 0.22, rings: [2.4, 4.2, 6.0], gap: 2, every: 0.45, wind: 0.85, radius: 0.85, damage: 16 },
    },
    warden: {
      hp: 1350, speed: 2.4,
      orbs: 3, enrageOrbs: 4, orbHp: 70, orbRadius: 2.8, orbSpin: 1.3,
      shieldedMult: 0.2, exposedTime: 4, exposedMult: 1.0, respawnDelay: 1.5,
      strikeRadius: 1.5, strikeDamage: 18, strikeWind: 1.0,
      volley: 5, volleyDamage: 11, volleySpeed: 9,
      blinkEvery: 7,
      /** 번개 십자: 보스에서 4줄(격노 8줄) 예고 뒤 번개가 줄을 따라 내리친다 */
      cross: { chance: 0.25, wind: 1.0, length: 11, width: 0.9, damage: 18 },
      /** 🤝 피뢰침 둘: 두 사람이 동시에 하나씩 밟고 groundTime초 버티면 보호막이 무너진다 */
      rods: { dist: 6, radius: 1.3, groundTime: 1.0 },
    },
    /** 🤝 서리 거인 얼음 갑옷: 금(crack)이 다 차면 cracked초 안에 강타·번개(또는 금을 내지 않은 쪽의 공격)로 깬다 */
    armor: { mult: 0.3, crackMax: 100, crackPer: 1.4, crackStrong: 2.4, cracked: 5, broken: 9, brokenMult: 1.5 },
    /** 🤝 마그마 심장: 불 아닌 공격으로 식힌다 (coolT초 유지). 식은 동안 식히지 않는 쪽의 공격이 hitMult배, 뜨거우면 hotMult배 */
    heart: { coolT: 2.6, coolPer: 0.6, hotMult: 0.35, hitMult: 1.7, coolerMult: 0.6 },
    /** 가시덩굴 어미: 둥지 둘을 window초 안에 모두 부수면 exposed초 동안 본체가 드러난다 */
    thorn: {
      hp: 1300, speed: 1.6, nestHp: 90, nestDist: 5.5, window: 4, exposed: 5, regrow: 2.5, armorMult: 0.12, exposedMult: 1.0,
      whip: { wind: 0.75, length: 9, width: 1.4, damage: 16 }, rain: 6, rainRadius: 1.3, rainDamage: 15,
      roots: { wind: 1.0, radius: 1.4, damage: 14 }, summon: 3,
    },
    /** 모래 벌레 여왕: 미끼(🎯)를 노려 솟아오른다. 미끼가 피하면 exposed초 동안 끌려 나온다 */
    sandqueen: {
      hp: 1450, speed: 3.4, huntTime: 2.6, warn: 1.2, radius: 2.0, damage: 24, exposed: 4, exposedMult: 1.5, hitDive: 0.8,
      spit: 7, spitDamage: 11, spitSpeed: 8, summon: 3,
    },
    /** 수정 거울 군주: 거울 둘이 있으면 공격을 되쏜다 (reflectMult만 받음). 둘을 window초 안에 깨야 한다 */
    mirrorlord: {
      hp: 1500, speed: 1.8, mirrorHp: 110, mirrorDist: 6, window: 3, exposed: 5, regrow: 2, reflectMult: 0.15, exposedMult: 1.0, reflectCd: 0.5,
      prism: { wind: 0.9, length: 12, width: 0.9, damage: 17 }, shards: 14, shardDamage: 11, beams: 3,
    },
    /** 그림자 사냥꾼: 빛(불·번개를 가진 쪽 또는 등불) light 안이나 불·감전일 때만 보인다 */
    shade: {
      hp: 1400, speed: 3.0, light: 4.2, hiddenMult: 0.12, shownMult: 1.3, opacity: 0.08,
      dash: { wind: 0.6, speed: 15, time: 0.55, damage: 20 }, claw: { wind: 0.5, radius: 2.6, damage: 16 }, summon: 3,
    },
    /** 노을 교장: 한 번에 한 원소. 날개 사슬 6개는 원소 반응으로만 끊긴다 (chainCd초마다 하나) */
    principal: {
      hp: 2200, speed: 1.9, chains: 6, chainCd: 1.2, chainedMult: 0.35, freeMult: 1.2, phase2At: 3, elTime: 9, phase2ElTime: 6,
      rain: 7, rainRadius: 1.4, rainDamage: 17, spikeDamage: 16, quakeDamage: 17, pull: 5.5, gustDamage: 12, chargeSpeed: 12, chargeDamage: 22,
    },
    /** 녹타르: 1페이즈 여섯 원소 → 2페이즈 거꾸로 된 공명(두 원소) → 3페이즈 역공명(셋 + 뒤집는 파동) */
    noctar: {
      phase2At: 0.66, phase3At: 0.33, elTime: 7, mixEvery: 1, invert: { every: 9, wind: 1.4, radius: 9, time: 5, guard: 2.2 },
      burst: { radius: 3.2, damage: 22 }, pool: { n: 7, radius: 1.4, damage: 16 }, beam: { length: 12, width: 1.2, damage: 18 }, pull: 6,
    },
  },
  /** 🏫 학교 마을 (판 사이 거점). 값은 모두 공명 조각 */
  /** 🕳️ 깊은 우물 (엔딩 뒤): 위협 단계마다 조건이 하나씩 쌓이고, 보상 배율이 오른다 */
  well: {
    rewardPer: 0.2,
    /** 단계 1~10: 앞 단계 조건을 모두 포함 (배율은 곱해진다) */
    threats: [
      { name: '단단한 마물', desc: '적 체력 +20%', hp: 1.2 },
      { name: '날카로운 발톱', desc: '적 피해 +15%', dmg: 1.15 },
      { name: '정예의 행진', desc: '정예가 더 자주 (+15%)', elite: 0.15 },
      { name: '메마른 땅', desc: '회복 하트가 절반만 떨어진다', heart: 0.5 },
      { name: '서두르는 발걸음', desc: '적 이동 속도 +15%', speed: 1.15 },
      { name: '왕의 위엄', desc: '보스 체력 +25%', bossHp: 1.25 },
      { name: '무거운 마음', desc: '시작 최대 체력 -15%', maxHp: 0.85 },
      { name: '느린 주문', desc: '스킬 재사용 대기 +15%', cd: 1.15 },
      { name: '더 단단한 마물', desc: '적 체력 +20% (한 번 더)', hp: 1.2 },
      { name: '우물의 끝', desc: '적 피해 +20% (한 번 더)', dmg: 1.2 },
    ] as { name: string; desc: string; hp?: number; dmg?: number; elite?: number; heart?: number; speed?: number; bossHp?: number; maxHp?: number; cd?: number }[],
    /** 끝없는 우물: 지역을 이만큼 지나면 그 단계를 깬 것으로 친다 (다음 단계 열림) */
    endlessClear: 3,
    /** 끝없는 우물에서 지역마다 받는 조각 */
    endlessPer: 6,
    /** 보스 러시: 방 수 (시작 → 쉼터 → 보스) */
    rushRooms: [3, 3] as [number, number],
    /** 오늘의 우물: 고정 위협 단계 */
    dailyThreat: 3,
  },
  /** 🙌 함께 놀기 (14단계): 하이파이브·부활 연타·나눠 먹기·관계 보상 */
  together: {
    /** 하이파이브: 이 거리 안에서 둘이 window초 안에 같이 누르면 */
    hfRange: 2.0, hfWindow: 0.45, hfCd: 15, hfBuff: 6, hfDamage: 1.15, hfRel: 1,
    /** 부활 연타: 쓰러진 사람이 버튼을 누를 때마다 (돕는 사람이 있을 때) */
    mash: 0.04,
    /** 하트를 먹으면 옆 사람도 이만큼 (비율) */
    shareHeal: 0.4,
    /** 관계 단계 보상: 1 믿음 → 부활 빨라짐, 2 호흡 → 하이파이브 버프 길어짐, 3 단짝 → 짝 전용 패시브 */
    relRevive: 1.2, relHfTime: 1.5,
  },
  /** 💎 꾸미기·🐾 펫 가격 */
  cosmetics: { skinPrice: [20, 35, 50], petPrice: [25, 30, 35, 40, 50], pets: { chick: 1.8, turtle: 1.08, bee: 0.3, butterfly: 1.1, hedgehog: 1.05 } },
  /** 🎨 화면 정리: 바닥 재질을 큰 덩어리로 (cell 칸 크기, detail 잔무늬 섞기, main/alt 넘으면 주 재질/보조, 아래는 돌),
   *  texContrast: 블록 무늬 대비 (1 = 원래, 작을수록 차분) */
  look: { floorCell: 7, floorDetail: 0.25, floorMain: 0.42, floorAlt: 0.3, texContrast: 0.62 },
  town: {
    walkSpeed: 5.2, talkRange: 2.4,
    /** 대장간: 지금 레벨 → 다음 레벨 비용 (Lv1→2, 2→3, 3→4, 4→5) */
    forge: [15, 25, 40, 60],
    /** 해바라기 상점: 등급별 값, 진열 수 */
    shopPrice: { common: 15, rare: 30, epic: 50, mid: 80 }, shopCount: 3,
    /** 꽁꽁 빙수: 값·최대 보관·체력이 at 아래로 떨어지면 자동으로 먹고 heal 비율 회복 */
    ice: { cost: 8, max: 3, at: 0.25, heal: 0.5 },
  },
  /** 🌞 밝기 설정 '대낮'일 때 섞는 햇빛 (밝게 = 절반). dark = 어둠 방 어둠 배율 */
  /** 캐릭터 몸빛 세기 배율 (지역별). 하얀 얼음 바닥·하얀 털에서 번져 보이지 않게 */
  charLight: { byTheme: { ice: 0.3 } as Partial<Record<string, number>> },
  daylight: {
    mix: { base: 0, bright: 0.5, day: 1 },
    /** 테마 값에서 이 값으로 다가간다 (더하지 않음 → 밝은 지역이 하얗게 날아가지 않게) */
    sky: 0xe8f2ff, ground: 0x9a8a66, hemi: 1.15, sun: 0xfff0cc, sunInt: 1.25, fog: 0x8fb8d4,
    exposure: 1.0, vignette: 0.15, contrast: 1.0, bloom: 0.35, dark: 0.35,
  },
  drops: { heartChance: 0.14, heartHeal: 18, magnet: 2.5, despawn: 20 },
  /** 🎒 아티팩트: 누구나 끼는 쿨타임 아이템 2칸. 위력 = 등급 배율 × (1 + (레벨-1) × perLv) */
  artifacts: {
    lvMax: 5, perLv: 0.15,
    rarityMul: { common: 1, rare: 1.2, epic: 1.4, mid: 1.4 },
    /** 얻는 확률: 보스는 항상, 보물 상자·정예는 확률. 등급 가중치 */
    drop: { treasure: 0.5, elite: 0.08, weight: { common: 6, rare: 3, epic: 1, mid: 0 } },
    /** 처음 시작할 때 주는 것 */
    starter: ['feather', 'spring'],
    /** AI 동료가 쓰는 거리 / 회복 샘을 쓰는 체력 비율 */
    aiRange: 7, aiHealAt: 0.6, aiEvery: 0.8,
    feather: { cd: 7, dist: 5, iframes: 0.45, radius: 2, knock: 9 },
    spring: { cd: 22, time: 6, radius: 3, heal: 5 },
    magnet: { cd: 14, radius: 7, pull: 11, damage: 4 },
    bomb: { cd: 12, ahead: 5, radius: 2.6, damage: 30 },
    quake: { cd: 14, radius: 3.6, damage: 20, stun: 1.0 },
    vine: { cd: 14, ahead: 4, radius: 2.8, damage: 8, stun: 2.4 },
    fireTotem: { cd: 16, time: 6, radius: 3.2, every: 0.5, damage: 7 },
    iceTotem: { cd: 16, time: 6, radius: 3.2, every: 0.5, damage: 4, chill: 22 },
    rod: { cd: 14, time: 6, radius: 6.5, every: 0.7, damage: 15 },
    guard: { cd: 20, shield: 30, time: 5 },
    wind: { cd: 13, radius: 4.2, knock: 13, damage: 6 },
    frostRing: { cd: 16, radius: 4.2, damage: 8, chill: 70 },
    spirit: { cd: 20, time: 10, every: 0.6, range: 7.5, damage: 8 },
    hourglass: { cd: 24, cut: 5, ult: 15 },
    bell: { cd: 18, radius: 4.6, damage: 6 },
    bond: { cd: 25, heal: 18 },
    /** 👑 중간보스 전용 */
    vineHeart: { cd: 18, radius: 5, stun: 2.2, damage: 14, heal: 3, healMax: 8 },
    wolfFang: { cd: 12, dist: 7, width: 1.6, damage: 28, chill: 60, iframes: 0.5 },
    magmaShell: { cd: 22, shield: 25, time: 6, radius: 2.8, every: 0.5, damage: 8 },
  },
  dungeon: {
    /** 곁가지 수 / 곁가지가 2칸(전투 → 보물)일 확률 */
    branches: [2, 4] as [number, number],
    deepBranch: 0.35,
    corridorWidth: 3,
    /** 🌳 들판: 오솔길이 군데군데 넓어지는 확률·간격·추가 반지름 / 빈터 가장자리가 울퉁불퉁 파이는 최대 깊이 */
    field: { blobChance: 0.75, blobEvery: 2, blobR: [2, 4] as [number, number], roughDepth: 3 },
    /** 🥾 행군 길: 앞으로 갈 확률 / 위험 구간 길이 / 양옆 위험(lane)·다리 건너기(bridge) 확률 / 문 앞 안전 칸 */
    march: { forward: 0.72, segment: [4, 8] as [number, number], lane: 0.45, bridge: 0.3, safe: 3 },
    /** 전투방 적 수: 넓이가 기준(21×21)보다 크면 늘린다 */
    enemyAreaRef: 441,
    /** 새 적 등장 가중치 (슬라임 4, 궁수 3 기준) */
    newEnemyWeight: { bomber: 1.6, shaman: 1.1 },
    enemyAreaMaxMul: 1.8,
    enemyMax: 16,
    /** 넓은 방 채우기: 지형·장치·소품·부서지는 것 중 최소 몇 가지 */
    fillKinds: 3,
    /** 적 무리 수 (크기 등급별) / 남은 적이 이 수 이하면 다음 무리 */
    waves: { small: [1, 1], medium: [1, 2], large: [2, 3], boss: [1, 1] } as Record<string, [number, number]>,
    waveNext: 2,
    /** 크기 등급별 한 변 길이 (홀수로 맞춘다) */
    sizes: {
      small: [11, 13] as [number, number],
      medium: [19, 23] as [number, number],
      large: [33, 39] as [number, number],
      boss: [41, 43] as [number, number],
    },
    /** 배치 실패 시 다시 시도하는 횟수 */
    attempts: 120,
    /** 보물·이벤트 방 출구 복도의 최대 길이·옆 비킴 (칸) */
    exitReach: 30,
    /** 출구를 못 내면 보물방을 다른 자리에 다시 놓아 보는 횟수 */
    exitRetries: 6,
    /**
     * 층 스타일: 층마다 지역 색·방 수·복도 모양·자주 나오는 방 모양이 달라진다 (순서대로 돌아가며 쓴다).
     * themes: 메인 경로 앞/가운데/뒤(보스 포함) 지역 · bend: 꺾인 복도 확률 · puzzle: 퍼즐방 비율
     * weights: 방 모양별 등장 배율 (없는 모양은 1)
     */
    floorStyles: [
      { name: '이끼 숲길', layout: 'field', corridorWidth: 7, themes: ['forest', 'forest', 'ice'], mainRooms: [7, 9], gap: [3, 6], loops: [1, 1], bend: 0.3, puzzle: 0.35,
        weights: { meadow: 6, pillar_forest: 2, plaza_circle: 1.5, islands: 1.5, maze: 0.2, canyon: 0.2, hall_L: 0.3 } },
      { name: '얼어붙은 동굴', layout: 'march', corridorWidth: 5, trail: 'water', themes: ['ice', 'ice', 'ice'], mainRooms: [9, 11], gap: [7, 13], loops: [0, 1], bend: 0.8, puzzle: 0.45,
        weights: { canyon: 3, maze: 2.5, collapsed: 2, gallery: 1.5, plaza_circle: 0.4, pillar_forest: 0.6 } },
      { name: '불타는 심층', layout: 'march', corridorWidth: 5, trail: 'lava', themes: ['lava', 'lava', 'lava'], mainRooms: [9, 12], gap: [7, 13], loops: [0, 1], bend: 0.5, puzzle: 0.35,
        weights: { pit_bridges: 3, terraced: 3, islands: 2, hall_U: 1.5, maze: 0.4, combat_pillars: 0.5 } },
      { name: '무너진 신전', themes: ['ice', 'forest', 'lava'], mainRooms: [10, 12], gap: [4, 9], loops: [2, 3], bend: 0.6, puzzle: 0.4,
        weights: { colonnade: 5, hall_L: 2.5, hall_U: 2.5, gallery: 2, plaza_circle: 1.5, collapsed: 1.5, pillar_forest: 0.3 } },
      { name: '폭풍 탑', layout: 'march', corridorWidth: 5, trail: 'pit', themes: ['storm', 'storm', 'storm'], mainRooms: [9, 11], gap: [7, 13], loops: [0, 1], bend: 0.5, puzzle: 0.35,
        weights: { plaza_circle: 3, terraced: 2, pit_bridges: 2, gallery: 1.5, maze: 0.5 } },
      { name: '모래 유적', themes: ['desert', 'desert', 'desert'], mainRooms: [9, 12], gap: [4, 8], loops: [1, 2], bend: 0.4, puzzle: 0.4,
        weights: { oasis: 5, hall_L: 2, hall_U: 2, collapsed: 2, islands: 1.5, canyon: 1.5, pillar_forest: 0.4 } },
      { name: '수정 동굴', themes: ['crystal', 'crystal', 'crystal'], mainRooms: [9, 11], gap: [4, 9], loops: [1, 2], bend: 0.7, puzzle: 0.4,
        weights: { crystal_rift: 5, canyon: 2, combat_pillars: 1.5, gallery: 1.5, maze: 1.2, plaza_circle: 0.8 } },
      { name: '어둠의 숲', layout: 'field', corridorWidth: 7, themes: ['dark', 'dark', 'dark'], mainRooms: [8, 10], gap: [3, 6], loops: [1, 2], bend: 0.5, puzzle: 0.3,
        weights: { meadow: 5, pillar_forest: 2.5, islands: 1.5, maze: 1, plaza_circle: 1, hall_L: 0.4 } },
    ] as FloorStyle[],
    /** 판마다 섞기: 첫 지역(토끼굴 마을) 고정, 가운데 지역 7곳 중 middleRegions곳을 무작위 순서로 */
    shuffleStyles: true,
    middleRegions: 5,
    /** 무너진 원소 학교 (7번째 지역) */
    schoolStyle: { name: '갈라진 교정', themes: ['school', 'school', 'school'], mainRooms: [8, 10], gap: [3, 6], loops: [1, 2], bend: 0.4, puzzle: 0.35,
      weights: { courtyard: 5, hall_L: 2.5, hall_U: 2.5, gallery: 2, collapsed: 2, plaza_circle: 1.2, pillar_forest: 0.3 } } as FloorStyle,
    /** 이 층부터 고대 보스 */
    ancientFrom: 5,
    /** 마지막 층 (원소의 왕) */
    finalFloor: 8,
    finalStyle: { name: '공허의 끝', themes: ['dark', 'crystal', 'crystal'], mainRooms: [7, 8], gap: [3, 6], loops: [1, 2], bend: 0.5, puzzle: 0.3,
      weights: { plaza_circle: 3, hall_U: 2, terraced: 2, gallery: 2, pit_bridges: 1 }, boss: 'king' } as FloorStyle,
  },
  /** 성능: 플레이어에게서 먼 적은 이 간격(초)으로만 업데이트 */
  perf: { farEnemyDist: 26, farEnemyStep: 0.12, minimapEvery: 1 / 15 },
  /** 적 길찾기 */
  path: {
    /** 한 프레임에 모든 적이 합쳐 탐색할 수 있는 칸 수 */
    nodesPerFrame: 2500,
    /** 길 하나 찾을 때 최대 탐색 칸 수 */
    maxNodes: 1500,
    /** 길을 다시 찾는 간격(초) */
    repath: 0.6,
    /** 원거리 적이 높은 곳을 찾는 반경 / 간격(초) */
    highGroundSearch: 7,
    highGroundEvery: 1.2,
  },
  /** 방 장치 */
  devices: {
    vent: { idle: 3.2, warn: 0.9, fire: 1.0, damage: 12, tick: 0.45 },
    roller: { interval: 4.5, warn: 1.3, speed: 8, damage: 16, knock: 7, radius: 0.9 },
    crate: { hp: 18, heartChance: 0.25 },
  },
  liquid: { freezeTime: 5, warnTime: 1.5 },
  /** 지형 호환: 누구나 모든 장애물을 넘는다. 원소마다 속도·방법만 다르다 (content/terrain.ts) */
  terrain: {
    /** 두꺼운 얼음 타일에 주는 피해 배율 (원소별). heavy = 곰돌 강타 */
    iceBreak: { fire: 1, ice: 0.45, lightning: 0.8, earth: 1, wind: 0.5, none: 0.6, heavy: 1 } as Record<string, number>,
    /** 두 원소가 이 시간 안에 같은 얼음 덩어리를 맞히면 반응으로 한꺼번에 깨진다 */
    iceComboWindow: 3,
    /** 같은 얼음 덩어리로 보는 범위 (칸) */
    iceComboRange: 3,
    /** 물을 불로 증발시킨 얕은 바닥 / 토리의 징검돌이 남는 시간 */
    dryTime: 5,
    stoneTime: 6,
    /** 쓰러진 통나무 다리 (판이 끝날 때까지) */
    logTime: 9999,
    logHp: 30,
    /** 강 건너기: 대시·회피·점멸이 액체 위를 지나갈 수 있는 최대 칸 수 */
    cross: {
      fire: { mode: 'dodge', tiles: 3 },
      warrior: { mode: 'dodge', tiles: 2 },
      nova: { mode: 'dodge', tiles: 4 },
      wind: { mode: 'dodge', tiles: 4 },
      owl: { mode: 'dodge', tiles: 4 },
      octo: { mode: 'dodge', tiles: 4 },
      turtle: { mode: 'dodge', tiles: 3 },
      raccoon: { mode: 'dodge', tiles: 4 },
    } as Record<string, { mode: 'dash' | 'dodge' | 'blink'; tiles: number }>,
    /** 몸으로 바람을 막는 캐릭터 (방패를 든 곰돌) */
    bodyBlock: ['warrior', 'owl', 'octo', 'turtle', 'raccoon'] as string[],
  },
  /** 이야기: 전투 말풍선과 관계 */
  /** 소리: 긴박감 */
  audio: {
    /** 좌우 소리: 화면 가운데에서 이만큼(월드 칸) 떨어지면 끝까지 한쪽 / 최대 벌림 */
    panRange: 9, panWidth: 0.7,
    /** 큰 반응 때 음악 줄이기: 깊이(배율)·유지(초)·돌아오는 빠르기 */
    duck: { depth: 0.45, hold: 0.6, release: 0.35 },
    /** 보스를 치유한 뒤 승리 곡을 트는 시간(초) / 이 지역 번호부터 무거운 전투 곡 */
    victoryHold: 11,
    battle2From: 4,
    /** ⚔️ 지역마다 다른 전투 곡: [파일, 빠르기·음높이 배율]. 'battle_지역' 파일(예: battle_ice.mp3)을 넣으면 그 곡이 먼저 나온다 */
    /** 싸울 때마다 돌아가며 트는 전투 곡 [파일, 빠르기]. 같은 곡도 빠르기가 다르면 다른 느낌 */
    battlePool: [['battle', 1], ['battle2', 1], ['defense', 1], ['resonance', 0.96], ['battle', 1.12], ['boss_twins', 0.94], ['battle2', 0.9], ['defense', 1.1], ['boss_storm', 0.92]] as [string, number][],
    /** 지역 색깔: 전투 곡 빠르기를 조금 바꾼다 (반만 반영) */
    battleMix: {
      forest: ['battle', 1], ice: ['battle2', 0.92], lava: ['defense', 1], storm: ['battle', 1.1], desert: ['battle2', 1.06], crystal: ['battle', 0.9],
      dark: ['battle2', 0.86], temple: ['defense', 0.93], school: ['battle', 1.05], gate: ['battle2', 1.12], ancient: ['defense', 1.08], king: ['battle2', 1],
    } as Record<string, [string, number]>,
    /** 방 안에 살아 있는 적이 이 수면 긴박감 최대 */
    tensionEnemies: 8,
    /** 긴박감 최대일 때 전투·보스 음악 빨라지는 비율 */
    tempoBoost: 0.08,
    /** 긴박감이 따라가는 시간(초) */
    tensionLag: 1.2,
    /** 긴박감이 이 값을 넘으면 [옥타브 베이스, 현악 트레몰로] 층이 겹친다 */
    layerAt: [0.35, 0.65] as [number, number],
    /** HP가 이 비율 아래이거나 쓰러진 동료가 있으면 심장 박동 + 음악이 먹먹해진다 */
    dangerHp: 0.3,
    heartbeatInterval: 0.75,
    muffleHz: 1100,
    /** 울림(리버브) 길이(초)와 효과음에 섞는 비율 (음악 대비) */
    reverbTime: 2.2,
    sfxReverb: 0.45,
    /** 이 시간(초) 이상 걸리는 공격 예고에만 경고음 */
    warnMinTime: 0.45,
    warnMaxTime: 3,
    warnVol: 0.05,
    /** 배경음악 파일 (src/assets/music): 음량, 바뀔 때 페이드(초), 메모리에 둘 곡 수, 불러오기를 기다리는 최대 시간(그 뒤엔 합성 음악) */
    files: { gain: 0.9, fadeIn: 2.2, fadeOut: 2.0, fadeInFast: 0.35, fadeOutFast: 0.6, gap: 0.6, cache: 4, waitMax: 2.5 },
  },
  /** 강화 선택 빈도: 일반 방(전투·퍼즐)은 이 수만큼 깨야 한 번. 보물·보스는 바로 한 번 */
  upgrade: { roomsPerPick: 2, instant: ['treasure', 'boss'] as string[] },
  story: {
    /** 보스 체력 비율이 이 아래로 내려가면 장면 (교장 2페이즈, 녹타르 2·3페이즈·여섯 공명), 핵 목소리는 voiceFrom~voiceTo 사이에 고르게 */
    phaseAt: { principal2: 0.5, demon2: 0.7, demon3: 0.4, demonFinal: 0.15, voiceFrom: 0.92, voiceTo: 0.2 },
    /** 말풍선이 머리 위에 떠 있는 시간(초) */
    barkTime: 1.5,
    /** 같은 대사가 다시 나오기까지(초) */
    barkLineCooldown: 30,
    /** 한 캐릭터가 말풍선을 띄운 뒤 다음 말풍선까지 최소(초) */
    barkGap: 6,
    /** 상황별로 말할 확률 (쓰러짐·부활은 항상) */
    barkChance: { reaction: 0.25, shatter: 0.35, partnerDown: 1, revived: 1, lowHp: 0.6, roomClear: 0.5, bossAppear: 1, puzzle: 0.8, allyJoin: 1, defense: 0.7, rescue: 0.8, heal: 0.15, triple: 1, rage: 1 } as Record<string, number>,
    /** 관계 단계 0~3에 필요한 점수 */
    relLevels: [0, 4, 10, 20],
    /** 관계 점수: 부활시켜 줌 / 함께 층을 넘김 / 합체 궁극기 / 보스 처치 */
    relPoints: { revive: 2, floor: 1, fusion: 1, boss: 2, highFive: 1 },
    /** 체력이 이 비율 아래로 떨어지면 '위험' 말풍선 */
    lowHp: 0.3,
    /** 야영: 관계 단계(0~3)별로 둘이 앉는 각도 차이(도). 가까울수록 붙어 앉는다 */
    campSeat: [170, 115, 70, 38],
    campRadius: 1.9,
  },
  puzzle: {
    torchWindOut: 1.0,
    iceTileHp: 34,
    /** 압력판·건너편 도착: 둘이 함께 이만큼 버텨야 풀린다 */
    holdTime: 3,
    /** 횃불은 붙인 뒤 이 시간이 지나면 다 타서 꺼진다 (그 전에 모두 붙여야) */
    torchBurn: 9,
    /** 퍼즐 중에 몰려오는 적: 처음 몇 마리 + 몇 초마다 더 (방 안 최대 수) */
    enemies: { first: 3, every: 11, per: 2, max: 6, perFloor: 1 },
  },
  /** 특별한 방: 보물방이 chance 확률로 도전·저주·상점 중 하나가 된다 */
  specialRooms: {
    chance: 0.6,
    kinds: ['challenge', 'curse', 'shop', 'event'],
    /** 🎲 이벤트 방: 두 제단 사이 거리 */
    eventGap: 3,
    /** 제단 위에 이만큼 서 있어야 작동 (초) */
    hold: 1.2,
    shopGap: 2.5,
    /** 도전방: 제한 시간, 정예 수, 보상 동전 */
    challengeTime: 40, challengeElites: 2, challengeCoins: 20,
    /** 저주: 다음 층까지 받는 피해 배율 */
    curseDamage: 1.3,
    /** 상점 물건 (가격은 동전) */
    shop: [
      { id: 'heal', name: '회복 물약', desc: '둘 다 HP 가득', cost: 12 },
      { id: 'card', name: '경험의 구슬', desc: '경험치를 듬뿍', cost: 28 },
      { id: 'gauge', name: '원소 정수', desc: '협동 게이지 +50', cost: 15 },
      { id: 'feather', name: '되돌리기 깃털', desc: '야영에서 갈래 되돌리기 +1번', cost: 20 },
    ],
    /** 한 판에 처음 주는 갈래 되돌리기 횟수 (야영에서 마지막 고른 갈래를 반대로) */
    undo: 1,
  },
  /** 동전: 적을 쓰러뜨리면 떨어진다 (둘이 함께 쓴다) */
  coins: { chance: 0.55, elite: 6, boss: 25 },
  /** 강화 카드: 희귀(효과 2배)·전설(효과 3배) 확률과 세트 효과 */
  upgradeRarity: {
    rare: 0.2, legend: 0.05,
    /** 층마다 더해지는 확률 */
    rarePerFloor: 0.03, legendPerFloor: 0.015,
    times: { common: 1, rare: 2, legend: 3 } as Record<string, number>,
    setNeed: 3,
  },
  /** 정예 적: 전투방마다 chance(+층마다 perFloor, 최대 max)로 등장. 3층부터는 두 마리까지 */
  elite: {
    chance: 0.25, perFloor: 0.1, max: 0.65, twoFrom: 3,
    hp: 2.6, damage: 1.35, size: 1.3, gauge: 12,
    swiftSpeed: 1.55, armorResist: 0.55, frenzyAt: 0.5, frenzySpeed: 1.4, frenzyDamage: 1.3,
    /** 분열: 쓰러지면 splitCount마리로 나뉜다 (원래 최대 체력의 splitHp 비율) */
    splitCount: 2, splitHp: 0.3, splitSize: 0.8,
    /** 치유사: healRange 안 동료를 초당 최대 체력 healRate 비율만큼 회복 */
    healRange: 5.5, healRate: 0.05,
    /** 원소 흡수: absorbEvery초마다 흡수하는 원소가 바뀐다. 그 원소에 맞으면 피해의 absorbHeal 비율만큼 회복 */
    absorbEvery: 5, absorbHeal: 0.6,
    /** 유령: every초마다 phase초 동안 투명해져 맞지 않는다 */
    ghostEvery: 5, ghostPhase: 1.4,
    /** 폭발: 쓰러지면 fuse초 뒤 radius 폭발 (플레이어 damage) */
    blastFuse: 1.1, blastRadius: 2.4, blastDamage: 22,
    /** 점멸: every초마다 예고(warn초) 뒤 누군가의 dist칸 옆으로 순간이동 */
    blinkEvery: 4.5, blinkWarn: 0.6, blinkDist: 1.8,
    /** 포격: every초마다 range 안 사람 발밑에 원(warn초 뒤 R 폭발) */
    mortarEvery: 4, mortarWarn: 1.0, mortarR: 1.3, mortarRange: 11, mortarDamage: 14,
    /** 가시: 맞으면 R 안의 사람을 찌른다 (every초에 한 번) */
    thornsEvery: 1.2, thornsR: 1.8, thornsDamage: 7,
  },
  scaling: {
    /** 적 전체 체력·피해 배율 (조금 쉽게: 체력 90%, 피해 80%) */
    hp: 0.9,
    damage: 0.8,
    /** 지역마다 적 체력 ×hpCurve (곱해짐). 플레이어는 지역마다 약 ×1.15 강해져서 갈수록 시원해진다 */
    hpCurve: 1.1,
    hpPerFloor: 0.3,
    dmgPerFloor: 0.16,
    /** 팀 레벨 1당 적 체력·피해 배율 (곱해짐). 플레이어는 레벨당 약 ×1.05 피해라 조금만 앞선다 */
    levelHp: 1.07,
    levelDmg: 1.04,
  },
  /** 지역 규칙 (src/dungeon/Hazards.ts) */
  hazards: {
    /** ⚡ 폭풍 탑: 전투 중 every초마다 count개의 번개 (warn초 예고). onPlayer: 플레이어 쪽을 노릴 확률 */
    storm: { first: 2.5, every: 4.5, count: 2, warn: 1.2, radius: 1.5, playerDamage: 12, enemyDamage: 28, onPlayer: 0.6 },
    /** 🥾 행군 길 위험: 길 위에 있으면 every초마다 count개 (warn초 예고) — 용암 분출·고드름·번개 / 무너지는 다리: 밟고 shake초 뒤 무너지고 back초 뒤 다시 놓인다 */
    trail: { first: 2, every: 3.2, count: 2, warn: 1.1, radius: 1.4, damage: 10, spread: 2.6, shake: 1.3, back: 5, bridgeT: 1e6 },
    /** 🏜️ 모래 유적: 모래 늪 (잡음이 threshold 이상인 칸), 그 위 이동 속도 배율 */
    sand: { threshold: 0.7, slow: 0.55 },
    /** 💎 수정 동굴: 방마다 수정 perRoom개. 원소로 맞히면 radius 안 적 모두에게 damage + 그 원소 상태 */
    crystal: { perRoom: 2, radius: 4, damage: 14, cooldown: 1.5 },
    /** 🌑 어둠의 숲: 방마다 화로 braziers개. base: 화로가 모두 꺼졌을 때 어둠 (0~1) */
    dark: { braziers: 3, base: 0.82, sight: 150 },
  },
  /** 영구 강화: 판이 끝나면 별조각을 받는다 (src/progression/Meta.ts) */
  meta: {
    earn: { perFloor: 4, killsPer: 5, coinsPer: 4, clear: 30 },
    items: {
      hp: { icon: '❤️', name: '튼튼한 몸', desc: '최대 체력', per: 0.08, unit: '%', costs: [30, 60, 100] },
      damage: { icon: '⚔️', name: '단련', desc: '주는 피해', per: 0.06, unit: '%', costs: [30, 60, 100] },
      coins: { icon: '🪙', name: '두둑한 주머니', desc: '시작 동전', per: 15, unit: '개', costs: [20, 40, 70] },
      heart: { icon: '💗', name: '행운의 하트', desc: '회복 하트가 떨어질 확률', per: 0.25, unit: '%', costs: [25, 50] },
      card: { icon: '🎁', name: '출발 선물', desc: '첫 지역에서 시작할 때 경험치를 조금 받는다', per: 1, unit: '', costs: [80] },
    },
  },
  /** 어려움 모드 (8층을 한 번 깨면 열린다): 적 체력·피해 배율, 정예 확률 추가, 별조각 배율 */
  hard: { hp: 1.4, damage: 1.35, eliteBonus: 0.15, starMul: 1.5 },
  /** 모든 캐릭터를 처음부터 고를 수 있게 (보스 처치 해금 없이) */
  unlockAll: true,
  /** 💚 치유 연출 (src/render/Healed.ts): 동물 수, 웅크림·도망 시간, 보스가 주민으로 서 있는 시간 */
  healed: { pool: 14, crouch: 0.45, run: 1.3, speed: 3.2, bossTime: 6, bossScale: 2.4 },
  /** 🤝 동료 NPC: 새싹반 친구(캐릭터 그대로 + AI) · 의용대(약한 근접) */
  allies: {
    joinDist: 5, // 플레이어가 이만큼 가까이 오면 합류
    /** 따라오다 벽에 막히면: catchUp칸보다 멀고 stuckTime초 동안 거의 못 움직였거나, 시야가 farTime초 넘게 막혔으면 곁으로 옮긴다 */
    catchUp: 5, stuckTime: 1.5, stuckMove: 0.6, farTime: 3, warpDist: 16,
    guardRoom: 1, // 처음 방어선이 있는 방 (출발 방 다음)
    mateHp: 0.8, // 새싹반 친구 체력 배율 (캐릭터 기본 체력 기준)
    mateDamage: 0.7, // 새싹반 친구 피해 배율
    militiaHp: 60,
    militiaDamage: 6,
    militiaCd: 0.9,
    militiaSpeed: 3.4,
    militiaMin: 2, militiaMax: 4,
    contactDps: 8, // 마물에게 붙어 있으면 초당 받는 피해
    reviveTime: 1.2, // 부활 시간 (플레이어보다 짧게)
    reviveHp: 0.5,
    leaveTime: 2.2, // 지역이 끝나면 먼저 떠나는 시간
    near: 7, // 합심기에 '가까이 있다'고 보는 거리
    finalRunIn: 1.4, // 최종전: 동료 넷이 달려오는 시간
  },
  /** 🏠 건물 조사 · 창문 · 실내 */
  buildings: {
    searchDist: 1.25, // 이만큼 가까이 서 있으면 조사
    searchTime: 0.5, // 조사에 걸리는 시간
    coins: [3, 7],
    breakChance: 0.6, // 싸움이 시작되면 창문이 깨질 확률
    light: 2.2,
  },
  /** ⚔️ 전쟁 중: 전황·지역 이벤트·습격 */
  war: {
    raidFirst: 150, // 지역에 들어와 첫 습격까지 (초)
    raidEvery: 120, // 그 뒤 습격 간격
    raidCount: 5, // 습격 마물 수 (지역이 깊어질수록 +perFloor)
    raidPerFloor: 0.6,
    raidDist: 7,
    defenseTime: 120, // 방어전: 버텨야 하는 시간 (2분)
    defenseWave: 14, // 방어전 웨이브 간격
    defenseCount: 3,
    barricadeHp: 400,
    barricadeDps: 6, // 바리케이드에 붙은 마물 하나가 초당 깎는 양
    /** 🛡 방어선 맵: 문 하나에서만 마물이 나와 바리케이드 줄로 행군한다 */
    line: { aggro: 3.2, stop: 1.1, hit: 1.3, margin: 1.5 },
    rubbleHp: 60,
    rubbleCount: 3,
    pillarHp: 260,
    pillarTime: 45, // 역공명 기둥이 다 차는 시간
    pillarBlast: 25, // 터질 때 플레이어 피해
    pillarWave: 4,
    escortSpeed: 2.8,
    escortSafe: 2.2, // 안전한 곳 도착 거리
    reward: { coins: 8, xp: 6 },
    ambient: [7, 16], // 환경음 간격 (초)
    smokeEvery: 0.5,
  },
  /** ✨ 공명: 서로 다른 셋이 다른 원소 셋을 짧은 시간 안에 한 적에게 */
  resonance: {
    window: 3.5, // 세 원소가 이 시간 안에 겹쳐야 한다
    lockout: 2.5, // 같은 적에게 다시 터질 때까지
    radius: 4,
    damage: 60,
    fieldTick: 0.4, fieldDamage: 10, fieldRadius: 3.2,
    pull: 5,
    freezeTime: 2.2,
    chainDamage: 22,
    scatterFlame: 3,
    detonateMul: 1.6,
    quakeKnock: 6, quakeStun: 1.2,
    gauge: 25, // 협동 게이지 보너스
    quadMul: 1.8, // 사중 합심기: 합체 궁극기 피해 배율
    quadRadius: 8.5,
    quadPulses: 4,
    six: 99999, // 여섯 공명: 마지막 일격 (보스를 끝낸다)
  },
  /** 🃏 짝꿍·전설 카드와 카드 다시 뽑기/빼기 (src/content/cards2.ts) */
  cards: {
    duo: { dmg: 1.1, big: 1.4, hp: 20, rate: 1.15, area: 1.15, speed: 1.08, cd: 0.88, regen: 1, armor: 0.9, heal: 2 },
    /** 짝꿍 카드가 선택지에 나올 확률 (협동 카드 자리) */
    duoChance: 0.35,
    legend: { dmg: 1.4, area: 1.35, ult: 1.4, hp: 60, armor: 0.8, speed: 1.15, cd: 0.75 },
    /** 전설 카드가 나오려면 같은 세트를 몇 장 모아야 하나, 나올 확률 */
    legendNeed: 2, legendChance: 0.4,
    /** 동전: 다시 뽑기·빼기 가격 (쓸 때마다 step만큼 오른다) */
    reroll: { cost: 5, step: 3 },
    ban: { cost: 3, step: 2 },
  },
  /** 🌳 레벨·스킬트리 (src/content/skilltree.ts). 경험치는 둘이 함께 모으고 레벨도 같다 */
  tree: {
    /** 다음 레벨까지 필요한 경험치 (1→2, 2→3, …, 9→10) */
    need: [14, 22, 30, 36, 34, 40, 46, 52, 60],
    /** 🚪 보스를 만나기 전 최고 레벨 (층 번호 순서. 1층: Lv4까지만 → 보스방에 들어가면 모아 둔 경험치로 Lv5).
     *  넘치는 경험치는 막대가 가득 찰 때까지만 모아 둔다. 없는 층은 제한 없음 */
    preBossCap: [4] as number[],
    xp: { normal: 1, elite: 6, boss: 30, reaction: 1, room: 3, challenge: 18, curse: 30, shop: 14, startGift: 10 },
    /** ⚔️ 레벨업 이지선다: 능력치 갈래 수치 + 순서 알고리즘 가중치 */
    duel: {
      atk: 1.15, hp: 1.25, cdr: 0.85, speed: 1.1, attackSpeed: 1.15, burn: 1.4, freeze: 1.3, area: 1.2, regen: 1.2, guard: 0.85, ultq: 1.4,
      bond: { range: 5, damage: 1.15 },
      /** skill: 스킬 갈래가 나올 확률 배수, same: 바로 앞과 같은 종류, like: 캐릭터 성향, late: Lv6부터 궁극기·합심 갈래 */
      weights: { skill: 1.6, same: 0.35, like: 2.2, late: 2.5 },
    },
    /** 레벨업 연출: 느린 화면 시간 (0 = 느려지지 않음) */
    slow: 0,
    /** 두 번 쓰기(돌진 2회 충전·이중 점멸): 첫 번째 뒤 짧은 쿨타임 */
    chargeGap: 0.4,
    /** 같은 스킬을 한 번 더 (화염구 2연발·낙뢰 2줄기·돌풍 2연타): 늦게 나가는 시간, 두 번째의 각도 차이 */
    echoDelay: 0.22, echoAngle: 0.12,
    fire: { trailMul: 2, splitCount: 6, splitDamage: 9, pitRadius: 1.6, pitTime: 3, igniteDamage: 14, phoenixRadius: 2.1, phoenixDamage: 34, rainCount: 6, rainDamage: 26, rainRadius: 2.8 },
    ice: { spread: 0.22, wallExtra: 2, wallHpMul: 2, longRange: 1.6, longDamage: 1.5, prisonChill: 200, spikeDamage: 10, spikeChill: 40, spikeEvery: 0.6 },
    warrior: { tauntGuard: 0.4, chainCut: 0.6, bashRadius: 2.1, bashKnock: 12, bashDamage: 18, shoutStun: 1.2, roarShield: 30, splitAngle: 0.45 },
    nova: { trapTicks: 4, trapEvery: 0.7, rainCount: 5, rainDamage: 12, rainRadius: 2.4, pillarTicks: 6, pillarEvery: 0.5, pillarDamage: 10, tailDamage: 14, ultBolts: 2 },
    terra: { forkAngle: 0.35, shardRadius: 2.1, shardDamage: 20, ringRadius: 2.1, ringDamage: 22, bigSpike: 1.6, prisonRadius: 2.4, prisonStun: 1.6, shareRange: 2, again: 0.9 },
    wind: { twinAngle: 0.28, pull: -6, bladeDamage: 2, bladeArc: 0.7, pathRange: 1.8, wingRadius: 1.3, wingPull: 1.6, eyeMul: 2 },
    /** 합심 숙련: 합체 궁극기 때 가운데에 한 번 더 터지는 힘 */
    coop: { damage: 40, radius: 4.5 },
  },
  /** ⭐ 숙련 레벨 (src/content/mastery.ts): Lv10 뒤에도 max까지 레벨이 오르고, 오를 때마다 강화 둘 중 하나.
   *  need: Lv10→11에 필요한 경험치, step: 숙련 레벨마다 더 필요한 양. 효과는 배율 (cdr은 줄어드는 비율, cdFloor는 쿨타임 바닥) */
  mastery: {
    max: 40, need: 64, step: 6,
    count: 1, power: 1.06, basicDmg: 1.12, basicRate: 1.05, cdr: 0.08, cdFloor: 0.5, hp: 1.15, ultq: 1.2, area: 1.1,
    /** 선택지에 나올 비중 */
    weights: { power: 1.3, basic: 1.3, charge: 1.2, cdr: 1, hp: 0.8, ultq: 0.8, area: 0.8, count: 0 },
  },
  /** 🆕 세 번째 스킬 (C키 · 폰 세 번째 스킬 버튼). Lv3에 열린다. src/skills/thirdSkills.ts
   *  마법사(불·얼음·번개·물·바람)는 크게 한 방, 탱커(곰돌·토리)는 도발·버티기, 치유사(토닥)는 회복·보호, 궁수(콕콕)는 관통 저격 */
  skill3: {
    unlockLv: 3,
    fire: { cooldown: 8, range: 9, radius: 2.2, delay: 0.55, damage: 62, burn: 4 },
    ice: { cooldown: 9, radius: 3.4, damage: 34, chill: 90 },
    nova: { cooldown: 9, range: 9, radius: 2.8, time: 3, every: 0.3, damage: 12 },
    octo: { cooldown: 9, range: 9, radius: 2.8, time: 3, every: 0.35, damage: 8, pull: 0.55, wet: 4 },
    wind: { cooldown: 7, range: 6, arc: 0.75, damage: 40, knock: 8 },
    terra: { cooldown: 10, radius: 3.6, time: 4, shield: 50, damage: 16, stun: 0.6 },
    warrior: { cooldown: 7, radius: 2.4, spins: 3, gap: 0.22, damage: 18, lifesteal: 0.25 },
    turtle: { cooldown: 12, radius: 6, heal: 28, shield: 30, time: 6, cleanse: true },
    owl: { cooldown: 8, range: 16, width: 0.7, delay: 0.35, damage: 70 },
    raccoon: { cooldown: 9, range: 8, radius: 3.2, time: 3, every: 0.5, damage: 10, stun: 0.5 },
  },
  /** 📈 레벨업 자동 성장 (모든 캐릭터): 레벨이 오를 때마다 최대 체력 +hp(비율), 주는 피해 ×damage */
  level: { hp: 0.04, damage: 1.03 },
  /** 🎓 스킬 마스터: pickUntil 레벨까지만 갈래를 고르고, 그 뒤로는 고르지 않고 저절로 강해진다 (롤처럼).
   *  Lv6~10 갈래는 1~5에서 더 많이 고른 길로 저절로. 레벨마다 체력·피해·범위가 더 오르고(perLv),
   *  정해진 레벨(milestones)엔 큰 강화. 그 뒤로는 every레벨마다 cycle 순서로 */
  autoGrow: {
    pickUntil: 5,
    perLv: { hp: 1.03, damage: 1.02, area: 1.02 },
    milestones: { 7: 'charge', 9: 'count', 11: 'basic', 13: 'cdr', 15: 'hp', 17: 'power' } as Record<number, string>,
    after: 18, every: 2, cycle: ['power', 'basic', 'cdr', 'area', 'hp', 'ultq'],
  },
  /** ⚔️ 레이드 방: 지역마다 큰 전투방 하나. 둘 다 들어오면 문이 닫히고 사방 입구에서 웨이브 3번
   *  waves: 웨이브별 마물 수 · elites: 웨이브별 정예 수 · chiefAt: 그 웨이브 끝에 대장(1 돌격대장, 2 마물 대장)
   *  maxAlive: 한꺼번에 살아 있는 최대 수 (휴대폰 렉 방지) · every/burst: 몇 초마다 몇 마리씩 입구에서 들어온다
   *  rest: 웨이브 사이 숨 돌리는 시간 · next: 남은 적이 이만큼 이하면 다음으로 */
  raid: {
    waves: [20, 30, 40], elites: [0, 1, 3], chiefAt: [0, 1, 2], maxAlive: 40,
    /** 📱 폰: 한꺼번에 살아 있는 수 (그리기 부담). 레이드 졸개는 그림자를 그리지 않는다 */
    maxAliveTouch: 28, every: 0.3, burst: 2, rest: 4, next: 3,
    reward: { xp: 40, coins: 30, heal: 0.4 },
    chief: {
      hp: [900, 1500], speed: 2.4, enrageSpeed: 1.3,
      slamR: 2.6, slamWarn: 0.9, slamDamage: 22,
      chargeWarn: 0.9, chargeSpeed: 13, chargeTime: 0.6, chargeDamage: 20, wallStun: 2.2,
      bombs: 6, bombR: 1.5, bombDamage: 16,
      cryWarn: 1.0, cryCount: 4, cryBelow: 14,
    },
  },
  /** 📉 자동 품질: 평균 fps가 slowFps 아래로 hold초 이어지면 한 단계씩 낮춘다 (올리지는 않는다)
   *  단계: 1 그림자 2프레임에 한 번 · 2 해상도 pr[0] · 3 빛 번짐·AO 끔 · 4 해상도 pr[1] · 5 그림자 끔 */
  /**
   * 👑 중간보스 방: 층마다 큰길 앞쪽(15~55%) 전투방 하나. 방 테마에 따라 셋 중 하나가 적 무리와 함께 나온다
   * 덩굴 사냥꾼(숲·수정) · 서리 늑대 우두머리(얼음·폭풍) · 용암 거북(용암·사막·어둠·학교)
   */
  mid: {
    from: 0.15, to: 0.55, perFloorHp: 0.18, artDelay: 0.8,
    reward: { xp: 18, coins: 15 },
    /** 덩굴에 걸리면 이동 속도 배율 */
    snareSlow: 0.5,
    vine: { hp: 700, speed: 2.6, snareR: 1.4, snareWarn: 0.9, snareDamage: 14, snareTime: 1.6,
      thorns: 12, thornSpeed: 7, thornDamage: 10, hideTime: 1.1, slashR: 2.0, slashWarn: 0.7, slashDamage: 20, dizzy: 1.6, summon: 2 },
    wolf: { hp: 760, speed: 3.6, dashWarn: 0.55, dashSpeed: 15, dashTime: 0.42, dashDamage: 16, dashes: 3, tired: 1.8,
      howlR: 4.5, howlWarn: 0.8, howlSlow: 1.4, summon: 2, breath: 5, breathSpeed: 8, breathDamage: 9 },
    turtle: { hp: 900, speed: 1.6, spinTime: 3.4, spinSpeed: 8.5, spinDamage: 18, spinGuard: 0.15, flipTime: 2.6, flipMul: 2,
      mortar: 5, mortarR: 1.5, mortarDamage: 16, quakeR: 3, quakeWarn: 0.9, quakeDamage: 20 },
  },
  /** 🙂 표정이 유지되는 시간(초) */
  face: { hurt: 0.6, ult: 2.2, happy: 2.2, revive: 1.8 },
  /** 🎬 오프닝: 장면 길이(초) 5개 · 마지막 제목을 보여 주는 시간 · 2장면에서 이웃이 마물로 변하는 때 */
  opening: { shots: [6, 5, 6, 5, 7], titleHold: 2.5, turnAt: 1.6, runSpeed: 1.3, glow: 40 },
  /** 🎬 엔딩: 장면별 길이(초) · 마지막 제목 머무는 시간 */
  ending: { shots: [5.5, 6, 5.5, 5.5, 6.5], titleHold: 3.5, trueShot: 6.5 },
  /** ✨ 파티클 예산: [컴퓨터, 폰] 최대 개수 · 레시피 배율. 3단계 이상 품질을 낮추면 lowMul을 더 곱한다 */
  particles: { cap: [2000, 400], mul: [1, 0.65], lowMul: 0.6, lowQ: 0.6 },
  /** 📉 자동 품질 (렉이 안 걸리는 게 먼저): 0.5초마다 재서 slowFps 아래이거나 spikeMs보다 긴 프레임이 spikes번 이상이면
   *  hold초만 이어져도 한 단계 낮춘다 (다시 올리지 않는다). 단계: 1 그림자 2프레임에 한 번 · 2 해상도 pr[0] · 3 빛 번짐·AO 끔
   *  · 4 해상도 pr[1] · 5 그림자 끔 · 6 해상도 pr[2]·파티클 더 줄임.
   *  busy: 렉이 나기 전에 미리 — 살아 있는 적·파티클이 많아지면(레이드 등) 잠깐 busy.step단계로, calm초 동안 한가하면 되돌린다 */
  autoQuality: { slowFps: 52, hold: 1, spikeMs: 45, spikes: 3, pr: [1.2, 1.0, 0.85], touchStart: 1, maxStep: 6,
    busy: { enemies: [26, 14], particles: [1400, 600], step: 3, calm: 3 },
    /** 새 지역·메뉴·품질 변경 직후 이만큼(초)은 끊겨도 렉으로 치지 않는다 (그리기 준비 끊김) */
    grace: 1.5,
    /** 그래픽 품질별 해상도 배율 (화면 배율보다 커지지 않음). 폰 '중간'은 1.25 (1.5보다 GPU 약 27% 가벼움) */
    prBy: { touch: { low: 1, mid: 1.25, high: 1.5 }, desk: { low: 1, mid: 1.5, high: 2 } } },
  /** 🛤️ 두 갈래 길 스킬트리 (content/paths). fullNeed: Lv1~9에서 같은 길을 이만큼 고르면 Lv10이 '완전 각성' */
  paths: {
    fullNeed: 6,
    /** 1인 모드 AI 짝: 플레이어가 고른 길의 반대쪽을 고를 확률 (나머지는 같은 쪽) */
    aiOpposite: 0.8,
    fire: {
      /** 불씨 방패: 짝(없으면 나)에게 보호막. 막을 때 주변 적 화상 · 3b 깨질 때 폭발 */
      shield: { cooldown: 7, amount: 30, time: 6, range: 10, burnRadius: 1.8, burnEvery: 0.5, burnDamage: 6, breakRadius: 2.4, breakDamage: 40 },
      /** 모닥불: 놓은 자리에서 둘 다 회복, 들어온 적 화상 · 6a 두 개까지 · 6b 다가오는 적을 밀어냄 */
      bonfire: { cooldown: 10, time: 8, radius: 2.1, range: 9, heal: 3, every: 0.5, burnDamage: 4, push: 6 },
      /** 불사조의 날개: 둘 다 time초 무적 + 지나간 길에 불길 (완전 각성 A: 불길 trailMul배) */
      phoenix: { time: 5, trail: 3, every: 0.12, trailMul: 2 },
      /** 4a 점화: 화상 입은 적을 쓰러뜨리면 폭발 / 4b 온기: 내 근처 짝이 받는 피해 배율 */
      ignite: { radius: 1.9, damage: 22 },
      warm: { range: 5, mul: 0.85 },
      /** 7b 따뜻한 불티: 짝을 스치면 회복 */
      spark: { heal: 2, radius: 0.9 },
      /** 8a 시동: 내가 불을 건 적에게 짝의 반응 피해 배율 / 8b 기폭: 반응 범위 배율 */
      starter: 1.3, detonator: 1.5,
      /** 9 합심: 삼중 공명 때 끌어모으는 힘 / 피해 배율 */
      resonance: { pull: 7, damage: 1.4 },
      /** 10a 궁극기 위력 / 10b 짝의 궁극기 게이지를 채우는 비율 / 완전 각성 B 부활 체력 */
      ultPow: 1.5, ultGift: 0.5, reviveHp: 0.5,
    },
    /** 10레벨 '궁극기 지속 2배' 같은 각성의 배율 */
    ultLong: 2,
    /** ❄️ 빙냥: A 얼음 칼날 · B 얼음 방패 */
    ice: {
      /** 2a 서리 도약: 뒤로 물러나며 발밑 빙판 · 6b 도약 뒤 얼음창 하나 */
      leap: { cooldown: 6, distance: 4, time: 0.22, patchR: 2, patchT: 3.5 },
      /** 2b 얼음 감옥: 한 적을 time초 가둠, 갇힌 적은 mul배 피해 · 보스는 냉기 bossChill · 6b 깨질 때 파편 */
      prison: { cooldown: 8, range: 9, time: 2, mul: 1.3, bossChill: 60, shardR: 1.8, shardDamage: 24 },
      /** 5b 얼음 성채: 둘레 radius칸 얼음 성벽 time초 */
      fort: { radius: 4, time: 6, hp: 220, burst: 30 },
      /** 4a 냉기 걸린 적에게 치명타 배율 / 4b 짝이 range 안이면 냉기 chill배 */
      crit: 1.5, together: { range: 5, chill: 2 },
      /** 7a 서리 총알(좁게, 냉기 2배) / 7b 서리 안개(넓고 짧게, 느려짐) */
      stream: { narrow: 0.55, narrowChill: 2, wide: 1.7, wideRange: 0.6, wideSlow: 1.4 },
      /** 8a 내가 얼린 적이 짝에게 받는 피해 배율 */
      frozenMul: 1.3,
      /** 9a 삼중 공명 뒤 산산조각 폭발 */
      shatter: { radius: 4, damage: 40 },
      /** 완전 각성 B: 짝 체력 at 아래면 얼음 보호막 (cooldown초에 한 번) */
      guard: { at: 0.3, shield: 40, time: 5, cooldown: 20 },
    },
    /** 🐻 곰돌: A 돌격 · B 수호 */
    warrior: {
      /** 1b 방패 들기: time초 동안 앞쪽(arc) 공격을 막고 강타 충전 · 3a 짝(mateRange 안)도 mateMul배 · 3b 투사체 반사 */
      guard: { cooldown: 6, time: 2.5, arc: 1.4, mateRange: 3, mateMul: 0.4 },
      /** 2a 내려찍기: 뛰어올라 내려찍기 · 6a 한 번 더 · 6b 균열(crack초 동안 압박) */
      slam: { cooldown: 7, range: 5, radius: 2.0, damage: 60, stun: 0.6, again: 0.45, crackT: 3, crackEvery: 0.5, crackDamage: 6 },
      /** 5b 수호의 포효: time초 둘 다 받는 피해 mul배, radius 안 적 stun초 기절 */
      roar: { time: 6, mul: 0.5, radius: 4.5, stun: 1.4, burst: 30 },
      /** 4a 맹수: 체력이 0에 가까울수록 강타 피해 최대 +beast / 4b 든든한 등: 곁의 짝 피해 배율 */
      beast: 0.8, back: { range: 3, mul: 0.75 },
      /** 6a 도발 범위 배율 · 7a 3타째 강타 배율 · 7b 짝 쪽으로 미는 힘 */
      tauntWide: 2, finisher: 1.5, nudge: 4,
      /** 8a 상태이상을 강타로 터뜨릴 때 / 8b 기절한 적에게 짝의 원소가 쌓이는 배율 */
      heavy8: 1.5, stunned8: 2,
      /** 9a 마무리 폭발 / 9b 합심기 동안 무적 시간 */
      res9: { radius: 3.5, damage: 50 }, fusionGuard: 3,
      /** 10b 궁극기 끝날 때 회복 / 완전 각성 A 체력 절반 아래 돌진 쿨타임 */
      ultHeal: 35, fullCd: 0.3,
    },
    /** ⚡ 찌릿: A 번개 속도 · B 전기 함정 */
    nova: {
      /** 1b 전기 덫: 밟으면 터짐 · 3a max3a개 · 3b 끌어당김 */
      trap: { cooldown: 2.5, range: 7, max: 3, max3a: 5, trigger: 0.7, radius: 1.4, pullR: 2.2, damage: 26, pull: 8, life: 30 },
      /** 2b 피뢰침: every초마다 radius 안 적에게 번개 · 6a 두 개 · 6b 짝의 공격에 감전 */
      rod: { cooldown: 10, range: 7, time: 10, every: 1.2, radius: 2.8, damage: 14 },
      /** 4a 과충전: dist칸 움직이면 다음 공격 mul배 / 4b 정전기장: 설치물 range 안 적에게 짝의 공격이 감전 */
      overcharge: { dist: 10, mul: 1.5 }, field: 2.2,
      /** 5b 뇌운 기둥: 설치물 사이 전기 울타리 */
      fence: { time: 8, every: 0.3, damage: 10, width: 0.9 },
      /** 7a 튕김 +1 / 7b 돌아다니는 구슬(느리고 멀리) */
      bounce: 1, orb: { speed: 0.45, range: 1.8 },
      /** 8a 반응이 옆 적에게 번짐 / 8b 설치물 근처 짝의 반응 한 번 더 */
      spread8: { range: 4, ratio: 0.5 }, echo8: { range: 3, radius: 1.8, damage: 22 },
      /** 9a 삼중 공명 뒤 연쇄 수 */
      chain9: 5,
    },
    /** 🌰 토리: A 지진 · B 뿌리 */
    terra: {
      /** 3b 기둥이 솟을 때 적을 띄움 */
      launch: { radius: 1.2, stun: 1, damage: 18 },
      /** 2a 바위 낙하 · 6a 세 개 · 6b 굴러감 */
      rockfall: { cooldown: 7, range: 8, delay: 0.6, radius: 1.8, damage: 44, spread: 1.6, roll: 5, rollEvery: 0.12 },
      /** 4a 땅울림: 압박 걸린 적 하나마다 +per (최대 max배) / 4b 뿌리내리기: 곁의 짝도 */
      quake: { per: 0.1, max: 1.5, range: 8 }, root: { range: 4 },
      /** 5b 돌의 요새: 둘을 감싸는 바위벽, 안의 적 기절 */
      fortress: { radius: 4, time: 6, hp: 260, every: 0.5, stun: 1.2, burst: 30 },
      /** 7a 바위 산탄 / 7b 씨앗 탄 (떨어진 자리 덩굴) */
      shotgun: { count: 5, spread: 0.18, range: 0.55, damage: 0.55 }, seed: { radius: 1.1, time: 4, every: 0.5 },
      /** 8a 내 땅이 반응을 일으키면 / 8b 압박 걸린 적이 짝에게 받는 피해 */
      react8: 1.4, press8: 1.3,
      /** 9a 무너짐 / 9b 바위 고리 기절 */
      crater: { radius: 4, damage: 40 }, ring9: { stun: 1.5 },
      /** 10b 궁극기 안에서 회복 / 완전 각성 A 균열 자리 뜨거운 틈 */
      heal10: { every: 0.5, heal: 4, time: 5 }, fullFlame: 2,
    },
    /** 🍃 산들: A 칼바람 · B 순풍 */
    wind: {
      /** 1b 순풍의 길: 지나가는 짝이 빨라짐 · 3a 두 개 · 3b 적의 투사체를 흘림 */
      path: { cooldown: 6, length: 7, width: 1.0, time: 6, speed: 1.35 },
      /** 2b 깃털 도약: 둘 다 time초 피해 무시 · 6a 두 번 · 6b 착지 충격파 */
      feather: { cooldown: 7, time: 1, radius: 2.0, damage: 20, knock: 6 },
      /** 4a 벽에 부딪히면 추가 피해 / 4b 곁의 짝 이동·공격 속도 */
      slam: 20, breeze: { range: 5, speed: 1.15, atk: 1.25 },
      /** 5b 바람의 노래: time초 재사용 대기 cd배 + 빠름 */
      song: { time: 8, cd: 0.5, speed: 1.3, radius: 3.5, burst: 25 },
      /** 6b 회오리가 지나간 길에 칼바람 */
      trail: { every: 0.35, radius: 1.0, damage: 8 },
      /** 7a 부메랑 칼날(돌아오는 피해 배율) / 7b 짝 쪽으로 미는 힘 */
      boomerang: 0.7, nudge: 3,
      /** 8a 반응 범위 / 8b 바람에 뜬 적이 짝에게 받는 피해 (치명타) */
      spread8: 1.5, crit8: 1.5,
      /** 9a 한 번 더 퍼지는 바람 / 9b 동료를 끌어오는 거리 */
      wave9: { radius: 5, damage: 24 }, pull9: 12,
      /** 10a 궁극기 범위 / 10b 궁극기 동안 동료 피해 / 완전 각성 B 부활 속도 */
      area10: 2, dmg10: 1.3, revive: 3,
    },
    /** 🦉 부엉이: A 명사수 · B 깃털 바람 */
    owl: {
      /** 3a 첫 스킬 피해 / 3b 화살 2발 더 */
      power3: 1.5, more3: 2,
      /** 4a 정조준: every번째 기본 화살이 치명타 ×crit */
      aim4: { every: 4, crit: 2 },
      /** 6a 둘째 스킬 범위 / 6b 둘째 스킬 효과(표식 피해·깃털 피해) */
      area6: 1.5, power6: 1.6,
      /** 7a 기본 화살 한 발 더(사이 각도) / 7b 튕김 횟수 */
      twin7: 0.1, bounce7: 1,
      /** 8a 짝이 상태이상을 건 적에게 화살 피해 / 8b 싣는 거리·실린 화살 피해 */
      mate8: 1.4, carry8: { radius: 2, damage: 1.3 },
      /** 9a 실린 화살이 맞은 자리 작은 원소 폭발 / 9b 실린 화살이 맞으면 짝 궁극기 게이지 */
      burst9: { radius: 1.6, damage: 12 }, ult9: 2,
      /** 10a 궁극기 피해 / 10b 궁극기 지속·발수 */
      ult10: 1.4, long10: 1.5,
    },
    /** 🐙 문어: A 물대포(세게 꿰뚫기) · B 물결 (적시고 반응) */
    octo: {
      /** 3a 첫 스킬 피해 / 3b 물대포 한 줄 더 · 큰 물결 거리 */
      power3: 1.5, more3: 1, far3: 1.4,
      /** 4a 물보라: every번째 물방울이 맞은 자리에 작은 물보라 */
      spray4: { every: 3, radius: 1.4, damage: 10 },
      /** 6a 둘째 스킬 범위 / 6b 둘째 스킬 피해·시간 */
      area6: 1.5, power6: 1.6,
      /** 7a 물방울 한 발 더(사이 각도) / 7b 물방울 크기·피해 */
      twin7: 0.14, big7: 1.35,
      /** 8a 짝이 상태이상을 건 적에게 피해 / 8b 젖음 시간 */
      mate8: 1.4, wet8: 1.6,
      /** 9a 젖은 적에게 말랑 피해 / 9b 젖은 적을 짝이 때리면 말랑 궁극기 게이지 */
      wet9: 1.3, ult9: 1.5,
      /** 10a 궁극기 피해 / 10b 궁극기 지속·크기 */
      ult10: 1.4, long10: 1.5,
    },
    /** 🐢 거북이: A 샘물(낫게 하기) · B 등껍질(지켜 주기) */
    turtle: {
      /** 3a 첫 스킬 효과(샘 회복·굴리기 피해) / 3b 첫 스킬 크기(샘 반지름·굴리는 거리) */
      power3: 1.5, big3: 1.4,
      /** 4a 치유 방울 회복량 */
      heal4: 1.8,
      /** 6a 보호막 양 / 6b 보호막 시간·밀어내기 피해 */
      shield6: 1.5, power6: 1.6,
      /** 7a 방울 한 발 더(사이 각도) / 7b 방울이 짝을 스치는 거리 */
      twin7: 0.16, reach7: 1.8,
      /** 8a 짝이 상태이상을 건 적에게 피해 / 8b 회복받은 짝 피해 (time초) */
      mate8: 1.4, cheer8: { mul: 1.2, time: 4 },
      /** 9a 젖은 적에게 피해 / 9b 짝을 회복시키면 궁극기 게이지 (회복 1당) */
      wet9: 1.3, ult9: 0.15,
      /** 10a 궁극기 효과 / 10b 궁극기 크기·지속 */
      ult10: 1.4, long10: 1.5,
    },
    /** 🦝 너구리: A 함정꾼(함정·상자) · B 폭죽꾼(연막·재주넘기) */
    raccoon: {
      /** 3a 첫 스킬 피해 / 3b 함정 하나 더 · 연막 범위 */
      power3: 1.5, more3: 1, area3: 1.4,
      /** 4a 큰 폭죽: every번째 폭죽이 크게 터진다 (반지름·피해 배율) */
      big4: { every: 3, radius: 1.8, mul: 2 },
      /** 6a 둘째 스킬 범위·개수 / 6b 둘째 스킬 피해 */
      area6: 1.4, power6: 1.6,
      /** 7a 폭죽 한 발 더(사이 각도) / 7b 폭죽이 다른 적에게 튕긴다 */
      twin7: 0.16, bounce7: 1,
      /** 8a 짝이 상태이상을 건 적에게 피해 / 8b 기절 시간 */
      mate8: 1.4, stun8: 1.5,
      /** 9a 맞힌 적에게 불꽃(화상 없이 피해) / 9b 짝의 반응을 터뜨리면 궁극기 게이지 */
      spark9: 6, ult9: 4,
      /** 10a 궁극기 피해 / 10b 궁극기 발수·지속 */
      ult10: 1.4, long10: 1.5,
    },
  },
  /** 🎯 꾹 눌러 조준: hold초 넘게 누르면 조준 표시, 떼는 곳에 쓴다. range: 최대 거리, moveSpeed: 조준 장치가 없을 때(키보드 P2·패드 왼스틱) 표시 이동 속도
   *  touchDrag: 폰 버튼 반지름의 몇 배를 끌면 최대 거리, touchDead: 이보다 덜 끌면 조준 안 함 */
  aim: { hold: 0.2, range: 9, moveSpeed: 10, touchDrag: 2.2, touchDead: 0.18, ring: 1 },
  /** 온라인: 친구 화면으로 보내는 효과·피해 숫자 최대 개수 (한 번 보낼 때) */
  net: { maxFx: 60, maxTexts: 40 },
  /** 🌿 원소에 반응하는 지형(기믹): 풀숲·덩굴 다리·반응 문·금 간 벽·열매·지름길 돌 (content/gimmicks.ts · dungeon/Gimmicks.ts) */
  props: {
    /** 번짐·타이머 계산 간격(초): 매 프레임이 아니라 이 간격으로 */
    tick: 0.3,
    /** 🔥 키 큰 풀숲 */
    grass: {
      burn: 2, spreadChance: 0.5, maxBurning: 60, windStep: 2, enemyBurn: 2.5,
      /** 놓는 지역 · 방 수 · 한 덤불 칸 수 · 숨은 동전 무더기 수 · 무더기 동전 */
      regions: ['rabbit', 'crow'] as string[], rooms: [1, 2] as [number, number], cells: [16, 34] as [number, number], hidden: 3, coins: 5,
      /** 풀 높이 (캐릭터를 반쯤 가린다) · 불티 수 (틱마다 최대) */
      height: 0.75, sparks: 4,
    },
    /** 🌱 덩굴 다리 (강 가장자리의 싹 → 물에 닿으면 자라 다리) */
    vine: { grow: 1.2, burn: 1, regrow: 8, len: [2, 6] as [number, number], max: 3, fallDamage: 90, playerDamage: 8, spacing: 8 },
    /** 🚪 반응 문: 이 거리 안에서 반응이 나면 열린다 · 아이콘 불 유지 시간 · 곁길 입구가 반응 문이 될 확률 */
    rdoor: { radius: 2.5, litTime: 3, chance: 0.5, table: [['chest', 3], ['spring', 2], ['note', 2]] as [string, number][] },
    /** 🧱 금 간 벽: 힘 1 공격 몇 번에 부서지나 · 지역마다 비밀 방 확률 · 바람 힌트 거리 */
    crack: { hits: 3, secretChance: 0.6, hintR: 4.5, hintEvery: 0.9 },
    /** 🫐 열매 (물방울·폭탄): 때리면 터진다 · 효과 반경 · 다시 열리는 시간 · 폭탄 피해 */
    fruit: { radius: 2.4, regrow: 15, bombDamage: 40 },
    /** 🔑 비밀 방 내용 [종류, 가중치] · 회복 샘 회복 비율 · 흉내 상자 보상 배율 */
    secret: { table: [['chest', 3], ['spring', 2], ['mimic', 1], ['note', 2]] as [string, number][], springHeal: 0.6, mimicReward: 2 },
    /** 🪨 지름길 돌: 위에 이만큼 서 있으면 켜진다/이동 · 건너뛴 방 하나당 경험치 */
    shortcut: { hold: 1, xpPerRoom: 4 },
    /** 💥 부수는 힘 (breakPower): 기본 0. 2 이상 한 번 또는 1을 crack.hits번이면 금 간 벽이 부서진다 */
    breakPower: {
      /** 곰돌 근접 강타 */
      melee: 2,
      /** 스킬 id별 */
      skill: { cleave: 2, slam: 2, charge: 1, split: 1, s3warrior: 1, rock: 1, collapse: 2, rockfall: 2, s3terra: 1, fireworks: 1, parade: 1, racBox: 1, meteor: 2 } as Record<string, number>,
      /** 범위 폭발(World.explode kind)별 */
      kind: { bash: 2, meteor: 2, collapse: 2, rockfall: 2, crater: 2, fireball: 1, bomber: 2, emberBreak: 1, roll: 1, fruitBomb: 2 } as Record<string, number>,
      /** 반응별 (폭발 계열) */
      reaction: { steam: 2, crush: 2, lava: 2, plasma: 1, overload: 2, rupture: 2, splash: 2, boil: 1, magnet: 1, unison: 2, fusion: 2 } as Record<string, number>,
      /** 투사체 종류별 */
      proj: { fireball: 1, rock: 1 } as Record<string, number>,
    },
  },
};
