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

  follow(points: { x: number; y: number; z: number }[], dt: number, shake: number, instant = false) {
    if (!points.length) return;
    const c = new THREE.Vector3();
    points.forEach((p) => c.add(new THREE.Vector3(p.x, p.y * 0.5, p.z)));
    c.divideScalar(points.length);
    let spread = 0;
    if (points.length > 1) spread = Math.hypot(points[0].x - points[1].x, points[0].z - points[1].z);
    const C = CONFIG.camera;
    const wantH = Math.min(C.maxViewHeight, Math.max(C.baseViewHeight, C.baseViewHeight + (spread - 3.5) * C.zoomPerDistance));
    const k = instant ? 1 : 1 - Math.exp(-C.followLerp * dt);
    this.target.lerp(c, k);
    this.viewH += (wantH - this.viewH) * k;
    this.resize();
    this.shakeOff.set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(shake * shake * 0.6);
    this.camera.position.copy(this.target).addScaledVector(this.dir, this.distance).add(this.shakeOff);
    this.camera.lookAt(this.target.clone().add(this.shakeOff));
  }

  get focus() { return this.target; }
}
