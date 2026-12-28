import { TOTAL_LAYERS, getSegmentForLayer } from '../config/layout.js';

/**
 * 空间奇观与剖面演出状态机
 * 管理：3D 打印逐层生长、五段弹性爆炸拆解、实时 Z 轴剖切、地板暗门、屋顶开合、圣诞树自转、悬空小火车
 */
export class ShowcaseController {
  constructor() {
    this.clipLayer = 145; // 默认展示到 2F 顶部，屋顶默认掀开便于俯瞰
    this.roofVisible = false;
    this.autoWallCutaway = true;

    // 3D 打印模式
    this.isPrinting = false;
    this.printProgress = 145;
    this.printSpeed = 38; // layers / sec
    this.printTargetMax = 145;
    this.onPrintComplete = null;

    // 五段爆炸拆解
    this.explodeTarget = 0; // 0 or 1
    this.explodeFactor = 0;
    this.explodeVel = 0;

    // 地板暗门机关
    this.trapdoorTarget = 0; // 0 closed, 1 open
    this.trapdoorFactor = 0;

    // 机械动态开关
    this.treeSpinEnabled = true;
    this.trainEnabled = true;
    this.debug8Dir = false;
  }

  start3DPrint(includeRoof = false) {
    this.isPrinting = true;
    this.printProgress = 0;
    this.roofVisible = includeRoof;
    this.printTargetMax = includeRoof ? TOTAL_LAYERS - 1 : 145;
    this.clipLayer = this.printTargetMax;
    this.explodeTarget = 0;
  }

  stop3DPrint() {
    this.isPrinting = false;
  }

  setClipLayer(layer) {
    this.isPrinting = false;
    this.clipLayer = Math.max(0, Math.min(TOTAL_LAYERS - 1, Math.round(layer)));
    if (this.clipLayer >= 146) {
      this.roofVisible = true;
    }
  }

  toggleExplode(forceVal = null) {
    const prev = this.explodeTarget;
    this.explodeTarget = forceVal !== null ? (forceVal ? 1 : 0) : (this.explodeTarget > 0.5 ? 0 : 1);
    if (this.explodeTarget === 1) {
      // 爆炸拆解默认完整展开全部 5 段（含屋顶星灯桁架）
      this.clipLayer = TOTAL_LAYERS - 1;
      this.roofVisible = true;
    } else if (prev > 0.5 && forceVal === null) {
      // 仅当手动关闭爆炸视图时，恢复屋顶掀开便于俯瞰室内（不影响 B1 等手动剖切）
      this.roofVisible = false;
      this.clipLayer = 145;
    }
  }

  toggleRoof(forceVal = null) {
    this.roofVisible = forceVal !== null ? forceVal : !this.roofVisible;
    if (this.roofVisible && this.clipLayer < 159) {
      this.clipLayer = 159;
    } else if (!this.roofVisible && this.clipLayer > 145) {
      this.clipLayer = 145;
    }
  }

  toggleTrapdoor(forceVal = null) {
    this.trapdoorTarget = forceVal !== null ? (forceVal ? 1 : 0) : (this.trapdoorTarget > 0.5 ? 0 : 1);
  }

  get effectiveClipLayer() {
    return this.isPrinting ? Math.floor(this.printProgress) : this.clipLayer;
  }

  getState() {
    const eff = this.effectiveClipLayer;
    return {
      clipLayer: this.clipLayer,
      effectiveClipLayer: eff,
      currentSegment: getSegmentForLayer(eff),
      isPrinting: this.isPrinting,
      printProgress: this.printProgress,
      explodeTarget: this.explodeTarget,
      explodeFactor: this.explodeFactor,
      roofVisible: this.roofVisible,
      trapdoorTarget: this.trapdoorTarget,
      trapdoorFactor: this.trapdoorFactor,
      autoWallCutaway: this.autoWallCutaway,
      treeSpinEnabled: this.treeSpinEnabled,
      trainEnabled: this.trainEnabled,
      debug8Dir: this.debug8Dir,
    };
  }

  update(dt) {
    // 1. 3D 打印逐层推进
    if (this.isPrinting) {
      this.printProgress += this.printSpeed * dt;
      if (this.printProgress >= this.printTargetMax) {
        this.printProgress = this.printTargetMax;
        this.clipLayer = this.printTargetMax;
        this.isPrinting = false;
        if (this.onPrintComplete) this.onPrintComplete();
      }
    }

    // 2. 五段爆炸拆解弹性阻尼弹簧动画
    const stiffness = 68;
    const damping = 12.5;
    const force = (this.explodeTarget - this.explodeFactor) * stiffness;
    this.explodeVel += force * dt;
    this.explodeVel *= Math.exp(-damping * dt);
    this.explodeFactor += this.explodeVel * dt;
    if (Math.abs(this.explodeTarget - this.explodeFactor) < 0.001 && Math.abs(this.explodeVel) < 0.001) {
      this.explodeFactor = this.explodeTarget;
      this.explodeVel = 0;
    }

    // 3. 暗门开合平滑插值
    const trapDamp = 1 - Math.exp(-7.5 * dt);
    this.trapdoorFactor += (this.trapdoorTarget - this.trapdoorFactor) * trapDamp;
  }
}
