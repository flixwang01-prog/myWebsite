import * as THREE from 'three';
import { PALETTE } from '../config/palette.js';
import {
  LAYER_STEP_Y,
  TREE_CENTER,
  gridToWorldX,
  gridToWorldZ,
} from '../config/layout.js';

/**
 * 严格像素风动态光影与粒子系统（全部使用硬边微像素方块 InstancedMesh，零模糊光斑）
 * 包含：壁炉跳火、旋转圣诞树闪烁彩灯、悬空蒸汽火车白烟、窗外实时飘雪、B1 冰泉微光、舞台节奏光点
 */
export class AtmosphereFX {
  constructor(scene, spriteStack) {
    this.scene = scene;
    this.spriteStack = spriteStack;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.cubeGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);
    this.dummy = new THREE.Object3D();
    this.colorObj = new THREE.Color();

    this._initFireParticles();
    this._initTreeLights();
    this._initSteamParticles();
    this._initSnowParticles();
    this._initIceSpringParticles();
    this._initStageBeatLights();

    this.steamSpawnAccum = 0;
    this.steamCursor = 0;
  }

  _createInstanced(count) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const mesh = new THREE.InstancedMesh(this.cubeGeo, mat, count);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(mesh);
    return mesh;
  }

  _initFireParticles() {
    this.fireCount = 30;
    this.fireMesh = this._createInstanced(this.fireCount);
    this.fireData = [];
    for (let i = 0; i < this.fireCount; i++) {
      this.fireData.push({
        age: Math.random(),
        speed: 0.7 + Math.random() * 0.9,
        ox: (Math.random() - 0.5) * 0.48,
        oz: (Math.random() - 0.5) * 1.1,
      });
    }
  }

  _initTreeLights() {
    this.treeLightCount = 42;
    this.treeLightMesh = this._createInstanced(this.treeLightCount);
    this.treeLightData = [];
    const lightCols = [PALETTE.STAR_WHITE, PALETTE.CANDLE_GOLD, PALETTE.RED_BRIGHT, PALETTE.LASER_CYAN, PALETTE.WARM_PINK];
    for (let i = 0; i < this.treeLightCount; i++) {
      const t = i / this.treeLightCount; // 0 bottom -> 1 top
      const layer = 42 + t * 56;
      const radius = (1 - t * 0.85) * 1.55 + 0.14;
      const angle = t * Math.PI * 10.5 + (i % 3) * 0.4;
      this.treeLightData.push({
        layer,
        radius,
        angle,
        phase: Math.random() * Math.PI * 2,
        color: lightCols[i % lightCols.length],
      });
    }
  }

  _initSteamParticles() {
    this.steamCount = 26;
    this.steamMesh = this._createInstanced(this.steamCount);
    this.steamData = [];
    for (let i = 0; i < this.steamCount; i++) {
      this.steamData.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 1,
        life: 1.4,
      });
      this.dummy.scale.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.steamMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.steamMesh.instanceMatrix.needsUpdate = true;
  }

  _initSnowParticles() {
    this.snowCount = 54;
    this.snowMesh = this._createInstanced(this.snowCount);
    this.snowData = [];
    for (let i = 0; i < this.snowCount; i++) {
      // 仅在酒馆北/东外墙后侧与屋顶上方飘落，绝不在酒馆地板下方出现“外太空星点”！
      const side = i % 3;
      let x = 0;
      let z = 0;
      if (side === 0) { x = (Math.random() - 0.5) * 18; z = -8.6 - Math.random() * 1.8; }
      else if (side === 1) { x = 8.6 + Math.random() * 1.8; z = (Math.random() - 0.5) * 16; }
      else { x = (Math.random() - 0.5) * 16; z = (Math.random() - 0.5) * 14; }
      this.snowData.push({
        x,
        y: 3.5 + Math.random() * 7.8,
        z,
        speed: 0.55 + Math.random() * 0.55,
        drift: Math.random() * Math.PI * 2,
        col: i % 3 === 0 ? PALETTE.SNOW_BLUE : (i % 3 === 1 ? PALETTE.ICE_CYAN : PALETTE.SNOW_WHITE),
      });
    }
  }

  _initIceSpringParticles() {
    this.iceCount = 20;
    this.iceMesh = this._createInstanced(this.iceCount);
    this.iceData = [];
    for (let i = 0; i < this.iceCount; i++) {
      this.iceData.push({
        x: gridToWorldX(172 + Math.random() * 36),
        z: gridToWorldZ(56 + Math.random() * 100),
        age: Math.random(),
        speed: 0.4 + Math.random() * 0.45,
      });
    }
  }

  _initStageBeatLights() {
    this.stageCount = 15;
    this.stageMesh = this._createInstanced(this.stageCount);
    this.stageData = [];
    const xs = [154, 168, 186, 204, 218];
    for (let i = 0; i < this.stageCount; i++) {
      this.stageData.push({
        x: gridToWorldX(xs[i % xs.length]) + (Math.random() - 0.5) * 0.25,
        z: gridToWorldZ(97) + (Math.random() - 0.5) * 0.2,
        phase: (i % 5) * 0.8 + Math.random() * 0.5,
        heightOff: (Math.floor(i / 5)) * 0.16,
      });
    }
  }

  update(dt, elapsed, showcaseState, treeRotationY, chimneyWorldPos) {
    const effClip = showcaseState.effectiveClipLayer;
    const offB1 = this.spriteStack.getSegmentExplodeOffset('B1');
    const off1F = this.spriteStack.getSegmentExplodeOffset('1F');
    const off15F = this.spriteStack.getSegmentExplodeOffset('15F');

    // 1. 壁炉跳火与上升火星 (1F)
    const fireBaseX = gridToWorldX(217);
    const fireBaseZ = gridToWorldZ(158);
    const fireBaseY = 38 * LAYER_STEP_Y + off1F;
    const fireVisible = effClip >= 38;
    for (let i = 0; i < this.fireCount; i++) {
      const p = this.fireData[i];
      p.age = (p.age + dt * p.speed) % 1;
      if (!fireVisible) {
        this.dummy.scale.set(0, 0, 0);
      } else {
        const s = (1 - p.age) * 1.35;
        this.dummy.position.set(
          fireBaseX + p.ox + Math.sin(elapsed * 8 + i) * 0.08,
          fireBaseY + p.age * 1.15,
          fireBaseZ + p.oz + Math.cos(elapsed * 7 + i) * 0.08
        );
        this.dummy.scale.set(s, s, s);
        const colHex = p.age < 0.25 ? PALETTE.STAR_WHITE : (p.age < 0.55 ? PALETTE.CANDLE_GOLD : (p.age < 0.82 ? PALETTE.FIRE_ORANGE : PALETTE.RED_BRIGHT));
        this.fireMesh.setColorAt(i, this.colorObj.set(colHex));
      }
      this.dummy.updateMatrix();
      this.fireMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.fireMesh.instanceMatrix.needsUpdate = true;
    if (this.fireMesh.instanceColor) this.fireMesh.instanceColor.needsUpdate = true;

    // 2. 自转圣诞树闪烁彩灯 (跟随圣诞树自转与 1F 爆炸偏移)
    const treeX = gridToWorldX(TREE_CENTER.x);
    const treeZ = gridToWorldZ(TREE_CENTER.z);
    for (let i = 0; i < this.treeLightCount; i++) {
      const tl = this.treeLightData[i];
      if (tl.layer > effClip) {
        this.dummy.scale.set(0, 0, 0);
      } else {
        const ang = tl.angle - treeRotationY;
        const pulse = 0.65 + 0.55 * Math.sin(elapsed * 4.5 + tl.phase);
        this.dummy.position.set(
          treeX + Math.cos(ang) * tl.radius,
          tl.layer * LAYER_STEP_Y + off1F,
          treeZ + Math.sin(ang) * tl.radius
        );
        this.dummy.scale.set(pulse, pulse, pulse);
        this.treeLightMesh.setColorAt(i, this.colorObj.set(pulse > 1.05 ? PALETTE.STAR_WHITE : tl.color));
      }
      this.dummy.updateMatrix();
      this.treeLightMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.treeLightMesh.instanceMatrix.needsUpdate = true;
    if (this.treeLightMesh.instanceColor) this.treeLightMesh.instanceColor.needsUpdate = true;

    // 3. 1.5F 悬空蒸汽送酒小火车白烟粒子
    const trainVisible = effClip >= 88;
    if (trainVisible && showcaseState.trainEnabled && chimneyWorldPos) {
      this.steamSpawnAccum += dt;
      if (this.steamSpawnAccum >= 0.12) {
        this.steamSpawnAccum = 0;
        const sp = this.steamData[this.steamCursor];
        this.steamCursor = (this.steamCursor + 1) % this.steamCount;
        sp.active = true;
        sp.x = chimneyWorldPos.x + (Math.random() - 0.5) * 0.08;
        sp.y = chimneyWorldPos.y + 0.06;
        sp.z = chimneyWorldPos.z + (Math.random() - 0.5) * 0.08;
        sp.vx = (Math.random() - 0.5) * 0.18;
        sp.vy = 0.65 + Math.random() * 0.35;
        sp.vz = (Math.random() - 0.5) * 0.18;
        sp.age = 0;
      }
    }
    for (let i = 0; i < this.steamCount; i++) {
      const sp = this.steamData[i];
      if (sp.active) {
        sp.age += dt / sp.life;
        if (sp.age >= 1) sp.active = false;
      }
      if (!sp.active || !trainVisible) {
        this.dummy.scale.set(0, 0, 0);
      } else {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        const s = (1 - sp.age) * (0.85 + sp.age * 1.1);
        this.dummy.position.set(sp.x, sp.y, sp.z);
        this.dummy.scale.set(s, s, s);
        this.steamMesh.setColorAt(i, this.colorObj.set(sp.age < 0.4 ? PALETTE.SNOW_WHITE : PALETTE.ICE_CYAN));
      }
      this.dummy.updateMatrix();
      this.steamMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.steamMesh.instanceMatrix.needsUpdate = true;
    if (this.steamMesh.instanceColor) this.steamMesh.instanceColor.needsUpdate = true;

    // 4. 窗外与屋顶上方柔和冬雪（严控最低高度 y >= 2.6，彻底杜绝酒馆下方出现漂浮星点）
    for (let i = 0; i < this.snowCount; i++) {
      const sn = this.snowData[i];
      sn.y -= sn.speed * dt;
      if (sn.y < 2.6) sn.y = 11.2;
      const fade = Math.min(1, (sn.y - 2.6) / 1.4);
      const sx = sn.x + Math.sin(elapsed * 0.9 + sn.drift) * 0.4;
      const sz = sn.z + Math.cos(elapsed * 0.8 + sn.drift) * 0.4;
      const depthScale = ((i % 3 === 0) ? 0.36 : ((i % 3 === 1) ? 0.52 : 0.68)) * fade;
      this.dummy.position.set(sx, sn.y, sz);
      this.dummy.scale.set(depthScale, depthScale, depthScale);
      this.snowMesh.setColorAt(i, this.colorObj.set(sn.col));
      this.dummy.updateMatrix();
      this.snowMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.snowMesh.instanceMatrix.needsUpdate = true;
    if (this.snowMesh.instanceColor) this.snowMesh.instanceColor.needsUpdate = true;

    // 5. B1 魔法冰泉微光气泡
    const iceVisible = effClip >= 8;
    for (let i = 0; i < this.iceCount; i++) {
      const ic = this.iceData[i];
      ic.age = (ic.age + dt * ic.speed) % 1;
      if (!iceVisible) {
        this.dummy.scale.set(0, 0, 0);
      } else {
        const s = Math.sin(ic.age * Math.PI) * 0.95;
        this.dummy.position.set(ic.x, 9 * LAYER_STEP_Y + offB1 + ic.age * 0.85, ic.z);
        this.dummy.scale.set(s, s, s);
        this.iceMesh.setColorAt(i, this.colorObj.set(ic.age < 0.5 ? PALETTE.LASER_CYAN : PALETTE.SNOW_WHITE));
      }
      this.dummy.updateMatrix();
      this.iceMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.iceMesh.instanceMatrix.needsUpdate = true;
    if (this.iceMesh.instanceColor) this.iceMesh.instanceColor.needsUpdate = true;

    // 6. 1F 演出舞台节奏脚灯光点
    const stageVisible = effClip >= 43;
    for (let i = 0; i < this.stageCount; i++) {
      const st = this.stageData[i];
      if (!stageVisible) {
        this.dummy.scale.set(0, 0, 0);
      } else {
        const beat = Math.max(0, Math.sin(elapsed * 7.2 + st.phase));
        const s = 0.5 + beat * 0.85;
        this.dummy.position.set(st.x, 43 * LAYER_STEP_Y + off1F + st.heightOff + beat * 0.14, st.z);
        this.dummy.scale.set(s, s, s);
        this.stageMesh.setColorAt(i, this.colorObj.set(beat > 0.6 ? PALETTE.STAR_WHITE : PALETTE.CANDLE_GOLD));
      }
      this.dummy.updateMatrix();
      this.stageMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.stageMesh.instanceMatrix.needsUpdate = true;
    if (this.stageMesh.instanceColor) this.stageMesh.instanceColor.needsUpdate = true;
  }
}
