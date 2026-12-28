import * as THREE from 'three';
import {
  LAYER_STEP_Y,
  TREE_CENTER,
  gridToWorldX,
  gridToWorldZ,
} from '../config/layout.js';

/**
 * 克制而高级的局部暖光微晕系统（配合世界空间像素着色器使用，彻底杜绝任何惨白过曝！）
 */
function createSteppedGlowTexture(innerHex, midHex, outerHex, size = 64, steps = 7) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);

  const parse = (h) => [
    parseInt(h.slice(1, 3), 16),
    parseInt(h.slice(3, 5), 16),
    parseInt(h.slice(5, 7), 16),
  ];
  const c0 = parse(innerHex);
  const c1 = parse(midHex);
  const c2 = parse(outerHex);
  const half = size / 2;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - half) / half;
      const dy = (y + 0.5 - half) / half;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist >= 1) continue;
      const bayer = ((x & 1) * 2 + (y & 1)) * 0.04 - 0.06;
      const q = Math.max(0, Math.min(1, Math.floor((1 - dist + bayer) * steps) / steps));
      const alpha = Math.pow(q, 1.8);
      let r, g, b;
      if (q > 0.55) {
        const t = (q - 0.55) / 0.45;
        r = c1[0] + (c0[0] - c1[0]) * t;
        g = c1[1] + (c0[1] - c1[1]) * t;
        b = c1[2] + (c0[2] - c1[2]) * t;
      } else {
        const t = q / 0.55;
        r = c2[0] + (c1[0] - c2[0]) * t;
        g = c2[1] + (c1[1] - c2[1]) * t;
        b = c2[2] + (c1[2] - c2[2]) * t;
      }
      const idx = (y * size + x) * 4;
      img.data[idx] = r | 0;
      img.data[idx + 1] = g | 0;
      img.data[idx + 2] = b | 0;
      img.data[idx + 3] = Math.round(alpha * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class LightingFX {
  constructor(scene, spriteStack) {
    this.scene = scene;
    this.spriteStack = spriteStack;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.warmTex = createSteppedGlowTexture('#FFF0B8', '#F29F3D', '#B34324', 64, 7);
    this.fireTex = createSteppedGlowTexture('#FFE9A6', '#FF7E26', '#A82A1E', 64, 7);
    this.coolTex = createSteppedGlowTexture('#D8F0FF', '#5BA8E8', '#1F4482', 64, 6);
    this.baseAuraTex = createSteppedGlowTexture('#5A2848', '#2B1633', '#151021', 64, 8);

    this.floorPools = [];
    this.billboardHalos = [];

    this._buildDioramaBaseAura();
    this._buildFloorLightPools();
    this._buildVolumetricHalos();
  }

  _buildDioramaBaseAura() {
    const geo = new THREE.PlaneGeometry(25, 25);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: this.baseAuraTex,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    this.baseAura = new THREE.Mesh(geo, mat);
    this.baseAura.position.set(0, 0.75, 0);
    this.group.add(this.baseAura);
  }

  _addFloorPool({ gx, gz, layer, segId, radius, tex, opacity, flicker = 0, phase = 0 }) {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(gridToWorldX(gx), layer * LAYER_STEP_Y + 0.03, gridToWorldZ(gz));
    this.group.add(mesh);
    this.floorPools.push({ mesh, mat, baseLayer: layer, segId, baseOpacity: opacity, flicker, phase });
  }

  _addHalo({ gx, gz, layer, segId, size, tex, opacity, flicker = 0, phase = 0 }) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(size, size, 1);
    sprite.position.set(gridToWorldX(gx), layer * LAYER_STEP_Y, gridToWorldZ(gz));
    this.group.add(sprite);
    this.billboardHalos.push({ sprite, mat, baseLayer: layer, segId, baseOpacity: opacity, baseSize: size, flicker, phase });
  }

  _buildFloorLightPools() {
    // 东墙大壁炉炽热长橙火光池（让壁炉成为画面最温暖动人的热源！）
    this._addFloorPool({ gx: 204, gz: 158, layer: 31.3, segId: '1F', radius: 4.8, tex: this.fireTex, opacity: 0.42, flicker: 0.08, phase: 0.2 });
    // 圣诞树脚温柔金辉（克制不泛白）
    this._addFloorPool({ gx: TREE_CENTER.x, gz: TREE_CENTER.z, layer: 31.3, segId: '1F', radius: 3.4, tex: this.warmTex, opacity: 0.22, flicker: 0.03, phase: 1.1 });
    // 吧台前暖光池
    this._addFloorPool({ gx: 72, gz: 92, layer: 31.3, segId: '1F', radius: 3.2, tex: this.warmTex, opacity: 0.24, flicker: 0.03, phase: 2.3 });
    // 舞台前缘暖光池（细腻不刺眼）
    this._addFloorPool({ gx: 186, gz: 96, layer: 39.4, segId: '1F', radius: 3.0, tex: this.warmTex, opacity: 0.24, flicker: 0.04, phase: 0.9 });
    // 2F 台球桌绿罩灯暖池
    this._addFloorPool({ gx: 208, gz: 68, layer: 95.3, segId: '2F', radius: 2.8, tex: this.warmTex, opacity: 0.26, flicker: 0.02, phase: 0.5 });
    // 窗边冷蓝月光洒入地板（冷暖对比！）
    this._addFloorPool({ gx: 52, gz: 36, layer: 95.35, segId: '2F', radius: 2.0, tex: this.coolTex, opacity: 0.24 });
    this._addFloorPool({ gx: 164, gz: 36, layer: 95.35, segId: '2F', radius: 2.0, tex: this.coolTex, opacity: 0.24 });
    this._addFloorPool({ gx: 214, gz: 198, layer: 31.35, segId: '1F', radius: 2.0, tex: this.coolTex, opacity: 0.22 });
    // B1 地下魔法冰泉冷光
    this._addFloorPool({ gx: 190, gz: 108, layer: 8.4, segId: 'B1', radius: 4.2, tex: this.coolTex, opacity: 0.42, flicker: 0.04, phase: 1.8 });
  }

  _buildVolumetricHalos() {
    // 精致克制的点光源微晕（彻底消除树顶白斑过曝，凸显壁炉与吊灯暖芒！）
    this._addHalo({ gx: TREE_CENTER.x, gz: TREE_CENTER.z, layer: 106, segId: '1F', size: 1.45, tex: this.warmTex, opacity: 0.25, flicker: 0.05, phase: 1.3 });
    this._addHalo({ gx: 215, gz: 158, layer: 44, segId: '1F', size: 4.2, tex: this.fireTex, opacity: 0.48, flicker: 0.11, phase: 0.1 });
    this._addHalo({ gx: 44, gz: 84, layer: 54, segId: '1F', size: 1.8, tex: this.warmTex, opacity: 0.30, flicker: 0.04, phase: 0.8 });
    this._addHalo({ gx: 98, gz: 84, layer: 54, segId: '1F', size: 1.8, tex: this.warmTex, opacity: 0.30, flicker: 0.04, phase: 3.5 });
    this._addHalo({ gx: 115, gz: 158, layer: 51, segId: '1F', size: 1.6, tex: this.warmTex, opacity: 0.28, flicker: 0.04, phase: 4.1 });
    this._addHalo({ gx: 140, gz: 158, layer: 51, segId: '1F', size: 1.6, tex: this.warmTex, opacity: 0.28, flicker: 0.04, phase: 5.0 });
    // 中庭两盏锻铁烛火吊灯环暖晕
    this._addHalo({ gx: 66, gz: 144, layer: 108, segId: '2F', size: 2.6, tex: this.warmTex, opacity: 0.26, flicker: 0.04, phase: 2.1 });
    this._addHalo({ gx: 184, gz: 164, layer: 108, segId: '2F', size: 2.6, tex: this.warmTex, opacity: 0.26, flicker: 0.04, phase: 3.3 });
    for (const lz of [56, 68, 80]) {
      this._addHalo({ gx: 208, gz: lz, layer: 128, segId: '2F', size: 1.8, tex: this.warmTex, opacity: 0.30, flicker: 0.02, phase: lz * 0.1 });
    }
  }

  update(elapsed, showcaseState) {
    const eff = showcaseState.effectiveClipLayer;

    for (const p of this.floorPools) {
      const vis = p.baseLayer <= eff;
      p.mesh.visible = vis;
      if (!vis) continue;
      const offY = this.spriteStack.getSegmentExplodeOffset(p.segId);
      p.mesh.position.y = p.baseLayer * LAYER_STEP_Y + offY + 0.03;
      const wave = p.flicker ? Math.sin(elapsed * 6.5 + p.phase) * p.flicker : 0;
      p.mat.opacity = Math.max(0.04, p.baseOpacity + wave);
    }

    for (const h of this.billboardHalos) {
      const vis = h.baseLayer <= eff;
      h.sprite.visible = vis;
      if (!vis) continue;
      const offY = this.spriteStack.getSegmentExplodeOffset(h.segId);
      h.sprite.position.y = h.baseLayer * LAYER_STEP_Y + offY;
      const wave = h.flicker ? Math.sin(elapsed * 5.8 + h.phase) * h.flicker : 0;
      h.mat.opacity = Math.max(0.06, h.baseOpacity + wave);
      const s = h.baseSize * (1 + wave * 0.25);
      h.sprite.scale.set(s, s, 1);
    }
  }
}
