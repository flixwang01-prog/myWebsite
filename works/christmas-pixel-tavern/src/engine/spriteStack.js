import * as THREE from 'three';
import {
  GRID_SIZE,
  LAYER_STEP_Y,
  PIXEL_UNIT,
  SEGMENTS,
  TOTAL_LAYERS,
  getSegmentForLayer,
  gridToWorldX,
  gridToWorldZ,
} from '../config/layout.js';
import { createPixelLitMaterial } from './pixelLighting.js';

/**
 * 核心精灵堆叠渲染器（升级版：接入世界空间像素阶梯光影 + 典雅剖面底座防穿帮）
 */
export class SpriteStackRenderer {
  constructor(scene, sharedLightUniforms) {
    this.scene = scene;
    this.lightUniforms = sharedLightUniforms;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.sharedMainGeo = new THREE.PlaneGeometry(GRID_SIZE * PIXEL_UNIT, GRID_SIZE * PIXEL_UNIT);
    this.sharedMainGeo.rotateX(-Math.PI / 2);

    this.mainLayerMeshes = new Array(TOTAL_LAYERS).fill(null);
    this.wallMeshes = { N: [], S: [], E: [], W: [] };
    this.subAxisStacks = [];

    this.segmentCurrentOffset = {};
    for (const seg of SEGMENTS) {
      this.segmentCurrentOffset[seg.id] = 0;
    }
  }

  bakeMainLayers(buffers) {
    for (let i = 0; i < TOTAL_LAYERS; i++) {
      const buf = buffers[i];
      if (!buf || !buf.hasPixels) continue;
      const tex = buf.toDataTexture();
      const mat = createPixelLitMaterial(tex, this.lightUniforms, { isCharacter: false });
      const mesh = new THREE.Mesh(this.sharedMainGeo, mat);
      const seg = getSegmentForLayer(i);
      mesh.position.y = i * LAYER_STEP_Y;
      mesh.userData = { layerIndex: i, segmentId: seg.id };
      this.root.add(mesh);
      this.mainLayerMeshes[i] = mesh;
    }
  }

  bakeWallSlices(dir, layerMap) {
    for (const [layerIndex, buf] of layerMap.entries()) {
      if (!buf || !buf.hasPixels) continue;
      const tex = buf.toDataTexture();
      const mat = createPixelLitMaterial(tex, this.lightUniforms, { isCharacter: false });
      const mesh = new THREE.Mesh(this.sharedMainGeo, mat);
      const seg = getSegmentForLayer(layerIndex);
      mesh.position.y = layerIndex * LAYER_STEP_Y;
      mesh.userData = { layerIndex, segmentId: seg.id, wallDir: dir };
      this.root.add(mesh);
      this.wallMeshes[dir].push(mesh);
    }
  }

  createSubAxisStack({
    id,
    buffers,
    gridX,
    gridZ,
    baseLayer,
    segmentId,
    sliceWidth = 64,
    sliceHeight = 64,
    pixelUnit = 0.08,
    layerStep = LAYER_STEP_Y,
    pivotOffsetX = 0,
    pivotOffsetZ = 0,
    ignoreClipBelow = false,
  }) {
    const group = new THREE.Group();
    group.position.set(
      gridToWorldX(gridX),
      baseLayer * LAYER_STEP_Y,
      gridToWorldZ(gridZ)
    );

    const geo = new THREE.PlaneGeometry(sliceWidth * pixelUnit, sliceHeight * pixelUnit);
    geo.rotateX(-Math.PI / 2);
    if (pivotOffsetX !== 0 || pivotOffsetZ !== 0) {
      geo.translate(pivotOffsetX * pixelUnit, 0, pivotOffsetZ * pixelUnit);
    }

    const sliceMeshes = [];
    for (let i = 0; i < buffers.length; i++) {
      const buf = buffers[i];
      if (!buf || !buf.hasPixels) continue;
      const tex = buf.toDataTexture();
      const mat = createPixelLitMaterial(tex, this.lightUniforms, { isCharacter: false });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.y = i * layerStep;
      const absLayer = baseLayer + Math.round((i * layerStep) / LAYER_STEP_Y);
      mesh.userData = { localIndex: i, absLayer };
      group.add(mesh);
      sliceMeshes.push(mesh);
    }

    this.root.add(group);
    const entry = {
      id,
      group,
      sliceMeshes,
      baseLayer,
      segmentId,
      ignoreClipBelow,
      baseWorldX: gridToWorldX(gridX),
      baseWorldZ: gridToWorldZ(gridZ),
    };
    this.subAxisStacks.push(entry);
    return entry;
  }

  getSegmentExplodeOffset(segmentId) {
    return this.segmentCurrentOffset[segmentId] || 0;
  }

  update(showcaseState, cameraYawDeg) {
    const { effectiveClipLayer, explodeFactor, roofVisible, autoWallCutaway } = showcaseState;

    for (const seg of SEGMENTS) {
      this.segmentCurrentOffset[seg.id] = seg.explodeY * explodeFactor;
    }

    // 常规整楼展示时（未剖切到 B1 且未爆炸），隐藏 B1 内部切片、保留完整深木剖面外裙板，彻底告别底部灰砖人行道穿帮！
    const inspectingB1 = effectiveClipLayer <= 27 || explodeFactor > 0.08 || showcaseState.trapdoorFactor > 0.04 || showcaseState.isPrinting;

    // 1. 主轴 160 层
    for (let i = 0; i < TOTAL_LAYERS; i++) {
      const mesh = this.mainLayerMeshes[i];
      if (!mesh) continue;
      const segId = mesh.userData.segmentId;
      const isRoof = segId === 'ROOF';
      const hideB1Interior = segId === 'B1' && !inspectingB1 && i >= 1;
      const visible = i <= effectiveClipLayer && (!isRoof || roofVisible) && !hideB1Interior;
      mesh.visible = visible;
      if (visible) {
        mesh.position.y = i * LAYER_STEP_Y + this.segmentCurrentOffset[segId];
      }
    }

    // 2. 四面外墙智能背墙剔除
    const yawRad = THREE.MathUtils.degToRad(cameraYawDeg);
    const camDirX = Math.sin(yawRad);
    const camDirZ = Math.cos(yawRad);

    const wallHideThreshold = 0.12;
    const hideWall = {
      N: autoWallCutaway && camDirZ < -wallHideThreshold,
      S: autoWallCutaway && camDirZ > wallHideThreshold,
      E: autoWallCutaway && camDirX > wallHideThreshold,
      W: autoWallCutaway && camDirX < -wallHideThreshold,
    };

    for (const dir of ['N', 'S', 'E', 'W']) {
      const meshes = this.wallMeshes[dir];
      const shouldCut = hideWall[dir];
      for (let k = 0; k < meshes.length; k++) {
        const mesh = meshes[k];
        const li = mesh.userData.layerIndex;
        const segId = mesh.userData.segmentId;
        const isRoof = segId === 'ROOF';

        let clippedByFrontWall = false;
        if (shouldCut) {
          if (li >= 33 && li <= 91) clippedByFrontWall = true;
          if (li >= 97 && li <= 145) clippedByFrontWall = true;
          // 仅在专门浏览 B1 地下酒窖或爆炸拆解时剖开 B1 前墙；平时 B1 化为精致典雅的深木底座裙板！
          if (li >= 6 && li <= 27 && (effectiveClipLayer <= 27 || explodeFactor > 0.12)) {
            clippedByFrontWall = true;
          }
          // 平时为了轻盈优雅的底座厚度，隐藏 B1 最底部 0..17 外墙只留 Layers 18..27 作为 10 层厚红木底座裙边
          if (!inspectingB1 && li <= 17) clippedByFrontWall = true;
        } else if (!inspectingB1 && li <= 17) {
          clippedByFrontWall = true;
        }

        const visible = li <= effectiveClipLayer && (!isRoof || roofVisible) && !clippedByFrontWall;
        mesh.visible = visible;
        if (visible) {
          mesh.position.y = li * LAYER_STEP_Y + this.segmentCurrentOffset[segId];
        }
      }
    }

    // 3. 独立子轴堆叠栈
    for (const stack of this.subAxisStacks) {
      const segOffset = this.segmentCurrentOffset[stack.segmentId] || 0;
      const isRoof = stack.segmentId === 'ROOF';
      const hideB1Sub = stack.segmentId === 'B1' && !inspectingB1;
      stack.group.position.y = stack.baseLayer * LAYER_STEP_Y + segOffset;
      let anyVisible = false;
      for (const m of stack.sliceMeshes) {
        const absLayer = m.userData.absLayer;
        const vis = !hideB1Sub && absLayer <= effectiveClipLayer && (!isRoof || roofVisible);
        m.visible = vis;
        if (vis) anyVisible = true;
      }
      stack.group.visible = anyVisible;
    }
  }
}
