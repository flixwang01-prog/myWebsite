import * as THREE from 'three';
import {
  DIR_NAMES,
  LAYER_STEP_Y,
  gridToWorldX,
  gridToWorldZ,
} from '../config/layout.js';
import { ROSTER } from '../config/roster.js';
import { MOTION_LIBRARY } from './motionLibrary.js';
import {
  CHAR_DIRS,
  CHAR_FRAMES,
  CHAR_FRAME_H,
  CHAR_FRAME_W,
  composeCharacterTexture,
} from './spriteComposer.js';
import { createPixelLitMaterial } from '../engine/pixelLighting.js';

/**
 * 八向 45° 平面角色 3D 化管理系统（接入世界空间统一暖光场，与酒馆光影浑然一体！）
 */
export class CharacterSystem {
  constructor(scene, spriteStack, sharedLightUniforms) {
    this.scene = scene;
    this.spriteStack = spriteStack;
    this.lightUniforms = sharedLightUniforms;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.characters = [];
    // 32×44 超细圆润像素画幅配合 0.042 比例：1.34 × 1.85 世界单位，像素细腻度翻倍且圆润零锯齿！
    const worldW = CHAR_FRAME_W * 0.042;
    const worldH = CHAR_FRAME_H * 0.042;
    this.sharedGeo = new THREE.PlaneGeometry(worldW, worldH);
    this.sharedGeo.translate(0, worldH * 0.44, 0);

    // 依次入场演出状态
    this.entranceActive = false;
    this.entranceElapsed = 0;
    this.entranceDuration = 3.8;
    this.onAllArrived = null;

    this._initCharacters();
  }

  _initCharacters() {
    // 按区域顺序分组，供依次入场波浪演出使用
    ROSTER.forEach((recipe, idx) => {
      const texture = composeCharacterTexture(recipe);
      const mat = createPixelLitMaterial(texture, this.lightUniforms, { isCharacter: true });

      const mesh = new THREE.Mesh(this.sharedGeo, mat);
      const wx = gridToWorldX(recipe.x);
      const wz = gridToWorldZ(recipe.z);
      mesh.position.set(wx, recipe.layerY * LAYER_STEP_Y, wz);
      this.group.add(mesh);

      const motionDef = MOTION_LIBRARY[recipe.motion] || MOTION_LIBRARY.idle;
      this.characters.push({
        index: idx,
        recipe,
        mesh,
        mat,
        texture,
        motionDef,
        gx: recipe.x,
        gz: recipe.z,
        facingDeg: recipe.facingDeg,
        dirIndex: 0,
        animPhase: Math.random() * 4,
        walkSegIdx: 0,
        walkSegT: 0,
        revealTime: (idx / ROSTER.length) * 3.2,
        arrived: true,
      });
    });
  }

  /**
   * 触发「五十二位客人与店员依次入场」演出
   */
  playEntranceSequence(onComplete = null) {
    this.entranceActive = true;
    this.entranceElapsed = 0;
    this.onAllArrived = onComplete;
    for (const c of this.characters) {
      c.arrived = false;
      c.mesh.scale.set(0.01, 0.01, 1);
    }
  }

  /**
   * 3D 打印开始前先隐去角色，待建筑打印完后统一波浪登场
   */
  hideAllForBuild() {
    this.entranceActive = false;
    for (const c of this.characters) {
      c.arrived = false;
      c.mesh.visible = false;
    }
  }

  getArrivedCount() {
    let count = 0;
    for (const c of this.characters) {
      if (c.arrived) count++;
    }
    return count;
  }

  update(dt, cameraYawDeg, showcaseState, camera, debugLabelRoot) {
    const camYawRad = THREE.MathUtils.degToRad(cameraYawDeg);
    const { effectiveClipLayer, debug8Dir } = showcaseState;

    if (this.entranceActive) {
      this.entranceElapsed += dt;
      if (this.entranceElapsed >= this.entranceDuration) {
        this.entranceActive = false;
        for (const c of this.characters) {
          c.arrived = true;
          c.mesh.scale.set(1, 1, 1);
        }
        if (this.onAllArrived) {
          const cb = this.onAllArrived;
          this.onAllArrived = null;
          cb();
        }
      }
    }

    const debugTags = [];

    for (let i = 0; i < this.characters.length; i++) {
      const c = this.characters[i];
      const r = c.recipe;

      // 1. 巡游角色沿安全路径漫步并动态更新世界朝向
      if (r.walkPath && r.walkPath.length >= 2) {
        const p0 = r.walkPath[c.walkSegIdx];
        const p1 = r.walkPath[(c.walkSegIdx + 1) % r.walkPath.length];
        const dx = p1[0] - p0[0];
        const dz = p1[1] - p0[1];
        const dist = Math.max(1, Math.hypot(dx, dz));
        const speedPxPerSec = 9.5;
        c.walkSegT += (speedPxPerSec * dt) / dist;
        if (c.walkSegT >= 1) {
          c.walkSegT -= 1;
          c.walkSegIdx = (c.walkSegIdx + 1) % r.walkPath.length;
        }
        const curP0 = r.walkPath[c.walkSegIdx];
        const curP1 = r.walkPath[(c.walkSegIdx + 1) % r.walkPath.length];
        c.gx = curP0[0] + (curP1[0] - curP0[0]) * c.walkSegT;
        c.gz = curP0[1] + (curP1[1] - curP0[1]) * c.walkSegT;
        // 0°=+Z(南), 90°=+X(东)
        c.facingDeg = ((THREE.MathUtils.radToDeg(Math.atan2(curP1[0] - curP0[0], curP1[1] - curP0[1])) % 360) + 360) % 360;
      }

      // 2. 依次入场波浪弹跳缩放
      let popBounceY = 0;
      if (this.entranceActive) {
        if (this.entranceElapsed < c.revealTime) {
          c.mesh.visible = false;
          continue;
        }
        c.arrived = true;
        const p = Math.min(1, (this.entranceElapsed - c.revealTime) / 0.36);
        const overshoot = p < 0.7 ? (p / 0.7) * 1.15 : 1.15 - ((p - 0.7) / 0.3) * 0.15;
        c.mesh.scale.set(overshoot, overshoot, 1);
        popBounceY = Math.sin(p * Math.PI) * 0.42;
      } else if (!c.arrived) {
        c.mesh.visible = false;
        continue;
      } else {
        c.mesh.scale.set(1, 1, 1);
      }

      // 3. 剖切高度判定 + 爆炸拆解楼层同步偏移
      const clippedOut = r.layerY > effectiveClipLayer;
      c.mesh.visible = !clippedOut;
      if (clippedOut) continue;

      const explodeY = this.spriteStack.getSegmentExplodeOffset(r.floorSeg);
      c.mesh.position.set(
        gridToWorldX(c.gx),
        r.layerY * LAYER_STEP_Y + explodeY + popBounceY,
        gridToWorldZ(c.gz)
      );

      // 始终面向相机的水平偏航角（圆柱直立公告板，保持角色竖直不后仰）
      c.mesh.rotation.y = camYawRad;

      // 4. 核心八向 45° 精灵切面公式
      const relDeg = ((cameraYawDeg - c.facingDeg) % 360 + 360) % 360;
      const dirIndex = Math.round(relDeg / 45) % CHAR_DIRS;
      c.dirIndex = dirIndex;

      // 5. 推进共享动作库帧索引
      c.animPhase = (c.animPhase + dt * c.motionDef.fps) % CHAR_FRAMES;
      const frameIdx = Math.floor(c.animPhase);

      // 更新 Shader UV 偏移（DataTexture flipY=true 时 dir=0 位于图集最顶行）
      c.mat.uniforms.uUvOffset.value.set(
        frameIdx / CHAR_FRAMES,
        (CHAR_DIRS - 1 - dirIndex) / CHAR_DIRS
      );

      // 收集代表性 8 向调试角标（精选 6 位标志性角色，避免 52 个标签重叠遮挡画面）
      if (debug8Dir && (i === 0 || i === 7 || i === 14 || i === 32 || i === 40 || i === 50)) {
        const proj = c.mesh.position.clone();
        proj.y += 2.35;
        proj.project(camera);
        if (proj.z >= -1 && proj.z <= 1) {
          const sx = (proj.x * 0.5 + 0.5) * window.innerWidth;
          const sy = (-proj.y * 0.5 + 0.5) * window.innerHeight;
          debugTags.push({
            x: sx,
            y: sy,
            text: `${r.name} · ${DIR_NAMES[dirIndex]} (${Math.round(relDeg)}°)`,
          });
        }
      }
    }

    if (debugLabelRoot) {
      if (debugTags.length === 0) {
        debugLabelRoot.dataset.hasCharTags = '0';
      } else {
        debugLabelRoot.dataset.hasCharTags = '1';
      }
    }

    return debugTags;
  }
}
