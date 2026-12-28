import * as THREE from 'three';
import { hexToRgba } from '../config/palette.js';

/**
 * 高精圆润化离屏像素缓冲区（支持 2× 亚像素坐标缩放 512×512！）
 * - 当 scale > 1 时，所有逻辑坐标 (0..256) 自动放大至物理 512×512 像素空间，
 *   并在圆角矩形、椭圆、软垫、河卵石、无硬格柔木纹与 AO 软阴影中充分施展 4 倍细节精度！
 * - 独立子轴与角色图集仍可传 scale = 1 直接操作原生像素。
 */
export class PixelLayerBuffer {
  constructor(width = 512, height = 512, logicalScale = 1) {
    this.width = width;
    this.height = height;
    this.scale = logicalScale;
    this.data = new Uint8ClampedArray(width * height * 4);
    this.hasPixels = false;
  }

  // 直接写入原生像素 (raw px)
  setRawPixel(rx, rz, rgba) {
    const ix = rx | 0;
    const iz = rz | 0;
    if (ix < 0 || ix >= this.width || iz < 0 || iz >= this.height) return;
    const idx = (iz * this.width + ix) * 4;
    this.data[idx] = rgba[0];
    this.data[idx + 1] = rgba[1];
    this.data[idx + 2] = rgba[2];
    this.data[idx + 3] = rgba[3];
    if (rgba[3] > 0) this.hasPixels = true;
  }

  // 写入逻辑像素（scale=2 时写入 2×2 物理像素块，保持旧调用完全兼容）
  setPixel(x, z, colorKeyOrHex) {
    const rgba = hexToRgba(colorKeyOrHex);
    const s = this.scale;
    const rx0 = Math.round(x * s);
    const rz0 = Math.round(z * s);
    for (let dz = 0; dz < s; dz++) {
      for (let dx = 0; dx < s; dx++) {
        this.setRawPixel(rx0 + dx, rz0 + dz, rgba);
      }
    }
  }

  getAlpha(x, z) {
    const ix = Math.round(x * this.scale);
    const iz = Math.round(z * this.scale);
    if (ix < 0 || ix >= this.width || iz < 0 || iz >= this.height) return 0;
    return this.data[(iz * this.width + ix) * 4 + 3];
  }

  clearRect(x, z, w, h) {
    const s = this.scale;
    const x0 = Math.max(0, Math.round(x * s));
    const z0 = Math.max(0, Math.round(z * s));
    const x1 = Math.min(this.width, Math.round((x + w) * s));
    const z1 = Math.min(this.height, Math.round((z + h) * s));
    for (let pz = z0; pz < z1; pz++) {
      let idx = (pz * this.width + x0) * 4;
      for (let px = x0; px < x1; px++) {
        this.data[idx] = 0;
        this.data[idx + 1] = 0;
        this.data[idx + 2] = 0;
        this.data[idx + 3] = 0;
        idx += 4;
      }
    }
  }

  /**
   * 细腻圆角倒角矩形（彻底消除 90° 生硬方块棱角！）
   * radius 单位为逻辑像素，在 512×512 下自动以 2× 物理曲率丝滑圆角化，并可选高光受光边！
   */
  fillRoundedRect(x, z, w, h, radius, color, outlineColor = null, bevelHi = null) {
    const s = this.scale;
    const x0 = Math.round(x * s);
    const z0 = Math.round(z * s);
    const rw = Math.max(1, Math.round(w * s));
    const rh = Math.max(1, Math.round(h * s));
    const x1 = x0 + rw - 1;
    const z1 = z0 + rh - 1;
    const r = Math.min(radius * s, rw * 0.45, rh * 0.45);
    const rInner = Math.max(0, r - 1.2);

    const fillRgba = hexToRgba(color);
    const outRgba = outlineColor ? hexToRgba(outlineColor) : null;
    const hiRgba = bevelHi ? hexToRgba(bevelHi) : null;

    for (let pz = z0; pz <= z1; pz++) {
      if (pz < 0 || pz >= this.height) continue;
      for (let px = x0; px <= x1; px++) {
        if (px < 0 || px >= this.width) continue;

        // 计算到圆角内核盒的有符号距离
        const cx = Math.max(x0 + r, Math.min(x1 - r, px));
        const cz = Math.max(z0 + r, Math.min(z1 - r, pz));
        const dx = px - cx;
        const dz = pz - cz;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist > r + 0.25) continue;

        let rgba = fillRgba;
        const isEdge = dist > rInner || px === x0 || px === x1 || pz === z0 || pz === z1;
        if (outRgba && isEdge) {
          rgba = outRgba;
        } else if (hiRgba && (pz <= z0 + 2 || px <= x0 + 2) && !isEdge) {
          rgba = hiRgba;
        }
        this.setRawPixel(px, pz, rgba);
      }
    }
  }

  /**
   * 兼容标准矩形（scale=2 且宽高 >= 5 时默认自动施加 0.65px 柔和微倒角，天然消去生硬尖角！）
   */
  fillRect(x, z, w, h, color, outlineColor = null) {
    if (this.scale > 1 && outlineColor && w >= 6 && h >= 6) {
      this.fillRoundedRect(x, z, w, h, 0.75, color, outlineColor);
      return;
    }
    const s = this.scale;
    const x0 = Math.round(x * s);
    const z0 = Math.round(z * s);
    const x1 = Math.round((x + w) * s);
    const z1 = Math.round((z + h) * s);
    const fillRgba = hexToRgba(color);
    const outRgba = outlineColor ? hexToRgba(outlineColor) : null;

    for (let pz = z0; pz < z1; pz++) {
      if (pz < 0 || pz >= this.height) continue;
      for (let px = x0; px < x1; px++) {
        if (px < 0 || px >= this.width) continue;
        const isEdge = outRgba && (px === x0 || px === x1 - 1 || pz === z0 || pz === z1 - 1);
        this.setRawPixel(px, pz, isEdge ? outRgba : fillRgba);
      }
    }
  }

  strokeRect(x, z, w, h, color) {
    const s = this.scale;
    const x0 = Math.round(x * s);
    const z0 = Math.round(z * s);
    const x1 = Math.round((x + w) * s) - 1;
    const z1 = Math.round((z + h) * s) - 1;
    const rgba = hexToRgba(color);
    for (let px = x0; px <= x1; px++) {
      this.setRawPixel(px, z0, rgba);
      this.setRawPixel(px, z1, rgba);
    }
    for (let pz = z0; pz <= z1; pz++) {
      this.setRawPixel(x0, pz, rgba);
      this.setRawPixel(x1, pz, rgba);
    }
  }

  /**
   * 高精柔和肌理填充（大幅优化 woodPlank 与 brick，告别生硬黑条纹网格，呈现手绘暖木纹与圆润河卵石！）
   */
  fillDitherRect(x, z, w, h, colorA, colorB, mode = 'checker') {
    const s = this.scale;
    const x0 = Math.round(x * s);
    const z0 = Math.round(z * s);
    const x1 = Math.round((x + w) * s);
    const z1 = Math.round((z + h) * s);
    const rgbaA = hexToRgba(colorA);
    const rgbaB = hexToRgba(colorB);
    const rgbaAlt = hexToRgba('WOOD_PLANK_ALT');

    for (let pz = z0; pz < z1; pz++) {
      if (pz < 0 || pz >= this.height) continue;
      for (let px = x0; px < x1; px++) {
        if (px < 0 || px >= this.width) continue;
        let rgba = rgbaA;
        if (mode === 'checker') {
          rgba = ((px + pz) & 1) === 1 ? rgbaB : rgbaA;
        } else if (mode === 'woodPlank') {
          // 柔和自然的手绘橡木地板：宽板错缝 + 轻微木纹色差，绝无生硬机械黑条纹！
          const plankH = 8 * s;
          const plankRow = Math.floor(pz / plankH);
          const localZ = pz % plankH;
          const stagger = (plankRow * 13 * s) % (26 * s);
          const localX = (px + stagger) % (26 * s);
          const isSeam = localZ === 0 || (localX === 0 && ((pz & 1) === 0));
          if (isSeam) {
            rgba = rgbaB;
          } else {
            // 每块木板带微妙色温变化与柔和纤维抖动
            const boardHash = ((plankRow * 17 + Math.floor((px + stagger) / (26 * s)) * 31) & 7);
            const grain = ((px * 3 + pz * 7) & 15) === 0;
            if (boardHash === 0 || boardHash === 3 || grain) rgba = rgbaAlt;
            else rgba = rgbaA;
          }
        } else if (mode === 'woodPlankV') {
          const ribW = 3 * s;
          const isFold = (px % ribW) === 0;
          rgba = isFold ? rgbaB : rgbaA;
        } else if (mode === 'diamondRug') {
          const lx = Math.floor((px - x0) / s);
          const lz = Math.floor((pz - z0) / s);
          const d = Math.abs((lx % 8) - 4) + Math.abs((lz % 8) - 4);
          rgba = (d === 4 || d === 0) ? rgbaB : rgbaA;
        } else if (mode === 'brick') {
          // 圆润河卵石/暖石砌体（圆角石块错缝，告别死板方砖！）
          const bh = 5 * s;
          const bw = 9 * s;
          const row = Math.floor(pz / bh);
          const off = (row & 1) * Math.floor(bw / 2);
          const lz = pz % bh;
          const lx = (px + off) % bw;
          const isCorner = (lx === 0 || lx === bw - 1) && (lz === 0 || lz === bh - 1);
          const isMortar = lz === 0 || lx === 0 || isCorner;
          rgba = isMortar ? rgbaB : rgbaA;
        } else if (mode === 'plaster') {
          // 柔和手绘做旧灰泥墙面（微妙颗粒色阶，绝不惨白死板）
          const n = ((px * 13 + pz * 29) ^ (px * 7)) & 15;
          rgba = n < 4 ? rgbaB : rgbaA;
        }
        this.setRawPixel(px, pz, rgba);
      }
    }
  }

  fillCircle(cx, cz, r, color, outlineColor = null) {
    this.fillEllipse(cx, cz, r, r, color, outlineColor);
  }

  fillEllipse(cx, cz, rx, rz, color, outlineColor = null, bevelHi = null) {
    const s = this.scale;
    const scx = cx * s;
    const scz = cz * s;
    const srx = Math.max(0.5, rx * s);
    const srz = Math.max(0.5, rz * s);
    const x0 = Math.floor(scx - srx);
    const x1 = Math.ceil(scx + srx);
    const z0 = Math.floor(scz - srz);
    const z1 = Math.ceil(scz + srz);

    const fillRgba = hexToRgba(color);
    const outRgba = outlineColor ? hexToRgba(outlineColor) : null;
    const hiRgba = bevelHi ? hexToRgba(bevelHi) : null;

    for (let pz = z0; pz <= z1; pz++) {
      if (pz < 0 || pz >= this.height) continue;
      for (let px = x0; px <= x1; px++) {
        if (px < 0 || px >= this.width) continue;
        const nx = (px - scx) / srx;
        const nz = (pz - scz) / srz;
        const d2 = nx * nx + nz * nz;
        if (d2 <= 1.0) {
          const isEdge = outRgba && d2 >= Math.pow(Math.max(0, 1 - 1.25 / Math.min(srx, srz)), 2);
          if (isEdge) {
            this.setRawPixel(px, pz, outRgba);
          } else if (hiRgba && nx + nz < -0.55 && d2 > 0.35) {
            this.setRawPixel(px, pz, hiRgba);
          } else {
            this.setRawPixel(px, pz, fillRgba);
          }
        }
      }
    }
  }

  drawRing(cx, cz, rOuter, rInner, color, outlineColor = null) {
    const s = this.scale;
    const scx = cx * s;
    const scz = cz * s;
    const ro = rOuter * s;
    const ri = rInner * s;
    const ro2 = ro * ro;
    const ri2 = ri * ri;
    const x0 = Math.floor(scx - ro);
    const x1 = Math.ceil(scx + ro);
    const z0 = Math.floor(scz - ro);
    const z1 = Math.ceil(scz + ro);
    const fillRgba = hexToRgba(color);
    const outRgba = outlineColor ? hexToRgba(outlineColor) : null;

    for (let pz = z0; pz <= z1; pz++) {
      if (pz < 0 || pz >= this.height) continue;
      for (let px = x0; px <= x1; px++) {
        if (px < 0 || px >= this.width) continue;
        const dx = px - scx;
        const dz = pz - scz;
        const d2 = dx * dx + dz * dz;
        if (d2 <= ro2 && d2 >= ri2) {
          const isEdge = outRgba && (d2 >= (ro - 1.2) ** 2 || d2 <= (ri + 1.2) ** 2);
          this.setRawPixel(px, pz, isEdge ? outRgba : fillRgba);
        }
      }
    }
  }

  drawLine(x0, z0, x1, z1, color) {
    const s = this.scale;
    let ix0 = Math.round(x0 * s);
    let iz0 = Math.round(z0 * s);
    const ix1 = Math.round(x1 * s);
    const iz1 = Math.round(z1 * s);
    const dx = Math.abs(ix1 - ix0);
    const dz = Math.abs(iz1 - iz0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sz = iz0 < iz1 ? 1 : -1;
    let err = dx - dz;
    const rgba = hexToRgba(color);
    while (true) {
      this.setRawPixel(ix0, iz0, rgba);
      if (ix0 === ix1 && iz0 === iz1) break;
      const e2 = err * 2;
      if (e2 > -dz) { err -= dz; ix0 += sx; }
      if (e2 < dx) { err += dx; iz0 += sz; }
    }
  }

  /**
   * 家具/墙脚柔和环境遮蔽（Contact AO）：在地板上为桌子、地毯、壁炉、吧台与墙脚压出柔和暖紫暗晕，彻底消除漂浮感！
   */
  paintSoftAO(x, z, w, h, pad = 3, darkness = 0.78) {
    const s = this.scale;
    const x0 = Math.max(0, Math.round((x - pad) * s));
    const z0 = Math.max(0, Math.round((z - pad) * s));
    const x1 = Math.min(this.width - 1, Math.round((x + w + pad) * s));
    const z1 = Math.min(this.height - 1, Math.round((z + h + pad) * s));
    const ix0 = x * s;
    const iz0 = z * s;
    const ix1 = (x + w) * s;
    const iz1 = (z + h) * s;
    const sp = Math.max(1, pad * s);

    for (let pz = z0; pz <= z1; pz++) {
      for (let px = x0; px <= x1; px++) {
        const idx = (pz * this.width + px) * 4;
        if (this.data[idx + 3] === 0) continue;
        const cx = Math.max(ix0, Math.min(ix1, px));
        const cz = Math.max(iz0, Math.min(iz1, pz));
        const dist = Math.hypot(px - cx, pz - cz);
        if (dist > sp) continue;
        const t = 1 - dist / sp;
        const mul = 1 - (1 - darkness) * t * t;
        this.data[idx] = Math.round(this.data[idx] * mul);
        this.data[idx + 1] = Math.round(this.data[idx + 1] * (mul * 0.96));
        this.data[idx + 2] = Math.round(this.data[idx + 2] * Math.min(1, mul * 1.04));
      }
    }
  }

  paintWarmLightPool(cx, cz, radius, paletteRamp, onlyOver = null) {
    const s = this.scale;
    const scx = cx * s;
    const scz = cz * s;
    const sr = radius * s;
    const r2 = sr * sr;
    const x0 = Math.max(0, Math.floor(scx - sr));
    const x1 = Math.min(this.width - 1, Math.ceil(scx + sr));
    const z0 = Math.max(0, Math.floor(scz - sr));
    const z1 = Math.min(this.height - 1, Math.ceil(scz + sr));
    const overRgba = onlyOver ? onlyOver.map((c) => hexToRgba(c)) : null;

    for (let pz = z0; pz <= z1; pz++) {
      for (let px = x0; px <= x1; px++) {
        const idx = (pz * this.width + px) * 4;
        if (this.data[idx + 3] === 0) continue;
        if (overRgba) {
          let match = false;
          for (const oc of overRgba) {
            if (this.data[idx] === oc[0] && this.data[idx + 1] === oc[1] && this.data[idx + 2] === oc[2]) {
              match = true;
              break;
            }
          }
          if (!match) continue;
        }
        const dx = px - scx;
        const dz = pz - scz;
        const d2 = dx * dx + dz * dz;
        if (d2 > r2) continue;
        const t = Math.sqrt(d2) / sr;
        const bayer = ((px & 1) * 2 + (pz & 1)) * 0.2 - 0.3;
        const stepped = t + bayer * 0.14;
        let pick = null;
        if (stepped < 0.36) pick = paletteRamp[0];
        else if (stepped < 0.70) pick = paletteRamp[1];
        else if (stepped < 0.96 && paletteRamp[2]) pick = paletteRamp[2];
        if (pick) {
          const rgba = hexToRgba(pick);
          this.data[idx] = rgba[0];
          this.data[idx + 1] = rgba[1];
          this.data[idx + 2] = rgba[2];
        }
      }
    }
  }

  toDataTexture() {
    const tex = new THREE.DataTexture(this.data, this.width, this.height, THREE.RGBAFormat);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = true;
    tex.needsUpdate = true;
    return tex;
  }
}
