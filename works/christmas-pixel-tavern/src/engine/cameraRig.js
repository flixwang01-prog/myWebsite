import * as THREE from 'three';
import { CAMERA_PRESETS } from '../config/layout.js';

/**
 * 正交等轴摄影机控制器
 * - 固定经典 35.264° 等轴俯角，彻底无透视畸变
 * - 支持鼠标左键 360° 丝滑阻尼旋转、滚轮清晰缩放、右键/Shift+左键平移
 * - 支持平滑过渡至任意预设机位（视角A/视角B/局部微距）
 */
export class CameraRig {
  constructor(domElement) {
    this.domElement = domElement;
    this.frustumHeight = 20.5;
    this.elevationDeg = 31.2; // 微降俯角以彻底打开二楼挑空下方的吧台酒墙与舞台雪景纵深视野！
    this.orbitDistance = 42;

    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera = new THREE.OrthographicCamera(
      (-this.frustumHeight * aspect) / 2,
      (this.frustumHeight * aspect) / 2,
      this.frustumHeight / 2,
      -this.frustumHeight / 2,
      0.1,
      200
    );

    const init = CAMERA_PRESETS.angleB;
    this.yawDeg = init.yawDeg;
    this.targetYawDeg = init.yawDeg;

    this.zoom = init.zoom;
    this.targetZoom = init.zoom;

    this.target = new THREE.Vector3(init.target.x, init.target.y, init.target.z);
    this.desiredTarget = this.target.clone();

    this.autoOrbit = false;
    this.autoOrbitSpeedDeg = 14; // deg/sec

    this.isDragging = false;
    this.dragMode = 'orbit';
    this.lastX = 0;
    this.lastY = 0;

    this._bindEvents();
    this.update(1);
  }

  _bindEvents() {
    const el = this.domElement;

    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener('pointerdown', (e) => {
      this.isDragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      el.setPointerCapture(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.isDragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;

      if (this.dragMode === 'orbit') {
        this.targetYawDeg -= dx * 0.42;
      } else {
        const panScale = 0.022 / this.zoom;
        const yawRad = THREE.MathUtils.degToRad(this.yawDeg);
        const rightX = Math.cos(yawRad);
        const rightZ = -Math.sin(yawRad);
        this.desiredTarget.x -= dx * rightX * panScale;
        this.desiredTarget.z -= dx * rightZ * panScale;
        this.desiredTarget.y += dy * panScale * 1.15;
        this.desiredTarget.x = THREE.MathUtils.clamp(this.desiredTarget.x, -10, 10);
        this.desiredTarget.z = THREE.MathUtils.clamp(this.desiredTarget.z, -10, 10);
        this.desiredTarget.y = THREE.MathUtils.clamp(this.desiredTarget.y, -2.5, 13);
      }
    });

    const endDrag = (e) => {
      this.isDragging = false;
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.9 : 1.11;
        this.targetZoom = THREE.MathUtils.clamp(this.targetZoom * factor, 0.55, 3.6);
      },
      { passive: false }
    );
  }

  onResize(width, height) {
    const aspect = width / Math.max(1, height);
    this.camera.left = (-this.frustumHeight * aspect) / 2;
    this.camera.right = (this.frustumHeight * aspect) / 2;
    this.camera.top = this.frustumHeight / 2;
    this.camera.bottom = -this.frustumHeight / 2;
    this.camera.updateProjectionMatrix();
  }

  setPreset(presetId) {
    const preset = CAMERA_PRESETS[presetId];
    if (!preset) return;
    // 最短角度路径插值
    const curNorm = ((this.yawDeg % 360) + 360) % 360;
    let delta = preset.yawDeg - curNorm;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    this.targetYawDeg = this.yawDeg + delta;
    this.targetZoom = preset.zoom;
    this.desiredTarget.set(preset.target.x, preset.target.y, preset.target.z);
  }

  setAutoOrbit(enabled) {
    this.autoOrbit = enabled;
  }

  getYawDeg() {
    return ((this.yawDeg % 360) + 360) % 360;
  }

  update(dt) {
    if (this.autoOrbit && !this.isDragging) {
      this.targetYawDeg += this.autoOrbitSpeedDeg * dt;
    }

    const damp = 1 - Math.exp(-8.5 * dt);
    this.yawDeg += (this.targetYawDeg - this.yawDeg) * damp;
    this.zoom += (this.targetZoom - this.zoom) * damp;
    this.target.lerp(this.desiredTarget, damp);

    const yawRad = THREE.MathUtils.degToRad(this.yawDeg);
    const elevRad = THREE.MathUtils.degToRad(this.elevationDeg);
    const horizDist = this.orbitDistance * Math.cos(elevRad);
    const vertDist = this.orbitDistance * Math.sin(elevRad);

    this.camera.position.set(
      this.target.x + Math.sin(yawRad) * horizDist,
      this.target.y + vertDist,
      this.target.z + Math.cos(yawRad) * horizDist
    );
    this.camera.lookAt(this.target);

    if (Math.abs(this.camera.zoom - this.zoom) > 0.0005) {
      this.camera.zoom = this.zoom;
      this.camera.updateProjectionMatrix();
    }
  }
}
