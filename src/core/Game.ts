import type { GimmickKind } from '../content/gimmicks';
import { spawnPack } from '../entities/foes';
import { makeElite } from '../entities/Elite';
import type { EnemySpawn } from './World';
import type { Enemy } from '../entities/Enemy';
import type { BossBar } from '../entities/Bosses';
import { Guardian } from '../entities/Guardians';
import { makeFloorBoss, type FloorBossKind } from '../entities/BossFactory';
import { audio, sfx, type Sfx, type Track } from './Audio';
import { tickPassives, PASSIVES } from '../content/passives';
import { hasPath, nextPathLv, pathCard, setPathRoster, refreshLoadout, aiSide, pickOf, lastPathLv, flagOf, pathName, isFull, PATHS, PATH_MAX } from '../content/paths';
import { pathLog } from '../progression/PathLog';
import { resetFireTree, updateFireTree } from '../skills/fireTree';
import { resetPathFx, updatePathFx } from '../skills/pathSkills';
import { treeCard, treeCardById, stepAt, stepText, autoFlags, nextDuel, MAX_LEVEL, type TreeFlag } from '../content/skilltree';
import { applyMastery, type MasteryId } from '../content/mastery';
import type { Player } from '../players/Player';
import { createPlayer } from '../content/characters';
import { noteById, NOTES } from '../content/buildings';
import { tripleById, TRIPLES, RES_EL_NAME, RES_EL_COLOR } from '../content/resonance';
import { codexScreen } from '../ui/CodexScreen';
import { REACTIONS, type ReactionId } from '../content/reactions';
import { codex } from '../progression/Codex';
import { josa } from '../ui/josa';
import { unlocks } from '../progression/Unlocks';
import { relations } from '../progression/Relations';
import { StoryDirector } from '../story/Director';
import type { ScenePlay } from '../story/Director';
import type { StoryCtx, StoryTrigger } from '../content/story/types';
import { CORE_VOICES, JOURNAL } from '../content/story/scenes';
import { MIDDLE_REGIONS, regionById, type RegionId } from '../content/regions';
import { Cutscene } from '../ui/Cutscene';
import { portraits } from '../ui/Portraits';
import { Town } from '../ui/Town';
import { Together } from '../coop/Together';
import { CoopMech, mechOn } from '../coop/CoopMech';
import { frozenWarmMesh, ELEMENT_COLOR, type Element } from '../status/Status';
const elColorOf = (e: Element) => (e === 'none' ? 0xffe0a0 : ELEMENT_COLOR[e]);
import { PingWheel, PING_ICONS } from '../ui/PingWheel';
import { blessById, rollBlessings } from '../content/blessings';
import { runTitles } from '../progression/Titles';
import { pairMastery } from '../progression/PairMastery';
import { trueEnd } from '../progression/TrueEnd';
import { BossEx } from '../entities/BossEx';
import { StarCatch } from '../ui/StarCatch';
import { VARIANTS, parseStaff } from '../content/variants';
import { auditScenes, allScenePlays } from '../story/Director';
import { Pet } from '../coop/Pet';
import { skinPlayer } from '../players/Skin';
import { cosmetics } from '../progression/Cosmetics';
import { achievements } from '../progression/Achievements';
import { pairBond, pairKey } from '../content/pairs';
import { well, setWell, wellReward, wellSave, dailySeed, friendDaily, WELL_NAME, WELL_ICON, type WellMode } from '../progression/Well';
import { Camp } from '../ui/Camp';
import { Opening } from '../ui/Opening';
import { Ending } from '../ui/Ending';
import type { Film } from '../ui/Film';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { HorizontalTiltShiftShader } from 'three/examples/jsm/shaders/HorizontalTiltShiftShader.js';
import { VerticalTiltShiftShader } from 'three/examples/jsm/shaders/VerticalTiltShiftShader.js';
import { CONFIG } from '../config';
import { worldFx, addSilhouette } from '../render/WorldFx';
import { FullMap } from '../ui/FullMap';
import { GradeShader } from '../render/Grade';
import { THEMES, ThemeBlend } from '../render/Themes';
import { LightPool } from '../render/LightPool';
import { AmbientParticles, type AmbientKind } from '../render/Ambient';
import { installHeightFog } from '../render/HeightFog';
import { World, newStats, newCoop } from './World';
import { CameraRig } from './CameraRig';
import { Keyboard, Mouse, P1Source, P2KeySource, GamepadSource, MergedSource, type InputSource, type PlayerCommand } from './Input';
import { Dungeon } from '../dungeon/Dungeon';
import { setRunSeed, getRunSeed, regionOf, runRegions, setRegionAt, setRunOrder, altRegions } from '../dungeon/Generator';
import { regionMapHtml } from '../ui/RegionMap';
import { worldSave } from '../progression/RunSave';
import { Hud } from '../ui/Hud';
import { UpgradeMenu, CharSelect, Lobby, titleScreen, resultScreen, metaScreen, confirmBox, type Mode, type Kind } from '../ui/Menus';
import { Net, type NetMsg } from '../net/Net';
import { BlobShadows, GlowPoints, stylizePlayer, swayTime } from '../render/CheapFx';
import { Telemetry, type FightKind } from '../progression/Telemetry';
import { telemetryChart } from '../ui/TelemetryChart';
import { UltFx, ultEvent, type UltEvt } from '../render/UltFx';
import { InputPacker, RemoteSource, SnapshotView, makeSnapshot, SNAP_HZ, INPUT_HZ, type Snapshot } from '../net/Online';
import { TouchPad, isTouchDevice, type MergeView } from '../ui/TouchControls';
import { Revive } from '../coop/Revive';
import { PartnerAI } from '../coop/Partner';
import { applyLeash } from '../coop/Leash';
import { staffById, defaultStaff } from '../content/staffs';
import { slot } from '../skills/Skill';
import type { Rarity } from '../content/types';
import { records } from '../progression/Records';
import { meta } from '../progression/Meta';
import { rollChoices, applyUpgrade, resetUpgrades, packChoice, unpackChoice, findCard, banCard, bannedCards, type RolledUpgrade } from '../progression/Upgrades';
import { loadRun, saveRun, clearRun, RUN_VERSION, type RunSave } from '../progression/RunSave';
import type { Stats } from './World';
import { skillTreeHtml } from '../ui/SkillTreeScreen';
import { PauseMenu } from '../ui/PauseMenu';
import { CHARACTERS, charDef, type CharacterId } from '../content/characters';
import { Tutorial } from '../ui/Tutorial';
import { settings } from '../ui/Settings';
import { armory } from '../progression/Armory';
import { ARTIFACTS, RARITY_NAME, artPower, type ArtifactId } from '../content/artifacts';

type State = 'title' | 'lobby' | 'select' | 'play' | 'upgrade' | 'result' | 'story' | 'camp' | 'town';


export class Game {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  rig = new CameraRig();
  world: World;
  hud: Hud;
  menu: UpgradeMenu;
  kb = new Keyboard();
  mouse: Mouse;
  pad = new GamepadSource(0);
  readonly touch = isTouchDevice();
  mode: Mode = 'duo';
  sources: InputSource[] = [];
  /** 2인 개발 모드: players[i]는 sources[map[i]] */
  map = [0, 1];
  touchPads: TouchPad[] = [];
  active = 0;
  partner: PartnerAI;
  state: State = 'title';
  /** 이야기: 장면·말풍선 진행과 지금 떠 있는 대화 장면 */
  private story = new StoryDirector();
  private cutscene: Cutscene | null = null;
  private csSent = -1;
  /** 층 사이 야영 장면 (떠 있는 동안 던전 대신 이것을 그린다) */
  private camp: Camp | null = null;
  /** 🎬 오프닝 애니메이션 (재생 중일 때만) */
  private film: Film | null = null;
  private town: Town | null = null;
  /** 마을의 깊은 우물에서 고른 도전 (다음 판에 적용) */
  private wellPick: { mode: WellMode; threat: number } | null = null;
  kinds: Kind[] = ['fire', 'ice'];
  /** 고른 지팡이 (캐릭터 순서대로, '' = 기본) */
  staffs: string[] = ['', ''];
  private charSel: CharSelect | null = null;
  revive = new Revive();
  /** 🙌 하이파이브 */
  together = new Together();
  /** 🐾 이번 판의 펫 (호스트·혼자 하기만) */
  private pet: Pet | null = null;
  /** 온라인: 상대가 입은 꾸미기 */
  private remoteSkin = '';
  /** 🏷️ 온라인 친구가 정한 이름 */
  private remoteName = '';
  /** 포탈을 친구에게 알린 던전 */
  private portalSent: unknown = null;
  /** 📡 마지막으로 보낸 상자·횃불·발판 상태 */
  private visSent = '';
  pendingUpgrades = 0;
  /** 특별한 방 보상: 다음 강화 화면의 최소 등급 (순서대로) */
  private rewardQueue: Rarity[] = [];
  /** 이번 판에 고른 강화 (저장·복원용, 고른 순서대로) */
  private upLog: [number, string, Rarity][] = [];
  /** 이번 판에 치유한 지역 (지도에 주민 아이콘) */
  rescued: string[] = [];
  /** 마지막으로 보스를 치유한 때 (승리 곡) */
  private bossClearAt = -1e9;
  /** 온라인 방장이 이어하기로 방을 열었으면 친구가 들어오자마자 그 판으로 */
  private resumeOnline: RunSave | null = null;
  /** 엔딩까지 남은 시간 (0이면 없음) */
  private victoryT = 0;
  upgradeDelay = 0;
  /** 다음 강화까지 깬 일반 방 수 */
  upgradeProgress = 0;
  overlay: HTMLElement | null = null;
  sun: THREE.DirectionalLight;
  readonly dev = import.meta.env.DEV;
  private last = performance.now();
  private composer: EffectComposer;
  private hemi: THREE.HemisphereLight;
  private blend = new ThemeBlend(THEMES.forest);
  private bloom: UnrealBloomPass | null = null;
  private grade: ShaderPass | null = null;
  private lightPool: LightPool;
  private charLights: THREE.PointLight[] = [];
  private charLightMul = 1;
  private ambient: AmbientParticles[] = [];
  private emberT = 0;
  private muteBtn!: HTMLButtonElement;
  private ao: GTAOPass | null = null;
  private tiltH: ShaderPass | null = null;
  private tiltV: ShaderPass | null = null;
  private fxaa: ShaderPass | null = null;

  /** 화면 크기에 맞춘 후처리 값 */
  private resizeFx() {
    const pr = this.renderer.getPixelRatio();
    const W = window.innerWidth, Hh = window.innerHeight;
    if (this.fxaa) this.fxaa.uniforms.resolution.value.set(1 / (W * pr), 1 / (Hh * pr));
    const T = CONFIG.view.tilt;
    if (this.tiltH) { this.tiltH.uniforms.h.value = T.amount / (W * pr) * pr; this.tiltH.uniforms.r.value = T.focus; }
    if (this.tiltV) { this.tiltV.uniforms.v.value = T.amount / (Hh * pr) * pr; this.tiltV.uniforms.r.value = T.focus; }
  }
  /** 일시정지 메뉴 */
  private pauseMenu!: PauseMenu;
  private pauseBtn!: HTMLButtonElement;
  private pauseReq = false;
  private padPrev: boolean[][] = [];
  /** 친구에게 보낼 소리 [종류, 값, 값, ...] */
  private fxQueue: (string | number)[] = [];
  private tgQueue: number[][] = [];
  private visQueue: number[][] = [];
  private textQueue: [string, number, number, number, string][] = [];
  private tutorial!: Tutorial;
  private tut = { moved: 0, last: null as { x: number; z: number } | null, react0: 0 };
  private muteLabel: () => void = () => {};
  private seed = Math.floor(Math.random() * 1e9);
  private debug: { refreshMap(): void } | null = null;
  private fullMap: FullMap;
  /** 이번 프레임에 지도 열기/닫기 요청 (M 키 · 패드 Back · 미니맵 터치) */
  private mapReq = false;
  private ray = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.5);
  private cursor: THREE.Mesh;
  // ── 온라인 협동 ──
  net: Net | null = null;
  /** host = 게임을 실제로 돌리는 폰, guest = 받은 상태를 그리는 폰 */
  role: 'host' | 'guest' | null = null;
  private remote = new RemoteSource();
  private packer = new InputPacker();
  /** 💥 궁극기 연출 (두 화면 같은 함수) */
  ultFx!: UltFx;
  /** 📊 재미 기록 (전투 시간·피해·반응·프레임) */
  tele = new Telemetry();
  private blobs!: BlobShadows;
  private glows!: GlowPoints;
  private teleHp: number[] = [];
  /** 실제 프레임 시간 (자르지 않은 값, 기록용) */
  private rawDt = 0;
  private view = new SnapshotView();
  private lobby: Lobby | null = null;
  private snapT = 0;
  private inT = 0;
  private gridT = 0;
  private gridSent: { tiles: Uint8Array; open: Uint8Array; fr: Float32Array; br: Uint8Array } | null = null;
  private netInfo: HTMLElement;
  private netInfoT = 0;

  constructor(private container: HTMLElement) {
    if (this.touch) document.body.classList.add('touch');
    installHeightFog();
    this.renderer = new THREE.WebGLRenderer({ antialias: !this.touch, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(this.touch ? 1.5 : 2, window.devicePixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap; // 이 three 버전에서는 PCFSoft가 없어져 어차피 PCF로 바뀐다 (경고 없애기)
    container.appendChild(this.renderer.domElement);
    this.mouse = new Mouse(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x0c161c);
    this.scene.fog = new THREE.Fog(0x0c161c, 25, 60);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    Dungeon.terrainReach = this.touch ? 10 : 13;
    // 후처리: 블룸(발광) + 색 보정·비네트. AO는 PC에서만 (블록 모서리 음영은 이미 정점에 구워 둠)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.rig.camera));
    if (!this.touch) {
      const ao = new GTAOPass(this.scene, this.rig.camera, window.innerWidth, window.innerHeight);
      this.ao = ao;
      ao.updateGtaoMaterial({ radius: 0.6, thickness: 1, distanceFallOff: 1, scale: 1, samples: 12 });
      ao.blendIntensity = 0.6;
      this.composer.addPass(ao);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 1, 0.55, 0.92);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    // 미니어처 느낌: 화면 위·아래 가장자리를 살짝 흐리게 (높음 품질)
    this.tiltH = new ShaderPass(HorizontalTiltShiftShader);
    this.tiltV = new ShaderPass(VerticalTiltShiftShader);
    this.composer.addPass(this.tiltH);
    this.composer.addPass(this.tiltV);
    this.composer.addPass(new OutputPass());
    // 계단 현상 줄이기 (후처리를 거치면 기본 안티에일리어싱이 빠지므로)
    this.fxaa = new ShaderPass(FXAAShader);
    this.composer.addPass(this.fxaa);
    this.resizeFx();
    // 조명: 아주 어두운 환경광 + 그림자를 만드는 주 광원 하나 + 발광체(풀) + 캐릭터 빛
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
    this.scene.add(this.hemi);
    this.lightPool = new LightPool(this.scene, this.touch ? 4 : 8, this.touch ? 3 : 6);
    for (let i = 0; i < 2; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 7, 1.4);
      this.charLights.push(l);
      this.scene.add(l);
    }
    for (const k of ['embers', 'snow', 'fireflies', 'rain', 'dust', 'sparkle', 'spores'] as AmbientKind[]) {
      const n = { embers: 140, snow: 220, fireflies: 45, rain: 260, dust: 120, sparkle: 70, spores: 60 }[k];
      const a = new AmbientParticles(k, Math.round(n * (this.touch ? 0.5 : 1)), { x0: 0, x1: 1, z0: 0, z1: 1, y0: 0, y1: 1 });
      a.points.visible = false;
      this.ambient.push(a);
      this.scene.add(a.points);
    }
    this.sun = new THREE.DirectionalLight(0xffffff, 1);
    this.sun.castShadow = true;
    const sm = this.touch ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    const sc = this.sun.shadow.camera;
    sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 1; sc.far = 90;
    this.sun.shadow.radius = 3;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);

    // 마우스 조준 커서 (바닥 위 링)
    this.cursor = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.4, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa050).multiplyScalar(1.6), transparent: true, opacity: 0.85, depthTest: false }));
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.renderOrder = 10;
    this.cursor.visible = false;
    this.scene.add(this.cursor);

    this.world = new World(this.scene);
    this.world.particles.onBurst = (x, y, z, color) => this.lightPool.flash(x, y + 0.6, z, color, 9, 0.28);
    if (this.grade) this.grade.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
    this.applyTheme(0, true);
    this.hud = new Hud(container);
    this.world.particles.onScreen = (c, s, l) => { if (settings.shake) this.hud.screenFlash(c, s, l); };
    // 🏷️ 머리 위 이름표: 내 캐릭터는 내 이름, 온라인 친구는 친구 이름, 그 밖엔 캐릭터 이름
    this.hud.plateInfo = (i) => {
      const p = this.world.players[i], mine = settings.name, cn = p?.displayName ?? '';
      if (this.role) { const me = i === this.me; return { name: (me ? mine : this.remoteName) || cn, me }; }
      if (this.mode === 'solo') { const me = i === this.active; return { name: (me ? mine : '') || cn, me }; }
      return { name: `P${i + 1} ${(i === 0 ? mine : '') || cn}`, me: false };
    };
    this.tutorial = new Tutorial(container);
    this.fullMap = new FullMap(container);
    // 미니맵을 누르면 전체 지도 (휴대폰)
    this.hud.minimap.canvas.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.mapReq = true; });
    this.hud.touch = this.touch;
    this.hud.setCamera(this.rig.camera);
    this.world.ui = this.hud;
    this.ultFx = new UltFx(this.scene, this.rig, container);
    this.blobs = new BlobShadows(this.scene);
    this.glows = new GlowPoints(this.scene);
    this.world.mech = new CoopMech(this.scene);
    this.pingWheel = new PingWheel(container, (k) => this.sendPing(k));
    this.pingWheel.show(false);
    this.world.onPerfect = () => this.tele.perfect();
    // 💥 궁극기 이벤트 하나로 통일: 방장이 발동 순간 보내고, 자기 화면에도 같은 함수로 재생
    this.world.onUlt = (p) => {
      if (this.role === 'guest') return;
      const e = ultEvent(p, this.world);
      this.world.mech?.onUlt(p, this.world, e.at + e.d);
      if (this.role === 'host') this.net?.send({ t: 'ult', ...e });
      this.ultFx.play(this.world, e, this.isMine(e.p));
    };
    // 🤝 합체 변신: 혼자면 조작 중인 캐릭터가 몸(AI가 막기·궁극기), 둘이면 1P(방장)가 몸
    this.world.merge.pickBody = () => (this.mode === 'solo' && !this.role ? this.active : 0);
    this.world.merge.riderAuto = () => this.mode === 'solo' && !this.role;
    this.world.merge.onChange = (on) => {
      const M = this.world.merge;
      if (on && M.body && M.rider) this.hud.edgeGlow([elColorOf(M.body.element), elColorOf(M.rider.element)]);
    };
    this.world.onFusionUlt = (x, z) => {
      if (this.role === 'guest') return;
      if (this.role === 'host') this.net?.send({ t: 'ult', p: -1, id: 'fusion', x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
      this.ultFx.fusion(this.world, x, z);
    };
    this.menu = new UpgradeMenu(container);
    this.menu.onTool = (i, act, sel) => this.cardTool(i, act, sel);
    this.menu.onRebuilt = () => this.refreshCosts();
    this.menu.onConfirm = (i, u) => {
      // 온라인 친구 폰: 고른 것만 방장에게 알리고, 적용은 방장이 한다
      if (this.role === 'guest') { this.net?.send({ t: 'upc', sel: this.menu.choices[i].indexOf(u) }); return; }
      const p = this.world.players[i];
      this.upLog.push([i, u.id, u.rarity ?? 'common']);
      const done = applyUpgrade(u, p, this.world);
      // 고른 갈래를 친구 화면(스킬트리·HUD)에도
      this.world.teamDirty = true;
      if (done) {
        // 세트 완성: 짧은 알림 (친구 화면에도 배너가 간다)
        this.hud.banner(`${p.displayName} — ${done}`, 3);
        sfx('combo', 0.8);
      }
      if (this.role === 'host' && i === 0) this.net?.send({ t: 'upd', i, sel: this.menu.sel[i] });
    };
    // 방장 화면의 안내 문구는 친구 화면에도 띄운다
    const banner = this.hud.banner.bind(this.hud);
    this.hud.banner = (text: string, dur = 3) => {
      banner(text, dur);
      if (this.role === 'host' && this.state !== 'select') this.net?.send({ t: 'ban', text, dur });
    };
    // 방장의 소리·연출을 친구 화면에도 (소리는 모아서 프레임마다 한 번에 보낸다)
    this.world.telegraphs.relay = (a) => { if (this.role === 'host' && this.net) this.tgQueue.push(a.map((v) => Math.round(v * 100) / 100)); };
    audio.relay = (kind, a, b) => { if (this.role === 'host' && this.net) this.fxQueue.push(kind, a, Math.round(b * 100) / 100); };
    // 터지는 효과·피해 숫자도 친구 화면에 (한 번에 너무 많으면 넘치는 것은 버린다)
    this.world.particles.camera = this.rig.camera;
    this.world.particles.relay = (a) => { if (this.role === 'host' && this.net && this.visQueue.length < CONFIG.net.maxFx) this.visQueue.push(a); };
    this.hud.relay = (text, x, y, z, cls) => { if (this.role === 'host' && this.net && this.textQueue.length < CONFIG.net.maxTexts) this.textQueue.push([text, Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(z * 100) / 100, cls]); };
    this.world.onFinisher = (big) => { if (this.role === 'host') this.net?.send({ t: 'fin', big }); };
    this.world.onStreak = (n, c) => { if (this.role === 'host') this.net?.send({ t: 'stk', n, c }); };
    // 원소 반응: 친구 화면에도 이름을 띄우고 도감에 기록
    this.world.onReaction = (id, x, y, z) => { this.tele.reaction(); if (this.role === 'host') this.net?.send({ t: 'rx', id, x, y, z }); };
    // 층 보스 처치 → 캐릭터 해금 (기기마다 저장. 친구 기기에도 알린다)
    this.world.onArtifact = (x, y, z, id) => { if (this.role !== 'guest') this.gainArtifact(x, y, z, id); };
    this.world.onBossCleared = (floor) => {
      const st = this.world.stats, ft = st.time - st.floorT0;
      if (ft > 1 && (st.bestFloorTime <= 0 || ft < st.bestFloorTime)) st.bestFloorTime = ft;
      if (this.role === 'host') this.net?.send({ t: 'unl', floor });
      this.bond(CONFIG.story.relPoints.boss);
      this.markRescued(floor);
      // 🪨 지역을 치유했다: 보스방 앞에 지름길 돌이 나타난다 (방장 기록)
      if (this.role !== 'guest' && !well.mode) {
        const rid = regionOf(floor).id;
        worldSave.add('scFound', rid);
        this.world.dungeon?.gimmicks.setStones(true, worldSave.has('scOn', rid), this.world);
      }
      this.bossClearAt = this.world.stats.time; for (const p of this.world.players) p.feel('happy', CONFIG.face.happy * 2);
      this.storyBossClear();
      this.unlockAfterBoss(floor, banner);
    };
    this.netInfo = document.createElement('div');
    this.netInfo.className = 'netinfo';
    this.netInfo.style.display = 'none';
    container.appendChild(this.netInfo);
    this.partner = new PartnerAI(this.world, () => 1 - this.active);
    this.world.onVictory = () => { this.victoryT = CONFIG.feel.victoryDelay; };
    this.world.onReward = (r) => { this.rewardQueue.push(r); this.pendingUpgrades++; this.upgradeDelay = 1.2; };
    this.world.onAltar = (i) => { if (this.role === 'host') this.net?.send({ t: 'alt', i }); };
    this.world.onLevelUp = (lv) => { this.levelUp(lv); this.world.allies.syncLevel(lv); };
    // ✨ 삼중 공명: 큰 이름 배너 + 화면 테두리 빛 + 도감
    this.world.resonance.onFire = (id, x, z) => {
      this.showResonance(id);
      if (this.role === 'host') this.net?.send({ t: 'rs', id, x, z });
    };
    this.world.onQuad = (name) => { this.hud.edgeGlow([0xffffff, 0xffe070, 0x9ef0c0]); if (this.role === 'host') this.net?.send({ t: 'qd', name }); };
    // 무전: 깨어 있는 동료가 외친다 (없으면 위쪽 배너)
    this.world.war.onRadio = (text) => {
      const w = this.world, i = w.allies.list.findIndex((a) => a.state === 'follow' || a.state === 'guard');
      if (i >= 0) { w.allies.say(i, `📻 ${text}`); if (this.role === 'host') this.net?.send({ t: 'asay', i, text: `📻 ${text}` }); }
    };
    this.world.allies.onSay = (i, text) => { if (this.role === 'host') this.net?.send({ t: 'asay', i, text }); };
    this.world.onRoomCleared = (r) => { if (r.type === 'combat' || r.type === 'boss') this.world.swapBonus = false; this.world.gainXp(CONFIG.tree.xp.room); if (r.type === 'combat') { this.world.onBark('roomClear'); for (const p of this.world.players) p.feel('happy', CONFIG.face.happy); } };
    this.world.onStory = () => this.storyBossIntro();
    this.world.onBond = (kind) => this.bond(CONFIG.story.relPoints[kind]);
    this.together.onHighFive = () => { achievements.count('highFives'); achievements.check(); };
    // 한꺼번에 여러 개 얻으면 한 줄로 모아서
    let got: string[] = [];
    achievements.onGet = (a) => {
      if (!got.length) setTimeout(() => {
        sfx('solve', 0.6);
        this.toast(got.length === 1 ? `📜 업적 <b>${got[0]}</b> — 까옥 우체통에 편지가 왔다` : `📜 업적 ${got.length}개 — ${got.slice(0, 4).join(' · ')}${got.length > 4 ? ' …' : ''}<br><small>까옥 우체통에 편지가 왔다</small>`);
        got = [];
      }, 30);
      got.push(`${a.icon} ${a.name}`);
    };
    // 전투 말풍선: 방장(또는 혼자)이 정해서 친구 화면에도 띄운다
    this.world.onBark = (ev, who, force) => {
      const w = this.world;
      if (this.role === 'guest' || w.players.length < 2) return;
      const cand = who ? [who] : w.players.filter((p) => p.alive());
      if (!cand.length) return;
      const p = cand[Math.floor(Math.random() * cand.length)];
      const mate = w.players.find((q) => q !== p)!;
      const text = this.story.bark(p.index, p.kind, mate.kind, ev, relations.level(p.kind, mate.kind), force);
      if (!text) return;
      this.hud.bark(p.index, text);
      if (this.role === 'host') this.net?.send({ t: 'bark', i: p.index, text });
    };
    this.world.nextFloor = () => this.nextFloor();

    const onResize = () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer?.setSize(window.innerWidth, window.innerHeight);
      if (this.grade) this.grade.uniforms.uAspect.value = window.innerWidth / window.innerHeight;
      this.resizeFx();
      this.rig.resize();
      this.camp?.resize();
      this.town?.resize();
      this.film?.resize();
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    window.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

    const unlock = () => { audio.unlock(); if (this.state === 'title') audio.music('title'); };
    // 아이폰 사파리는 손을 뗄 때(touchend/click)만 소리 허용으로 인정하므로 모두 듣는다
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, unlock);
    // 다른 앱에 다녀오면 다시 켠다
    document.addEventListener('visibilitychange', () => { if (document.hidden) audio.sleep(); else audio.unlock(); });
    window.addEventListener('pageshow', () => audio.unlock());
    // 창을 닫으면 친구에게 바로 끊김을 알린다
    window.addEventListener('pagehide', () => this.net?.close());
    this.muteBtn = document.createElement('button');
    this.muteBtn.className = 'mute';
    this.muteBtn.setAttribute('aria-label', '소리 켜기/끄기');
    const label = () => { this.muteBtn.textContent = audio.muted ? '♪ 꺼짐' : '♪ 켜짐'; this.muteBtn.classList.toggle('off', audio.muted); };
    label();
    this.muteBtn.addEventListener('click', (e) => { e.stopPropagation(); audio.unlock(); audio.toggleMute(); label(); });
    this.muteLabel = label;
    container.appendChild(this.muteBtn);
    this.pauseMenu = new PauseMenu(container, {
      resume: () => this.closePause(),
      quit: () => { this.closePause(); this.quitToTitle(); },
      apply: () => { this.perfStep = this.touch ? CONFIG.autoQuality.touchStart : 0; this.applySettings(); },
      tutorial: () => { Tutorial.reset(); this.startTutorial(); this.closePause(); },
      arts: () => this.world.players.forEach((p) => this.loadArts(p)),
      artsLocked: () => this.role === 'guest',
    }, () => !!this.role, () => this.kinds, () => (this.world.players.length === 2 && this.world.dungeon ? skillTreeHtml(this.world.players, this.world.team.level) : ''));
    this.pauseBtn = document.createElement('button');
    this.pauseBtn.className = 'pausebtn';
    this.pauseBtn.textContent = '⏸ 메뉴';
    this.pauseBtn.setAttribute('aria-label', '일시정지');
    this.pauseBtn.addEventListener('click', (e) => { e.stopPropagation(); this.pauseReq = true; });
    container.appendChild(this.pauseBtn);
    // 휴대폰은 그림자를 두 프레임에 한 번 그리는 데서 시작 (자동 품질 1단계)
    this.perfStep = this.touch ? CONFIG.autoQuality.touchStart : 0;
    this.renderer.info.autoReset = false;
    this.applySettings();
    this.showTitle();
    this.hud.root.style.display = 'none';
    if (this.dev) (window as unknown as { game: Game }).game = this;
    if (this.dev) import('../debug/DebugPanel').then((m) => {
      this.debug = new m.DebugPanel({
        perfStats: this.perfStats,
        dungeonData: () => this.world.dungeon?.data ?? null,
        rebuildFloor: (seed) => { if (this.state === 'play') this.buildFloor(seed); },
        addXp: () => { const w = this.world; if (this.role !== 'guest') w.gainXp(Math.max(1, w.xpNeed() - w.team.xp)); },
        callAllies: () => { const w = this.world, p = w.players[0]; if (this.role !== 'guest' && p) w.allies.runIn(w.players.map((q) => q.kind), w.team.level, p.x, p.z); },
        raidNow: () => { if (this.role !== 'guest') this.world.war.raid(); },
        gimmick: (op, kind) => {
          const w = this.world, gm = w.dungeon?.gimmicks;
          if (!gm) return;
          if (op === 'spawn' && kind) { const p = w.players[0]; gm.debugSpawn(kind as GimmickKind, Math.round(p.x + Math.sin(p.facing) * 3), Math.round(p.z + Math.cos(p.facing) * 3), this.kinds, w); }
          if (op === 'reset') gm.resetAll(w);
          if (op === 'show' || op === 'hide') gm.debugShow(op === 'show');
          if (op === 'shortcuts') { worldSave.clear('scFound'); worldSave.clear('scOn'); gm.setStones(false, false, w); }
        },
        spawnFoe: (kind: string, elite: boolean) => {
          if (this.role === 'guest') return;
          const w = this.world, p = w.players[0];
          const s = w.findSolidNear(p.x + Math.sin(p.facing) * 4, p.z + Math.cos(p.facing) * 4);
          const room = w.grid.room(Math.round(p.x), Math.round(p.z));
          for (const e of spawnPack(w, kind as EnemySpawn, s.x, s.z, room)) if (elite) makeElite(e, w);
        },
        setPath: (i: number, lv: number, v: string) => {
          const w = this.world, p = w.players[i];
          if (!p || !hasPath(p.kind) || this.role === 'guest') return;
          p.tree.delete(flagOf(lv, 'a')); p.tree.delete(flagOf(lv, 'b'));
          if (v.includes('a')) p.tree.add(flagOf(lv, 'a'));
          if (v.includes('b')) p.tree.add(flagOf(lv, 'b'));
          refreshLoadout(p);
          // 고르는 창이 뜨지 않게: 비워 둔 레벨은 팀 레벨 아래로
          let top = 0;
          for (let k = 1; k <= 10; k++) if (p.tree.has(flagOf(k, 'a')) || p.tree.has(flagOf(k, 'b'))) top = k;
          if (top > w.team.level) w.team.level = top;
          this.treeQueue = [];
          this.pathNoted.add(i); // 시험으로 켠 Lv10은 길 기록에 넣지 않는다
          w.teamDirty = true;
          this.hud.buildPanels(w.players);
        },
        dummies: (n: number) => {
          if (this.role === 'guest') return;
          const w = this.world, p = w.players[0];
          const room = w.grid.room(Math.round(p.x), Math.round(p.z));
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2, s = w.findSolidNear(p.x + Math.cos(a) * 4, p.z + Math.sin(a) * 4);
            for (const e of spawnPack(w, 'slime', s.x, s.z, room)) { e.maxHp = e.hp = 1e6; e.speedMul = 0; e.dmgMul = 0; e.spawnT = 0; }
          }
        },
        giveArtifact: (id: string) => {
          armory.gain(id as ArtifactId);
          this.world.players.forEach((p) => this.loadArts(p));
        },
        spawnBoss: (kind: string) => {
          if (this.role === 'guest') return;
          const w = this.world, p = w.players[0];
          const s = w.findSolidNear(p.x + Math.sin(p.facing) * 6, p.z + Math.cos(p.facing) * 6);
          const room = w.grid.room(Math.round(p.x), Math.round(p.z));
          let list: Enemy[];
          if (kind === 'twins') {
            const a = new Guardian('fire'), b = new Guardian('ice');
            w.addEnemy(a, s.x - 2, s.z, room); w.addEnemy(b, s.x + 2, s.z, room);
            a.partner = b; b.partner = a; list = [a, b];
          } else { const b = makeFloorBoss(kind as FloorBossKind); w.addEnemy(b, s.x, s.z, room); list = [b]; }
          w.ui.setBosses(list as unknown as BossBar[]);
        },
        testTriple: () => {
          const w = this.world, p = w.players[0];
          const e = w.enemies.filter((q) => !q.dead).sort((a, b) => p.dist(a) - p.dist(b))[0];
          if (e && this.role !== 'guest') w.resonance.fire(TRIPLES[Math.floor(Math.random() * TRIPLES.length)], e, w, p);
        },
      });
    });
    requestAnimationFrame(this.loop);
  }

  /** 설정 반영: 볼륨 · 그래픽 품질 (흔들림은 그릴 때 읽는다) */
  private applySettings() {
    audio.applyVolumes();
    const q = settings.quality;
    const dpr = window.devicePixelRatio || 1;
    const A = CONFIG.autoQuality, st = Math.max(this.perfStep, this.busy ? A.busy.step : 0);
    const PR = CONFIG.autoQuality.prBy[this.touch ? 'touch' : 'desk'];
    // 해상도는 오래 느릴 때만(perfStep) 낮춘다. 잠깐 바쁜 순간(busy)에 해상도를 바꾸면 화면 버퍼를 새로 만드느라
    // 오히려 그 순간 크게 멈칫한다 → 바쁠 때는 빛 번짐·AO·파티클만 줄인다
    const ps = this.perfStep;
    let pr = Math.min(PR[q], dpr);
    if (ps >= 2) pr = Math.min(pr, A.pr[0]);
    if (ps >= 4) pr = Math.min(pr, A.pr[1]);
    if (ps >= 6) pr = Math.min(pr, A.pr[2]);
    if (this.renderer.getPixelRatio() !== pr) {
      this.renderer.setPixelRatio(pr);
      this.composer.setPixelRatio(pr);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.composer.setSize(window.innerWidth, window.innerHeight);
    }
    const cheap = this.touch && CONFIG.cheapFx.touchCheap;
    const shadows = q !== 'low' && st < 5 && !cheap;
    // 1단계부터 그림자는 두 프레임에 한 번만 다시 그린다 (render에서 needsUpdate)
    this.renderer.shadowMap.autoUpdate = st < 1;
    if (this.renderer.shadowMap.enabled !== shadows) {
      this.renderer.shadowMap.enabled = shadows;
      // 그림자 켜고 끄기는 재질을 다시 만들어야 반영된다
      this.scene.traverse((o) => {
        const m = (o as THREE.Mesh).material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((x) => (x.needsUpdate = true));
      });
    }
    if (this.ao) this.ao.enabled = q === 'high' && st < 3;
    if (this.bloom) this.bloom.enabled = q !== 'low' && st < 3 && !cheap;
    if (this.tiltH) this.tiltH.enabled = q === 'high';
    if (this.tiltV) this.tiltV.enabled = q === 'high';
    // 폰 화면은 촘촘해서 '중간'에선 가장자리 다듬기(FXAA) 없이도 깔끔하다 → GPU 약 1/4 절약
    if (this.fxaa) this.fxaa.enabled = q === 'high' || (q === 'mid' && !this.touch);
    const P = CONFIG.particles, k = this.touch ? 1 : 0;
    const low = (st >= 3 ? P.lowMul : 1) * (st >= 6 ? P.lowMul : 1) * (q === 'low' ? P.lowQ : 1);
    this.world?.particles.setBudget(Math.round(P.cap[k] * low), P.mul[k] * low);
    this.resizeFx();
  }

  /** 패드 버튼이 이번 프레임에 눌렸나 (모든 패드) */
  private padEdges(): { start: boolean; up: boolean; down: boolean; left: boolean; right: boolean; ok: boolean; back: boolean } {
    const out = { start: false, up: false, down: false, left: false, right: false, ok: false, back: false };
    const pads = navigator.getGamepads?.() ?? [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (!p) continue;
      const now = p.buttons.map((b) => b.pressed);
      const prev = this.padPrev[i] ?? [];
      const e = (k: number) => !!now[k] && !prev[k];
      out.start ||= e(9); out.up ||= e(12); out.down ||= e(13); out.left ||= e(14); out.right ||= e(15); out.ok ||= e(0); out.back ||= e(1);
      this.padPrev[i] = now;
    }
    return out;
  }

  private reactionTotal() { return Object.values(this.world.stats.reactions).reduce((a, b) => a + b, 0); }

  /** 처음 안내를 (아직 안 끝냈으면) 처음부터 */
  private startTutorial() {
    this.tutorial.restart();
    this.tut = { moved: 0, last: null, react0: this.reactionTotal() };
  }

  private updateTutorial(dt: number) {
    const w = this.world;
    const idx = this.role ? this.me : this.mode === 'solo' ? this.active : 0;
    const p = w.players[idx];
    // 큰 알림이 떠 있는 동안은 기다린다 (겹치지 않게)
    const visible = this.state === 'play' && !this.pauseMenu.open && !this.fullMap.open && !this.hud.bannerOn && !!p;
    if (!p || !this.tutorial.active) { this.tutorial.update(dt, null, 'mouse', false); return; }
    if (this.tut.last) this.tut.moved += Math.hypot(p.x - this.tut.last.x, p.z - this.tut.last.z);
    this.tut.last = { x: p.x, z: p.z };
    const km = this.touch ? 'touch' : this.hud.keyModes[idx] ?? 'mouse';
    const inCombat = w.enemies.some((e) => !e.dead);
    this.tutorial.update(dt, { p, moved: this.tut.moved, reactions: this.reactionTotal() - this.tut.react0, inCombat }, km, visible);
  }

  private openPause() {
    sfx('ui');
    this.pauseMenu.show();
    this.touchPads.forEach((t) => t.show(false));
    this.cursor.visible = false;
  }

  private closePause() {
    this.pauseMenu.hide();
    if (this.state === 'play') this.touchPads.forEach((t) => t.show(true));
  }

  /** 일시정지 메뉴의 '처음으로': 온라인이면 방을 나가고 제목 화면으로 */
  private quitToTitle() {
    if (this.role) this.leaveOnline();
    this.backToTitle();
  }

  private showTitle() {
    this.overlay = titleScreen(this.container, this.dev, this.touch, (m) => {
      if (m === 'codex') this.openCodex();
      else if (m === 'meta') this.openMeta();
      else if (m === 'hard') { meta.setHard(!meta.hard); sfx('ui'); this.overlay?.remove(); this.showTitle(); }
      else if (m === 'continue') this.continueRun();
      else if (m === 'opening') { this.overlay?.remove(); this.overlay = null; this.playOpening(this.kinds, () => this.showTitle()); }
      else if (m === 'ending') { this.overlay?.remove(); this.overlay = null; this.playEnding(this.kinds, () => this.showTitle()); }
      else this.titlePick(m, true);
    }, this.saveInfo());
  }

  /** 🎬 오프닝 재생 → 끝나면 then */
  private playOpening(kinds: CharacterId[], then: () => void) {
    audio.unlock();
    // 아직 짝을 안 골랐으면 (타이틀에서 볼 때) 불멍 & 빙냥
    const pair = kinds.filter((k) => CHARACTERS.some((c) => c.id === k)).slice(0, 2);
    this.playFilm(new Opening(this.container, pair.length === 2 ? pair : ['fire', 'ice'], this.touch), () => { markOpeningSeen(); then(); });
  }

  /** 🎬 엔딩 재생 → 끝나면 then */
  private playEnding(kinds: CharacterId[], then: () => void) {
    const pair = kinds.filter((k) => CHARACTERS.some((c) => c.id === k)).slice(0, 2);
    const te = trueEnd.ready();
    if (te) trueEnd.mark();
    this.playFilm(new Ending(this.container, pair.length === 2 ? pair : ['fire', 'ice'], this.touch, te), then);
  }

  /** 애니메이션 재생 (Space·Enter·Esc·화면 누르기·패드 A로 건너뛰기) */
  private playFilm(f: Film, then: () => void) {
    audio.unlock();
    this.film = f;
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); f.skip(); } };
    window.addEventListener('keydown', key);
    f.onEnd = () => {
      window.removeEventListener('keydown', key);
      if (this.film === f) this.film = null;
      then();
    };
  }

  private codexUi: { el: HTMLElement; close: () => void } | null = null;
  private confirmEl: HTMLElement | null = null;

  /** 타이틀 이어하기 버튼에 보여 줄 요약 */
  private saveInfo() {
    const s = loadRun();
    if (!s) return null;
    const names = s.kinds.map((k) => CHARACTERS.find((c) => c.id === k)?.name ?? k);
    return { label: s.label, pair: names.join(' & '), time: s.stats.time, mode: s.mode === 'solo' ? '1인' : s.mode === 'duo' ? '2인' : '온라인' };
  }

  /** 새로하기: 저장된 판이 있으면 덮어써도 되는지 먼저 묻는다 */
  private titlePick(m: Mode | 'online', fromTap = false) {
    if (this.confirmEl) return;
    const go = () => { if (m === 'online') this.openLobby(); else this.openTown(m, fromTap); };
    if (!loadRun()) { go(); return; }
    sfx('ui');
    this.confirmEl = confirmBox(this.container, '저장된 판이 있어요.<br>새로 시작하면 <b>저장된 판이 지워져요</b>. 새로 할까요?', '새로 하기', () => { this.confirmEl = null; clearRun(); go(); }, () => { this.confirmEl = null; });
  }

  /** 이어하기: 온라인 판이면 방을 열고 친구를 기다린다 */
  private continueRun() {
    const s = loadRun();
    if (!s) return;
    audio.unlock();
    sfx('ui');
    if (s.mode === 'online') { this.resumeOnline = s; this.openLobby(); return; }
    this.overlay?.remove();
    this.overlay = null;
    this.mode = s.mode;
    this.kinds = s.kinds;
    this.staffs = s.staffs;
    this.setupInputs();
    this.resumeRun(s);
  }

  /** 지역 입장 배너 (친구 폰도 같은 지역 이름을 직접 띄운다) */
  private showRegion() {
    // 이야기 장면이 떠 있으면 장면이 끝난 뒤에 (장면 뒤에 가려지지 않게)
    if (this.cutscene) { this.regionAfterStory = true; return; }
    this.regionAfterStory = false;
    this.regionShownAt = performance.now();
    const r = regionOf(this.world.floor);
    this.hud.regionTitle(r.name, r.area, r.subtitle);
  }
  private regionAfterStory = false;
  private regionShownAt = -1e9;

  /** 지역에 들어설 때 저장 (온라인 친구 폰은 저장하지 않는다) */
  private saveNow() {
    const w = this.world;
    if (this.role === 'guest' || w.players.length < 2 || !w.dungeon || this.dev && this.noSave) return;
    saveRun({
      v: RUN_VERSION, at: Date.now(), mode: this.role ? 'online' : this.mode,
      kinds: this.kinds.slice(), staffs: this.staffs.slice(), runSeed: getRunSeed(),
      floor: w.floor, seed: this.seed, label: regionOf(w.floor).name, hard: w.hard,
      stats: JSON.parse(JSON.stringify(w.stats)), coopGauge: w.coopGauge,
      hp: w.players.map((p) => Math.max(1, Math.round(p.hp))), ult: w.players.map((p) => p.ult),
      ups: this.upLog.slice(), pending: this.pendingUpgrades, rewards: this.rewardQueue.slice(), progress: this.upgradeProgress,
      curse: w.curse, lv: w.players.map((p) => ({ level: w.team.level, xp: w.team.xp, tree: [...p.tree] })), treeQ: this.treeQueue.slice(), undo: w.undoLeft, curseBoth: w.curseBoth, cardUse: { ...this.cardUse }, bans: bannedCards(), rescued: this.rescued.slice(), clues: [], relics: [], well: well.mode ? { mode: well.mode, threat: well.threat } : undefined, bless: w.bless || undefined, order: runRegions(),
    });
  }
  /** 개발 패널: 테스트 중엔 저장을 끌 수 있다 */
  noSave = false;

  /** 저장한 판을 그 지역 입구부터 되살린다 */
  resumeRun(s: RunSave) {
    this.overlay?.remove();
    this.overlay = null;
    resetUpgrades();
    setWell((s.well?.mode ?? '') as WellMode | '', s.well?.threat ?? 0);
    setRunSeed(s.runSeed);
    if (s.order) setRunOrder(s.order as RegionId[]);
    const w = this.world;
    w.floor = s.floor;
    w.coop = newCoop();
    w.players.forEach((p) => { this.scene.remove(p.group); this.scene.remove(p.aimMarker); if (p.streamFx) this.scene.remove(p.streamFx); });
    w.players = s.kinds.map((k, i) => this.makePlayer(k, i, s.staffs[i]));
    setPathRoster(w.players);
    resetFireTree();
    resetPathFx();
    w.players.forEach((p) => this.scene.add(p.group, p.aimMarker));
    // 영구 강화 → 고른 강화를 순서대로 다시 적용 (능력치는 저장하지 않는다)
    const B = meta.bonus();
    w.hard = s.hard;
    w.heartMul = B.heart * well.m.heart;
    for (const p of w.players) { p.maxHp = Math.round(p.maxHp * B.hp * well.m.maxHp); p.hp = p.maxHp; p.mods.damage *= B.damage; }
    this.upLog = [];
    this.applyPerks();
    w.bless = ''; w.swapBonus = false; w.starBuff = w.starOn = false; this.campStarDone = -1;
    if (s.bless) this.applyBless(s.bless, false);
    this.rescued = (s.rescued ?? []).slice();
    // 🌳 레벨·스킬트리
    w.team = { level: s.lv[0]?.level ?? 1, xp: s.lv[0]?.xp ?? 0 };
    w.teamDirty = true;
    w.players.forEach((p, i) => { for (const f of s.lv[i]?.tree ?? autoFlags(w.team.level)) p.tree.add(f as TreeFlag); });
    this.treeQueue = (s.treeQ ?? []).map((q) => (typeof q === 'number' ? q : w.team.level));
    w.undoLeft = s.undo ?? CONFIG.specialRooms.undo;
    w.curseBoth = !!s.curseBoth;
    this.pathNoted.clear();
    this.notePaths(false); // 이미 Lv10을 고른 저장이면 다시 세지 않는다
    for (const p of w.players) { refreshLoadout(p); for (let l = 2; l <= w.team.level; l++) this.grow(p, l); }
    // 예전 저장: 아직 안 고른 길 레벨이 있으면 다시 고르게
    if (!this.treeQueue.length && w.players.some((p) => nextPathLv(p, w.team.level))) this.treeQueue.push(w.team.level);
    this.cardUse = s.cardUse ? { ...s.cardUse } : { reroll: 0, ban: 0 };
    for (const id of s.bans ?? []) banCard(id);
    for (const [i, id, rarity] of s.ups) {
      const u = findCard(id), p = w.players[i];
      if (!u || !p) continue;
      applyUpgrade({ ...u, rarity }, p, w);
      this.upLog.push([i, id, rarity]);
    }
    w.stats = s.stats;
    w.stats.floor = w.floor;
    w.coopGauge = s.coopGauge;
    w.players.forEach((p, i) => { p.hp = Math.min(p.maxHp, s.hp[i] ?? p.maxHp); p.ult = s.ult[i] ?? 0; });
    this.hud.buildPanels(w.players);
    this.hud.root.style.display = '';
    // 강화 카드는 없어졌다: 예전 저장의 남은 카드 보상은 버린다
    this.pendingUpgrades = 0;
    this.rewardQueue = s.rewards.slice();
    this.upgradeProgress = s.progress;
    this.upgradeDelay = 2;
    this.victoryT = 0;
    this.closeCutscene();
    this.closeCamp();
    this.buildFloor(s.seed);
    w.curse = s.curse;
    this.state = 'play';
    this.touchPads.forEach((t) => t.show(true));
    sfx('portal');
    this.hud.banner(`이어하기 — ${s.label}`, 3);
    // 🔥 이어하기는 모닥불에서: 캐릭터·갈래를 고르고 '출발'하면 지역 입구에서 시작
    const [a, b] = w.players;
    if (a && b) {
      this.campResume = true;
      const kinds = w.players.map((p) => p.kind), lv = relations.level(a.kind, b.kind);
      this.openCamp(kinds, lv, w.floor, true);
      if (this.role === 'host') this.net?.send({ t: 'camp', kinds, lv, floor: w.floor, undo: w.undoLeft });
      return;
    }
    this.showRegion();
    this.storyRegionStart();
  }
  /** 이어하기로 연 모닥불: 출발하면 다음 지역이 아니라 저장한 지역을 그대로 시작한다 */
  private campResume = false;

  /** 영구 강화 상점 */
  private openMeta() {
    sfx('ui');
    this.codexUi = metaScreen(this.container, () => {
      this.codexUi = null;
      this.overlay?.remove();
      this.showTitle();
    });
  }

  private openCodex() {
    sfx('ui');
    this.codexUi = codexScreen(this.container, () => {
      this.codexUi = null;
      // 제목 화면의 도감 숫자 갱신
      this.overlay?.remove();
      this.showTitle();
    });
  }

  /** 🏫 학교 마을: 제목 화면과 출발 사이의 거점 (혼자·둘이서. 온라인은 대기실로 바로) */
  private openTown(mode: Mode, fromTap = false) {
    audio.unlock();
    sfx('ui');
    this.overlay?.remove();
    this.overlay = null;
    this.mode = mode;
    this.setupInputs();
    this.touchPads.forEach((t) => t.show(false));
    this.closeTown();
    const t = new Town(this.container, this.kinds[0] ?? 'warrior', this.renderer.domElement, this.touch);
    this.town = t;
    t.onBack = () => { sfx('ui'); this.closeTown(); this.backToTitle(); };
    t.onFountain = () => {
      this.codexUi = metaScreen(this.container, () => { this.codexUi = null; this.town?.refresh(); });
    };
    this.wellPick = null;
    t.onWell = (m, threat) => { this.wellPick = { mode: m, threat }; };
    t.onDepart = () => { this.closeTown(); this.start(mode, fromTap); };
    this.state = 'town';
  }
  private closeTown() {
    this.town?.dispose();
    this.town = null;
  }

  private start(mode: Mode, fromTap = false) {
    if (fromTap && this.touch) {
      const de = document.documentElement;
      try {
        const p = de.requestFullscreen?.({ navigationUI: 'hide' });
        p?.then(() => (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape')).catch(() => {});
      } catch { /* 전체화면이 막혀 있어도 진행 */ }
    }
    audio.unlock();
    sfx('ui');
    this.overlay?.remove();
    this.overlay = null;
    this.mode = mode;
    this.setupInputs();
    this.touchPads.forEach((t) => t.show(false));
    const hint = (m: string) => m === 'touch' ? '카드를 눌러 선택' : m === 'pad' ? '스틱 ◀▶ · A 선택' : m === 'keys' ? '◀▶ · 넘패드1 선택' : 'A/D · Space 선택 (클릭도 가능)';
    const modes = this.touch ? ['touch', 'touch'] : mode === 'solo' ? ['mouse', 'mouse'] : ['mouse', this.pad.connected() ? 'pad' : 'keys'];
    const cs = new CharSelect(this.container, mode === 'solo', modes.map(hint), this.kinds, undefined, this.staffs);
    this.charSel = cs;
    // 대화창 초상화를 미리 만들어 둔다 (게임 시작 순간이 무거워지지 않게)
    setTimeout(() => portraits(), 400);
    this.charSel.onDone = (k) => {
      this.charSel = null; this.kinds = k; this.staffs = cs.chosenStaffs();
      const go = () => { this.touchPads.forEach((t) => t.show(true)); this.newRun(mode, false); };
      // 🎬 처음 한 번은 오프닝부터 (온라인은 둘이 맞춰야 하니 건너뛴다)
      if (!this.role && !openingSeen()) this.playOpening(k, go); else go();
    };
    this.state = 'select';
  }

  private setupInputs() {
    this.touchPads.forEach((t) => t.destroy());
    this.touchPads = [];
    const p1 = new P1Source(this.kb, this.mouse), p2k = new P2KeySource(this.kb);
    if (this.role) {
      // 온라인: 이 기기의 모든 입력이 내 캐릭터 하나를 조작. 두 번째 입력은 친구 폰에서 온다
      const parts: InputSource[] = [p1, p2k, this.pad];
      if (this.touch) { const t = new TouchPad(this.container, 'solo'); t.el.classList.add('online'); this.touchPads.push(t); parts.push(t); }
      this.remote.reset();
      this.sources = [new MergedSource(parts, 'Me'), this.remote];
    } else if (this.mode === 'solo') {
      const parts: InputSource[] = [p1, p2k, this.pad];
      if (this.touch) { const t = new TouchPad(this.container, 'solo'); this.touchPads.push(t); parts.push(t); }
      this.sources = [new MergedSource(parts, 'Solo'), this.partner];
    } else {
      const s1: InputSource[] = [p1], s2: InputSource[] = [this.pad, p2k];
      if (this.touch) {
        const a = new TouchPad(this.container, 'p1'), b = new TouchPad(this.container, 'p2');
        this.touchPads.push(a, b);
        s1.push(a); s2.push(b);
      }
      this.sources = [new MergedSource(s1, 'P1'), new MergedSource(s2, 'P2')];
    }
    this.map = [0, 1];
    this.active = 0;
    this.partner.mode = 'follow';
  }

  newRun(mode: Mode = this.mode, resetInputs = true) {
    this.campResume = false;
    this.overlay?.remove();
    this.overlay = null;
    this.mode = mode;
    if (resetInputs) this.setupInputs();
    resetUpgrades();
    this.upLog = [];
    this.rescued = [];
    this.resumeOnline = null;
    // 🕳️ 깊은 우물 (마을에서 골랐으면) — 지역 순서보다 먼저 정한다
    const wp = this.role ? null : this.wellPick;
    setWell(wp?.mode ?? '', wp?.mode === 'daily' ? CONFIG.well.dailyThreat : wp?.threat ?? 0);
    // 이번 판의 지역 순서를 섞는다 (오늘의 우물은 날짜로 — 모두 같은 던전)
    if (well.mode === 'daily') { setRunSeed(dailySeed()); this.seed = dailySeed(); }
    else setRunSeed(Math.floor(Math.random() * 1e9));
    const w = this.world;
    w.floor = 1;
    w.stats = newStats();
    this.tele.reset();
    w.coop = newCoop();
    w.coopGauge = 0;
    w.team = { level: 1, xp: 0 };
    w.teamDirty = true;
    this.treeQueue = [];
    w.undoLeft = CONFIG.specialRooms.undo;
    w.curseBoth = false;
    this.pathNoted.clear();
    this.cardUse = { reroll: 0, ban: 0 };
    w.players.forEach((p) => { this.scene.remove(p.group); this.scene.remove(p.aimMarker); if (p.streamFx) this.scene.remove(p.streamFx); });
    w.players = this.kinds.map((k, i) => this.makePlayer(k, i, this.staffs[i]));
    setPathRoster(w.players);
    resetFireTree();
    resetPathFx();
    w.players.forEach((p) => this.scene.add(p.group, p.aimMarker));
    // 영구 강화 · 어려움 모드
    const B = meta.bonus();
    w.hard = meta.hard && records.get().clears > 0 && well.mode !== 'daily';
    w.heartMul = B.heart * well.m.heart;
    w.stats.coins += B.coins;
    for (const p of w.players) { p.maxHp = Math.round(p.maxHp * B.hp * well.m.maxHp); p.hp = p.maxHp; p.mods.damage *= B.damage; }
    const bondText = this.applyPerks();
    w.bless = ''; w.swapBonus = false;
    if (bondText) setTimeout(() => { if (this.state === 'play') this.hud.banner(bondText, 4); }, 8400);
    this.hud.buildPanels(w.players);
    this.hud.root.style.display = '';
    this.pendingUpgrades = 0;
    this.rewardQueue = [];
    this.victoryT = 0;
    this.upgradeProgress = 0;
    this.closeCutscene();
    this.closeCamp();
    this.buildFloor();
    this.state = 'play';
    // 🛤️ 길 캐릭터는 첫 방에 들어가기 전에 1레벨 스킬을 고른다
    if (w.players.some((p) => hasPath(p.kind))) { this.treeQueue.push(1); this.upgradeDelay = 0.4; }
    if (B.card) this.world.gainXp(CONFIG.tree.xp.startGift);
    this.startTutorial();
    this.saveNow();
    this.showRegion();
    this.blessPending = CONFIG.bless.on && this.role !== 'guest';
    this.hud.blessIcon('');
    this.storyRegionStart();
    // 조작 안내는 처음 한 번만 (혼자·둘이 따로)
    const hintKey = `ef-hint-${mode}`;
    let seen = false;
    try { seen = !!localStorage.getItem(hintKey); localStorage.setItem(hintKey, '1'); } catch { /* 저장 못 하면 매번 보여 준다 */ }
    if (!seen) this.hud.banner(mode === 'solo'
      ? `1인 플레이 — ${this.touch ? '⇄ 버튼' : 'Tab'}으로 캐릭터 전환 · AI 동료가 함께 싸운다`
      : `P1 ${w.players[0].displayName} · P2 ${w.players[1].displayName} — 함께 돌파하라!`, 4);
    if (well.mode) setTimeout(() => { if (this.state === 'play') this.hud.banner(`${WELL_ICON[well.mode as WellMode]} ${WELL_NAME[well.mode as WellMode]} · 위협 ${well.threat}단계 — 공명 조각 ×${wellReward().toFixed(1)}`, 4); }, 4200);
    else if (w.hard) setTimeout(() => { if (this.state === 'play') this.hud.banner('😈 어려움 모드 — 적이 더 단단하고 아프다 · 공명 조각 ×' + CONFIG.hard.starMul, 4); }, 4200);
  }

  /** seed를 주면 그 시드로 (개발 패널의 맵 다시 생성) */
  buildFloor(seed?: number) {
    this.world.teamDirty = true;
    const w = this.world;
    w.merge.reset(w); // 🤝 합체는 층이 바뀌면 풀린다
    this.clearFloor();
    this.seed = seed ?? (this.seed * 1103515245 + 12345) >>> 0;
    w.dungeon = new Dungeon(this.scene, this.seed, this.kinds, w.floor);
    this.hookBuildings();
    // 📜 비밀 방·반응 문 뒤의 주민 일기: 이 지역 쪽지 중 하나 (번호로 정해 양쪽이 같다)
    w.dungeon.gimmicks.onNote = (id) => {
      const rg = regionOf(w.floor).id, pool = NOTES.filter((n) => n.region === rg || n.region === 'any');
      if (pool.length) this.showNote(pool[id % pool.length].id);
    };
    // 🪨 지름길 돌 (방장 기록으로 정한다. 깊은 우물 판에는 없다)
    if (this.role !== 'guest') {
      const rid = regionOf(w.floor).id, gm = w.dungeon.gimmicks;
      if (!well.mode) gm.setStones(worldSave.has('scFound', rid), worldSave.has('scOn', rid), w);
      gm.onStone = (kind, to) => {
        if (kind === 'lit') {
          worldSave.add('scOn', rid);
          gm.setStones(true, true, w);
          w.particles.pillar(to.x, w.grid.levelAt(to.x, to.z), to.z, 1, 5, 0x80f0ff, 0.9);
          return;
        }
        // 시작 지점 → 보스방 앞: 건너뛴 방만큼 경험치 (보스 전 레벨 제한은 그대로)
        const pre = w.dungeon.rooms[to.room];
        const skipped = w.dungeon.rooms.filter((r) => r.main && r.order > 0 && r.order < pre.order).length;
        w.gainXp(CONFIG.props.shortcut.xpPerRoom * skipped);
        for (const r of w.dungeon.rooms) if (r.main && r.order < pre.order) r.explored = true;
        w.players.forEach((p, i) => {
          w.particles.pillar(p.x, p.y, p.z, 0.8, 3, 0x80f0ff, 0.6);
          p.setPosition(to.x + (i ? 1 : -1), to.z + 1, w);
          w.particles.pillar(p.x, p.y, p.z, 0.8, 3, 0x80f0ff, 0.6);
        });
        this.rig.snap(w.players);
        sfx('portal', 0.9);
      };
    }
    w.stats.floorT0 = w.stats.time;
    w.grid = w.dungeon.grid;
    this.debug?.refreshMap();
    const starts = w.dungeon.startPositions();
    w.players.forEach((p, i) => p.setPosition(starts[i].x, starts[i].z, w));
    this.rig.snap(w.players);
    // 🤝 이 지역에 먼저 와서 싸우고 있는 동료들
    if (this.role !== 'guest') { w.allies.spawn(regionOf(w.floor).id, w.players.map((p) => p.kind), w.team.level); w.war.start(regionOf(w.floor).id); }
    if (this.role === 'host') {
      // 친구 폰은 같은 시드로 같은 던전을 만든다
      const g = w.grid;
      this.gridSent = { tiles: g.tiles.slice(), open: g.open.slice(), fr: g.frozen.slice(), br: g.bridge.slice() };
      this.snapT = 0;
      this.net?.send({ t: 'floor', seed: this.seed, rs: getRunSeed(), floor: w.floor, kinds: this.kinds, staffs: this.staffs, skins: [cosmetics.skinFor(this.kinds[0]), this.remoteSkin], fresh: w.floor === 1 });
      this.net?.send({ t: 'name', n: settings.name });
      // 🌿 이미 바뀐 기믹 상태 (지름길 돌 등) — 친구는 던전을 만든 뒤 그대로 맞춘다
      w.dungeon.gimmicks.events.length = 0;
      const gmd = w.dungeon.gimmicks.diff();
      if (gmd.length) this.net?.send({ t: 'gm', l: gmd });
    this.net?.send({ t: 'dly', ...wellSave.data.daily });
      this.net?.send({ t: 'dly', ...wellSave.data.daily });
    }
  }

  /** 층의 모든 것을 치운다 */
  private clearFloor() {
    const w = this.world;
    w.curse = 1;
    w.dungeon?.dispose();
    w.projectiles.clear();
    w.zones.clear();
    this.ultFx.clear(); w.mech?.reset();
    w.iceWalls.clear();
    w.healed.clear();
    w.allies.clear();
    if (this.role === 'guest') w.war.resetGuest(); else w.war.clear();
    w.resonance.clear();
    w.artifacts.clear();
    w.sixReady = false;
    w.telegraphs.clear();
    w.particles.clear();
    w.pickups.clear();
    w.clearTimers();
    w.fusion.pending = null;
    w.clearCorpses();
    w.enemies.forEach((e) => { e.status.clearVisual(e); w.dropEnemy(e); });
    w.enemies = [];
    this.hud.setBosses([]);
    this.hud.clearFloats();
    this.hud.clearLabels();
    this.view.reset(w);
  }

  /** 이번 판에 이미 나온 장면 (같은 판에서 두 번 나오지 않게) */
  private storyOnce = new Set<string>();
  private storyCtx(): StoryCtx {
    const w = this.world, pair = w.players.map((p) => p.kind);
    return { pair, rel: relations.level(pair[0], pair[1]), floor: w.floor, region: regionOf(w.floor).id, clues: this.rescued.filter((id) => JOURNAL[id as RegionId]).length, rescued: this.rescued.slice() as RegionId[] };
  }
  /** 지역에 들어설 때: 프롤로그(첫 지역)·본줄기(2~6번째) + 지역 도착 */
  private storyRegionStart() {
    const id = regionOf(this.world.floor).id;
    if (this.world.floor === 1) this.storyOnce.clear();
    this.playStory(id === 'school' ? ['schoolEnter'] : id === 'gate' ? ['gateEnter'] : this.world.floor === 1 ? ['prologue', 'regionEnter'] : ['progress', 'regionEnter']);
  }
  private storyBossIntro() {
    const id = regionOf(this.world.floor).id;
    this.playStory([id === 'school' ? 'principalIntro' : id === 'gate' ? 'demonIntro' : 'regionBossIntro']);
  }
  /** 🏠 건물: 조사 보상(방장) · 창문 · 친구 화면에 알리기 */
  private hookBuildings() {
    const w = this.world, B = w.dungeon.buildings;
    B.onOpen = (b, i) => {
      const d = B.list[b]?.b.boxes[i];
      if (!d) return;
      if (d.loot === 'potion') { w.pickups.heart(d.x, 0.6, d.z); w.ui.floatText('회복약!', d.x, 1.8, d.z, 'heal'); }
      else if (d.loot === 'coins') { const C = CONFIG.buildings.coins; w.addCoins(C[0] + Math.floor(Math.random() * (C[1] - C[0] + 1)), d.x, 1.2, d.z); }
      else this.showNote(d.loot.slice(5));
      if (this.role === 'host') this.net?.send({ t: 'bx', b, i });
    };
    B.onWindow = (b, k) => { if (this.role === 'host') this.net?.send({ t: 'bw', b, k }); };
  }
  /** 쪽지·일기·이야기 조각: 읽어 주고 관찰 일지에 남긴다 */
  private showNote(id: string) {
    const n = noteById(id);
    if (!n) return;
    const fresh = !worldSave.has('notes', id);
    worldSave.add('notes', id);
    this.hud.banner(`📜 ${n.title}${fresh ? ' (새로 찾음)' : ''}\n${n.text}`, 6);
    sfx('pick', 0.8);
  }

  /** ✨ 삼중 공명 연출 (방장·친구 공통) */
  private showResonance(id: string) {
    const def = tripleById(id);
    if (!def) return;
    this.hud.resonance(def.name, def.els.map((k) => RES_EL_NAME[k]).join(' + '));
    this.hud.edgeGlow(def.els.map((k) => RES_EL_COLOR[k]));
    if (this.role === 'guest') sfx('triple');
    if (!worldSave.has('res', id)) { worldSave.add('res', id); this.hud.banner(`✨ 새 공명 발견 — ${def.name}`, 2.5); }
    this.world.onBark('triple');
  }
  private storyBossClear() {
    const id = regionOf(this.world.floor).id;
    // 지역이 끝나면 동료는 다음 지역으로 먼저 떠난다
    if (this.role !== 'guest') { this.world.allies.leave(); this.world.war.stabilize(); }
    this.playStory(id === 'school' ? ['principalDefeat'] : id === 'gate' ? ['demonDefeat', 'ending', 'postCredits'] : this.world.floor === 6 ? ['regionBossClear', 'afterSixth'] : ['regionBossClear']);
  }
  /** 교장·녹타르 싸움 중 체력에 따라 나오는 장면과 핵이 깨질 때의 목소리 */
  private storyBossPhases() {
    const w = this.world, id = regionOf(w.floor).id;
    if ((id !== 'school' && id !== 'gate') || this.cutscene || this.role === 'guest') return;
    const b = w.dungeon?.bosses.find((q) => !q.dead);
    if (!b) return;
    const k = b.hp / b.maxHp;
    if (id === 'school') { if (k < CONFIG.story.phaseAt.principal2) this.playStory(['principalPhase2']); return; }
    const P = CONFIG.story.phaseAt;
    if (k < P.demonFinal) {
      // 🌈 남은 새싹반 넷이 문 안으로 달려와 합류 → 다음 합체 궁극기가 여섯 공명
      if (!this.storyOnce.has('six')) {
        this.storyOnce.add('six');
        w.allies.runIn(w.players.map((p) => p.kind), w.team.level, b.x, b.z);
        w.sixReady = true;
        w.coopGauge = CONFIG.fusion.gaugeMax;
        for (const p of w.players) { p.tree.add('ult'); p.ult = CONFIG.ult.max; }
        setTimeout(() => { if (this.state === 'play') this.hud.banner('🌈 둘이 동시에 궁극기 — 여섯 공명!', 5); }, 600);
      }
      this.playStory(['demonFinal']);
    }
    else if (k < P.demon3) this.playStory(['demonPhase3']);
    else if (k < P.demon2) this.playStory(['demonPhase2']);
    // 핵이 깨질 때: 이번 판에 구한 주민의 목소리가 하나씩
    const voices = this.rescued.filter((r) => CORE_VOICES[r as RegionId]);
    voices.forEach((r, i) => {
      const at = P.voiceFrom - (i / Math.max(1, voices.length)) * (P.voiceFrom - P.voiceTo);
      if (k < at && !this.storyOnce.has('voice:' + r)) {
        this.storyOnce.add('voice:' + r);
        this.hud.banner(CORE_VOICES[r as RegionId]!, 3.5);
        w.particles.burst(b.x, b.y + 3, b.z, 0xffffff, 30, 5, 0.2, 0.8, -1);
        sfx('shatter', 0.8);
      }
    });
  }

  /** 이야기 장면: 게임을 멈추고 대화창을 띄운다 (전에 본 장면이면 건너뛰기가 바로 보인다) */
  private playStory(triggers: StoryTrigger[]) {
    const w = this.world;
    if (this.role === 'guest' || w.players.length < 2 || this.cutscene || well.mode) return;
    const play = this.story.scene(triggers, this.storyCtx(), this.storyOnce);
    if (!play) return;
    this.showCutscene(play, true);
    if (this.role === 'host') { this.net?.send({ t: 'cs', play }); this.csSent = 0; }
  }

  private showCutscene(play: ScenePlay, control: boolean) {
    this.closeCutscene();
    // 지역 이름이 막 떴는데 장면이 덮으면, 장면이 끝난 뒤 다시 띄운다
    if (performance.now() - this.regionShownAt < 1500) this.regionAfterStory = true;
    const cs = new Cutscene(this.container, play, control, this.touch);
    this.cutscene = cs;
    this.container.classList.add('story-on');
    const off = () => {
      if (!this.cutscene || this.cutscene === cs) this.container.classList.remove('story-on');
      if (this.regionAfterStory && (!this.cutscene || this.cutscene === cs)) { this.cutscene = null; this.showRegion(); }
    };
    if (!control) { cs.onEnd = off; return; }
    this.state = 'story';
    cs.onEnd = () => {
      if (this.cutscene === cs) this.cutscene = null;
      off();
      if (this.state === 'story') this.state = 'play';
      if (this.role === 'host') this.net?.send({ t: 'cse' });
    };
  }

  /**
   * 🎬 개발용: 모든 장면을 순서대로 튼다 (auto면 한 줄씩 자동으로 넘김).
   * 먼저 15쌍 모두로 대사를 점검해 이상한 줄을 콘솔에 적는다. 본 장면 기록은 남기지 않는다.
   */
  playAllScenes(auto = true, step = 0.35) {
    const ids = CHARACTERS.map((c) => c.id), pairs: [Kind, Kind][] = [];
    for (let i = 0; i < ids.length; i++) for (let j = 0; j < ids.length; j++) if (i !== j) pairs.push([ids[i], ids[j]]);
    const issues = auditScenes(pairs);
    console.info(`[장면 점검] 문제 ${issues.length}개`, issues);
    const pair = (this.kinds.length === 2 ? this.kinds : ['fire', 'ice']) as [Kind, Kind];
    const plays = allScenePlays(pair);
    let k = 0;
    const next = () => {
      if (k >= plays.length) { this.hud.banner(`🎬 장면 ${plays.length}개 끝 · 대사 문제 ${issues.length}개`, 4); return; }
      const pl = plays[k++];
      console.info(`[장면 ${k}/${plays.length}] ${pl.id} — ${pl.lines.length}줄`);
      this.showCutscene(pl, false);
      const cs = this.cutscene!;
      cs.onEnd = () => { this.container.classList.remove('story-on'); setTimeout(next, 200); };
      if (auto) { const tick = setInterval(() => { if (cs.done) { clearInterval(tick); return; } cs.next(); }, step * 1000); }
    };
    next();
    return { scenes: plays.length, issues };
  }

  /** 대화창을 조용히 닫는다 (처음으로·새 판) */
  private closeCutscene() {
    const cs = this.cutscene;
    if (!cs) return;
    this.cutscene = null;
    cs.onEnd = () => {};
    cs.skip();
    this.container.classList.remove('story-on');
    // 친구 폰: 방장이 장면을 닫으면 미뤄 둔 지역 이름을 띄운다
    if (this.regionAfterStory && this.world.dungeon && this.state !== 'title') this.showRegion();
  }

  /** 대화 장면 중: 탭/Space로 넘기고, 온라인이면 친구 화면도 같은 줄로 */
  private updateStory(dt: number, confirm: boolean) {
    const cs = this.cutscene;
    if (!cs) { this.state = 'play'; return; }
    if (confirm) cs.next();
    cs.update(dt);
    if (this.role === 'host' && cs.index !== this.csSent && !cs.done) { this.csSent = cs.index; this.net?.send({ t: 'csi', i: cs.index }); }
  }

  /** 함께한 일로 관계 점수. 단계가 오르면 알린다 (방장/혼자 기기에 저장) */
  private bond(n: number) {
    const [a, b] = this.world.players;
    if (this.role === 'guest' || !a || !b) return;
    const lv = relations.add(a.kind, b.kind, n);
    if (lv) {
      achievements.check();
      sfx('charge', 0.5);
      this.hud.banner(`💞 ${a.displayName} & ${b.displayName} — 관계 ${lv}단계 (${['', '믿음', '호흡', '단짝'][lv]})`, 3);
    }
  }

  /** 지역 보스를 치유하면 그 지역 주민을 구한 것으로 (판을 넘어 남는다) */
  private markRescued(floor: number) {
    // 💞 짝 숙련도: 지역을 함께 깰 때마다 +1 (3·10·25에서 합체 궁극기 모양·꾸미기)
    const [a, b] = this.world.players;
    if (a && b) {
      const t = pairMastery.add(a.kind, b.kind);
      if (t) { sfx('evolve'); for (const p of this.world.players) { this.world.particles.ring(p.x, p.y + 0.1, p.z, 0xffa0ff, 2.6, 30); p.feel('happy', CONFIG.face.happy); } }
    }
    const r = regionOf(floor);
    if (!r.resident) return;
    if (!this.rescued.includes(r.id)) this.rescued.push(r.id);
    worldSave.add('rescued', r.id);
    worldSave.add('clues', r.id);
    achievements.check();
  }

  /** 해금 안내는 기기마다 다르므로 친구 화면으로 넘기지 않는 배너(show)로 띄운다 */
  private unlockAfterBoss(floor: number, show: (text: string, dur?: number) => void) {
    const got = unlocks.onBossCleared(floor);
    if (!got.length) return;
    sfx('pick');
    setTimeout(() => show(`새 동료 합류! ${got.map((c) => `${c.icon} ${c.name}(${c.title})`).join(', ')} — 다음 판부터 고를 수 있다`, 5), 5200);
  }

  /** 포탈을 밟으면: 먼저 야영(모닥불)에서 쉬고, 출발하면 다음 층 */
  nextFloor() {
    const w = this.world;
    const [a, b] = w.players;
    if (!a || !b || this.camp) { this.goNextFloor(); return; }
    const kinds = w.players.map((p) => p.kind);
    const lv = relations.level(a.kind, b.kind);
    this.openCamp(kinds, lv, w.floor + 1, true);
    if (this.role === 'host') this.net?.send({ t: 'camp', kinds, lv, floor: w.floor + 1, undo: w.undoLeft });
  }

  private openCamp(kinds: Kind[], lv: number, floor: number, control: boolean) {
    this.closeCamp();
    const map = regionMapHtml(runRegions(), floor, this.rescued, worldSave.data.rescued);
    const c = new Camp(this.container, kinds, lv, floor, control, this.touch, map);
    this.camp = c;
    if (this.role === 'host') c.onMap = () => this.net?.send({ t: 'campMap' });
    this.hud.root.style.visibility = 'hidden';
    this.touchPads.forEach((t) => t.show(false));
    this.cursor.visible = false;
    this.campUndo(c, control);
    this.campSwap(c, kinds, floor, control);
    this.campRoute(c, floor, control);
    this.campStars(c);
    if (!control) return;
    this.state = 'camp';
    c.onLeave = () => {
      this.endCamp(c);
      if (this.role === 'host') this.net?.send({ t: 'campEnd' });
      this.state = 'play';
      if (this.campResume) { this.campResume = false; this.showRegion(); this.storyRegionStart(); return; }
      this.goNextFloor();
    };
  }

  /** 🛤️ Lv10 갈래를 고르면 길 기록 + 처음 완전 각성한 길의 꾸미기 (내 화면에서 조작하는 캐릭터만) */
  private pathNoted = new Set<number>();
  private notePaths(count = true) {
    const w = this.world;
    const mine = this.role === 'host' ? [0] : this.role === 'guest' ? [1] : this.mode === 'solo' ? [this.active] : [0, 1];
    for (const i of mine) {
      const p = w.players[i];
      if (!p || this.pathNoted.has(i) || !hasPath(p.kind)) continue;
      const side = p.tree.has('L10a' as TreeFlag) ? 'a' : p.tree.has('L10b' as TreeFlag) ? 'b' : null;
      if (!side) continue;
      this.pathNoted.add(i);
      if (!count) continue;
      const sk = pathLog.note(p.kind, side, isFull(p, side));
      if (sk) {
        this.hud.banner(`✨ ${p.displayName} ${pathName(p, side)} 완주! 새 꾸미기 ${sk.icon} ${sk.name} (마을 꾸미기 가게)`, 4.5);
        sfx('learn');
      }
    }
  }

  /** ↩️ 야영 되돌리기 단추: 직접 조작하는 사람마다 (온라인은 내 캐릭터만, 친구 화면은 방장에게 부탁) */
  private campUndoN = 0;
  private campUndo(c: Camp, control: boolean) {
    const w = this.world;
    const left = control ? w.undoLeft : this.campUndoN;
    if (left <= 0) return;
    const mine = this.role === 'host' ? [0] : this.role === 'guest' ? [1] : this.mode === 'solo' ? [this.active] : [0, 1];
    // 단추는 앞에 끼워 넣으므로 뒤 사람부터
    for (const i of mine.reverse()) {
      const p = w.players[i];
      const lv = p && lastPathLv(p);
      if (!p || !lv) continue;
      c.addUndo(`↩️ ${p.displayName} Lv${lv} 갈래 바꾸기 <small>(남은 ${left})</small>`, () => {
        if (this.role === 'guest') { this.net?.send({ t: 'cu' }); return null; }
        return this.undoPick(i);
      });
    }
  }
  /** 🔄 야영에서 캐릭터 바꾸기 단추 (직접 조작하는 캐릭터만. 친구 폰은 방장에게 부탁) */
  private campSwap(c: Camp, kinds: Kind[], floor: number, control: boolean) {
    // 혼자 할 때는 두 캐릭터 모두 바꿀 수 있다 (동료 AI도 내가 고른다)
    const mine = this.role === 'host' ? [0] : this.role === 'guest' ? [1] : [0, 1];
    for (const i of mine.slice().reverse()) {
      const cur = kinds[i];
      if (!cur) continue;
      const opts = CHARACTERS.filter((d) => unlocks.has(d.id) && !kinds.includes(d.id)).map((d) => ({ id: d.id, icon: d.icon, name: d.name }));
      if (!opts.length) continue;
      c.addSwap(`🔄 ${charDef(cur).name} 대신 다른 캐릭터로`, opts, (k) => {
        if (this.role === 'guest') { this.net?.send({ t: 'swap', k }); return; }
        if (!control) return;
        const msg = this.swapPlayer(i, k);
        if (!msg) return;
        this.reopenCamp(floor);
        this.camp?.note(msg);
      });
    }
  }
  /** 🌠 야영 미니게임: 별똥별 잡기 (각자 화면) → 성공하면 다음 지역 동안 피해 +6% (둘 다) */
  private stars: StarCatch | null = null;
  private campStarDone = -1;
  private campStars(c: Camp) {
    if (this.campStarDone === this.world.floor) return;
    const b = c.addButton('🌠', () => {
      if (this.stars || this.campStarDone === this.world.floor) return;
      b.remove();
      this.stars = new StarCatch(this.container, (_n, ok) => {
        this.stars = null;
        this.campStarDone = this.world.floor;
        if (!ok) return;
        if (this.role === 'guest') this.net?.send({ t: 'mg' });
        else this.world.starBuff = true;
        this.camp?.note('🌠 ⭐');
      });
    });
  }
  /** 🗺️ 진엔딩 후: 다음 지역을 두 곳 중에서 고른다 (방장·혼자) */
  private campRoute(c: Camp, floor: number, control: boolean) {
    if (!control || this.role === 'guest' || !trueEnd.seen() || well.mode) return;
    const cur = regionOf(floor);
    if (!(MIDDLE_REGIONS as readonly string[]).includes(cur.id)) return;
    const alt = altRegions()[0];
    const ar = alt && regionById(alt);
    if (!ar) return;
    const ic = (r: { resident?: { icon: string } }) => r.resident?.icon ?? '🗺️';
    c.addSwap<RegionId>(`🗺️ 다음 지역: ${cur.name}`, [{ id: ar.id, icon: ic(ar), name: ar.name }], (id) => {
      setRegionAt(floor, id);
      this.net?.send({ t: 'ro', o: runRegions() });
      this.saveNow();
      this.reopenCamp(floor);
      this.camp?.note(`🗺️ 다음 지역 → ${ar.name}`);
    });
  }
  /** 캐릭터를 바꾼 뒤 야영 화면을 새 짝으로 다시 연다 (온라인이면 친구 화면도) */
  private reopenCamp(floor: number) {
    const w = this.world, kinds = w.players.map((p) => p.kind);
    const lv = relations.level(kinds[0], kinds[1]);
    this.openCamp(kinds, lv, floor, true);
    if (this.role === 'host') this.net?.send({ t: 'camp', kinds, lv, floor, undo: w.undoLeft });
  }
  /**
   * 🔄 i번 캐릭터를 k로 바꾼다 (방장·혼자). 팀 레벨·숙련 강화·아티팩트·체력 비율·궁극기 게이지는 그대로,
   * 스킬트리는 고른 A/B 갈래를 같은 자리 그대로 옮긴다. 전 캐릭터 전용 강화는 빠진다.
   */
  private swapPlayer(i: number, k: Kind): string | null {
    const w = this.world, old = w.players[i];
    if (!old || w.players.some((p) => p.kind === k)) return null;
    const B = meta.bonus();
    const np = this.makePlayer(k, i, defaultStaff(k));
    np.maxHp = Math.round(np.maxHp * B.hp * well.m.maxHp);
    np.mods.damage *= B.damage;
    for (const f of old.tree) np.tree.add(f);
    np.arts = old.arts;
    w.players[i] = np;
    this.scene.remove(old.group); this.scene.remove(old.aimMarker); if (old.streamFx) this.scene.remove(old.streamFx);
    this.scene.add(np.group, np.aimMarker);
    np.setPosition(old.x, old.z, w);
    this.kinds[i] = k;
    this.staffs[i] = np.staffId;
    setPathRoster(w.players);
    refreshLoadout(np);
    for (let l = 2; l <= w.team.level; l++) this.grow(np, l);
    // 고른 강화 기록: 갈래·숙련은 새 캐릭터 이름으로 옮겨 다시 적용, 전 캐릭터 전용 카드는 버린다
    this.upLog = this.upLog.flatMap(([j, id, r]): [number, string, Rarity][] => {
      if (j !== i) return [[j, id, r]];
      const nid = id.replace(/^(path|mast|tree):[a-z]+:/, `$1:${k}:`);
      const u = findCard(nid);
      if (!u || (u.for !== k && u.for !== 'both')) return [];
      applyUpgrade({ ...u, rarity: r }, np, w);
      return [[j, nid, r]];
    });
    refreshLoadout(np);
    blessById(w.bless)?.p?.(np);
    w.swapBonus = true; // 🔁 바꾼 직후 첫 방: 반응 피해 +30%
    np.hp = Math.max(1, Math.round(np.maxHp * Math.min(1, old.hp / Math.max(1, old.maxHp))));
    np.ult = old.ult;
    w.teamDirty = true;
    this.hud.buildPanels(w.players);
    sfx('allyJoin');
    if (this.role === 'host') { w.teamDirty = false; this.net?.send({ t: 'lv', l: w.team.level, x: w.team.xp, tr: w.players.map((q) => [...q.tree]) }); }
    return `🔄 ${old.displayName} → ${np.displayName}! 레벨·숙련 강화·아티팩트는 그대로, 스킬트리 갈래는 같은 자리로 옮겼어요`;
  }

  /** 마지막에 고른 갈래를 반대쪽으로 (방장·혼자) */
  private undoPick(i: number): string | null {
    const w = this.world, p = w.players[i];
    const lv = p && lastPathLv(p);
    if (!p || !lv || w.undoLeft <= 0) return null;
    const was = pickOf(p, lv)!;
    p.tree.delete(flagOf(lv, was));
    p.tree.add(flagOf(lv, was === 'a' ? 'b' : 'a'));
    refreshLoadout(p);
    w.undoLeft--;
    w.teamDirty = true;
    const msg = `↩️ ${p.displayName} Lv${lv}: ${pathName(p, was === 'a' ? 'b' : 'a')} 쪽으로 바꿨다`;
    if (this.role === 'host') { w.teamDirty = false; this.net?.send({ t: 'lv', l: w.team.level, x: w.team.xp, tr: w.players.map((q) => [...q.tree]) }); this.net?.send({ t: 'cud', msg }); }
    return msg;
  }

  /** 야영 화면을 걷어 낸다 */
  private endCamp(c: Camp) {
    if (this.camp === c) this.camp = null;
    this.hud.root.style.visibility = '';
    if (this.state !== 'title') this.touchPads.forEach((t) => t.show(true));
    setTimeout(() => c.dispose(), 400);
  }

  private closeCamp() {
    this.stars?.close(); this.stars = null;
    const c = this.camp;
    if (!c) return;
    c.onLeave = () => {};
    c.done = true;
    this.endCamp(c);
    c.dispose();
  }

  private goNextFloor() {
    const w = this.world;
    w.floor++;
    w.stats.floor = w.floor;
    for (const p of w.players) { if (p.downed) p.revive(w, 0.5); else p.heal(p.maxHp * 0.5, w); }
    // 🌠 별똥별 힘: 지난 지역 것은 빼고, 이번 야영에서 잡았으면 이번 지역 동안
    const SB = CONFIG.camp.stars.buff;
    if (w.starOn) { for (const p of w.players) p.mods.damage /= SB; w.starOn = false; }
    if (w.starBuff) { for (const p of w.players) p.mods.damage *= SB; w.starOn = true; w.starBuff = false; }
    this.buildFloor();
    this.saveNow();
    sfx('portal');
    this.showRegion();
    this.bond(CONFIG.story.relPoints.floor);
    this.storyRegionStart();
  }

  private readCommands(): { cmds: PlayerCommand[]; raw: PlayerCommand[] } {
    const raw = this.sources.map((s) => s.read());
    if (raw.some((c) => c.map)) this.mapReq = true;
    if (this.mode === 'solo') {
      const cmds: PlayerCommand[] = [];
      cmds[this.active] = raw[0];
      cmds[1 - this.active] = raw[1];
      return { cmds, raw };
    }
    return { cmds: this.map.map((m) => raw[m]), raw };
  }

  /** 마우스 화면 좌표 → 바닥 월드 좌표 */
  private updateMouseWorld() {
    const m = this.mouse;
    if (!m.active || this.touch) { m.world = null; this.cursor.visible = false; return; }
    const ndc = new THREE.Vector2((m.x / window.innerWidth) * 2 - 1, -(m.y / window.innerHeight) * 2 + 1);
    this.ray.setFromCamera(ndc, this.rig.camera);
    const hit = new THREE.Vector3();
    if (this.ray.ray.intersectPlane(this.ground, hit)) {
      m.world = { x: hit.x, z: hit.z };
      const ctl = this.world.players[this.role ? this.me : this.mode === 'solo' ? this.active : this.map.indexOf(0)];
      this.cursor.visible = this.state === 'play' && !!ctl?.alive();
      this.cursor.position.set(hit.x, 0.06, hit.z);
      (this.cursor.material as THREE.MeshBasicMaterial).color.setHex(ctl?.def.ui.cursor ?? 0xffa050).multiplyScalar(1.6);
    }
  }

  private loop = (now: number) => {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.rawDt = Math.min(1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.hud.keyModes = this.touch ? ['touch', 'touch'] : this.mode === 'solo' ? ['mouse', 'mouse'] : ['mouse', this.pad.connected() ? 'pad' : 'keys'];
    this.updateMouseWorld();
    this.updateNetInfo(dt);
    // 일시정지: ESC · 패드 Start · ⏸ 버튼. 혼자/같은 화면에서는 게임이 멈춘다
    const pe = this.padEdges();
    const inGame = this.state === 'play' || this.state === 'upgrade';
    this.container.classList.toggle('ingame', inGame && !this.pauseMenu.open);
    if (this.pauseMenu.open) {
      if (!inGame) this.closePause();
      else this.pauseMenu.input({
        up: this.kb.wasPressed('ArrowUp', 'KeyW') || pe.up, down: this.kb.wasPressed('ArrowDown', 'KeyS') || pe.down,
        left: this.kb.wasPressed('ArrowLeft', 'KeyA') || pe.left, right: this.kb.wasPressed('ArrowRight', 'KeyD') || pe.right,
        ok: this.kb.wasPressed('Enter', 'Space', 'NumpadEnter') || pe.ok, back: this.kb.wasPressed('Escape') || pe.back || pe.start || this.pauseReq,
      });
      this.pauseReq = false;
    } else if (this.state === 'play' && (this.kb.wasPressed('Escape') || pe.start || this.pauseReq)) {
      this.pauseReq = false;
      this.openPause();
    }
    this.pauseReq = false;
    const frozen = this.pauseMenu.open && !this.role;
    if (frozen) {
      // 멈춤: 로직은 멈추고 화면은 계속 그린다
    } else if (this.film) {
      // 🎬 오프닝·엔딩 중: 패드 A로 건너뛰기만 (키보드는 playFilm이 직접 받는다)
      if (this.pad.read().confirm) this.film.skip();
    } else if (this.state === 'title' && this.codexUi) {
      // 도감이 열려 있으면 닫기만
      if (this.kb.wasPressed('Escape', 'Enter', 'Space') || this.pad.read().confirm) this.codexUi.close();
    } else if (this.state === 'town') {
      const { raw } = this.readCommands();
      if (this.codexUi) { if (this.kb.wasPressed('Escape')) this.codexUi.close(); }
      else if (this.town) {
        const c = raw[0], c2 = raw[1];
        if (c2 && Math.hypot(c.moveX, c.moveY) < 0.1) { c.moveX = c2.moveX; c.moveY = c2.moveY; }
        c.confirm = raw.some((r) => r.confirm); c.interact = raw.some((r) => r.interact);
        this.town.update(dt, c);
      }
    } else if (this.state === 'title') {
      if (this.confirmEl) { /* 확인 창이 열려 있으면 그 창이 키를 받는다 */ }
      else if (this.kb.wasPressed('KeyC') && loadRun()) this.continueRun();
      else if (this.kb.wasPressed('KeyK')) this.titlePick('solo');
      else if (this.kb.wasPressed('Enter', 'NumpadEnter') || this.pad.read().confirm) this.titlePick('duo');
    } else if (this.state === 'lobby') {
      // 대기실: 버튼으로만 조작
    } else if (this.role) {
      this.onlineFrame(dt);
    } else {
      const { cmds, raw } = this.readCommands();
      if (this.state === 'select') {
        const cs = this.charSel;
        if (cs) {
          const list = this.mode === 'solo' ? [raw[0]] : raw;
          list.forEach((c, k) => {
            const i = this.mode === 'solo' ? (cs.done[0] ? 1 : 0) : k;
            if (c.menuLeft) cs.move(i, -1);
            if (c.menuRight) cs.move(i, 1);
            if (c.confirm) cs.confirm(i);
          });
        }
      } else if (this.state === 'result') {
        if (raw.some((c) => c.confirm)) this.newRun();
      } else if (this.state === 'upgrade') {
        this.updateUpgrade(this.mode === 'solo' ? [raw[0]] : cmds);
      } else if (this.state === 'story') {
        this.updateStory(dt, raw.some((c) => c.confirm));
      } else if (this.state === 'camp') {
        if (raw.some((c) => c.confirm)) this.camp?.leave();
      } else {
        this.handleSwap(raw);
        this.update(dt, cmds);
      }
    }
    if (this.kb.wasPressed('KeyN')) { audio.toggleMute(); this.muteLabel(); }
    // 전체 지도: 게임은 멈추지 않는다
    if (this.kb.wasPressed('KeyM')) this.mapReq = true;
    if (this.mapReq && this.state === 'play') this.fullMap.toggle();
    else if (this.state !== 'play' && this.fullMap.open) this.fullMap.toggle(false);
    this.mapReq = false;
    audio.music(this.musicFor(), this.musicFlavor());
    this.updateTension();
    if (this.dev && this.role !== 'guest' && this.state !== 'title' && this.state !== 'lobby' && this.state !== 'select') this.devKeys();
    // 🍃 축복 고르기: 첫 장면(이야기)이 끝난 뒤
    if (this.blessPending && this.state === 'play' && !this.cutscene && !this.pauseMenu.open) { this.blessPending = false; this.offerBless(); }
    if (this.blessEl && this.state !== 'play') { this.blessEl.remove(); this.blessEl = null; if (!this.world.bless && this.role !== 'guest') this.blessPending = true; }
    // 📍 핑 (온라인일 때): 버튼 · 숫자 3~6
    this.pingCd = Math.max(0, this.pingCd - dt);
    this.pingWheel.show(!!this.role && this.state === 'play' && mechOn());
    if (this.role && this.state === 'play') for (let k = 0; k < 4; k++) if (this.kb.wasPressed(`Digit${k + 3}`)) this.sendPing(k);
    this.kb.endFrame();
    this.mouse.endFrame();
    if (!frozen) this.updateTutorial(dt);
    else this.tutorial.update(0, null, 'mouse', false);
    this.render(dt);
  };

  /** 긴박감: 적이 많을수록·보스가 분노할수록 음악이 빨라지고 겹친다. 누가 위험하면 심장 박동 */
  private updateTension() {
    const w = this.world, A = CONFIG.audio;
    if ((this.state !== 'play' && this.state !== 'upgrade') || !w.dungeon) { audio.tension(0, false); this.hud.danger(0); return; }
    const alive = w.enemies.filter((e) => !e.dead);
    let t = alive.length / A.tensionEnemies;
    const bosses = alive.filter((e) => e.boss);
    if (bosses.length) t = Math.max(t, bosses.some((b) => (b as { enraged?: boolean }).enraged) ? 1 : 0.6);
    const danger = this.state === 'play' && w.players.some((p) => p.downed || (!p.dead && p.hp / p.maxHp < A.dangerHp));
    audio.tension(t, danger);
    // 화면 가장자리: HP가 낮을수록 진하게 (쓰러진 동료가 있으면 최대)
    let lvl = 0;
    if (danger) for (const p of w.players) lvl = Math.max(lvl, p.downed ? 1 : p.dead ? 0 : 1 - p.hp / p.maxHp / A.dangerHp);
    this.hud.danger(Math.min(1, lvl));
  }

  /** 음악 색깔: 보스전이면 보스 종류(고대·왕), 아니면 지금 있는 방의 테마 */
  private musicFlavor(): string {
    const w = this.world;
    if (!w.dungeon || this.state === 'title' || this.state === 'lobby' || this.state === 'select') return 'forest';
    const boss = w.enemies.find((e) => e.boss && !e.dead) as { kind?: string } | undefined;
    if (boss) return boss.kind === 'king' ? 'king' : w.floor >= CONFIG.dungeon.ancientFrom ? 'ancient' : (w.dungeon.rooms[this.darkRoom]?.theme ?? 'forest');
    // 악마의 문은 지역 전용 탐험곡
    if (regionOf(w.floor).id === 'gate') return 'gate';
    // 해달 신전도 전용 탐험곡 (음악팩 2)
    if (regionOf(w.floor).id === 'temple') return 'temple';
    // 무너진 원소 학교도 전용 탐험곡
    if (regionOf(w.floor).id === 'school') return 'school';
    return w.dungeon.rooms[this.darkRoom]?.theme ?? w.dungeon.rooms[0]?.theme ?? 'forest';
  }

  private musicFor(): Track {
    const w = this.world;
    if (this.film) return this.film.music;
    if (this.state === 'result') return w.stats.cleared ? 'ending' : 'defeat';
    if (this.state === 'town') return 'town';
    if (this.state === 'title' || this.state === 'lobby' || this.state === 'select' || !w.dungeon) return 'title';
    if (this.state === 'camp' || this.camp) return 'camp';
    // 이야기 장면: 장면이 정한 곡 (프롤로그·슬픈 장면·치유 뒤)
    const sm = this.cutscene?.music;
    if (sm) return sm as Track;
    const region = regionOf(w.floor);
    // ⚔️ 레이드 방: 대장이 있어도 레이드 전용 곡 (긴박한 곡)
    if (w.dungeon.raidOn) return 'raid';
    const bossAlive = this.role === 'guest' ? w.enemies.some((e) => e.boss && !e.dead) : w.dungeon.bosses.some((b) => !b.dead);
    if (bossAlive) return region.music as Track;
    // 보스를 치유한 직후: 씁쓸한 승리 곡 한 번
    if (w.stats.time - this.bossClearAt < CONFIG.audio.victoryHold) return 'victory';
    // ⏳ 시간 제한 싸움 (바리케이드 지키기·기둥 폭발·도전방): 긴박한 방어 곡
    if (w.war.timed() || w.dungeon.challengeOn) return 'defense';
    const fight = this.role === 'guest' ? w.enemies.some((e) => !e.dead) : w.dungeon.rooms.some((r) => r.state === 'active');
    // 네 번째 지역부터는 더 무거운 전투 곡
    if (fight) return w.floor >= CONFIG.audio.battle2From ? 'battle2' : 'battle';
    return 'explore';
  }


  private handleSwap(raw: PlayerCommand[]) {
    const w = this.world;
    if (this.mode === 'duo') {
      if (this.dev && this.kb.wasPressed('Tab')) {
        this.map.reverse();
        this.hud.banner(`[DEV] 키보드+마우스 → ${w.players[this.map.indexOf(0)]?.displayName ?? ''} 조작`, 1.5);
      }
      return;
    }
    const me = w.players[this.active], other = w.players[1 - this.active];
    if (!me || !other || w.merge.on) return; // 🤝 합체 중에는 바꾸지 않는다
    const swapTo = () => {
      this.active = 1 - this.active;
      this.hud.banner(`${w.players[this.active].displayName} 조작`, 1.2);
    };
    if (raw[0].swap && other.alive()) swapTo();
    else if (me.downed && other.alive()) { swapTo(); this.hud.banner(`${josa(me.displayName, '이/가')} 쓰러졌다! 옆에서 ${this.touch ? '조준 스틱' : 'F'}를 꾹 눌러 부활`, 3); }
    if (raw[0].follow) {
      this.partner.mode = this.partner.mode === 'follow' ? 'wait' : 'follow';
      this.hud.banner(this.partner.mode === 'follow' ? '동료: 따라오기' : '동료: 대기', 1.2);
    }
  }

  private devKeys() {
    const w = this.world;
    const ctl = this.mode === 'solo' ? w.players[this.active] : w.players[this.map.indexOf(0)];
    this.hud.setDev(`DEV · ${this.mode === 'solo' ? '1인' : '2인'} · 키보드 = ${ctl?.displayName} · Tab 전환 · F2 적 제거 · F3 다음 방 · F4 게이지`);
    if (this.kb.wasPressed('F2')) w.enemies.forEach((e) => { if (!e.dead && !e.boss) w.killEnemy(e); else if (!e.dead) e.hp = Math.min(e.hp, 40); });
    if (this.kb.wasPressed('F3')) {
      const cur = w.grid.room(Math.round(w.players[0].x), Math.round(w.players[0].z));
      const r = w.dungeon.rooms.find((r) => r.order === (cur >= 0 ? w.dungeon.rooms[cur].order + 1 : 1));
      if (r) w.players.forEach((p, i) => p.setPosition(r.cx + (i ? 1 : -1), r.cz + 2, w));
    }
    if (this.kb.wasPressed('F4')) { w.addCoopGauge(999); w.players.forEach((p) => (p.ult = CONFIG.ult.max)); }
  }

  private update(dt: number, cmds: PlayerCommand[]) {
    const w = this.world;
    w.stats.time += dt;
    this.story.update(dt);
    if (w.hitstopT > 0) { w.hitstopT -= dt; return; }
    // 느린 화면: 실제 시간으로 줄고, 그동안 게임 시간은 느리게 흐른다
    if (w.slowT > 0) { w.slowT -= dt; if (CONFIG.feel.slowMo) dt *= CONFIG.feel.finisher.scale; }

    const prev = w.players.map((p) => ({ x: p.x, z: p.z }));
    w.players.forEach((p, i) => { p.update(dt, w, cmds[i]); p.updateShield(dt, w.scene); });
    applyLeash(w, prev);
    // 안전장치: 몸 한가운데가 벽·높은 블록 안에 들어가 버렸으면 가장 가까운 바닥으로
    for (const p of w.players) {
      if (p.dead || p.falling > 0) continue;
      const cx = Math.round(p.x), cz = Math.round(p.z);
      if (w.grid.topHeight(cx, cz) > p.y + CONFIG.world.stepUp + 0.5) {
        const s = w.findSolidNear(p.x, p.z);
        p.setPosition(s.x, s.z, w);
      }
    }
    for (const p of w.players) for (const e of w.enemies) {
      if (e.dead || p.downed || e.floats) continue;
      const d = p.dist(e), min = p.radius + e.radius;
      if (d < min && d > 1e-4) p.move(w.grid, ((p.x - e.x) / d) * (min - d), ((p.z - e.z) / d) * (min - d));
    }
    if (this.revive.update(dt, w)) { this.gameOver(); return; }
    this.together.auto = !this.role && this.mode === 'solo';
    this.together.update(dt, w);
    w.mech?.hostUpdate(dt, w);
    this.bossEx.update(dt, w, w.hard || trueEnd.seen());
    if (this.pet && w.players[0]) { const p0 = w.players[this.role ? 0 : this.mode === 'solo' ? this.active : 0]; this.pet.update(dt, p0.x, p0.z, p0.y); }
    // 엔딩: 마지막 보스를 쓰러뜨리고 잠시 뒤 (대화가 끝나면) 승리 화면
    this.storyBossPhases();
    if (this.victoryT > 0 && !this.cutscene) { this.victoryT -= dt; if (this.victoryT <= 0) { this.gameOver(true); return; } }
    w.fusion.update(dt, w);
    w.merge.update(dt, w);
    w.allies.update(dt);
    w.war.update(dt);
    w.resonance.update(dt, w);
    // 먼 적은 덜 자주 생각한다 (성능)
    const P = CONFIG.perf;
    for (const e of w.enemies) {
      if (e.dead) continue;
      const near = w.players.some((p) => Math.abs(p.x - e.x) + Math.abs(p.z - e.z) < P.farEnemyDist);
      if (near || e.boss) { e.update(dt + e.farAcc, w); e.farAcc = 0; continue; }
      e.farAcc += dt;
      if (e.farAcc >= P.farEnemyStep) { e.update(e.farAcc, w); e.farAcc = 0; }
    }
    w.enemies = w.enemies.filter((e) => !e.dead);
    w.projectiles.update(dt, w);
    w.zones.update(dt, w);
    w.artifacts.update(dt, w);
    w.iceWalls.update(dt, w);
    w.pickups.update(dt, w);
    w.telegraphs.update(dt);
    w.dungeon.update(dt, w);
    w.updateTimers(dt);
    updateFireTree(w, dt);
    updatePathFx(w, dt);
    this.notePaths();

    if (this.treeQueue.length && !w.enemies.some((e) => !e.dead && !e.prop)) {
      this.upgradeDelay -= dt;
      if (this.upgradeDelay <= 0) this.openTreePick();
    } else if (this.pendingUpgrades > 0 && !w.enemies.some((e) => !e.dead && e.boss)) {
      this.upgradeDelay -= dt;
      if (this.upgradeDelay <= 0) this.openUpgrade();
    }
  }

  /** ⚔️ 레벨업 이지선다: 레벨마다 캐릭터별 갈래 둘 중 하나 (강화 메뉴를 그대로 쓴다. 두 사람 각자) */
  private treeQueue: number[] = [];
  private openTreePick() {
    const lv = this.treeQueue.shift()!;
    const w = this.world, ps = w.players, seed = getRunSeed();
    setPathRoster(ps);
    const pathLv = ps.map((p) => nextPathLv(p, w.team.level));
    const cards = ps.map((p, i) => {
      // 🛤️ 길 캐릭터: 아직 안 고른 가장 낮은 레벨의 A·B
      if (hasPath(p.kind) && pathLv[i]) return (['a', 'b'] as const).map((s) => ({ ...pathCard(p, pathLv[i], s), rarity: 'common' as Rarity, have: 0 }));
      if (hasPath(p.kind)) return [];
      const d = lv >= 2 ? nextDuel(p, seed) : null;
      return d ? [d.a, d.b].map((f) => ({ ...treeCard(p.kind, f), rarity: 'common' as Rarity, have: 0 })) : [];
    });
    if (cards.every((c) => !c.length)) return;
    // 😈 저주 제단: 이번 갈래는 고르지 않고 A·B 둘 다 받는다
    if (w.curseBoth && this.role !== 'guest' && pathLv.some(Boolean)) {
      w.curseBoth = false;
      const got: string[] = [];
      ps.forEach((p, i) => { if (!hasPath(p.kind) || !pathLv[i]) return; for (const c of cards[i]) { c.apply(p, w); got.push(c.name); } });
      for (const p of ps) { w.particles.ring(p.x, p.y + 0.1, p.z, 0xc060ff, 1.8, 24); w.particles.burst(p.x, p.y + 1, p.z, 0xc060ff, 24, 2.5, 0.14, 0.8, -2); }
      w.teamDirty = true;
      sfx('learn');
      this.hud.banner(`😈 저주의 힘 — 둘 다 받았다: ${got.join(' · ')}`, 4);
      if (w.players.some((p) => nextPathLv(p, w.team.level))) { this.treeQueue.unshift(lv); this.upgradeDelay = 1.5; }
      return;
    }
    // 고를 것이 없는 쪽: 빈 칸 대신 표시만 (저절로 넘어간다)
    const skip = cards.map((c) => !c.length);
    cards.forEach((c, i) => { if (!c.length) c.push({ ...treeCard(ps[i].kind, 'skip' as TreeFlag), rarity: 'common' as Rarity, have: 0 }); });
    this.openMenu(ps, cards, `Lv ${Math.max(lv, ...pathLv)} — 둘 중 하나를 고르세요`);
    // 1인 모드: 조작하지 않는 AI 짝은 스스로 고른다 (플레이어 길의 반대쪽 위주)
    ps.forEach((p, i) => {
      if (this.role === 'guest') return;
      const ai = this.mode === 'solo' && i !== this.active && hasPath(p.kind) && pathLv[i];
      if (!skip[i] && !ai) return;
      if (ai) this.menu.sel[i] = pathLv[i] ? (aiSide(p, ps[this.active], pathLv[i]) === 'a' ? 0 : 1) : 0;
      this.menu.confirm(i);
    });
  }

  /** 📈 레벨업 자동 성장 (config.level): 최대 체력·피해가 조금씩 */
  private grow(p: Player, lv: number): string[] {
    const L = CONFIG.level, add = Math.round(p.maxHp * L.hp);
    p.maxHp += add; p.hp += add;
    p.mods.damage *= L.damage;
    // 🎓 스킬 마스터(Lv5) 뒤: 고르지 않고 저절로 더 강해진다
    const A = CONFIG.autoGrow;
    if (lv <= A.pickUntil) return [];
    const extra = Math.round(p.maxHp * (A.perLv.hp - 1));
    p.maxHp += extra; p.hp += extra;
    p.mods.damage *= A.perLv.damage;
    p.mods.areaMul *= A.perLv.area;
    const got = [`❤️ 체력 +${Math.round((A.perLv.hp - 1 + L.hp) * 100)}% · 💥 피해 +${Math.round((A.perLv.damage * L.damage - 1) * 100)}% · 🌀 범위 +${Math.round((A.perLv.area - 1) * 100)}%`];
    const big = A.milestones[lv] ?? (lv > A.after && (lv - A.after) % A.every === 0 ? A.cycle[((lv - A.after) / A.every - 1) % A.cycle.length] : null);
    if (big) got.push(applyMastery(p, big as MasteryId));
    // 🌱 Lv12 길 각성: Lv1~5에서 많이 고른 길에 따라 패시브 하나
    const Gr = CONFIG.growth;
    if (lv === Gr.pathLv && hasPath(p.kind)) {
      let a = 0, b = 0;
      for (let l = 1; l <= A.pickUntil; l++) { if (pickOf(p, l) === 'a') a++; else if (pickOf(p, l) === 'b') b++; }
      if (a >= b) { p.mods.damage *= Gr.pathA.damage; p.mods.areaMul *= Gr.pathA.area; got.push(`🔥 공격의 길 각성: 피해 +${Math.round((Gr.pathA.damage - 1) * 100)}% · 범위 +${Math.round((Gr.pathA.area - 1) * 100)}%`); }
      else { p.armor *= Gr.pathB.taken; p.mods.cdAll *= Gr.pathB.cd; got.push(`🛡️ 지킴의 길 각성: 받는 피해 -${Math.round((1 - Gr.pathB.taken) * 100)}% · 쿨다운 -${Math.round((1 - Gr.pathB.cd) * 100)}%`); }
    }
    return got;
  }

  /** 🎓 Lv6~10 갈래: 1~5에서 더 많이 고른 길로 저절로 (같으면 5레벨에 고른 쪽) */
  private autoPath(p: Player, lv: number): string | null {
    const P = PATHS[p.kind];
    if (!P || lv > PATH_MAX || pickOf(p, lv)) return null;
    let a = 0, b = 0;
    for (let l = 1; l <= CONFIG.autoGrow.pickUntil; l++) { if (pickOf(p, l) === 'a') a++; else if (pickOf(p, l) === 'b') b++; }
    const side: 'a' | 'b' = a > b ? 'a' : b > a ? 'b' : pickOf(p, CONFIG.autoGrow.pickUntil) ?? P.ally;
    p.tree.add(flagOf(lv, side));
    refreshLoadout(p);
    return P.opt(lv, side, p).name;
  }

  /** 레벨이 올랐다: 두 사람 모두 같은 단계를 배운다 (방장·혼자 하기에서만 불린다) */
  levelUp(lv: number) {
    const w = this.world, st = stepAt(lv);
    const got: string[] = [];
    for (const p of w.players) {
      if (st?.kind === 'auto' && !hasPath(p.kind)) {
        p.tree.add(st.flag);
        const d = p.def;
        const t = stepText(p.kind, st.flag, { s1: d.skills[p.treeSlot('s1')].name, s2: d.skills[p.treeSlot('s2')].name, ult: d.ult.name, passive: PASSIVES[p.kind].name });
        got.push(`${p.displayName}: ${t.name}`);
        setTimeout(() => sfx('learn'), 500);
      }
      // 레벨업 빛기둥
      for (let k = 0; k < 4; k++) w.particles.burst(p.x, p.y + 0.3 + k * 0.7, p.z, k % 2 ? 0xfff2a0 : 0xffffff, 10, 1.2, 0.14, 0.9, -3);
      w.particles.ring(p.x, p.y + 0.1, p.z, 0xffe070, 1.6, 24);
    }
    // 🎓 Lv6부터는 고르지 않는다: 갈래는 저절로, 능력치도 저절로
    const auto = lv > CONFIG.autoGrow.pickUntil;
    for (const p of w.players) {
      const g = this.grow(p, lv);
      if (!auto) continue;
      const path = this.autoPath(p, lv);
      const parts = [path ? `🌳 ${path}` : '', ...g.slice(1)].filter(Boolean);
      if (parts.length) got.push(`${p.displayName}: ${parts.join(' · ')}`);
      if (p === w.players[0]) got.unshift(g[0]);
    }
    if (auto) { sfx('learn'); }
    else if (w.players.some((p) => (hasPath(p.kind) ? nextPathLv(p, lv) : nextDuel(p, getRunSeed())))) { this.treeQueue.push(lv); this.upgradeDelay = Math.max(this.upgradeDelay, 1.2); got.push('⚔️ 갈래를 고를 수 있어요!'); }
    w.slowT = Math.max(w.slowT, CONFIG.tree.slow);
    w.teamDirty = true;
    for (const p of w.players) p.feel('happy', CONFIG.face.happy);
    sfx('levelUp');
    this.hud.banner(`레벨 ${lv}! ${got.join(' · ')}`, 3.2);
  }

  private openUpgrade() {
    this.pendingUpgrades--;
    const ps = this.world.players;
    const minR = this.rewardQueue.shift() ?? 'common';
    this.curMinR = minR;
    const first = rollChoices(ps[0], this.world.floor, [], minR, ps[1]);
    const second = rollChoices(ps[1], this.world.floor, first.filter((u) => u.coop), minR, ps[0]);
    this.openMenu(ps, [first, second], '강화 선택');
  }

  /** 🎲 카드 다시 뽑기·빼기: 이번 판에 쓴 횟수 (쓸수록 비싸진다) */
  private cardUse = { reroll: 0, ban: 0 };
  private costView: [number, number, number] = [0, 0, 0];
  private curMinR: Rarity = 'common';
  private cardCost(a: 'reroll' | 'ban') { const C = CONFIG.cards[a]; return C.cost + C.step * this.cardUse[a]; }
  private refreshCosts() {
    if (this.role !== 'guest') this.costView = [this.cardCost('reroll'), this.cardCost('ban'), this.world.stats.coins];
    this.menu.setCosts(...this.costView);
  }
  private cardTool(i: number, act: 'reroll' | 'ban', sel: number) {
    if (this.role === 'guest') { this.net?.send({ t: 'upq', a: act, sel }); return; }
    const w = this.world, ps = w.players, cost = this.cardCost(act);
    if (w.stats.coins < cost) { sfx('blocked'); this.hud.banner('동전이 모자라요', 1.5); return; }
    w.stats.coins -= cost;
    this.cardUse[act]++;
    const cur = this.menu.choices[i], other = this.menu.choices[1 - i] ?? [];
    let fresh: RolledUpgrade[];
    if (act === 'ban') {
      // 빼기: 고른 카드는 이번 판에 다시 안 나오고, 그 자리에만 새 카드
      banCard(cur[sel].id);
      const pick = rollChoices(ps[i], w.floor, [...cur, ...other.filter((u) => u.coop)], this.curMinR, ps[1 - i])[0];
      fresh = cur.slice();
      if (pick) fresh[sel] = pick; else fresh.splice(sel, 1);
      if (!fresh.length) fresh = cur.filter((_, k) => k !== sel).length ? cur.filter((_, k) => k !== sel) : cur;
    } else fresh = rollChoices(ps[i], w.floor, [...cur, ...other.filter((u) => u.coop)], this.curMinR, ps[1 - i]);
    this.menu.replaceCol(i, fresh);
    sfx('reroll');
    if (this.role === 'host') this.net?.send({ t: 'upr', i, c: fresh.map(packChoice), cost: this.costView });
  }

  private openMenu(ps: Player[], cards: RolledUpgrade[][], title: string) {
    const [first, second] = cards;
    const tools = title === '강화 선택';
    const hint = (m: string) => m === 'touch' ? '카드를 눌러 선택' : m === 'pad' ? '스틱 ◀▶ · A 선택' : m === 'keys' ? '◀▶ · 넘패드1 선택' : 'A/D · Space 선택 (클릭도 가능)';
    if (this.role === 'host') {
      this.menu.open(ps, [first, second], [hint(this.hud.keyModes[0]), '친구가 고르는 중'], false, title, tools);
      this.menu.localCol = 0;
      this.refreshCosts();
      this.net?.send({ t: 'up', c: [first.map(packChoice), second.map(packChoice)], title, tools, cost: this.costView });
    } else {
      this.menu.open(ps, [first, second], this.mode === 'solo' ? [hint(this.hud.keyModes[0]), hint(this.hud.keyModes[0])] : this.hud.keyModes.map(hint), this.mode === 'solo', title, tools);
      this.menu.localCol = null;
      this.refreshCosts();
    }
    this.state = 'upgrade';
    this.cursor.visible = false;
    this.touchPads.forEach((t) => t.show(false));
  }

  private updateUpgrade(cmds: PlayerCommand[]) {
    const w = this.world;
    cmds.forEach((c, k) => {
      const i = this.mode === 'solo' ? (this.menu.done[0] ? 1 : 0) : k;
      if (c.menuLeft) this.menu.move(i, -1);
      if (c.menuRight) this.menu.move(i, 1);
      if (c.confirm) this.menu.confirm(i);
    });
    if (this.menu.allDone()) {
      this.menu.close();
      if (this.role === 'host') this.net?.send({ t: 'upx' });
      this.state = 'play';
      this.upgradeDelay = 0.5;
      this.touchPads.forEach((t) => t.show(true));
      w.players.forEach((p) => (p.slots[0].cd = 0.3));
    }
  }

  private gameOver(cleared = false) {
    this.victoryT = 0;
    // 게임 오버·엔딩: 저장한 판은 끝난다
    if (this.role !== 'guest') clearRun();
    if (cleared) this.world.stats.cleared = true;
    if (this.role === 'host') this.net?.send({ t: 'over', stats: this.world.stats, hard: this.world.hard });
    this.tele.finish(cleared);
    this.state = 'result';
    this.cursor.visible = false;
    this.touchPads.forEach((t) => t.show(false));
    // 📜 모든 판을 합친 숫자 → 업적
    const st = this.world.stats;
    achievements.count('kills', st.kills);
    achievements.count('reactions', Object.values(st.reactions).reduce((a, b) => a + (b ?? 0), 0));
    achievements.count('triples', st.triples);
    achievements.count('revives', st.revives[0] + st.revives[1]);
    if (well.mode) achievements.count('wellRuns');
    let stars = meta.earn(this.world.stats, this.world.hard);
    const wellLine = well.mode ? this.wellResult(cleared, stars) : null;
    if (wellLine) stars += wellLine.extra;
    // 🎬 끝까지 깨면 엔딩 애니메이션을 먼저 보고 결과 화면으로 (깊은 우물 판은 바로)
    const show = () => this.showResult(cleared, stars, wellLine);
    if (cleared && !well.mode) this.playEnding(this.kinds, show); else show();
  }

  private showResult(cleared: boolean, stars: number, wellLine: { html: string } | null) {
    this.overlay = resultScreen(this.container, this.world.stats, this.world.players, cleared, this.touch, records.submit(this.world.stats), () => {
      if (this.state === 'result') this.newRun();
    }, stars);
    achievements.check();
    if (wellLine) this.overlay.querySelector('h1, h2')?.after(Object.assign(document.createElement('div'), { className: 'well-result', innerHTML: wellLine.html }));
    this.addTeleChart();
  }

  /** 📊 결과 화면 구석: 지역별 전투 시간·최저 프레임 */
  private addTeleChart() {
    // 🏅 칭호 (둘에게 하나씩, 한 줄)
    const w = this.world;
    if (this.overlay && w.players.length === 2) {
      const t = runTitles(w.stats), el = document.createElement('div');
      el.className = 'run-titles';
      el.innerHTML = w.players.map((p, i) => `<span>${p.displayName} <b>${t[i].icon} ${t[i].name}</b></span>`).join('');
      (this.overlay.querySelector('h1, h2') ?? this.overlay.firstElementChild)?.after(el);
    }
    const c = telemetryChart(this.tele.segs, this.dev);
    if (c && this.overlay) this.overlay.appendChild(c);
  }

  /** 📊 지금 싸우는 중인가 (0 없음 · 1 일반 · 2 레이드 · 3 보스) */
  private fightKind(): FightKind {
    const w = this.world, d = w.dungeon;
    if (!d || this.state !== 'play' || this.cutscene || this.film) return 0;
    const alive = w.enemies.some((e) => !e.dead);
    if (!alive) return 0;
    if (w.enemies.some((e) => e.boss && !e.dead)) return 3;
    if (d.raidOn) return 2;
    return 1;
  }

  /** 📊 매 프레임 기록 */
  /** 🌱 모양이 바뀌는 성장: Lv8 반응 각성 · Lv10 궁극기 진화 · Lv12 갈래 각성. 글씨 없이 빛·고리·소리로만 (양쪽 화면 각자) */
  private evolveTick(w: World) {
    const G = CONFIG.growth, lv = w.team.level;
    const stage = (lv >= G.reactLv ? 1 : 0) + (lv >= G.evoLv ? 1 : 0) + (lv >= G.pathLv && w.players.some((q) => hasPath(q.kind)) ? 1 : 0);
    for (const p of w.players) {
      p.ultEvo = lv >= G.evoLv;
      if (p.evoStage === stage) continue;
      const up = stage > p.evoStage && this.state === 'play';
      p.evoStage = stage;
      if (p.footRing) { p.footRing.geometry.dispose(); p.footRing.geometry = new THREE.RingGeometry(0.42, 0.52 + stage * G.ring, 28); }
      if (!up) continue;
      const col = p.color;
      w.particles.ring(p.x, p.y + 0.1, p.z, col, 2.4, 32);
      w.particles.ring(p.x, p.y + 0.1, p.z, 0xffffff, 1.4, 24);
      for (let k = 0; k < 5; k++) w.particles.burst(p.x, p.y + 0.2 + k * 0.5, p.z, k % 2 ? col : 0xffffff, 8, 1.4, 0.13, 0.8, -2);
      p.feel('happy', CONFIG.face.happy);
      if (p === w.players[0]) audio.playLocal('evolve', 1);
      w.slowT = Math.max(w.slowT, G.slow);
    }
  }

  private teleTick(dt: number) {
    const w = this.world, ps = w.players;
    let hurt = 0;
    ps.forEach((p, i) => { const h = this.teleHp[i]; if (h !== undefined && p.hp < h) hurt += h - p.hp; this.teleHp[i] = p.hp; });
    const dist = ps.length > 1 && ps[0].alive() && ps[1].alive() ? Math.hypot(ps[0].x - ps[1].x, ps[0].z - ps[1].z) : 0;
    this.tele.tick(dt, this.fightKind(), w.floor, hurt, dist);
  }

  /** 🕳️ 깊은 우물 판의 끝: 보상 배율·기록·다음 단계 열기 */
  private wellResult(cleared: boolean, base: number) {
    const m = well.mode as WellMode, w = this.world, W = CONFIG.well;
    const regions = cleared ? w.floor : w.floor - 1;
    let extra = Math.round(base * (wellReward() - 1));
    const notes: string[] = [];
    let passed = cleared;
    if (m === 'endless') {
      extra += regions * W.endlessPer;
      passed = regions >= W.endlessClear;
      if (regions > wellSave.data.deep) { wellSave.data.deep = regions; notes.push('🏆 가장 깊이 내려갔다!'); }
    } else if (m === 'rush' && cleared) {
      const t = Math.round(w.stats.time);
      if (!wellSave.data.rushBest || t < wellSave.data.rushBest) { wellSave.data.rushBest = t; notes.push('🏆 보스 러시 최고 기록!'); }
    } else if (m === 'daily' && cleared) {
      const day = dailySeed(), t = Math.round(w.stats.time);
      if (wellSave.data.daily.day !== day || !wellSave.data.daily.best || t < wellSave.data.daily.best) { wellSave.data.daily = { day, best: t }; notes.push('🏆 오늘의 최고 기록!'); }
    }
    wellSave.save();
    if (passed && m !== 'daily' && wellSave.cleared(m, well.threat)) notes.push(`🔓 위협 ${well.threat + 1}단계가 열렸다`);
    if (extra > 0) meta.add(extra);
    const html = `${WELL_ICON[m]} <b>${WELL_NAME[m]}</b> · 위협 ${well.threat}단계 · 지나온 지역 ${regions}곳 · 🔮 추가 +${extra}${notes.length ? '<br>' + notes.join(' · ') : ''}`;
    return { extra, html };
  }

  private render(dt: number) {
    const w = this.world;
    if (this.film) {
      const f = this.film;
      f.update(dt);
      if (!f.done) this.renderer.render(f.scene, f.camera);
      if (this.film) return;
    }
    w.healed.update(dt);
    if (this.town) {
      this.renderer.render(this.town.scene, this.town.camera);
      return;
    }
    if (this.camp) {
      this.camp.update(dt);
      this.renderer.render(this.camp.scene, this.camp.camera);
      return;
    }
    if (this.state !== 'title' && this.state !== 'lobby' && w.players.length) {
      // 🔊 좌우 소리 기준점: 두 사람 사이
      let lx = 0, lz = 0;
      for (const p of w.players) { lx += p.x; lz += p.z; }
      audio.listen(lx / w.players.length, lz / w.players.length);
      const halted = w.hitstopT > 0 || (this.pauseMenu.open && !this.role);
      w.particles.update(halted ? 0 : w.slowT > 0 && CONFIG.feel.slowMo ? dt * CONFIG.feel.finisher.scale : dt);
      w.updateCorpses(halted ? 0 : dt);
      this.ultFx.update(halted ? 0 : dt, w);
      this.evolveTick(w);
      w.mech?.render(halted ? 0 : dt, w);
      // 🎨 가짜 그림자(실시간 그림자가 꺼졌을 때) · 가짜 빛번짐(블룸이 꺼졌을 때) · 풀 흔들림
      this.blobs.update(w, !this.renderer.shadowMap.enabled);
      this.glows.update(w, !this.bloom?.enabled && settings.quality !== 'low');
      swayTime.value += halted ? 0 : dt;
      if (this.state === 'play' && !this.pauseMenu.open) this.teleTick(this.rawDt);
      if (w.punch > 0) { this.rig.punch = Math.max(this.rig.punch, w.punch); w.punch = 0; }
      w.shakeT = Math.max(0, w.shakeT - dt * CONFIG.feel.shakeDecay * 0.3);
      this.updateView(dt);
      // ✋ 혼자·온라인: 내가 움직이는 쪽을 조금 더 보여 준다 (같은 화면 둘이 할 때는 가운데 그대로)
      {
        const mi = this.role ? this.me : this.mode === 'solo' ? this.active : -1, mp = mi >= 0 ? w.players[mi] : null;
        const L = this.rig.leadDir;
        if (mp && mp.moving && !mp.dead && this.state === 'play') { L.x = Math.sin(mp.facing); L.z = Math.cos(mp.facing); } else { L.x = 0; L.z = 0; }
      }
      this.rig.follow(w.players, dt, settings.shake ? w.shakeT : 0);
      const f = this.rig.focus;
      this.sun.position.set(f.x - 14, f.y + 30, f.z + 6);
      const fog = this.scene.fog as THREE.Fog;
      fog.near = this.rig.distance + 6; fog.far = this.rig.distance + 34;
      this.sun.target.position.copy(f);
      this.applyTheme(dt);
      if (w.dungeon) this.lightPool.update(dt, f, w.dungeon.lightSources());
      w.players.forEach((p, i) => {
        const l = this.charLights[i];
        if (!l) return;
        l.color.setHex(p.def.ui.lightColor);
        l.position.set(p.x, p.y + 1.05, p.z); // 머리 속에 숨긴다 (머리 바로 위에 두면 털이 하얗게 번진다)
        l.intensity = p.dead ? 0 : p.def.ui.light * this.charLightMul;
      });
      this.updateAimHints();
      tickPassives(w, dt);
      this.hud.update(dt, w);
      this.fullMap.draw(w);
      const fz = (p?: Player) => !!p && !w.merge.on && w.fusion.fusionPossible(p, w);
      // 🤝 합체 중이면 몸/탄 사람에 맞춘 버튼
      const M = w.merge, mv = (p?: Player): MergeView | null => !p || !M.on ? null : { role: M.body === p ? 'body' : 'rider', auto: this.mode === 'solo', skillCd: M.skillCd, blockCd: M.blockCd, ultUsed: M.ultUsed };
      if (this.role) this.touchPads[0]?.sync(w.players[this.me], undefined, fz(w.players[this.me]), mv(w.players[this.me]));
      else if (this.mode === 'solo') this.touchPads[0]?.sync(w.players[this.active], this.partner.mode === 'follow', fz(w.players[this.active]), mv(w.players[this.active]));
      else this.touchPads.forEach((t, i) => t.sync(w.players[i], undefined, fz(w.players[i]), mv(w.players[i])));
      this.hud.setActive(this.mode === 'solo' ? this.active : -1);
      this.updateAmbience(dt);
    }
    if (!this.renderer.shadowMap.autoUpdate) this.renderer.shadowMap.needsUpdate = (this.frameNo & 1) === 0;
    this.frameNo++;
    this.renderer.info.reset();
    const undo = !this.fxWarmed && this.state === 'play' && this.world.players.length ? this.warmFx() : null;
    this.composer.render(dt);
    undo?.();
    this.perfFrame(dt);
  }

  /** 🚀 처음 쓰는 이펙트·궁극기 연출이 그 순간에 그리기 준비(셰이더 만들기)를 하느라 멈칫하지 않게,
   *  게임 시작 첫 화면에서 아주 작게(안 보이게) 한 번 같이 그려 둔다 */
  private fxWarmed = false;
  private warmFx() {
    this.fxWarmed = true;
    const keep: [THREE.Object3D, boolean, boolean, THREE.Vector3][] = [];
    // 미리 만들어 둔 숨은 이펙트(동료 줄·등 맞대기 고리 등) + 처음 쓸 때 만들던 것(모양 이펙트·궁극기 연출)
    this.world.particles.warmTargets(); this.ultFx.warmTargets();
    const ice = frozenWarmMesh(); ice.visible = false; this.scene.add(ice);
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((c) => { if (!c.visible && (c as THREE.Mesh).material) hidden.push(c); });
    for (const o of hidden) {
      for (let c: THREE.Object3D | null = o; c && !c.visible; c = c.parent) { keep.push([c, c.visible, c.frustumCulled, c.scale.clone()]); c.visible = true; c.frustumCulled = false; c.scale.setScalar(1e-4); }
    }
    return () => { for (const [c, v, f, s] of keep) { c.visible = v; c.frustumCulled = f; c.scale.copy(s); } this.scene.remove(ice); ice.geometry.dispose(); };
  }

  /** 📊 성능: 화면에 보이는 수치(개발 패널) + 오래 느리면 자동으로 품질을 한 단계 낮춘다 */
  private frameNo = 0;
  private perfStep = 0;
  readonly perfStats = { fps: 60, calls: 0, tris: 0, enemies: 0, projectiles: 0, particles: 0, step: 0, note: '' };
  private perfAcc = { t: 0, n: 0, slow: 0, spikes: 0, calm: 0 };
  /** 🚀 렉이 나기 전에 미리 낮춘 상태 (적·파티클이 많을 때) */
  private busy = false;
  private perfGrace = 0;
  private perfState = '';
  private perfDungeon: unknown = null;
  private perfFrame(dt: number) {
    const P = this.perfStats, A = CONFIG.autoQuality, w = this.world, acc = this.perfAcc;
    acc.t += dt; acc.n++;
    if (dt * 1000 > A.spikeMs && dt < 0.5) acc.spikes++;
    if (acc.t < 0.5) return;
    P.fps = Math.round(acc.n / acc.t);
    P.calls = this.renderer.info.render.calls;
    P.tris = this.renderer.info.render.triangles;
    P.enemies = w.enemies.filter((e) => !e.dead).length;
    P.projectiles = w.projectiles.list.length;
    P.particles = w.particles.count;
    P.step = this.perfStep;
    // 전투 화면에서만 판단 (메뉴·야영·마을은 제외), 탭이 가려졌다 돌아온 큰 dt는 무시
    // 상태가 바뀐 직후(새 지역 그리기 준비·메뉴 닫기)나 품질을 바꾼 직후의 잠깐 끊김은 렉으로 치지 않는다
    if (this.state !== this.perfState || w.dungeon !== this.perfDungeon) { this.perfState = this.state; this.perfDungeon = w.dungeon; this.perfGrace = A.grace; }
    this.perfGrace = Math.max(0, this.perfGrace - acc.t);
    const judge = this.state === 'play' && !this.camp && !this.town && !this.pauseMenu.open && acc.t < 2 && this.perfGrace <= 0;
    if (judge && (P.fps < A.slowFps || acc.spikes >= A.spikes)) acc.slow += acc.t; else acc.slow = 0;
    // 🚀 미리 낮추기: 적·파티클이 많아지는 순간(레이드·큰 전투) 렉이 나기 전에 낮추고, 한가해지면 되돌린다
    const B = A.busy, k = this.touch ? 1 : 0;
    const heavy = this.state === 'play' && (P.enemies >= B.enemies[k] || P.particles >= B.particles[k]);
    if (heavy) acc.calm = 0; else acc.calm += acc.t;
    const wantBusy = heavy || (this.busy && acc.calm < B.calm);
    if (wantBusy !== this.busy) {
      this.busy = wantBusy;
      if (this.perfStep < B.step) {
        P.note = wantBusy ? `적 ${P.enemies}마리·파티클 ${P.particles}개 — 렉 나기 전에 잠깐 품질 ${B.step}단계로` : '한가해져서 품질을 되돌렸다';
        if (this.dev) console.info('[성능]', P.note);
        this.applySettings();
        this.perfGrace = A.grace;
      }
    }
    acc.t = 0; acc.n = 0; acc.spikes = 0;
    if (acc.slow < A.hold || this.perfStep >= A.maxStep) return;
    acc.slow = 0;
    this.perfStep++;
    const what = ['', '그림자 갱신 절반', `해상도 ${A.pr[0]}배`, '빛 번짐·AO 끔', `해상도 ${A.pr[1]}배`, '그림자 끔', `해상도 ${A.pr[2]}배·파티클 줄임`][this.perfStep];
    const why = P.calls > 400 ? `그리기 ${P.calls}번` : P.particles > 1200 ? `파티클 ${P.particles}개` : P.enemies > 40 ? `적 ${P.enemies}마리` : P.projectiles > 150 ? `투사체 ${P.projectiles}개` : '화면 그리기(GPU)';
    P.note = `${P.fps}fps(끊김 포함)가 이어져 자동 품질 ${this.perfStep}단계: ${what} · 원인 추정: ${why}`;
    P.step = this.perfStep;
    if (this.dev) console.info('[성능]', P.note);
    this.applySettings();
    this.perfGrace = A.grace;
  }

  /** 불 캐릭터의 조준선이 빙결된 적에 닿으면 주황색 조준선으로 알려 준다 (산산조각 기회) */
  private aimLines: THREE.Mesh[] = [];
  private updateAimHints() {
    const w = this.world;
    w.players.forEach((p, i) => {
      let line = this.aimLines[i];
      if (!line) {
        const g = new THREE.PlaneGeometry(1, 1);
        g.rotateX(-Math.PI / 2);
        g.translate(0, 0, 0.5);
        line = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a30).multiplyScalar(2), transparent: true, opacity: 0.75, depthWrite: false }));
        line.renderOrder = 9;
        this.scene.add(line);
        this.aimLines[i] = line;
      }
      const mark = p.aimMarker.material as THREE.MeshBasicMaterial;
      let hit: { d: number } | null = null;
      if (p.element === 'fire' && p.alive()) {
        const sx = Math.sin(p.aimAngle), sz = Math.cos(p.aimAngle);
        for (const e of w.enemies) {
          if (e.dead || e.status.frozen <= 0) continue;
          const dx = e.x - p.x, dz = e.z - p.z, along = dx * sx + dz * sz;
          if (along < 0 || along > 12 || Math.abs(dx * sz - dz * sx) > e.radius + 0.25) continue;
          if (!hit || along < hit.d) hit = { d: along };
        }
        if (hit && !w.lineOfSight(p.x, p.z, p.x + sx * hit.d, p.z + sz * hit.d, 0.8)) hit = null;
      }
      line.visible = !!hit;
      if (hit) {
        line.position.set(p.x, p.y + 0.08, p.z);
        line.rotation.y = p.aimAngle;
        line.scale.set(0.09 + Math.sin(performance.now() / 90) * 0.02, 1, hit.d);
      }
      mark.color.setHex(hit ? 0xffa030 : p.color);
      if (hit) mark.color.multiplyScalar(2);
      p.aimMarker.scale.setScalar(hit ? 1.3 : 1);
    });
  }

  /** 카메라 초점이 있는 곳의 테마로 조명·안개·색 보정·입자를 섞는다 */
  private applyTheme(dt: number, snap = false) {
    const d = this.world?.dungeon;
    const f = this.rig.focus;
    const id = d ? d.themeAt(f.x, f.z) : 'forest';
    const t = THEMES[id];
    const b = this.blend;
    const mix = snap ? 1 : 1 - Math.exp(-dt * 1.6);
    b.step(t, mix);
    this.charLightMul += ((CONFIG.charLight.byTheme[id] ?? 1) - this.charLightMul) * mix;
    // 🌞 밝기 설정: 테마 위에 햇빛을 섞는다 (대낮 = 전부, 밝게 = 절반)
    const D = CONFIG.daylight, k = D.mix[settings.light] ?? 0;
    const T = Game.dayTmp;
    this.hemi.color.copy(b.sky).lerp(T.setHex(D.sky), k); this.hemi.groundColor.copy(b.ground).lerp(T.setHex(D.ground), k);
    this.hemi.intensity = (b.hemi + (D.hemi - b.hemi) * k) * (this.touch ? 1.15 : 1);
    this.sun.color.copy(b.sun).lerp(T.setHex(D.sun), k); this.sun.intensity = b.sunInt + (D.sunInt - b.sunInt) * k;
    (this.scene.fog as THREE.Fog).color.copy(b.fog).lerp(T.setHex(D.fog), k);
    (this.scene.background as THREE.Color).copy((this.scene.fog as THREE.Fog).color);
    this.renderer.toneMappingExposure = b.exposure + (D.exposure - b.exposure) * k;
    if (this.bloom) this.bloom.strength = b.bloom + (D.bloom - b.bloom) * k;
    if (this.grade) {
      const u = this.grade.uniforms;
      u.uShadow.value.copy(b.shadow); u.uHigh.value.copy(b.high);
      u.uSat.value = b.sat; u.uContrast.value = b.contrast + (D.contrast - b.contrast) * k; u.uVignette.value = b.vignette * (1 - k * (1 - D.vignette));
    }
    for (const a of this.ambient) {
      a.points.visible = !!d && a.kind === t.particles;
      if (!a.points.visible) continue;
      const span = a.kind === 'fireflies' || a.kind === 'spores' || a.kind === 'sparkle' ? 10 : 13;
      a.area.x0 = f.x - span; a.area.x1 = f.x + span; a.area.z0 = f.z - span; a.area.z1 = f.z + span;
      const falls = a.kind === 'snow' || a.kind === 'rain';
      a.area.y0 = falls ? -1 : a.kind === 'embers' ? -0.5 : 0.3;
      a.area.y1 = falls ? 8 : a.kind === 'embers' ? 4.5 : 3;
      a.update(dt);
    }
  }

  private updateAmbience(dt: number) {
    const w = this.world;
    const f = this.rig.focus;
    const torches = w.dungeon ? w.dungeon.decor.update(dt, f) : [];
    this.updateDarkness(dt);
    this.emberT -= dt;
    if (this.emberT <= 0 && torches.length) {
      this.emberT = 0.12;
      const tp = torches[Math.floor(Math.random() * torches.length)];
      w.particles.burst(tp.x, tp.y + 0.1, tp.z, Math.random() < 0.5 ? 0xffa040 : 0xffd070, 1, 0.4, 0.06, 0.9, 1.5);
    }
  }

  /** 어둠의 숲: 방이 어두우면 캐릭터 둘레만 보인다 (화로를 켤수록 밝아진다) */
  private static dayTmp = new THREE.Color();
  private darkLevel = 0;
  private darkRoom = -1;
  private updateDarkness(dt: number) {
    const w = this.world;
    const live = w.players.filter((p) => !p.dead);
    if (!w.dungeon || !live.length || this.state === 'title' || this.state === 'result') { this.darkLevel = 0; this.hud.setDarkness(0, 0, 0, 0); return; }
    const idx = this.mode === 'solo' ? this.active : this.role !== null ? this.me : -1;
    const me = idx >= 0 ? (live.find((p) => p.index === idx) ?? live[0]) : null;
    const cx = me ? me.x : live.reduce((a, p) => a + p.x, 0) / live.length, cz = me ? me.z : live.reduce((a, p) => a + p.z, 0) / live.length;
    const rid = w.grid.room(Math.round(cx), Math.round(cz));
    if (rid >= 0) this.darkRoom = rid;
    const room = this.darkRoom >= 0 ? w.dungeon.rooms[this.darkRoom] : null;
    const want = w.dungeon.hazards.darkness(room ?? null) * (1 - (CONFIG.daylight.mix[settings.light] ?? 0) * (1 - CONFIG.daylight.dark));
    this.darkLevel += (want - this.darkLevel) * (1 - Math.exp(-2.5 * dt));
    const v = new THREE.Vector3(cx, (me?.y ?? 0) + 0.8, cz).project(this.rig.camera);
    const sx = (v.x * 0.5 + 0.5) * window.innerWidth, sy = (-v.y * 0.5 + 0.5) * window.innerHeight;
    const spread = me ? 0 : Math.max(...live.map((p) => Math.hypot(p.x - cx, p.z - cz)));
    const base = CONFIG.hazards.dark.sight * Math.min(1.6, Math.max(0.7, Math.min(window.innerWidth, window.innerHeight) / 600));
    this.hud.setDarkness(this.darkLevel, sx, sy, base + spread * 40);
  }

  /** 캐릭터 + 고른 지팡이 */
  /** 방 크기별 줌 · 보스방 전경 · 가림 벽/실루엣 셰이더 값 */
  private updateView(dt: number) {
    const w = this.world;
    if (!w.dungeon) return;
    const mx = w.players.reduce((a, p) => a + p.x, 0) / w.players.length, mz = w.players.reduce((a, p) => a + p.z, 0) / w.players.length;
    const rid = w.grid.room(Math.round(mx), Math.round(mz));
    if (rid >= 0) {
      const want = w.dungeon.rooms[rid].zoom;
      w.viewZoom += (want - w.viewZoom) * (1 - Math.exp(-CONFIG.camera.zoomLerp * dt));
    }
    this.rig.zoom = w.viewZoom;
    const b = w.dungeon.bossIntro;
    if (b) {
      w.dungeon.bossIntro = null;
      const span = Math.max(b.x1 - b.x0, b.z1 - b.z0) + 4;
      this.rig.overview(b.cx, b.cz, span * 0.62, CONFIG.camera.bossOverview);
      this.hud.letterbox(Math.max(CONFIG.view.letterbox, CONFIG.camera.bossOverview));
    }
    const u = worldFx.uniforms;
    u.uCam.value.copy(this.rig.camera.position);
    [u.uCut0, u.uCut1].forEach((c, i) => {
      const p = w.players[i];
      if (p && !p.dead) c.value.set(p.x, p.y, p.z, 1); else c.value.w = 0;
    });
  }

  private makePlayer(k: Kind, i: number, staffId: string) {
    const p = createPlayer(k, i);
    const [sid, isVar] = parseStaff(staffId);
    staffId = sid;
    const sk = this.skinFor(i, k);
    if (sk) skinPlayer(p, sk);
    else if (isVar) skinPlayer(p, VARIANTS[k].skin.id);
    if (isVar) { p.variant = true; VARIANTS[k].apply(p); }
    stylizePlayer(p);
    addSilhouette(p.group, CONFIG.view.silhouette[i] ?? 0xffffff);
    const st = staffById(staffId) ?? staffById(defaultStaff(k));
    if (st && st.for === k) { p.slots[0] = slot(st); p.staffId = st.id; }
    this.loadArts(p);
    return p;
  }

  /** 💎 이 칸 캐릭터가 입을 꾸미기 (온라인이면 내 캐릭터만 내 것, 상대는 받은 것) */
  private skinFor(i: number, k: Kind) {
    if (!this.role) return cosmetics.skinFor(k);
    const mine = this.role === 'host' ? 0 : 1;
    return i === mine ? cosmetics.skinFor(k) : this.remoteSkin;
  }

  /** 판을 시작할 때: 관계 단계 보상·짝 전용 패시브·펫 */
  private applyPerks() {
    const w = this.world, [a, b] = w.players, T = CONFIG.together, PC = CONFIG.cosmetics.pets;
    this.together.reset();
    this.together.buffMul = 1;
    w.magnetMul = 1;
    let bondText = '';
    if (a && b) {
      const lv = relations.level(a.kind, b.kind);
      if (lv >= 1) w.coop.reviveSpeed *= T.relRevive;
      if (lv >= 2) this.together.buffMul = T.relHfTime;
      const pb = pairBond(a.kind, b.kind);
      if (lv >= 3 && pb) { for (const p of w.players) pb.apply(p); bondText = `💞 단짝 패시브 · ${pb.name} — ${pb.desc}`; }
      achievements.pairTried(pairKey(a.kind, b.kind));
    }
    this.pet?.dispose();
    this.pet = null;
    const pid = cosmetics.data.pet;
    if (pid && this.role !== 'guest' && a) {
      this.pet = new Pet(pid);
      this.pet.place(a.x - 1, a.z);
      this.scene.add(this.pet.group);
      for (const p of w.players) {
        if (pid === 'turtle') { p.maxHp = Math.round(p.maxHp * PC.turtle); p.hp = Math.min(p.maxHp, p.hp * PC.turtle); }
        if (pid === 'bee') p.mods.regen += PC.bee;
        if (pid === 'butterfly') p.mods.ultCharge *= PC.butterfly;
        if (pid === 'hedgehog') p.mods.damage *= PC.hedgehog;
      }
      if (pid === 'chick') w.magnetMul = PC.chick;
    }
    return bondText;
  }

  /** 작은 알림 (업적 등) — 화면 위에 잠깐 */
  toast(html: string) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = html;
    const n = this.container.querySelectorAll('.toast').length;
    el.style.top = `${70 + n * 44}px`;
    this.container.appendChild(el);
    setTimeout(() => el.remove(), 3800);
  }

  /** 🎒 보관함에서 낀 아티팩트를 캐릭터에 (쿨타임은 같은 것이면 유지) */
  loadArts(p: Player) {
    const row = armory.data.eq[p.index] ?? [];
    p.arts.forEach((a, j) => {
      const id = row[j] ?? null;
      if (a.id !== id) a.cd = 0;
      a.id = id; a.lv = id ? armory.level(id) : 0;
    });
  }

  /** 🎒 아티팩트를 얻는다 (보스·보물·정예). 방장에서만 */
  gainArtifact(x: number, y: number, z: number, pick?: ArtifactId) {
    const w = this.world;
    const id = pick ?? armory.roll();
    const r = armory.gain(id);
    const d = ARTIFACTS[id];
    w.players.forEach((p) => this.loadArts(p));
    sfx('artGet');
    w.particles.burst(x, y + 1, z, 0xffe9a0, 30, 3, 0.14, 0.9, 3);
    w.ui.floatText(`${d.icon} ${d.name} ${r.fresh ? '획득!' : `Lv ${r.lv}`}`, x, y + 2.2, z, 'r-art');
    w.ui.banner(r.fresh ? `🎒 새 아티팩트 — ${d.icon} ${d.name} (${RARITY_NAME[d.rarity]})\n${d.desc(artPower(id, r.lv))}` : `🎒 ${d.icon} ${d.name} 강화 → Lv ${r.lv}`, 3.5);
  }

  // ───────────────────────── 온라인 협동 ─────────────────────────

  /** 내 캐릭터 번호 (방장 0, 친구 1) */
  private get me() { return this.role === 'guest' ? 1 : 0; }

  // 🍃 바람의 축복: 3장 중 1장 (방장·혼자가 고르고 친구 화면에는 결과만)
  private blessEl: HTMLDivElement | null = null;
  private blessPending = false;
  private offerBless() {
    if (this.state !== 'play' || this.world.bless || this.blessEl) return;
    const ids = rollBlessings(getRunSeed());
    this.net?.send({ t: 'blc', c: ids });
    this.showBlessCards(ids, true);
  }
  private showBlessCards(ids: string[], mine: boolean) {
    this.blessEl?.remove();
    const el = document.createElement('div');
    el.className = 'bless-pick';
    for (const id of ids) {
      const b = blessById(id);
      if (!b) continue;
      const c = document.createElement('button');
      c.className = 'bless-card';
      c.innerHTML = `<i>${b.icon}</i><b>${b.name}</b><span>${b.desc}</span>`;
      if (mine) c.addEventListener('click', () => this.pickBless(id));
      else c.disabled = true;
      el.append(c);
    }
    this.container.append(el);
    this.blessEl = el;
    sfx('learn');
  }
  private pickBless(id: string) {
    if (this.world.bless) return;
    this.applyBless(id, true);
    this.net?.send({ t: 'bl', id });
    this.saveNow();
  }
  /** 축복 적용 (이어하기 때도). fx: 고르는 순간 연출 */
  private applyBless(id: string, fx: boolean) {
    const w = this.world, b = blessById(id);
    this.blessEl?.remove(); this.blessEl = null;
    if (!b) return;
    w.bless = id;
    if (this.role !== 'guest') { for (const p of w.players) b.p?.(p); b.w?.(w); }
    this.hud.blessIcon(b.icon);
    if (!fx) return;
    for (const p of w.players) { w.particles.ring(p.x, p.y + 0.1, p.z, 0x9ef0c0, 2, 24); w.particles.burst(p.x, p.y + 1, p.z, 0xffffff, 10, 2, 0.1, 0.6, -1); }
    sfx('blessPick');
  }

  // 📍 핑 휠: 내 화면에 바로 그리고 친구에게 메시지 하나
  private pingWheel!: PingWheel;
  private bossEx = new BossEx();
  private pingCd = 0;
  private sendPing(k: number) {
    const w = this.world, p = w.players[this.me];
    if (!p || this.state !== 'play' || this.pingCd > 0 || !mechOn()) return;
    this.pingCd = CONFIG.coopMech.ping.cd;
    let x = p.x, z = p.z, id = -1;
    if (k === 0) { x = p.aimPoint.x; z = p.aimPoint.z; if (Math.hypot(x - p.x, z - p.z) < 1) { x = p.x + Math.sin(p.aimAngle) * 4; z = p.z + Math.cos(p.aimAngle) * 4; } }
    if (k === 1) {
      let best = 1e9;
      for (const e of w.enemies) { if (e.dead || e.prop) continue; const d = Math.hypot(e.x - p.aimPoint.x, e.z - p.aimPoint.z) + p.dist(e) * 0.3; if (d < best) { best = d; id = e.id; x = e.x; z = e.z; } }
    }
    const m = { t: 'pg', k, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, e: id, p: this.me };
    this.showPing(m);
    this.net?.send(m);
  }
  private showPing(m: { k: number; x: number; z: number; e: number; p: number }) {
    const w = this.world, P = w.players[m.p];
    if (!P || !mechOn()) return;
    const k = Math.max(0, Math.min(3, m.k | 0));
    let x = m.x, z = m.z, y = 0;
    const foe = m.e >= 0 ? w.enemies.find((e) => e.id === m.e) : undefined;
    if (foe) { x = foe.x; z = foe.z; y = foe.y + foe.height; }
    if (k >= 2) { x = P.x; z = P.z; y = P.y + 1.4; }
    if (k === 0) y = w.grid.topHeight(Math.round(x), Math.round(z));
    const col = [0x7dd8ff, 0xff6a50, 0xffe060, 0xd890ff][k];
    const pr = w.particles.relay; w.particles.relay = null;
    try {
      w.particles.ring(x, (k === 0 ? y : (foe ? foe.y : P.y)) + 0.1, z, col, k === 1 ? 1.6 : 1.2, 22);
      w.particles.burst(x, y + 0.6, z, col, 8, 2, 0.1, 0.5, 1);
    } finally { w.particles.relay = pr; }
    this.hud.ping(PING_ICONS[k], x, y + 1.6, z);
    audio.playLocal(`ping${k}` as Sfx, 0.9);
  }
  /** 이 플레이어가 이 화면 주인(사람)인가 — 궁극기 화면 신호를 진하게 */
  private isMine(i: number) { return this.role ? i === this.me : this.mode === 'solo' ? i === this.active : true; }

  /** 🧪 궁극기 시험 (개발 모드): i번 플레이어를 kind로 바꾸고 Lv5 갈래 side 궁극기를 바로 쓴다 */
  ultTest(i: number, side: 'a' | 'b', kind?: Kind) {
    const w = this.world;
    if (this.role === 'guest' || !w.players[i]) return null;
    if (kind && w.players[i].kind !== kind) this.swapPlayer(i, kind);
    const p = w.players[i];
    if (hasPath(p.kind)) { p.tree.delete(flagOf(5, 'a')); p.tree.delete(flagOf(5, 'b')); p.tree.add(flagOf(5, side)); refreshLoadout(p); }
    p.tree.add('ult');
    if (w.team.level < 5) w.team.level = 5;
    p.ult = CONFIG.ult.max; p.ultLockT = 0;
    w.coopGauge = 0; w.fusion.pending = null;
    w.teamDirty = true;
    w.fusion.request(p, w);
    return p.ultDef.id;
  }

  private openLobby() {
    audio.unlock();
    sfx('ui');
    this.overlay?.remove();
    this.overlay = null;
    this.state = 'lobby';
    const lobby = new Lobby(this.container, () => this.hostRoom(lobby), (code) => this.joinRoom(lobby, code), () => {
      this.leaveOnline();
      lobby.remove();
      this.lobby = null;
      this.state = 'title';
      this.showTitle();
    });
    this.lobby = lobby;
  }

  private newNet() {
    this.net?.close();
    const net = new Net();
    net.onMessage = (m) => { if (this.net === net) this.onNet(m); };
    net.onClose = (why) => { if (this.net === net) this.netLost(why); };
    this.net = net;
    return net;
  }

  private static netError(e: unknown) {
    const m = e instanceof Error ? e.message : '';
    return /[가-힣]/.test(m) ? m : '연결하지 못했어요. 인터넷을 확인하고 다시 해 주세요';
  }

  private async hostRoom(lobby: Lobby) {
    lobby.busy(true);
    lobby.say('방 만드는 중…');
    const net = this.newNet();
    net.onOpen = () => {
      if (this.net !== net || this.state !== 'lobby') return;
      const s = this.resumeOnline;
      if (s) { this.resumeOnline = null; this.onlineResume(s); } else this.onlineSelect();
    };
    try {
      const code = await net.host();
      if (this.net !== net) return;
      this.role = 'host';
      lobby.say(`방 코드 <span class="code">${code}</span>친구가 이 코드로 참가하면 바로 시작해요`);
    } catch (e) {
      if (this.net !== net) return;
      this.leaveOnline();
      lobby.busy(false);
      lobby.say(Game.netError(e), true);
    }
  }

  private async joinRoom(lobby: Lobby, code: string) {
    lobby.busy(true);
    lobby.say('방 찾는 중…');
    const net = this.newNet();
    try {
      await net.join(code);
      if (this.net !== net) return;
      this.role = 'guest';
      this.onlineSelect();
    } catch (e) {
      if (this.net !== net) return;
      this.leaveOnline();
      lobby.busy(false);
      lobby.say(Game.netError(e), true);
    }
  }

  /** 온라인 이어하기: 친구가 들어오면 캐릭터 선택 없이 저장한 판으로 */
  private onlineResume(s: RunSave) {
    this.lobby?.remove();
    this.lobby = null;
    this.mode = 'duo';
    this.kinds = s.kinds;
    this.staffs = s.staffs;
    this.setupInputs();
    this.netInfo.style.display = '';
    this.resumeRun(s);
  }

  /** 연결됨 → 각자 자기 칸에서 캐릭터 선택 */
  private onlineSelect() {
    this.lobby?.remove();
    this.lobby = null;
    this.mode = 'duo';
    this.setupInputs();
    this.touchPads.forEach((t) => t.show(false));
    const me = this.me;
    const hint = this.touch ? '카드를 눌러 선택' : 'A/D · Space 선택 (클릭도 가능)';
    const hints = me === 0 ? [hint, '친구가 고르는 중'] : ['친구가 고르는 중', hint];
    const titles = me === 0 ? ['나 (방장)', '친구'] : ['친구 (방장)', '나'];
    const cs = new CharSelect(this.container, false, hints, this.kinds, titles, this.staffs);
    cs.localCol = me;
    setTimeout(() => portraits(), 400);
    cs.onLocalChange = (i, sel, done, staff) => this.net?.send({ t: 'sel', i, sel, done, staff });
    cs.onDone = (k) => {
      if (this.charSel !== cs) return;
      this.charSel = null;
      this.kinds = k;
      this.staffs = cs.chosenStaffs();
      if (this.role === 'host') { this.touchPads.forEach((t) => t.show(true)); this.newRun('duo', false); }
    };
    this.charSel = cs;
    this.state = 'select';
    this.netInfo.style.display = '';
  }

  /** 온라인 한 프레임 */
  private onlineFrame(dt: number) {
    const c = this.sources[0].read();
    if (c.map) this.mapReq = true;
    const w = this.world;
    if (this.state === 'select') {
      const cs = this.charSel;
      if (cs) {
        if (c.menuLeft) cs.move(this.me, -1);
        if (c.menuRight) cs.move(this.me, 1);
        if (c.confirm) cs.confirm(this.me);
      }
      return;
    }
    if (this.role === 'host') {
      const cmds = [c, this.remote.read()];
      if (this.state === 'play') this.update(dt, cmds);
      else if (this.state === 'upgrade') this.updateUpgrade([c]);
      else if (this.state === 'story') this.updateStory(dt, c.confirm);
      else if (this.state === 'camp') { if (c.confirm) this.camp?.leave(); }
      else if (this.state === 'result' && c.confirm) this.newRun('duo', false);
      if (this.state === 'play' || this.state === 'upgrade' || this.state === 'story') this.sendState(dt);
      else { this.fxQueue = []; this.tgQueue = []; this.visQueue = []; this.textQueue = []; }
      return;
    }
    // 친구 폰: 조작은 보내고, 화면은 받은 상태로 그린다
    this.cutscene?.update(dt);
    if (this.state === 'upgrade') {
      if (c.menuLeft) this.menu.move(1, -1);
      if (c.menuRight) this.menu.move(1, 1);
      if (c.confirm) this.menu.confirm(1);
    }
    if (this.state === 'play') {
      this.packer.add(c);
      // 🎯 꾹 눌러 조준 표시는 내 폰에서 바로 그린다 (쓰는 건 방장이)
      const gp = w.players[1];
      if (w.dungeon && gp) {
        gp.updateAimHold(c, dt, w, 'preview');
        // 💥 궁극기를 누른 즉시 시전 연출을 먼저 (본 연출은 방장 이벤트로 — 입력 지연을 숨긴다)
        if (gp.previewCast === 4 && gp.ultReady() && gp.alive()) this.ultFx.precast(w, 1);
      }
      this.inT -= dt;
      if (this.inT <= 0) {
        this.inT = 1 / INPUT_HZ;
        this.net?.send({ t: 'in', c: this.packer.take(c) });
      }
      w.stats.time += dt;
    }
    if (w.dungeon && this.state !== 'result') {
      this.view.apply(w, dt);
      w.telegraphs.update(dt);
      w.dungeon.hazards.update(dt, w, false);
      w.dungeon.gimmicks.update(dt, w, false);
      w.dungeon.buildings.update(dt, w, false);
      w.dungeon.mesh.update();
      w.dungeon.liquids.update(dt);
      w.dungeon.animPortal(dt);
      w.dungeon.features.updateLogs(dt);
      w.dungeon.animChests(dt);
      w.dungeon.markExplored(w);
    }
  }

  /** 방장: 상태와 바뀐 바닥 칸을 보낸다 */
  private sendState(dt: number) {
    const w = this.world;
    if (this.fxQueue.length) { this.net?.send({ t: 'fx', l: this.fxQueue }); this.fxQueue = []; }
    if (this.tgQueue.length) { this.net?.send({ t: 'tg', l: this.tgQueue }); this.tgQueue = []; }
    if (this.visQueue.length || this.textQueue.length) { this.net?.send({ t: 'vx', p: this.visQueue, f: this.textQueue }); this.visQueue = []; this.textQueue = []; }
    if (w.teamDirty) { w.teamDirty = false; this.net?.send({ t: 'lv', l: w.team.level, x: w.team.xp, tr: w.players.map((p) => [...p.tree]) }); }
    const hz = this.world.dungeon?.hazards.events;
    if (hz?.length) { this.net?.send({ t: 'hz', l: hz.splice(0) }); }
    const gm = this.world.dungeon?.gimmicks.events;
    if (gm?.length) { this.net?.send({ t: 'gm', l: gm.splice(0) }); }
    this.snapT -= dt;
    if (this.snapT <= 0) {
      this.snapT += 1 / SNAP_HZ;
      if (this.snapT < 0) this.snapT = 0;
      this.net?.send(makeSnapshot(w));
    }
    // 🌀 보스를 쓰러뜨려 생긴 포탈을 친구 화면에도 (방장만 만든다)
    const pt = w.dungeon?.portal;
    if (pt && this.portalSent !== w.dungeon) { this.portalSent = w.dungeon; this.net?.send({ t: 'portal', x: pt.x, z: pt.z }); }
    // 📦 상자 열림·횃불·발판: 바뀔 때만
    const vis = w.dungeon?.visState();
    if (vis !== undefined && vis !== this.visSent) { this.visSent = vis; this.net?.send({ t: 'dv', s: vis }); }
    this.gridT -= dt;
    const last = this.gridSent;
    if (this.gridT > 0 || !last || !w.grid) return;
    const step = 0.25 - this.gridT;
    this.gridT = 0.25;
    const g = w.grid;
    const ch: number[] = [];
    for (let i = 0; i < g.tiles.length; i++) {
      last.fr[i] = Math.max(0, last.fr[i] - step);
      const fr = g.frozen[i];
      // 새로 얼었거나 다시 얼려 시간이 늘었거나 녹았을 때만
      const frChanged = (fr > 0) !== (last.fr[i] > 0) || fr > last.fr[i] + 0.5;
      if (g.tiles[i] !== last.tiles[i] || g.open[i] !== last.open[i] || frChanged || g.bridge[i] !== last.br[i]) {
        last.tiles[i] = g.tiles[i]; last.open[i] = g.open[i]; last.fr[i] = fr; last.br[i] = g.bridge[i];
        ch.push(i, g.tiles[i], g.open[i], Math.round(fr * 10) / 10, g.bridge[i]);
      }
    }
    if (ch.length) this.net?.send({ t: 'grid', c: ch });
  }

  private onNet(m: NetMsg) {
    const w = this.world;
    switch (m.t) {
      case 'sel': this.charSel?.setRemote(m.i as number, m.sel as number, m.done as boolean, m.staff as string); break;
      case 'in': if (this.role === 'host') this.remote.set(m.c as PlayerCommand); break;
      case 'skin': if (this.role === 'host' && typeof m.id === 'string') { this.remoteSkin = m.id; const p = this.world.players[1]; if (p && p.skin !== m.id) skinPlayer(p, m.id); } break;
      case 'upc':
        if (this.role === 'host' && this.state === 'upgrade') { this.menu.sel[1] = m.sel as number; this.menu.confirm(1); }
        break;
      case 'floor': if (this.role === 'guest') this.guestFloor(m); break;
      case 'lv': {
        // 🌳 팀 레벨·스킬트리 (친구 화면: HUD 표시용. 스킬 효과는 방장이 계산한다)
        if (this.role !== 'guest') break;
        const up = (m.l as number) > w.team.level;
        w.team = { level: m.l as number, xp: m.x as number };
        (m.tr as string[][]).forEach((fl, i) => { const p = w.players[i]; if (p) { p.tree.clear(); for (const f of fl) p.tree.add(f as TreeFlag); refreshLoadout(p); } });
        if (up) { sfx('levelUp'); for (const p of w.players) w.particles.ring(p.x, p.y + 0.1, p.z, 0xffe070, 1.6, 24); }
        this.notePaths();
        break;
      }
      case 's': if (this.role === 'guest') this.view.receive(m as unknown as Snapshot); break;
      case 'grid': {
        if (this.role !== 'guest' || !w.grid) break;
        const c = m.c as number[], g = w.grid;
        for (let k = 0; k < c.length; k += 5) { const i = c[k]; g.tiles[i] = c[k + 1]; g.open[i] = c[k + 2]; g.frozen[i] = c[k + 3]; g.bridge[i] = c[k + 4]; }
        g.version++;
        break;
      }
      case 'ban': this.hud.banner(m.text as string, m.dur as number); break;
      case 'fx': {
        if (this.role !== 'guest') break;
        const l = m.l as (string | number)[];
        for (let k = 0; k + 2 < l.length; k += 3) {
          if (l[k] === 'p') audio.play(l[k + 1] as Sfx, l[k + 2] as number);
          else if (l[k] === 'w') audio.warn(l[k + 1] as number, l[k + 2] as number);
          else if (l[k] === 'k') audio.streak(l[k + 1] as number);
        }
        break;
      }
      case 'alt': if (this.role === 'guest') w.dungeon?.markAltarUsed(m.i as number, w); break;
      case 'vx': {
        if (this.role !== 'guest' || !w.dungeon) break;
        for (const a of (m.p as number[][]) ?? []) w.replayFx(a);
        for (const f of (m.f as [string, number, number, number, string][]) ?? []) this.hud.floatText(f[0], f[1], f[2], f[3], f[4]);
        break;
      }
      case 'tg': if (this.role === 'guest') for (const a of m.l as number[][]) w.telegraphs.replay(a); break;
      case 'hz': if (this.role === 'guest' && w.dungeon) for (const a of m.l as number[][]) w.dungeon.hazards.replay(a, w); break;
      // 🌿 기믹 상태 (방장이 정한 것) · 늦게 받은 친구는 바뀐 목록 전체
      case 'gm': if (this.role === 'guest' && w.dungeon) w.dungeon.gimmicks.apply(m.l as number[][], w); break;
      case 'fin': if (this.role === 'guest') { this.rig.punch = m.big ? 1.5 : 1; w.shake(m.big ? 1.2 : 0.6); } break;
      case 'stk': if (this.role === 'guest') this.hud.streak(Math.max(0, (m.n as number) >= CONFIG.feel.streak.show ? m.n as number : 0), (m.c as number) ?? 0); break;
      case 'camp': if (this.role === 'guest') this.campUndoN = (m.undo as number) ?? 0;
        if (this.role === 'guest') this.openCamp(m.kinds as Kind[], m.lv as number, m.floor as number, false); break;
      case 'campEnd': if (this.role === 'guest') this.closeCamp(); break;
      case 'campMap': if (this.role === 'guest') this.camp?.showMap(); break;
      case 'ult': if (this.role === 'guest' && w.dungeon) {
        if (m.p === -1) this.ultFx.fusion(w, m.x as number, m.z as number);
        else this.ultFx.play(w, m as unknown as UltEvt, m.p === this.me);
      } break;
      case 'portal': if (this.role === 'guest') w.dungeon?.showPortal(m.x as number, m.z as number); break;
      case 'dv': if (this.role === 'guest') w.dungeon?.applyVis(m.s as string, w); break;
      case 'name': if (typeof m.n === 'string') this.remoteName = m.n.slice(0, 8); break;
      case 'dly': if (typeof m.day === 'number' && m.day === dailySeed()) friendDaily.set(m.day, Number(m.best) || 0, this.remoteName || '친구'); break;
      case 'swap': if (this.role === 'host' && this.camp && this.state === 'camp') { const msg = this.swapPlayer(1, m.k as Kind); if (msg) { this.reopenCamp(w.floor + 1); this.camp?.note(msg); } } break;
      case 'cu': if (this.role === 'host' && this.camp) { const msg = this.undoPick(1); this.camp.clearUndo(); if (msg) this.camp.note(msg); } break;
      case 'cud': if (this.role === 'guest' && this.camp) { this.camp.clearUndo(); this.camp.note(m.msg as string); } break;
      case 'cs': if (this.role === 'guest') this.showCutscene(m.play as ScenePlay, false); break;
      case 'csi': if (this.role === 'guest') this.cutscene?.goto(m.i as number); break;
      case 'cse': if (this.role === 'guest') this.closeCutscene(); break;
      case 'bark': if (this.role === 'guest') this.hud.bark(m.i as number, m.text as string); break;
      case 'rs': if (this.role === 'guest') this.showResonance(m.id as string); break;
      case 'bx': if (this.role === 'guest' && w.dungeon) { const d = w.dungeon.buildings.open(m.b as number, m.i as number, w); if (d && d.loot.startsWith('note:')) this.showNote(d.loot.slice(5)); } break;
      case 'bw': if (this.role === 'guest' && w.dungeon) w.dungeon.buildings.breakWindow(m.b as number, m.k as number, w); break;
      case 'qd': if (this.role === 'guest') { this.hud.edgeGlow([0xffffff, 0xffe070, 0x9ef0c0]); sfx('quad'); } break;
      case 'asay': if (this.role === 'guest') w.allies.say(m.i as number, m.text as string); break;
      case 'unl': if (this.role === 'guest') { this.markRescued(m.floor as number); this.bossClearAt = this.world.stats.time; this.unlockAfterBoss(m.floor as number, (t, d) => this.hud.banner(t, d)); } break;
      case 'blc': if (this.role === 'guest') this.showBlessCards(m.c as string[], false); break;
      case 'bl': if (this.role === 'guest') this.applyBless(m.id as string, true); break;
      case 'ro': if (this.role === 'guest') setRunOrder(m.o as RegionId[]); break;
      case 'mg': if (this.role === 'host') this.world.starBuff = true; break;
      case 'pg': this.showPing(m as unknown as { k: number; x: number; z: number; e: number; p: number }); break;
      case 'rx': {
        const R = REACTIONS[m.id as ReactionId];
        if (!R || this.role !== 'guest') break;
        this.tele.reaction();
        this.hud.reaction(R.name, R.kr, m.x as number, m.y as number, m.z as number, R.cls);
        codex.see(R.id);
        break;
      }
      case 'up': {
        if (this.role !== 'guest') break;
        const ids = m.c as string[][];
        const choices = ids.map((a) => a.map(unpackChoice).filter((u): u is RolledUpgrade => !!u));
        const hint = this.touch ? '카드를 눌러 선택' : 'A/D · Space 선택 (클릭도 가능)';
        this.menu.open(w.players, choices, ['친구가 고르는 중', hint], false, (m.title as string) ?? '강화 선택', !!m.tools);
        if (m.cost) { this.costView = m.cost as [number, number, number]; this.menu.setCosts(...this.costView); }
        this.menu.localCol = 1;
        this.state = 'upgrade';
        this.cursor.visible = false;
        this.touchPads.forEach((t) => t.show(false));
        break;
      }
      case 'upq': if (this.role === 'host' && this.state === 'upgrade') this.cardTool(1, m.a as 'reroll' | 'ban', m.sel as number); break;
      case 'upr':
        if (this.role === 'guest' && this.state === 'upgrade') {
          this.costView = m.cost as [number, number, number];
          this.menu.replaceCol(m.i as number, (m.c as string[]).map(unpackChoice).filter((u): u is RolledUpgrade => !!u));
        }
        break;
      case 'upd': if (this.role === 'guest') this.menu.setRemote(m.i as number, m.sel as number, true); break;
      case 'upx':
        if (this.role === 'guest' && this.state === 'upgrade') {
          this.menu.close();
          this.state = 'play';
          this.touchPads.forEach((t) => t.show(true));
        }
        break;
      case 'over':
        if (this.role !== 'guest') break;
        w.stats = m.stats as Stats;
        this.state = 'result';
        this.cursor.visible = false;
        this.touchPads.forEach((t) => t.show(false));
        this.overlay?.remove();
        this.tele.finish(!!w.stats.cleared);
        this.overlay = resultScreen(this.container, w.stats, w.players, !!w.stats.cleared, this.touch, records.submit(w.stats), () => {}, meta.earn(w.stats, !!m.hard));
        this.addTeleChart();
        { const st = this.overlay.querySelector('.start'); if (st) st.textContent = '방장이 다시 시작하면 함께 시작해요'; }
        break;
    }
  }

  /** 친구 폰: 방장이 알려 준 시드로 같은 층을 만든다 */
  private guestFloor(m: NetMsg) {
    const w = this.world;
    this.charSel?.el.remove();
    this.charSel = null;
    this.overlay?.remove();
    this.overlay = null;
    this.menu.close();
    const kinds = m.kinds as Kind[];
    const staffs = (m.staffs as string[]) ?? ['', ''];
    this.remoteSkin = (m.skins as string[] | undefined)?.[0] ?? '';
    this.net?.send({ t: 'name', n: settings.name });
    this.kinds = kinds;
    this.staffs = staffs;
    if (m.fresh) this.startTutorial();
    if (m.fresh || w.players.length !== kinds.length || kinds.some((k, i) => w.players[i].kind !== k || w.players[i].staffId !== (staffById(parseStaff(staffs[i])[0])?.id ?? '') || w.players[i].variant !== parseStaff(staffs[i])[1])) {
      w.stats = newStats();
      this.tele.reset();
      w.coop = newCoop();
      w.players.forEach((p) => { this.scene.remove(p.group); this.scene.remove(p.aimMarker); if (p.streamFx) this.scene.remove(p.streamFx); });
      w.players = kinds.map((k, i) => this.makePlayer(k, i, staffs[i]));
      setPathRoster(w.players);
      w.players.forEach((p) => this.scene.add(p.group, p.aimMarker));
      this.hud.buildPanels(w.players);
      // 💎 내 꾸미기를 호스트에게 알린다
      this.net?.send({ t: 'skin', id: cosmetics.skinFor(kinds[1]) });
    } else if (w.players[0] && w.players[0].skin !== this.remoteSkin) skinPlayer(w.players[0], this.remoteSkin);
    w.floor = m.floor as number;
    w.stats.floor = w.floor;
    if (w.floor === 1) this.pathNoted.clear(); // 새 판
    if (typeof m.rs === 'number') setRunSeed(m.rs);
    this.clearFloor();
    w.dungeon = new Dungeon(this.scene, m.seed as number, kinds, w.floor);
    this.hookBuildings();
    w.grid = w.dungeon.grid;
    const starts = w.dungeon.startPositions();
    w.players.forEach((p, i) => p.setPosition(starts[i].x, starts[i].z, w));
    this.rig.snap(w.players);
    this.hud.root.style.display = '';
    this.packer.take(this.sources[0].read());
    this.state = 'play';
    this.touchPads.forEach((t) => t.show(true));
    this.showRegion();
  }

  private updateNetInfo(dt: number) {
    if (!this.net) return;
    this.netInfoT -= dt;
    if (this.netInfoT > 0) return;
    this.netInfoT = 0.5;
    this.netInfo.textContent = `온라인 ${this.role === 'host' ? '방장' : '참가'} · 방 ${this.net.code} · 지연 ${Math.round(this.net.ping)}ms`;
  }

  /** 게임 화면을 정리하고 제목 화면으로 */
  private backToTitle() {
    this.charSel?.el.remove();
    this.charSel = null;
    this.overlay?.remove();
    this.overlay = null;
    this.menu.close();
    this.fullMap.toggle(false);
    this.touchPads.forEach((t) => t.show(false));
    this.cursor.visible = false;
    this.hud.root.style.display = 'none';
    this.closeCutscene();
    this.closeCamp();
    this.closeTown();
    this.pet?.dispose();
    this.pet = null;
    this.wellPick = null;
    setWell('');
    this.state = 'title';
    this.showTitle();
  }

  /** 연결 끊김: 처음 화면으로 */
  private netLost(why: string) {
    if (this.dev) console.info('[net] 끊김:', why);
    if (this.state === 'lobby' && this.lobby) {
      this.leaveOnline();
      this.lobby.busy(false);
      this.lobby.say(why, true);
      return;
    }
    this.leaveOnline();
    this.backToTitle();
    (this.overlay as HTMLElement | null)?.querySelector(".modes")?.insertAdjacentHTML('beforebegin', `<div class="lobby-status err">${why}</div>`);
  }

  private leaveOnline() {
    const net = this.net;
    this.net = null;
    net?.close();
    this.role = null;
    this.remote.reset();
    this.view.reset(this.world);
    this.gridSent = null;
    this.netInfo.style.display = 'none';
  }
}

/** 오프닝을 본 적 있나 (localStorage, 실패해도 게임은 그대로) */
function openingSeen() { try { return localStorage.getItem('ef-opening-seen') === '1'; } catch { return false; } }
function markOpeningSeen() { try { localStorage.setItem('ef-opening-seen', '1'); } catch { /* 저장 실패해도 괜찮다 */ } }
