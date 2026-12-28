import * as THREE from 'three';
import { PALETTE } from '../config/palette.js';
import {
  LAYER_STEP_Y,
  LOGICAL_UNIT,
  ROOM_MAX,
  ROOM_MIN,
  SEGMENTS,
  TREE_CENTER,
  gridToWorldX,
  gridToWorldZ,
} from '../config/layout.js';

/**
 * 建筑剖面与空间奇观演出特效：
 * 1. 3D 打印青金色全息激光扫描切面框 + 扫光平面
 * 2. 五段爆炸拆解垂直虚线对齐轴 + 悬浮建筑段标注
 * 3. 手动 Z 轴剖切暖金标尺框
 */
export class SectionFX {
  constructor(scene, spriteStack) {
    this.scene = scene;
    this.spriteStack = spriteStack;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    const spanW = (ROOM_MAX - ROOM_MIN + 4) * LOGICAL_UNIT;
    const half = spanW / 2;

    // 1. 激光打印/剖面框线
    const borderPts = [
      new THREE.Vector3(-half, 0, -half),
      new THREE.Vector3(half, 0, -half),
      new THREE.Vector3(half, 0, half),
      new THREE.Vector3(-half, 0, half),
      new THREE.Vector3(-half, 0, -half),
    ];
    const borderGeo = new THREE.BufferGeometry().setFromPoints(borderPts);
    this.scanBorderMat = new THREE.LineBasicMaterial({ color: PALETTE.LASER_CYAN });
    this.scanBorder = new THREE.Line(borderGeo, this.scanBorderMat);
    this.group.add(this.scanBorder);

    // 激光半透明扫光薄片（仅 3D 打印期间显示）
    const planeGeo = new THREE.PlaneGeometry(spanW, spanW);
    planeGeo.rotateX(-Math.PI / 2);
    this.scanPlaneMat = new THREE.MeshBasicMaterial({
      color: PALETTE.LASER_CYAN,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.scanPlane = new THREE.Mesh(planeGeo, this.scanPlaneMat);
    this.group.add(this.scanPlane);

    // 2. 五段爆炸拆解垂直虚线对齐轴（四角 + 中央旋转圣诞树传动主轴）
    this.explodeGuideGroup = new THREE.Group();
    this.group.add(this.explodeGuideGroup);
    const guideCoords = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
      [gridToWorldX(TREE_CENTER.x), gridToWorldZ(TREE_CENTER.z)],
    ];
    for (let i = 0; i < guideCoords.length; i++) {
      const [gx, gz] = guideCoords[i];
      const pts = [new THREE.Vector3(gx, -3.2, gz), new THREE.Vector3(gx, 16.5, gz)];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineDashedMaterial({
        color: i === 4 ? PALETTE.CANDLE_GOLD : PALETTE.LASER_CYAN,
        dashSize: 0.35,
        gapSize: 0.28,
        transparent: true,
        opacity: 0.55,
      });
      const line = new THREE.Line(geo, mat);
      line.computeLineDistances();
      this.explodeGuideGroup.add(line);
    }
    this.explodeGuideGroup.visible = false;
  }

  update(showcaseState, camera) {
    const { isPrinting, effectiveClipLayer, explodeFactor, roofVisible } = showcaseState;

    // 1. 激光扫描线 & 手动剖面暖金框
    if (isPrinting) {
      const seg = showcaseState.currentSegment;
      const offY = this.spriteStack.getSegmentExplodeOffset(seg.id);
      const y = effectiveClipLayer * LAYER_STEP_Y + offY + 0.04;
      this.scanBorder.visible = true;
      this.scanPlane.visible = true;
      this.scanBorderMat.color.set(PALETTE.LASER_CYAN);
      this.scanBorder.position.y = y;
      this.scanPlane.position.y = y;
    } else if (effectiveClipLayer < 145) {
      const seg = showcaseState.currentSegment;
      const offY = this.spriteStack.getSegmentExplodeOffset(seg.id);
      const y = effectiveClipLayer * LAYER_STEP_Y + offY + 0.04;
      this.scanBorder.visible = true;
      this.scanPlane.visible = false;
      this.scanBorderMat.color.set(PALETTE.CANDLE_GOLD);
      this.scanBorder.position.y = y;
    } else {
      this.scanBorder.visible = false;
      this.scanPlane.visible = false;
    }

    // 2. 爆炸视图虚线轴与 5 个悬浮楼段屏幕标签
    const showExplodeGuides = explodeFactor > 0.12;
    this.explodeGuideGroup.visible = showExplodeGuides;

    const segTags = [];
    if (showExplodeGuides) {
      const anchorX = gridToWorldX(ROOM_MAX + 6);
      const anchorZ = gridToWorldZ(ROOM_MIN + 8);
      for (const seg of SEGMENTS) {
        if (seg.id === 'ROOF' && !roofVisible) continue;
        if (seg.start > effectiveClipLayer) continue;
        const midLayer = (seg.start + Math.min(seg.end, effectiveClipLayer)) * 0.5;
        const offY = this.spriteStack.getSegmentExplodeOffset(seg.id);
        const pt = new THREE.Vector3(anchorX, midLayer * LAYER_STEP_Y + offY, anchorZ);
        pt.project(camera);
        if (pt.z >= -1 && pt.z <= 1) {
          segTags.push({
            x: (pt.x * 0.5 + 0.5) * window.innerWidth,
            y: (-pt.y * 0.5 + 0.5) * window.innerHeight,
            text: `▸ ${seg.label} (L${seg.start}–${seg.end})`,
          });
        }
      }
    }

    return segTags;
  }
}
