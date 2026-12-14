// 모든 밸런스 수치는 이 파일 한 곳에서 조정한다.
export const CONFIG = {
  camera: {
    yawDeg: 45,
    pitchDeg: 55, // 위에서 내려다보는 각도
    fovDeg: 30, // 원근 카메라 시야각 (작을수록 평평함)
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
  view: {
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
  },
  feel: {
    hitstop: 0.04,
    flashTime: 0.08,
    shakeDecay: 6,
  },
  world: {
    /** 걸어서 오를 수 있는 높이: 1단(블록 1개)까지. 2단 이상은 계단·경사로 */
    stepUp: 1.05,
    /** 높은 곳(바닥 1단 이상)에서 쏘면 사거리 +20% */
    highGroundRange: 0.2,
    highGroundLevel: 1,
    fallDamage: 10,
    lavaDamage: 18,
  },
  dodge: { cooldown: 0.9, distance: 3.2, duration: 0.18, iframes: 0.3 },

  // ── 캐릭터 ──
  fire: {
    hp: 70,
    speed: 5.6,
    color: 0xff6a2a,
    bolt: { cooldown: 0.15, damage: 5, speed: 19, range: 11, burn: 3 },
    fireball: { cooldown: 4, damage: 30, radius: 2.3, speed: 10, range: 10 },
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
    stream: { range: 6, width: 0.3, spread: 0.1, chillPerSec: 70, tick: 0.6, damage: 1, resource: 100, drain: 25, regen: 35, overheat: 1.5 },
    /** 스킬1 고드름 창: 먼 적에게 냉기를 한 번에 */
    spear: { cooldown: 4, damage: 5, chill: 50, speed: 22, range: 14 },
    nova: { cooldown: 6, damage: 10, radius: 2.9, push: 8 },
    wall: { cooldown: 8, duration: 6, width: 3, hp: 45 },
    blizzard: { duration: 5, radius: 4.5, range: 9, tick: 0.5, damage: 4, chillEvery: 2 },
    ultPerDamage: 0.22,
  },
  /** 🛡️ 브론 (전사): 느리지만 한 방이 무겁다. 근접 연속 베기 + 기절 + 도발 */
  warrior: {
    hp: 160,
    speed: 4.4,
    color: 0xe0a040,
    armor: 0.8, // 받는 피해 배율
    cleave: { cooldown: 0.38, finisherCooldown: 0.8, damage: [14, 16, 34], range: 2.0, arc: 2.0, knock: [3, 4, 9], stun: [0, 0, 0.8], windup: 0.09, comboWindow: 0.9 },
    charge: { cooldown: 6, distance: 6, time: 0.34, damage: 20, stun: 1.0, knock: 9 },
    /** 스킬2 도발: 주변 적이 브론만 노린다 + 받는 피해 감소 */
    taunt: { cooldown: 9, duration: 4, radius: 7, guard: 0.6 },
    /** 궁극기 대지 가르기: 조준 방향으로 땅이 차례로 갈라진다 (상태이상 폭발) */
    split: { length: 9, width: 1.3, damage: 48, stun: 1.2, knock: 6, step: 0.05, windup: 0.3 },
    /** 동료의 원소 범위(불길·눈보라·빙판 등) 안에 들어가면 무기에 원소가 붙는다 */
    imbue: { duration: 8, burn: 2.5, chill: 20 },
    iceDamage: 1.6, // 얼음 장벽에 주는 피해 배율
    ultPerDamage: 0.16,
  },
  ult: { max: 100, passive: 1.2 /* 초당 자연 충전 */ },

  // ── 상태이상 ──
  status: {
    burnTime: 3,
    burnDps: 6,
  },
  /** 냉기 게이지 (적마다 0~100). 100이 되면 빙결 */
  chill: {
    max: 100,
    decay: 30, // 맞지 않으면 초당 감소
    decayDelay: 0.25, // 마지막으로 맞은 뒤 이 시간이 지나야 줄기 시작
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
    crush: { damage: 26, radius: 2.4, knock: 6, burn: 3, gauge: 14 }, // 화염 분쇄: 화상 적을 전사가 강타
    lockout: 0.25, // 같은 적에게 반응이 연달아 터지지 않는 시간
  },
  fusion: {
    gaugeMax: 100,
    window: 0.7, // 두 사람이 궁극기를 '동시에' 누른 것으로 보는 시간
    range: 4, // 두 사람 사이 거리
    radius: 6.5,
    duration: 3,
    tick: 0.25,
    tickDamage: 14,
    finalDamage: 140,
    pull: 7,
  },

  // ── 적 ──
  enemies: {
    slime: { hp: 30, speed: 2.7, damage: 9, attackRange: 1.0, cooldown: 1.1 },
    archer: { hp: 26, speed: 2.4, damage: 10, keepDistance: 6.5, cooldown: 2.0, arrowSpeed: 11 },
    spirit: { hp: 38, speed: 3.0, damage: 11, keepDistance: 5, cooldown: 2.2, shotSpeed: 7.5 },
    golem: { hp: 80, speed: 1.6, damage: 18, attackRange: 1.8, cooldown: 2.4, slamRadius: 2.0 },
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
  drops: { heartChance: 0.1, heartHeal: 18, magnet: 2.5, despawn: 20 },
  dungeon: {
    /** 메인 경로 방 수 (시작·보스 포함) */
    mainRooms: [8, 12] as [number, number],
    /** 곁가지 수 / 곁가지가 2칸(전투 → 보물)일 확률 */
    branches: [2, 4] as [number, number],
    deepBranch: 0.35,
    /** 순환 통로(지름길) 수 */
    loops: [1, 2] as [number, number],
    /** 방 사이 빈 칸 (복도 길이) */
    gap: [3, 9] as [number, number],
    corridorWidth: 3,
    /** 전투방 적 수: 넓이가 기준(21×21)보다 크면 늘린다 */
    enemyAreaRef: 441,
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
  },
  /** 성능: 플레이어에게서 먼 적은 이 간격(초)으로만 업데이트 */
  perf: { farEnemyDist: 26, farEnemyStep: 0.12 },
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
  puzzle: { torchWindOut: 1.0, iceTileHp: 22 },
  scaling: {
    hpPerFloor: 0.35,
    dmgPerFloor: 0.2,
  },
};
