import { PixelLayerBuffer } from '../engine/pixelCanvas.js';
import { GRID_SCALE, GRID_SIZE, ROOM_MIN, ROOM_MAX, TRAPDOOR_RECT, TREE_CENTER } from '../config/layout.js';

/**
 * 512×512 精雕红帘飘雪圆拱木格窗（柔和垂坠红丝绒幕帘 + 透亮冰蓝雪夜 + 暖金窗台烛火）
 */
export function drawWindowOnWall(getWallBuf, dir, centerCoord, baseLayer, topLayer) {
  const halfSpan = 13;
  for (let l = baseLayer; l <= topLayer; l++) {
    const w = getWallBuf(dir, l);
    const isBottomSill = l === baseLayer || l === baseLayer + 1;
    const isTopArch = l >= topLayer - 3;
    const isMullionH = l === Math.floor((baseLayer + topLayer) / 2);
    const isGarland = l >= topLayer - 2 && l <= topLayer + 1;

    // 顶部柔和弧形窗拱收窄
    const archTrim = isTopArch ? Math.max(0, (l - (topLayer - 3)) * 1.6) : 0;

    for (let offset = -halfSpan; offset <= halfSpan; offset += 0.5) {
      const absOff = Math.abs(offset);
      const isSideFrame = absOff >= halfSpan - 1.2 || absOff >= halfSpan - archTrim;
      // 褶皱红窗帘从上向下微向两侧收拢（形成优雅束腰弧度！）
      const hFrac = (l - baseLayer) / Math.max(1, topLayer - baseLayer);
      const curtainCurve = 3.2 + Math.sin(hFrac * Math.PI) * 1.4;
      const isCurtain = !isSideFrame && absOff >= halfSpan - 1.2 - curtainCurve;
      const isMullionV = absOff <= 0.45;

      let col = 'ICE_CYAN';
      if (isBottomSill) {
        col = l === baseLayer + 1 ? 'WOOD_GLOW' : 'WOOD_WARM';
      } else if (isSideFrame || l === topLayer) {
        col = 'WOOD_DARK';
      } else if (isCurtain) {
        const fold = Math.floor(absOff * 2 + l * 0.3) % 3;
        col = fold === 0 ? 'RED_DARK' : (fold === 1 ? 'RED_MID' : 'RED_BRIGHT');
      } else if (isMullionH || isMullionV) {
        col = 'WOOD_LIGHT';
      } else {
        if (hFrac < 0.28) {
          col = (Math.round(offset * 2) + l) % 3 === 0 ? 'SNOW_WHITE' : 'ICE_CYAN';
        } else if (hFrac < 0.58) {
          const pineWave = Math.abs(((Math.round(offset) + 14) % 7) - 3);
          col = pineWave <= (0.58 - hFrac) * 9 ? 'SNOW_BLUE' : 'ICE_CYAN';
        } else {
          col = (Math.round(offset * 2) * 7 + l * 13) % 19 === 0 ? 'STAR_WHITE' : 'SNOW_BLUE';
        }
      }

      if (l >= baseLayer + 2 && l <= baseLayer + 6 && Math.abs(absOff - 4) <= 0.5) {
        col = l === baseLayer + 6 ? 'STAR_WHITE' : (l === baseLayer + 5 ? 'CANDLE_GOLD' : 'CREAM_CLOTH');
      }

      if (dir === 'N') {
        const px = centerCoord + offset;
        for (let t = 0; t < 5; t += 0.5) w.setPixel(px, ROOM_MIN + t, t < 0.6 ? 'OUTLINE' : col);
        if (isGarland && absOff <= halfSpan) {
          w.setPixel(px, ROOM_MIN + 5, (Math.round(offset * 2) & 5) === 0 ? 'CANDLE_GOLD' : ((Math.round(offset) & 1) ? 'PINE_BRIGHT' : 'PINE_LIGHT'));
        }
      } else if (dir === 'E') {
        const pz = centerCoord + offset;
        for (let t = 0; t < 5; t += 0.5) w.setPixel(ROOM_MAX - 1 - t, pz, t < 0.6 ? 'OUTLINE' : col);
        if (isGarland && absOff <= halfSpan) {
          w.setPixel(ROOM_MAX - 6, pz, (Math.round(offset * 2) & 5) === 0 ? 'CANDLE_GOLD' : ((Math.round(offset) & 1) ? 'PINE_BRIGHT' : 'PINE_LIGHT'));
        }
      } else if (dir === 'W') {
        const pz = centerCoord + offset;
        for (let t = 0; t < 5; t += 0.5) w.setPixel(ROOM_MIN + t, pz, t < 0.6 ? 'OUTLINE' : col);
        if (isGarland && absOff <= halfSpan) {
          w.setPixel(ROOM_MIN + 5, pz, (Math.round(offset * 2) & 5) === 0 ? 'CANDLE_GOLD' : ((Math.round(offset) & 1) ? 'PINE_BRIGHT' : 'PINE_LIGHT'));
        }
      } else if (dir === 'S') {
        const px = centerCoord + offset;
        for (let t = 0; t < 5; t += 0.5) w.setPixel(px, ROOM_MAX - 1 - t, t < 0.6 ? 'OUTLINE' : col);
      }
    }
  }
}

/**
 * 512×512 圆角精雕木质宴会餐桌（倒角圆边桌面 + 柔和桌旗 + 椭圆烤火鸡/三层奶油蛋糕 + 圆瓷盘 + 软垫圆凳）
 */
function drawBanquetTable(mainBuffers, x, z, w, h, stools, style = 'feast') {
  // 圆柱车削桌腿 (Layers 32..40)
  for (let l = 32; l <= 40; l++) {
    const b = mainBuffers[l];
    const legR = l === 36 ? 1.8 : 1.4;
    b.fillCircle(x + 3.5, z + 3.5, legR, 'WOOD_DARK', 'OUTLINE');
    b.fillCircle(x + w - 3.5, z + 3.5, legR, 'WOOD_DARK', 'OUTLINE');
    b.fillCircle(x + 3.5, z + h - 3.5, legR, 'WOOD_DARK', 'OUTLINE');
    b.fillCircle(x + w - 3.5, z + h - 3.5, legR, 'WOOD_DARK', 'OUTLINE');
    if (l === 36) {
      b.fillRoundedRect(x + 4, z + h / 2 - 1, w - 8, 2, 0.8, 'WOOD_DARK');
    }
  }
  // 圆角倒角厚木桌面 (Layers 41..44)
  for (let l = 41; l <= 44; l++) {
    const b = mainBuffers[l];
    const col = l === 44 ? 'WOOD_LIGHT' : (l === 41 ? 'WOOD_DARK' : 'WOOD_WARM');
    const hi = l === 44 ? 'WOOD_GLOW' : null;
    b.fillRoundedRect(x, z, w, h, 3.0, col, 'OUTLINE', hi);
    if (l === 44) {
      b.fillRoundedRect(x + 3.5, z + h / 2 - 2.4, w - 7, 4.8, 1.5, 'CREAM_CLOTH', 'RED_MID');
    }
  }
  // 精细圆形餐具、椭圆烤火鸡/三层蛋糕、高脚杯与暖烛台 (Layers 45..50)
  for (let l = 45; l <= 50; l++) {
    const b = mainBuffers[l];
    const cx = x + w / 2;
    const cz = z + h / 2;
    if (l <= 47) {
      b.fillCircle(x + 8, cz - 3.2, 2.3, 'CREAM_CLOTH', 'OUTLINE');
      b.fillCircle(x + w - 9, cz + 3.2, 2.3, 'CREAM_CLOTH', 'OUTLINE');
      b.fillCircle(cx - 8, cz + 3.0, 2.2, 'CREAM_CLOTH', 'OUTLINE');
      if (style === 'feast') {
        const shrink = (l - 45) * 0.6;
        b.fillEllipse(cx, cz, 4.6 - shrink, 3.0 - shrink * 0.6, l === 47 ? 'WOOD_GLOW' : 'FIRE_ORANGE', 'OUTLINE');
      } else {
        const tierR = l === 45 ? 4.2 : (l === 46 ? 3.2 : 2.1);
        b.fillCircle(cx, cz, tierR, l === 47 ? 'SNOW_WHITE' : 'CREAM_CLOTH', 'OUTLINE');
        if (l === 47) b.fillCircle(cx, cz, 0.9, 'RED_BRIGHT');
      }
      b.fillCircle(x + 12, cz + 1.5, 1.5, 'PINE_LIGHT', 'OUTLINE');
      b.fillCircle(x + w - 12, cz - 3.5, 1.5, 'RED_BRIGHT', 'OUTLINE');
    }
    if (l <= 48) {
      b.fillCircle(cx + 8, cz - 1, l === 45 ? 1.5 : 0.9, l === 48 ? 'CANDLE_GOLD' : 'CREAM_CLOTH');
    } else if (l === 49) {
      b.fillCircle(cx + 8, cz - 1, 0.8, 'STAR_WHITE');
    }
  }
  // 圆润软垫木圆凳
  for (const [sx, sz] of stools) {
    for (let l = 32; l <= 39; l++) {
      const b = mainBuffers[l];
      if (l <= 36) {
        b.fillCircle(sx, sz, 2.0, 'WOOD_DARK', 'OUTLINE');
      } else {
        const r = l === 39 ? 3.0 : 3.4;
        b.fillCircle(sx, sz, r, l === 39 ? 'PLUM_LIGHT' : 'PLUM_DARK', 'OUTLINE', l === 39 ? 'WARM_PINK' : null);
      }
    }
  }
}

function drawLanternBarrel(mainBuffers, cx, cz, withLantern = true) {
  for (let l = 32; l <= 46; l++) {
    const b = mainBuffers[l];
    const t = (l - 39) / 7;
    const r = 5.2 - t * t * 1.1; // 真实圆润弧形酒桶桶肚曲线！
    const isHoop = l === 35 || l === 42;
    const col = isHoop ? 'DARK_IRON' : (l === 46 ? 'WOOD_GLOW' : 'WOOD_WARM');
    b.fillCircle(cx, cz, r, col, 'OUTLINE', l === 46 ? 'STAR_WHITE' : null);
  }
  if (withLantern) {
    for (let l = 47; l <= 55; l++) {
      const b = mainBuffers[l];
      if (l === 47 || l === 54 || l === 55) {
        b.fillCircle(cx, cz, l === 55 ? 1.5 : 2.6, 'BRASS_DARK', 'OUTLINE');
      } else {
        b.fillCircle(cx, cz, 2.3, l >= 50 && l <= 52 ? 'STAR_WHITE' : 'CANDLE_GOLD', 'BRASS_DARK');
      }
    }
  }
}

/**
 * 512×512 精雕圆润版 1F 圣诞酒馆主大厅
 * - 柔和无硬格暖橡木地板 + 家具/墙脚 Contact AO 软阴影
 * - 温润做旧蜂蜜赭石灰泥墙 + 深梅紫木切面封顶 + 弧形木托拱
 * - 圆拱暖石壁炉与收口圆润双陶烟囱、圆角弧形吧台、柔和圆润楼梯与软包圆角沙发
 */
export function build1FTavern(mainBuffers, wallMaps, spriteStack) {
  const getWallBuf = (dir, layer) => {
    if (!wallMaps[dir].has(layer)) {
      wallMaps[dir].set(layer, new PixelLayerBuffer(GRID_SIZE, GRID_SIZE, GRID_SCALE));
    }
    return wallMaps[dir].get(layer);
  };

  // 1. 一楼温润无硬格橡木地板、柔和 Contact AO 与华丽波斯流苏地毯 (Layers 28–31)
  for (let l = 28; l <= 31; l++) {
    const b = mainBuffers[l];
    if (l <= 29) {
      b.fillRoundedRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, ROOM_MAX - ROOM_MIN, 2.0, l === 28 ? 'WALL_OUTER' : 'WOOD_DARK', 'OUTLINE');
    } else if (l === 30) {
      b.fillDitherRect(ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, ROOM_MAX - ROOM_MIN - 4, 'WOOD_WARM', 'WOOD_MID', 'woodPlank');
      b.strokeRect(ROOM_MIN + 1, ROOM_MIN + 1, ROOM_MAX - ROOM_MIN - 2, ROOM_MAX - ROOM_MIN - 2, 'WOOD_DARK');
      b.strokeRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, ROOM_MAX - ROOM_MIN, 'OUTLINE');
    } else {
      b.fillDitherRect(ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, ROOM_MAX - ROOM_MIN - 4, 'WOOD_WARM', 'WOOD_MID', 'woodPlank');
      b.strokeRect(ROOM_MIN + 1, ROOM_MIN + 1, ROOM_MAX - ROOM_MIN - 2, ROOM_MAX - ROOM_MIN - 2, 'WOOD_MID');
      b.strokeRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, ROOM_MAX - ROOM_MIN, 'OUTLINE');

      const warmSources = [
        [210, 158, 56],
        [TREE_CENTER.x, TREE_CENTER.z, 48],
        [72, 90, 44],
        [186, 104, 42],
        [64, 146, 30],
        [170, 134, 30],
        [184, 168, 30],
        [75, 193, 28],
        [201, 203, 28],
      ];
      for (const [lx, lz, rad] of warmSources) {
        b.paintWarmLightPool(lx, lz, rad, ['WOOD_GLOW', 'WOOD_LIGHT', 'WOOD_WARM'], ['WOOD_WARM', 'WOOD_MID', 'WOOD_PLANK_ALT']);
      }

      // 烘焙墙脚与大件家具底部柔和 Contact AO，消除漂浮感！
      b.paintSoftAO(ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, 4, 4, 0.72);
      b.paintSoftAO(ROOM_MAX - 8, ROOM_MIN + 2, 6, ROOM_MAX - ROOM_MIN - 4, 4, 0.72);
      b.paintSoftAO(34, 80, 76, 16, 4, 0.74);
      b.paintSoftAO(114, 96, 28, 64, 4, 0.74);
      b.paintSoftAO(46, 134, 36, 18, 4, 0.76);
      b.paintSoftAO(154, 125, 34, 16, 4, 0.76);
      b.paintSoftAO(168, 160, 34, 16, 4, 0.76);
      b.paintSoftAO(188, 190, 26, 26, 4, 0.76);
      b.paintSoftAO(140, 160, 22, 18, 3, 0.76);
      b.paintSoftAO(TREE_CENTER.x - 18, TREE_CENTER.z - 18, 36, 36, 5, 0.74);

      // 华丽带流苏的波斯织毯（柔圆角边）
      const drawTasseledRug = (rx, rz, rw, rh, colA, colB, trimCol) => {
        b.fillDitherRect(rx, rz, rw, rh, colA, colB, 'diamondRug');
        b.strokeRect(rx, rz, rw, rh, 'OUTLINE');
        b.strokeRect(rx + 1, rz + 1, rw - 2, rh - 2, trimCol);
        b.strokeRect(rx + 3, rz + 3, rw - 6, rh - 6, colB);
        for (let tz = rz + 2; tz < rz + rh - 2; tz += 2.5) {
          b.setPixel(rx - 1, tz, 'CREAM_CLOTH');
          b.setPixel(rx + rw, tz, 'CREAM_CLOTH');
        }
      };

      drawTasseledRug(112, 182, 54, 38, 'RED_MID', 'RED_DARK', 'GOLD_TRIM');
      drawTasseledRug(36, 94, 74, 18, 'TEAL_RUG', 'TEAL_LIGHT', 'GOLD_TRIM');
      drawTasseledRug(40, 128, 50, 32, 'RED_DARK', 'RED_MID', 'GOLD_TRIM');
      drawTasseledRug(56, 178, 38, 30, 'TEAL_RUG', 'TEAL_LIGHT', 'GOLD_TRIM');
      drawTasseledRug(148, 118, 46, 30, 'TEAL_RUG', 'TEAL_LIGHT', 'GOLD_TRIM');
      drawTasseledRug(162, 152, 46, 30, 'RED_DARK', 'PLUM_DARK', 'GOLD_TRIM');
      drawTasseledRug(184, 186, 36, 34, 'TEAL_RUG', 'TEAL_LIGHT', 'GOLD_TRIM');
      drawTasseledRug(138, 156, 26, 24, 'TEAL_RUG', 'SHADOW_DEEP', 'GOLD_TRIM');
    }

    b.clearRect(TRAPDOOR_RECT.x, TRAPDOOR_RECT.z, TRAPDOOR_RECT.w, TRAPDOOR_RECT.h);
  }

  // 双开地板暗门子轴（512 级别高精 2× 绘制，合拢时完美化入波斯红毯）
  const halfW = TRAPDOOR_RECT.w / 2;
  const buildTrapLeaf = (isRight) => {
    const leafBufs = [];
    for (let ly = 0; ly < 4; ly++) {
      const lb = new PixelLayerBuffer(halfW * GRID_SCALE, TRAPDOOR_RECT.h * GRID_SCALE, GRID_SCALE);
      if (ly < 3) {
        lb.fillDitherRect(0, 0, halfW, TRAPDOOR_RECT.h, 'WOOD_DARK', 'WOOD_MID', 'woodPlank');
        lb.strokeRect(0, 0, halfW, TRAPDOOR_RECT.h, 'BRASS_DARK');
      } else {
        lb.fillDitherRect(0, 0, halfW, TRAPDOOR_RECT.h, 'RED_MID', 'RED_DARK', 'diamondRug');
        const midZ = TRAPDOOR_RECT.h / 2;
        for (let r = 0; r <= 6; r += 0.5) {
          const px = isRight ? r : halfW - 1 - r;
          lb.setPixel(px, midZ - (6 - r), 'GOLD_TRIM');
          lb.setPixel(px, midZ + (6 - r), 'GOLD_TRIM');
        }
        lb.fillCircle(isRight ? 1.5 : halfW - 1.5, midZ, 0.8, 'CANDLE_GOLD');
      }
      leafBufs.push(lb);
    }
    return leafBufs;
  };

  const trapdoorLeft = spriteStack.createSubAxisStack({
    id: 'trapdoor_left',
    buffers: buildTrapLeaf(false),
    gridX: TRAPDOOR_RECT.x,
    gridZ: TRAPDOOR_RECT.z + TRAPDOOR_RECT.h / 2,
    baseLayer: 28,
    segmentId: '1F',
    sliceWidth: halfW * GRID_SCALE,
    sliceHeight: TRAPDOOR_RECT.h * GRID_SCALE,
    pixelUnit: 0.04,
    pivotOffsetX: (halfW * GRID_SCALE) / 2,
    pivotOffsetZ: 0,
  });

  const trapdoorRight = spriteStack.createSubAxisStack({
    id: 'trapdoor_right',
    buffers: buildTrapLeaf(true),
    gridX: TRAPDOOR_RECT.x + TRAPDOOR_RECT.w,
    gridZ: TRAPDOOR_RECT.z + TRAPDOOR_RECT.h / 2,
    baseLayer: 28,
    segmentId: '1F',
    sliceWidth: halfW * GRID_SCALE,
    sliceHeight: TRAPDOOR_RECT.h * GRID_SCALE,
    pixelUnit: 0.04,
    pivotOffsetX: -(halfW * GRID_SCALE) / 2,
    pivotOffsetZ: 0,
  });

  // 2. 四面一楼「温润做旧蜂蜜赭石灰泥 + 弧形木构托拱 + 深梅紫木封顶」（彻底翻转明暗层级！）
  for (let l = 32; l <= 91; l++) {
    const isWainscot = l <= 44;
    const isTopCap = l === 77 || l === 78 || l >= 90;
    const isTrim = l === 45;
    const postCol = 'WOOD_DARK';

    const paintWallStrip = (buf, x, z, w, h) => {
      if (isTopCap) {
        buf.fillRect(x, z, w, h, 'CAP_PLUM', 'OUTLINE');
      } else if (isTrim) {
        buf.fillRect(x, z, w, h, 'WOOD_DARK', 'OUTLINE');
      } else if (isWainscot) {
        buf.fillDitherRect(x, z, w, h, 'WOOD_MID', 'WOOD_DARK', 'woodPlankV');
      } else {
        buf.fillDitherRect(x, z, w, h, 'PLASTER_WARM', 'PLASTER_SHADE', 'plaster');
      }
    };

    const wN = getWallBuf('N', l);
    wN.fillRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, 2, 'CAP_PLUM', 'OUTLINE');
    paintWallStrip(wN, ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, 3);
    for (let px = ROOM_MIN; px <= ROOM_MAX - 5; px += 26) {
      wN.fillRoundedRect(px, ROOM_MIN, 5, 6, 1.0, isTopCap ? 'CAP_PLUM' : postCol, 'OUTLINE');
    }

    const wE = getWallBuf('E', l);
    const eastEndZ = l <= 78 ? ROOM_MAX : 100;
    wE.fillRect(ROOM_MAX - 2, ROOM_MIN, 2, eastEndZ - ROOM_MIN, 'CAP_PLUM', 'OUTLINE');
    paintWallStrip(wE, ROOM_MAX - 5, ROOM_MIN + 2, 3, eastEndZ - ROOM_MIN - 4);
    for (let pz = ROOM_MIN; pz <= eastEndZ - 5; pz += 26) {
      wE.fillRoundedRect(ROOM_MAX - 6, pz, 6, 5, 1.0, isTopCap ? 'CAP_PLUM' : postCol, 'OUTLINE');
      // 柔和弧形木构托拱 (Layers 68..76)
      if (l >= 68 && l <= 76 && pz > ROOM_MIN + 10) {
        const archOut = Math.round(((l - 67) / 9) * 3.5);
        wE.fillRoundedRect(ROOM_MAX - 6 - archOut, pz + 1, archOut + 1, 3, 1.0, 'WOOD_DARK');
      }
      if (l >= 56 && l <= 61 && (pz === 128 || pz === 180)) {
        wE.fillCircle(ROOM_MAX - 6.5, pz + 2.5, l === 59 ? 1.5 : 1.2, l === 59 ? 'STAR_WHITE' : 'CANDLE_GOLD');
      }
    }
    if (l >= 50 && l <= 72) {
      wE.fillRoundedRect(ROOM_MAX - 6.5, 126, 2, 8, 0.8, l === 72 ? 'GOLD_TRIM' : 'TEAL_RUG');
      if (l >= 58 && l <= 66) wE.fillRect(ROOM_MAX - 6.5, 128, 1, 4, 'CANDLE_GOLD');
    }

    const wW = getWallBuf('W', l);
    const westEndZ = l <= 78 ? ROOM_MAX : 100;
    wW.fillRect(ROOM_MIN, ROOM_MIN, 2, westEndZ - ROOM_MIN, 'CAP_PLUM', 'OUTLINE');
    paintWallStrip(wW, ROOM_MIN + 2, ROOM_MIN + 2, 3, westEndZ - ROOM_MIN - 4);
    for (let pz = ROOM_MIN; pz <= westEndZ - 5; pz += 26) {
      wW.fillRoundedRect(ROOM_MIN, pz, 6, 5, 1.0, isTopCap ? 'CAP_PLUM' : postCol, 'OUTLINE');
      if (l >= 56 && l <= 61 && (pz === 128 || pz === 180)) {
        wW.fillCircle(ROOM_MIN + 6.5, pz + 2.5, l === 59 ? 1.5 : 1.2, l === 59 ? 'STAR_WHITE' : 'CANDLE_GOLD');
      }
    }

    if (l <= 76) {
      const wS = getWallBuf('S', l);
      wS.fillRect(ROOM_MIN, ROOM_MAX - 2, ROOM_MAX - ROOM_MIN, 2, 'CAP_PLUM', 'OUTLINE');
      paintWallStrip(wS, ROOM_MIN + 2, ROOM_MAX - 5, ROOM_MAX - ROOM_MIN - 4, 3);
      for (let px = ROOM_MIN; px <= ROOM_MAX - 5; px += 26) {
        wS.fillRoundedRect(px, ROOM_MAX - 6, 5, 6, 1.0, isTopCap ? 'CAP_PLUM' : postCol, 'OUTLINE');
      }
    }
  }

  drawWindowOnWall(getWallBuf, 'E', 116, 44, 70);
  drawWindowOnWall(getWallBuf, 'E', 198, 44, 70);
  drawWindowOnWall(getWallBuf, 'W', 142, 44, 70);
  drawWindowOnWall(getWallBuf, 'W', 194, 44, 70);
  drawWindowOnWall(getWallBuf, 'S', 76, 44, 68);
  drawWindowOnWall(getWallBuf, 'S', 180, 44, 68);

  // 西墙圆润繁茂圣诞花环 (z=168)
  for (let l = 50; l <= 66; l++) {
    const wW = getWallBuf('W', l);
    const dy = l - 58;
    for (let dz = -8; dz <= 8; dz += 0.5) {
      const d = Math.sqrt(dy * dy + dz * dz);
      if (d <= 8.2 && d >= 4.0) {
        const col = (Math.round(dz * 2) + l) % 6 === 0 ? 'RED_BRIGHT' : ((Math.round(dz * 2) + l) % 9 === 0 ? 'CANDLE_GOLD' : 'PINE_LIGHT');
        wW.setPixel(ROOM_MIN + 5.5, 168 + dz, col);
      }
    }
    if (l <= 52) wW.fillRoundedRect(ROOM_MIN + 5, 165.5, 2, 5, 0.8, 'RED_BRIGHT');
  }

  // 3. 东墙「圆拱河卵石大壁炉 + 丝滑曲线收口石烟囱 + 复古双圆陶烟囱管」
  for (let l = 32; l <= 108; l++) {
    const b = mainBuffers[l];
    // 二次平滑曲线收口，彻底消除烟囱层叠台阶感！
    const linTaper = l > 61 ? Math.min(1, (l - 61) / 38) : 0;
    const smoothTaper = linTaper * linTaper * (3 - 2 * linTaper);
    const widthX = 16.5 - smoothTaper * 6.8;
    const xStart = 227 - widthX;
    const zPad = smoothTaper * 10.8;
    const zStart = 138 + zPad;
    const zLen = 40 - zPad * 2;

    if (l >= 100) {
      // 雕塑级石冠帽 + 两根复古圆陶烟囱管（彻底取代空心大白框！）
      if (l <= 102) {
        b.fillRoundedRect(xStart - 1, zStart - 1, widthX + 2, zLen + 2, 2.5, l === 102 ? 'STONE_WARM' : 'STONE_MID', 'OUTLINE');
      } else {
        // 两根圆筒红陶烟囱管，管口微微泛暖光
        const potR = l === 108 ? 2.4 : 2.1;
        b.fillCircle(xStart + widthX * 0.5, 154, potR, l === 108 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE');
        b.fillCircle(xStart + widthX * 0.5, 162, potR, l === 108 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE');
        if (l === 108) {
          b.fillCircle(xStart + widthX * 0.5, 154, 1.1, 'SHADOW_DEEP');
          b.fillCircle(xStart + widthX * 0.5, 162, 1.1, 'SHADOW_DEEP');
        }
      }
      continue;
    }

    // 圆角河卵石石砌壁炉主体
    b.fillRoundedRect(xStart, zStart, widthX, zLen, 3.0, 'STONE_WARM', 'OUTLINE', 'STONE_LIGHT');
    // 叠加圆润石块纹理
    b.fillDitherRect(xStart + 1.5, zStart + 1.5, widthX - 3, zLen - 3, 'STONE_WARM', 'STONE_MID', 'brick');

    // 半圆形炉膛石拱口 (Layers 34..55，上半部呈真实半圆拱收拢！)
    if (l >= 34 && l <= 55) {
      const archProgress = l > 45 ? (l - 45) / 10 : 0;
      const archHalf = Math.max(2, Math.round(12.5 * Math.sqrt(Math.max(0, 1 - archProgress * archProgress))));
      b.clearRect(xStart - 0.5, 158 - archHalf, widthX - 4, archHalf * 2);
      // 拱门石圈高光暖红映衬
      b.fillRect(xStart + widthX - 4.5, 158 - archHalf, 2, archHalf * 2, l <= 46 ? 'FIRE_ORANGE' : 'RED_MID');

      if (l <= 41) {
        b.fillRoundedRect(xStart + 1.5, 148, 8.5, 20, 2.5, 'FIRE_ORANGE', 'RED_BRIGHT');
        b.fillEllipse(xStart + 5.5, 158, 3.5, 7.5, l >= 37 ? 'STAR_WHITE' : 'CANDLE_GOLD');
      } else if (l >= 42 && l <= 49) {
        const flameR = Math.max(1.8, (50 - l) * 0.85);
        b.fillEllipse(xStart + 4.5, 158, flameR * 0.65, flameR * 1.1, l <= 45 ? 'CANDLE_GOLD' : 'FIRE_ORANGE');
        b.fillCircle(xStart + 5.5, 158, l === 42 || l === 48 ? 2.5 : 4.2, 'DARK_IRON', 'OUTLINE');
      } else if (l >= 50 && l <= 54) {
        b.fillCircle(xStart + 5.5, 158, 1.0, 'DARK_IRON');
      }
    }

    // 倒角圆润厚实橡木壁炉台面 + 垂坠松枝花环 (Layers 56..61)
    if (l >= 56 && l <= 61) {
      b.fillRoundedRect(xStart - 2.5, 135.5, widthX + 2.5, 45, 2.8, l === 60 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 60 ? 'WOOD_GLOW' : null);
      if (l === 59 || l === 60) {
        for (let gz = 138; gz <= 178; gz += 1.5) {
          b.fillCircle(xStart - 3.2, gz, 1.0, Math.round(gz) % 6 === 0 ? 'RED_BRIGHT' : (Math.round(gz) % 4 === 0 ? 'CANDLE_GOLD' : 'PINE_BRIGHT'));
        }
      }
    }

    // 绿底金边圆盾 + 分叉金鹿角纹章 (Layers 66..81)
    if (l >= 66 && l <= 81) {
      const shieldHalf = l < 72 ? Math.max(1.5, (l - 65) * 0.85) : 5.2;
      for (let dz = -shieldHalf; dz <= shieldHalf; dz += 0.5) {
        const adz = Math.abs(dz);
        const isBorder = adz >= shieldHalf - 0.8 || l === 81 || l === 66;
        const isHead = l >= 70 && l <= 74 && adz <= 1.2;
        const isAntler = (l === 75 && Math.abs(adz - 2) < 0.6)
          || (l === 76 && (Math.abs(adz - 2) < 0.6 || Math.abs(adz - 3.2) < 0.6))
          || (l === 77 && (Math.abs(adz - 1.2) < 0.6 || Math.abs(adz - 3.5) < 0.6))
          || (l === 78 && Math.abs(adz - 4.2) < 0.6);
        const col = isBorder ? 'GOLD_TRIM' : (isAntler ? 'STAR_WHITE' : (isHead ? 'CANDLE_GOLD' : 'PINE_DARK'));
        b.setPixel(xStart - 0.8, 158 + dz, col);
      }
    }
  }

  // 4. 西偏北弧角主吧台与三层彩光酒墙（圆润弧形台面 + 圆形琉璃瓶 + 圆垫高脚凳）
  for (let l = 32; l <= 84; l++) {
    const b = mainBuffers[l];
    b.fillRoundedRect(34, 52, 62, 10, 2.0, l % 14 === 0 ? 'WOOD_GLOW' : 'WOOD_MID', 'OUTLINE');
    if ((l >= 44 && l <= 50) || (l >= 58 && l <= 64) || (l >= 72 && l <= 78)) {
      const bottleColors = ['RED_BRIGHT', 'ICE_CYAN', 'CANDLE_GOLD', 'PINE_BRIGHT', 'WARM_PINK', 'FIRE_ORANGE'];
      for (let bx = 38; bx <= 90; bx += 4.5) {
        const col = bottleColors[(Math.round(bx) + l) % bottleColors.length];
        const r = (l % 14 >= 6) ? 0.8 : 1.5;
        b.fillCircle(bx, 60, r, col);
      }
    }
    if (l >= 79 && l <= 83) {
      for (let gx = 34; gx <= 110; gx += 1.5) {
        b.fillCircle(gx, 63, 0.9, Math.round(gx) % 8 === 0 ? 'CANDLE_GOLD' : (Math.round(gx) % 6 === 0 ? 'RED_BRIGHT' : 'PINE_BRIGHT'));
      }
    }
    if (l >= 62 && l <= 76) {
      const hs = l < 67 ? (l - 61) * 0.9 : 5;
      for (let dx = -hs; dx <= hs; dx += 0.5) {
        const isEdge = Math.abs(dx) >= hs - 0.7 || l === 76;
        const col = isEdge ? 'GOLD_TRIM' : (Math.abs(Math.abs(dx) - 2) < 0.6 && l >= 68 ? 'STAR_WHITE' : 'PINE_MID');
        b.setPixel(64 + dx, 63, col);
      }
    }
    if (l <= 56) {
      const t = (l - 44) / 12;
      const r = 5.6 - t * t * 0.8;
      const col = l === 38 || l === 48 ? 'DARK_IRON' : (l === 56 ? 'WOOD_GLOW' : 'WOOD_WARM');
      b.fillCircle(104, 58, r, col, 'OUTLINE');
      b.fillCircle(104, 70, r, col, 'OUTLINE');
    }
    if (l >= 46 && l <= 70) {
      b.fillRoundedRect(30, 68, 3, 24, 1.0, l === 46 || l === 70 ? 'WOOD_GLOW' : 'DARK_IRON', 'OUTLINE');
      if (l % 4 === 0 && l > 48 && l < 68) b.fillRect(32, 72, 1, 16, 'CREAM_CLOTH');
    }
  }
  for (let l = 32; l <= 55; l++) {
    const b = mainBuffers[l];
    if (l <= 46) {
      b.fillRoundedRect(36, 82, 72, 11, 3.0, l % 6 === 0 ? 'WOOD_DARK' : 'WOOD_WARM', 'OUTLINE');
    } else if (l <= 49) {
      b.fillRoundedRect(34, 80, 76, 15, 4.0, l === 49 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 49 ? 'WOOD_GLOW' : null);
    } else {
      if (l <= 54) {
        for (const lx of [42, 74, 102]) {
          b.fillCircle(lx, 86.5, l >= 52 && l <= 53 ? 1.8 : 1.5, l >= 52 && l <= 53 ? 'STAR_WHITE' : 'CANDLE_GOLD', 'BRASS_DARK');
        }
      }
      if (l <= 52) {
        for (const mx of [52, 62, 84, 94]) {
          b.fillCircle(mx, 88, 1.4, l === 52 ? 'SNOW_WHITE' : 'CANDLE_GOLD', 'OUTLINE');
        }
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const sx = 42 + i * 10;
    const sz = 102;
    for (let l = 32; l <= 43; l++) {
      const b = mainBuffers[l];
      if (l <= 39) b.fillCircle(sx, sz, l === 35 ? 2.2 : 1.3, l === 35 ? 'BRASS_MID' : 'WOOD_DARK');
      else b.fillCircle(sx, sz, l === 43 ? 3.0 : 3.3, l === 43 ? 'RED_BRIGHT' : 'RED_MID', 'OUTLINE', l === 43 ? 'WARM_PINK' : null);
    }
  }

  // 5. 东北挑空弧幕乐队舞台（柔软束腰弧线红幕布 + 圆角舞台台唇 + 发光雪夜小镇画板）
  for (let l = 32; l <= 88; l++) {
    const b = mainBuffers[l];
    if (l <= 39) {
      b.fillRoundedRect(148, 62, 76, 46, 3.0, l === 39 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 39 ? 'WOOD_GLOW' : null);
      if (l <= 36) b.fillRoundedRect(166, 107, 40, 5, 1.8, 'RED_MID', 'GOLD_TRIM');
      if (l <= 34) b.fillRoundedRect(166, 111, 40, 5, 1.8, 'RED_BRIGHT', 'GOLD_TRIM');
    }
    if (l >= 40 && l <= 44) {
      for (const fx of [154, 168, 186, 204, 218]) {
        b.fillCircle(fx, 104, 2.0, l >= 42 ? 'STAR_WHITE' : 'CANDLE_GOLD', 'BRASS_DARK');
      }
    }
    if (l >= 40 && l <= 84) {
      const relY = l - 40;
      for (let px = 156; px <= 216; px++) {
        let col = 'NIGHT_BLUE';
        const hill = 11 + Math.round(Math.sin(px * 0.14) * 5 + Math.cos(px * 0.27) * 3);
        const tower1 = px >= 170 && px <= 178 && relY < 28;
        const tower2 = px >= 192 && px <= 202 && relY < 32;
        if (relY < hill) col = (px + relY) % 3 === 0 ? 'SNOW_WHITE' : 'ICE_CYAN';
        else if (tower1 || tower2) col = (px + relY) % 4 === 0 ? 'CANDLE_GOLD' : 'SNOW_WHITE';
        else if ((px * 11 + relY * 19) % 23 === 0) col = 'STAR_WHITE';
        else if (relY > 33 && px >= 182 && px <= 188 && relY <= 39) col = 'CANDLE_GOLD';
        else col = 'SNOW_BLUE';
        b.fillRect(px, 66, 1, 3, col);
      }
    }
    if (l >= 40 && l <= 86) {
      // 束腰 S 形优美褶皱红丝绒大幕布（告别死板直角帘块！）
      const hT = (l - 40) / 46;
      const drapeW = 6.5 + Math.pow(hT - 0.35, 2) * 14.0;
      b.fillRoundedRect(148, 96, drapeW, 10, 2.5, 'RED_BRIGHT', 'RED_DARK');
      b.fillRoundedRect(224 - drapeW, 96, drapeW, 10, 2.5, 'RED_BRIGHT', 'RED_DARK');
      if (l >= 55 && l <= 57) {
        b.fillRoundedRect(148, 104, drapeW, 2, 0.8, 'CANDLE_GOLD');
        b.fillRoundedRect(224 - drapeW, 104, drapeW, 2, 0.8, 'CANDLE_GOLD');
      }
      if (l >= 78 && l <= 86) {
        b.fillRoundedRect(148, 102, 76, 5, 2.0, l === 78 ? 'CANDLE_GOLD' : 'RED_BRIGHT', 'OUTLINE');
        if (l === 80 || l === 81) {
          for (let gx = 152; gx <= 220; gx += 2.5) {
            b.fillCircle(gx, 107, 0.9, Math.round(gx) % 9 === 0 ? 'STAR_WHITE' : 'PINE_BRIGHT');
          }
        }
      }
    }
  }
  for (let l = 40; l <= 60; l++) {
    const b = mainBuffers[l];
    if (l >= 40 && l <= 51) {
      b.fillCircle(188, 86, 5.5, l % 3 === 0 ? 'ICE_CYAN' : 'SNOW_BLUE', 'OUTLINE');
      b.fillCircle(180, 89, 3.2, 'CREAM_CLOTH', 'OUTLINE');
    }
    if (l >= 40 && l <= 58) {
      b.fillCircle(195, 83, 0.6, 'STONE_LIGHT');
      b.fillCircle(178, 82, 0.6, 'STONE_LIGHT');
    }
    if (l === 57 || l === 58) {
      b.fillCircle(195, 83, 4.2, 'CANDLE_GOLD', 'OUTLINE', 'STAR_WHITE');
      b.fillCircle(178, 82, 3.8, 'GOLD_TRIM', 'OUTLINE', 'STAR_WHITE');
    }
    if (l >= 40 && l <= 49) {
      b.fillCircle(158, 93, 1.0, 'DARK_IRON');
      b.fillCircle(168, 93, 1.0, 'DARK_IRON');
    }
    if (l >= 50 && l <= 53) {
      b.fillRoundedRect(155, 90, 16, 6, 1.8, l === 53 ? 'RED_BRIGHT' : 'RED_DARK', 'OUTLINE');
      if (l === 53) b.fillRect(157, 93, 12, 2, 'SNOW_WHITE');
    }
    if (l >= 40 && l <= 54) {
      b.fillRoundedRect(212, 86, 8, 8, 1.8, l === 54 ? 'STONE_LIGHT' : 'DARK_IRON', 'OUTLINE');
      if (l % 3 === 0) b.fillRect(214, 94, 4, 1, 'CANDLE_GOLD');
    }
  }

  // 6. 典雅圆润木阶梯（柔和酒红地毯跑道 + 圆球灯柱 + 松枝彩灯扶手）
  const totalSteps = 21;
  for (let step = 0; step < totalSteps; step++) {
    const zPos = 158 - step * 3;
    const baseL = 30 + step * 3;
    for (let dy = 0; dy < 3; dy++) {
      const l = baseL + dy;
      if (l > 92) break;
      const b = mainBuffers[l];
      b.fillRoundedRect(114, zPos - 2, 28, 4, 1.0, dy === 2 ? 'WOOD_WARM' : 'WOOD_DARK', 'OUTLINE');
      b.fillRect(118, zPos - 2, 20, 4, dy === 2 ? 'RED_MID' : 'RED_DARK');
      b.fillRect(118, zPos - 2, 1, 4, 'GOLD_TRIM');
      b.fillRect(137, zPos - 2, 1, 4, 'GOLD_TRIM');
    }
    for (let railDy = 3; railDy <= 12; railDy++) {
      const rl = baseL + railDy;
      if (rl > 102) break;
      const b = mainBuffers[rl];
      const isTopRail = railDy >= 10;
      const col = isTopRail
        ? ((step + railDy) % 4 === 0 ? 'CANDLE_GOLD' : ((step & 1) ? 'PINE_BRIGHT' : 'WOOD_GLOW'))
        : (step % 2 === 0 ? 'WOOD_WARM' : 'WOOD_DARK');
      b.fillCircle(115.5, zPos, 1.6, col, 'OUTLINE');
      b.fillCircle(140.5, zPos, 1.6, col, 'OUTLINE');
    }
  }
  for (let l = 32; l <= 53; l++) {
    const b = mainBuffers[l];
    for (const px of [115.5, 140.5]) {
      if (l < 47) b.fillRoundedRect(px - 2, 156.5, 4, 4, 1.2, 'WOOD_WARM', 'OUTLINE');
      else b.fillCircle(px, 158.5, l === 53 ? 1.5 : 2.3, l === 50 ? 'STAR_WHITE' : 'CANDLE_GOLD', 'BRASS_DARK');
    }
  }

  // 7. 1F 精雕圆润家具群
  drawBanquetTable(
    mainBuffers, 46, 134, 36, 18,
    [[52, 129], [64, 129], [77, 129], [55, 158], [70, 158]],
    'feast'
  );
  drawBanquetTable(
    mainBuffers, 154, 125, 34, 16,
    [[158, 120], [171, 120], [184, 120], [162, 145], [178, 145]],
    'cake'
  );
  drawBanquetTable(
    mainBuffers, 168, 160, 34, 16,
    [[174, 155], [190, 155], [174, 180], [190, 180]],
    'feast'
  );

  // 圆角围棋矮桌
  for (let l = 32; l <= 43; l++) {
    const b = mainBuffers[l];
    if (l <= 38) {
      b.fillCircle(67.5, 187.5, 1.5, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(82.5, 187.5, 1.5, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(67.5, 198.5, 1.5, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(82.5, 198.5, 1.5, 'WOOD_DARK', 'OUTLINE');
    } else if (l <= 41) {
      b.fillRoundedRect(64, 184, 22, 18, 3.0, l === 41 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 41 ? 'WOOD_GLOW' : null);
    } else {
      b.fillRoundedRect(68, 187, 14, 12, 1.5, 'CREAM_CLOTH', 'WOOD_DARK');
      for (const [gx, gz] of [[71, 190], [74, 193], [77, 191], [72, 196], [78, 195]]) b.fillCircle(gx, gz, 0.7, 'OUTLINE');
      for (const [gx, gz] of [[73, 190], [76, 194], [79, 190], [70, 194], [75, 196]]) b.fillCircle(gx, gz, 0.7, 'SNOW_WHITE');
    }
  }

  // 绿色圆扑克桌（高精 512 丝滑正圆！）
  for (let l = 32; l <= 45; l++) {
    const b = mainBuffers[l];
    if (l <= 39) {
      b.fillCircle(201, 203, l === 32 ? 6 : 4, 'WOOD_DARK', 'OUTLINE');
    } else if (l <= 43) {
      b.fillCircle(201, 203, 12.2, l === 43 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 43 ? 'WOOD_GLOW' : null);
      if (l === 43) b.fillCircle(201, 203, 10.2, 'FELT_GREEN', 'PINE_DARK');
    } else {
      for (const [cx, cz] of [[196, 199], [205, 200], [201, 207], [197, 206], [206, 205]]) b.fillRoundedRect(cx, cz, 2.2, 2.2, 0.5, 'SNOW_WHITE');
      b.fillCircle(200.5, 201.5, 1.2, 'RED_BRIGHT', 'OUTLINE');
      b.fillCircle(203.5, 203.5, 1.2, 'CANDLE_GOLD', 'OUTLINE');
    }
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.3;
    const sx = 201 + Math.cos(a) * 16;
    const sz = 203 + Math.sin(a) * 16;
    for (let l = 32; l <= 39; l++) {
      mainBuffers[l].fillCircle(sx, sz, l <= 36 ? 1.8 : 3.0, l === 39 ? 'PLUM_LIGHT' : 'WOOD_DARK', 'OUTLINE');
    }
  }

  // 滚边软包紫红卡座沙发 & 圆角茶几 (x=140..162, z=160..178)
  for (let l = 32; l <= 48; l++) {
    const b = mainBuffers[l];
    if (l <= 40) {
      const bulge = l === 39 || l === 40 ? 0.5 : 0;
      b.fillRoundedRect(140 - bulge, 160 - bulge, 10 + bulge * 2, 18 + bulge * 2, 3.0, l >= 39 ? 'PLUM_LIGHT' : 'PLUM_DARK', 'OUTLINE', l === 40 ? 'WARM_PINK' : null);
    } else {
      // 圆润收拢的软包靠背 + 两侧卷边扶手
      const topInset = l >= 46 ? (l - 45) * 0.5 : 0;
      b.fillRoundedRect(140 + topInset, 160 + topInset, 4.5 - topInset * 0.5, 18 - topInset * 2, 2.0, 'PLUM_LIGHT', 'OUTLINE');
      if (l <= 43) {
        b.fillRoundedRect(140, 160, 10, 3.2, 1.5, 'PLUM_LIGHT', 'OUTLINE');
        b.fillRoundedRect(140, 174.8, 10, 3.2, 1.5, 'PLUM_LIGHT', 'OUTLINE');
      }
    }
    if (l <= 41) b.fillRoundedRect(153, 163, 9, 12, 2.2, l === 41 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 41 ? 'WOOD_GLOW' : null);
  }

  // 姜饼屋发光小推车（圆润轮子 + 糖霜斜屋顶）
  for (let l = 32; l <= 52; l++) {
    const b = mainBuffers[l];
    if (l <= 35) {
      b.fillCircle(170, 204, 1.5, 'DARK_IRON');
      b.fillCircle(180, 204, 1.5, 'DARK_IRON');
      b.fillCircle(170, 211, 1.5, 'DARK_IRON');
      b.fillCircle(180, 211, 1.5, 'DARK_IRON');
    } else if (l <= 40) {
      b.fillRoundedRect(168, 202, 14, 12, 2.2, l === 40 ? 'WOOD_GLOW' : 'WOOD_WARM', 'OUTLINE');
    } else if (l <= 46) {
      b.fillRoundedRect(170, 204, 10, 8, 1.5, 'WOOD_WARM', 'OUTLINE');
      if (l >= 42 && l <= 44) b.fillCircle(175, 211.5, 1.0, 'CANDLE_GOLD');
    } else {
      const inset = (l - 47) * 0.9;
      if (8 - inset * 2 > 0.5) {
        b.fillRoundedRect(170, 204 + inset, 10, 8 - inset * 2, 1.2, 'SNOW_WHITE', 'WOOD_LIGHT');
        if (l === 48) {
          b.fillCircle(172.5, 206.5, 0.8, 'RED_BRIGHT');
          b.fillCircle(177.5, 206.5, 0.8, 'PINE_BRIGHT');
        }
      }
    }
  }

  drawLanternBarrel(mainBuffers, 40, 114, false);
  drawLanternBarrel(mainBuffers, 38, 174, true);
  drawLanternBarrel(mainBuffers, 46, 210, true);
  drawLanternBarrel(mainBuffers, 98, 212, true);
  drawLanternBarrel(mainBuffers, 174, 192, true);

  const gifts = [
    [214, 190, 7, 7, 'RED_BRIGHT', 'CANDLE_GOLD'],
    [212, 204, 8, 8, 'ICE_CYAN', 'SNOW_WHITE'],
    [206, 214, 7, 6, 'PINE_BRIGHT', 'RED_BRIGHT'],
    [40, 200, 7, 7, 'GOLD_TRIM', 'RED_BRIGHT'],
  ];
  for (const [gx, gz, gw, gh, col, rib] of gifts) {
    for (let l = 32; l <= 39; l++) {
      const b = mainBuffers[l];
      b.fillRoundedRect(gx, gz, gw, gh, 1.4, col, 'OUTLINE');
      b.fillRect(gx + gw / 2 - 0.5, gz, 1, gh, rib);
      b.fillRect(gx, gz + gh / 2 - 0.5, gw, 1, rib);
    }
  }

  return { trapdoorLeft, trapdoorRight };
}
