import * as THREE from 'three';
import { CONFIG } from '../config';

/**
 * 공유 쿼터뷰 카메라 (원근): 두 캐릭터의 중간을 위에서 비스듬히 내려다보고,
 * 멀어지면 뒤로 물러나 줌아웃한다.
 */
export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  private target = new THREE.Vector3();
  private viewH = CONFIG.camera.baseViewHeight;
  private dir: THREE.Vector3;
  private shakeOff = new THREE.Vector3();
  /** 초점까지 거리 (안개 계산용) */
  distance = 20;
  /** 방 크기에 따른 줌 배율 (보이는 범위) */
  zoom = 1;
  /** 보스방 전경: 잠깐 방 가운데를 넓게 보여 준다 */
  private ov = { x: 0, z: 0, h: 0, t: 0 };
  overview(x: number, z: number, viewH: number, t: number) { this.ov = { x, z, h: viewH, t }; }

  constructor() {
    this.camera = new THREE.PerspectiveCamera(CONFIG.camera.fovDeg, 1, 0.5, 220);
    const yaw = THREE.MathUtils.degToRad(CONFIG.camera.yawDeg);
    const pitch = THREE.MathUtils.degToRad(CONFIG.camera.pitchDeg);
    this.dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.resize();
  }

  resize() {
    const a = window.innerWidth / window.innerHeight;
    this.camera.aspect = a;
    // 세로 화면(휴대폰)에서는 좌우가 너무 좁아지지 않게 더 물러난다
    const h = Math.max(this.viewH, (this.viewH * 0.84) / a);
    this.distance = h / 2 / Math.tan(THREE.MathUtils.degToRad(CONFIG.camera.fovDeg) / 2);
    this.camera.updateProjectionMatrix();
  }

  snap(points: { x: number; y: number; z: number }[]) {
    this.follow(points, 1, 0, true);
  }

  /** 화면 당김 (1이면 기본 세기). 저절로 풀린다 */
  punch = 0;
  /** 💥 궁극기: 시전자 쪽으로 살짝 당겼다 돌아온다 (각자 화면에서만) */
  pull = { t: 0, x: 0, z: 0 };
  /** ✋ 카메라 앞당기기: 내가 가는 방향(단위 벡터, 0이면 멈춤) — 화면 폭의 몇 %만큼 앞을 보여 준다 */
  leadDir = { x: 0, z: 0 };
  private lead = { x: 0, z: 0 };
  pullTo(x: number, z: number) { this.pull.t = CONFIG.ultFx.camTime; this.pull.x = x; this.pull.z = z; }

  follow(points: { x: number; y: number; z: number }[], dt: number, shake: number, instant = false) {
    if (!points.length) return;
    const c = new THREE.Vector3();
    points.forEach((p) => c.add(new THREE.Vector3(p.x, p.y * 0.5, p.z)));
    c.divideScalar(points.length);
    let spread = 0;
    if (points.length > 1) spread = Math.hypot(points[0].x - points[1].x, points[0].z - points[1].z);
    const C = CONFIG.camera;
    let wantH = this.zoom * Math.min(C.maxViewHeight, Math.max(C.baseViewHeight, C.baseViewHeight + (spread - 3.5) * C.zoomPerDistance));
    // 📱 가로로 눕힌 폰처럼 세로가 짧은 화면: 조금 당겨서 캐릭터·적을 크게
    if (window.innerHeight < C.smallScreen.below) wantH *= C.smallScreen.mul;
    let k = instant ? 1 : 1 - Math.exp(-C.followLerp * dt);
    if (this.punch > 0) {
      wantH *= 1 - CONFIG.feel.finisher.punch * Math.min(1, this.punch);
      this.punch = Math.max(0, this.punch - dt * 1.2);
    }
    {
      const F = CONFIG.feel, wv = this.viewH * this.camera.aspect * F.camLead, k2 = instant ? 1 : 1 - Math.exp(-F.camLeadLerp * dt);
      this.lead.x += (this.leadDir.x * wv - this.lead.x) * k2; this.lead.z += (this.leadDir.z * wv - this.lead.z) * k2;
      c.x += this.lead.x; c.z += this.lead.z;
    }
    if (this.pull.t > 0) {
      const U = CONFIG.ultFx, env = Math.sin(Math.PI * (1 - this.pull.t / U.camTime));
      wantH *= 1 - U.camPull * env;
      c.x += (this.pull.x - c.x) * U.camShift * env; c.z += (this.pull.z - c.z) * U.camShift * env;
      this.pull.t = Math.max(0, this.pull.t - dt);
    }
    if (this.ov.t > 0) {
      this.ov.t -= dt;
      c.set(this.ov.x, 0, this.ov.z);
      wantH = Math.max(wantH, this.ov.h);
      k = 1 - Math.exp(-2.5 * dt);
    }
    this.target.lerp(c, k);
    this.viewH += (wantH - this.viewH) * k;
    this.resize();
    this.shakeOff.set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(shake * shake * 0.6);
    this.camera.position.copy(this.target).addScaledVector(this.dir, this.distance).add(this.shakeOff);
    this.camera.lookAt(this.target.clone().add(this.shakeOff));
  }

  get focus() { return this.target; }
}
