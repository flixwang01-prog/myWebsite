import { PixelLayerBuffer } from '../engine/pixelCanvas.js';
import { TREE_CENTER, gridToWorldX, gridToWorldZ, LAYER_STEP_Y } from '../config/layout.js';

export function sampleExpressRail(tNorm) {
  const xMin = 44;
  const xMax = 212;
  const gz = 100;
  const u = ((tNorm % 1) + 1) % 1;
  const pingPong = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  const gx = xMin + (xMax - xMin) * pingPong;
  const dirX = Math.sin(u * Math.PI * 2) >= 0 ? 1 : -1;

  return {
    gx,
    gz,
    worldX: gridToWorldX(gx),
    worldZ: gridToWorldZ(gz),
    yawRad: dirX > 0 ? Math.PI / 2 : -Math.PI / 2,
  };
}

/**
 * 128×128 超清（4 倍精度！）雕塑级不对称自然松枝圣诞树（78 层）
 * - 彻底消除体素锯齿与僵硬圆锥感，每层松枝呈现柔美下垂叶瓣聚类与多层暖绿光影
 * - 优雅斜绕猩红丝带 + 璀璨金色星光串灯 + 饱满反光球形玻璃彩球 + 树底丰盛圆角礼盒山
 */
function buildSpinningTreeBuffers() {
  const size = 128;
  const c = 64;
  const layers = 78;
  const bufs = [];

  for (let ly = 0; ly < layers; ly++) {
    const b = new PixelLayerBuffer(size, size, 1);

    // 1. 底部精致圆盘底座 + 10 个圆润倒角丝带礼物盒 (ly 0..13)
    if (ly <= 3) {
      b.fillCircle(c, c, 41 - ly * 0.8, ly === 3 ? 'CANDLE_GOLD' : 'BRASS_MID', 'OUTLINE');
      b.drawRing(c, c, 39, 34, 'BRASS_DARK');
    }
    if (ly >= 2 && ly <= 13) {
      const presents = [
        { ox: -30, oz: -18, w: 16, h: 15, col: 'RED_BRIGHT', rib: 'CANDLE_GOLD', top: 12 },
        { ox: 14, oz: -25, w: 17, h: 15, col: 'SNOW_BLUE', rib: 'SNOW_WHITE', top: 13 },
        { ox: 23, oz: 4, w: 15, h: 17, col: 'GOLD_TRIM', rib: 'RED_BRIGHT', top: 11 },
        { ox: -31, oz: 10, w: 17, h: 15, col: 'PLUM_LIGHT', rib: 'CREAM_CLOTH', top: 11 },
        { ox: -8, oz: 25, w: 17, h: 15, col: 'RED_MID', rib: 'SNOW_WHITE', top: 12 },
        { ox: -10, oz: -33, w: 16, h: 13, col: 'PINE_LIGHT', rib: 'GOLD_TRIM', top: 10 },
        { ox: 12, oz: 21, w: 14, h: 14, col: 'ICE_CYAN', rib: 'RED_BRIGHT', top: 10 },
        { ox: -24, oz: 22, w: 14, h: 12, col: 'CREAM_CLOTH', rib: 'RED_BRIGHT', top: 9 },
      ];
      for (const p of presents) {
        if (ly <= p.top) {
          b.fillRoundedRect(c + p.ox, c + p.oz, p.w, p.h, 3, p.col, 'OUTLINE');
          b.fillRect(c + p.ox + Math.floor(p.w / 2) - 1, c + p.oz + 1, 2, p.h - 2, p.rib);
          b.fillRect(c + p.ox + 1, c + p.oz + Math.floor(p.h / 2) - 1, p.w - 2, 2, p.rib);
          if (ly === p.top) {
            b.fillCircle(c + p.ox + p.w / 2, c + p.oz + p.h / 2, 3.2, 'STAR_WHITE', p.rib);
          }
        }
      }
    }

    // 2. 温暖圆柱树干 (ly 4..16)
    if (ly >= 4 && ly <= 16) {
      b.fillCircle(c, c, 9.0, 'WOOD_DARK', 'OUTLINE');
    }

    // 3. 柔和渐进有机垂坠松枝树冠 (ly 11..69，平滑正弦垂坠曲线彻底消除“叠圆盘”断层感！)
    if (ly >= 11 && ly <= 69) {
      const t = (ly - 11) / 58;
      const tierH = 10;
      const tierMod = (ly - 11) % tierH;
      const tierIdx = Math.floor((ly - 11) / tierH);
      const tierFrac = tierMod / tierH;
      const smoothSkirt = 0.5 + 0.5 * Math.cos(tierFrac * Math.PI);
      const baseR = (1 - Math.pow(t, 0.94) * 0.88) * 35.0 + smoothSkirt * 6.8;
      const twist = tierIdx * 0.62 + tierFrac * 0.12;

      const x0 = Math.max(4, Math.floor(c - baseR - 7));
      const x1 = Math.min(size - 4, Math.ceil(c + baseR + 7));
      for (let pz = x0; pz <= x1; pz++) {
        for (let px = x0; px <= x1; px++) {
          const dx = px - c;
          const dz = pz - c;
          const dist = Math.sqrt(dx * dx + dz * dz);
          const ang = Math.atan2(dz, dx);
          // 叠加 7 瓣主枝 + 3 瓣轻微非对称自然生长偏移，摆脱死板几何圆锥！
          const bough = Math.cos(ang * 7 + twist) * (2.6 + (1 - t) * 2.4)
            + Math.sin(ang * 3 - twist * 0.7) * (1.2 + (1 - t) * 1.1);
          const maxR = baseR + bough;

          if (dist <= maxR) {
            if (dist >= maxR - 1.6 && tierMod <= 1) {
              b.setPixel(px, pz, 'PINE_DARK');
            } else if (dist >= maxR - 5.2 && tierMod >= 5) {
              b.setPixel(px, pz, 'PINE_BRIGHT');
            } else if (dist >= maxR - 10.5) {
              b.setPixel(px, pz, 'PINE_LIGHT');
            } else if (dist >= maxR * 0.45) {
              b.setPixel(px, pz, 'PINE_MID');
            } else {
              b.setPixel(px, pz, 'PINE_DARK');
            }
          }
        }
      }

      // 柔美轻盈的双股细红丝带 + 璀璨金星串灯
      const spiralAng = t * Math.PI * 6.0;
      const rRib = Math.max(4, baseR + 1.5);
      for (let da = -0.18; da <= 0.18; da += 0.06) {
        const ox = Math.round(c + Math.cos(spiralAng + da) * rRib);
        const oz = Math.round(c + Math.sin(spiralAng + da) * rRib);
        b.fillCircle(ox, oz, 1.6, 'RED_BRIGHT');
      }
      if (ly % 3 === 1 && ly < 66) {
        for (let s = 0; s < 6; s++) {
          const a = spiralAng + Math.PI / 6 + (s / 6) * Math.PI * 2;
          const ox = Math.round(c + Math.cos(a) * (rRib + 1.0));
          const oz = Math.round(c + Math.sin(a) * (rRib + 1.0));
          b.fillCircle(ox, oz, 1.5, (s + ly) % 2 === 0 ? 'STAR_WHITE' : 'CANDLE_GOLD');
        }
      }

      // 饱满圆润的球形琉璃圣诞彩球（带弯月高光！）
      if (tierMod === 3 && ly < 62) {
        const ornCols = ['RED_BRIGHT', 'CANDLE_GOLD', 'WARM_PINK', 'ICE_CYAN'];
        for (let m = 0; m < 5; m++) {
          const a = (m / 5) * Math.PI * 2 + tierIdx * 0.85;
          const rOrn = Math.max(5, baseR + 2.4);
          const ox = Math.round(c + Math.cos(a) * rOrn);
          const oz = Math.round(c + Math.sin(a) * rOrn);
          b.fillCircle(ox, oz, 3.6, ornCols[(m + tierIdx) % ornCols.length], 'OUTLINE', 'STAR_WHITE');
        }
      }
    }

    // 4. 树顶精雕 3D 发光五角金星 (ly 69..77)
    if (ly >= 69 && ly <= 77) {
      const starSpan = (6 - Math.abs(ly - 73)) * 2;
      for (let d = -starSpan; d <= starSpan; d++) {
        const col = Math.abs(d) <= 3 ? 'STAR_WHITE' : 'CANDLE_GOLD';
        b.fillCircle(c + d, c, 1.4, col);
        b.fillCircle(c, c + d, 1.4, col);
      }
      if (ly >= 72 && ly <= 74) b.fillCircle(c, c, 3.2, 'STAR_WHITE');
    }

    bufs.push(b);
  }

  return { bufs, size };
}

function buildTrainCars(spriteStack) {
  const locoBufs = [];
  for (let ly = 0; ly < 10; ly++) {
    const b = new PixelLayerBuffer(28, 40, 2);
    if (ly <= 2) {
      b.fillRoundedRect(3, 3, 8, 14, 1.5, 'DARK_IRON', 'OUTLINE');
      b.fillCircle(2.5, 6.5, 1.5, 'GOLD_TRIM');
      b.fillCircle(11.5, 6.5, 1.5, 'GOLD_TRIM');
      b.fillCircle(2.5, 13.5, 1.5, 'GOLD_TRIM');
      b.fillCircle(11.5, 13.5, 1.5, 'GOLD_TRIM');
      b.fillRoundedRect(4, 17, 6, 2, 0.8, 'CANDLE_GOLD', 'OUTLINE');
    } else if (ly <= 5) {
      b.fillRoundedRect(3, 3, 8, 6, 1.4, 'RED_BRIGHT', 'OUTLINE');
      if (ly === 4) b.fillRoundedRect(4, 4.5, 6, 2.5, 0.6, 'STAR_WHITE');
      b.fillRoundedRect(4, 9, 6, 8, 1.8, ly === 5 ? 'BRASS_MID' : 'WOOD_DARK', 'OUTLINE');
      if (ly === 4) b.fillCircle(7, 17.5, 1.2, 'STAR_WHITE');
    } else if (ly <= 7) {
      b.fillRoundedRect(2, 2, 10, 7, 1.8, ly === 7 ? 'CANDLE_GOLD' : 'RED_MID', 'OUTLINE');
      b.fillCircle(7, 14.5, 1.8, 'DARK_IRON', 'OUTLINE');
    } else {
      b.fillCircle(7, 14.5, ly === 9 ? 2.1 : 1.7, ly === 9 ? 'CANDLE_GOLD' : 'DARK_IRON', 'OUTLINE');
    }
    locoBufs.push(b);
  }

  const kegCarBufs = [];
  for (let ly = 0; ly < 8; ly++) {
    const b = new PixelLayerBuffer(24, 32, 2);
    if (ly <= 2) b.fillRoundedRect(2, 2, 8, 12, 1.5, ly === 2 ? 'WOOD_LIGHT' : 'WOOD_DARK', 'OUTLINE');
    else {
      b.fillEllipse(6, 8, 3.4, 4.5, ly === 5 ? 'BRASS_MID' : 'WOOD_WARM', 'OUTLINE');
      if (ly === 7) b.fillCircle(6, 8, 1.2, 'STAR_WHITE');
    }
    kegCarBufs.push(b);
  }

  const giftCarBufs = [];
  for (let ly = 0; ly < 8; ly++) {
    const b = new PixelLayerBuffer(24, 32, 2);
    if (ly <= 2) b.fillRoundedRect(2, 2, 8, 12, 1.5, ly === 2 ? 'WOOD_LIGHT' : 'WOOD_DARK', 'OUTLINE');
    else if (ly <= 6) {
      b.fillRoundedRect(3, 3, 6, 5, 1.0, 'RED_BRIGHT', 'OUTLINE');
      b.fillRect(5.5, 3, 1, 5, 'CANDLE_GOLD');
      b.fillRoundedRect(3, 9, 6, 4.5, 1.0, 'ICE_CYAN', 'OUTLINE');
      b.fillRect(5.5, 9, 1, 4.5, 'SNOW_WHITE');
    } else b.fillCircle(6, 5.5, 1.4, 'STAR_WHITE');
    giftCarBufs.push(b);
  }

  const loco = spriteStack.createSubAxisStack({
    id: 'train_loco', buffers: locoBufs, gridX: 128, gridZ: 100, baseLayer: 89, segmentId: '15F',
    sliceWidth: 28, sliceHeight: 40, pixelUnit: 0.04,
  });
  const car1 = spriteStack.createSubAxisStack({
    id: 'train_car1', buffers: kegCarBufs, gridX: 114, gridZ: 100, baseLayer: 89, segmentId: '15F',
    sliceWidth: 24, sliceHeight: 32, pixelUnit: 0.04,
  });
  const car2 = spriteStack.createSubAxisStack({
    id: 'train_car2', buffers: giftCarBufs, gridX: 100, gridZ: 100, baseLayer: 89, segmentId: '15F',
    sliceWidth: 24, sliceHeight: 32, pixelUnit: 0.04,
  });

  return { loco, car1, car2 };
}

export function build15FSpectacle(mainBuffers, spriteStack) {
  const treeData = buildSpinningTreeBuffers();
  const spinningTree = spriteStack.createSubAxisStack({
    id: 'spinning_christmas_tree',
    buffers: treeData.bufs,
    gridX: TREE_CENTER.x,
    gridZ: TREE_CENTER.z,
    baseLayer: 31,
    segmentId: '1F',
    sliceWidth: treeData.size,
    sliceHeight: treeData.size,
    pixelUnit: 0.04, // 128 * 0.04 = 5.12 世界尺寸，4 倍超清松枝精度！
  });

  // 2F 阳台前檐精致圆润木构黄铜天桥快线轨道
  for (let l = 84; l <= 89; l++) {
    const b = mainBuffers[l];
    if (l <= 86) {
      for (let bx = 42; bx <= 214; bx += 24) {
        b.fillRoundedRect(bx - 2, 97, 4, 6, 1.2, l === 86 ? 'WOOD_LIGHT' : 'WOOD_DARK', 'OUTLINE');
      }
      b.fillRoundedRect(34, 96, 14, 8, 2.0, 'WOOD_WARM', 'OUTLINE');
      b.fillRoundedRect(208, 96, 14, 8, 2.0, 'WOOD_WARM', 'OUTLINE');
    } else if (l === 87) {
      b.fillRoundedRect(34, 97, 188, 6, 2.0, 'WOOD_MID', 'OUTLINE');
    } else if (l === 88) {
      b.fillRoundedRect(34, 97, 188, 6, 2.0, 'WOOD_WARM', 'OUTLINE');
      for (let tx = 38; tx <= 218; tx += 5) b.fillRect(tx, 98, 2, 4, 'WOOD_DARK');
    } else if (l === 89) {
      b.fillRect(36, 98, 184, 0.8, 'CANDLE_GOLD');
      b.fillRect(36, 101, 184, 0.8, 'CANDLE_GOLD');
      b.fillCircle(37.5, 99.5, 1.8, 'CANDLE_GOLD', 'BRASS_DARK');
      b.fillCircle(218.5, 99.5, 1.8, 'CANDLE_GOLD', 'BRASS_DARK');
    }
  }

  const train = buildTrainCars(spriteStack);

  return {
    spinningTree,
    train,
    updateTrain(trainT, explodeOffsetY) {
      const ptLead = sampleExpressRail(trainT);
      const facingRight = ptLead.yawRad > 0;
      const trailSign = facingRight ? -1 : 1;
      const carSpacingPx = 15.5;

      const cars = [
        { stack: train.loco, offsetPx: 0 },
        { stack: train.car1, offsetPx: trailSign * carSpacingPx },
        { stack: train.car2, offsetPx: trailSign * carSpacingPx * 2 },
      ];

      let chimneyWorld = { x: 0, y: 0, z: 0 };
      for (let i = 0; i < cars.length; i++) {
        const gx = Math.max(38, Math.min(218, ptLead.gx + cars[i].offsetPx));
        const wx = gridToWorldX(gx);
        const wz = gridToWorldZ(ptLead.gz);
        const st = cars[i].stack;
        st.group.position.x = wx;
        st.group.position.z = wz;
        st.group.rotation.y = ptLead.yawRad;
        if (i === 0) {
          chimneyWorld = {
            x: wx + (facingRight ? 0.34 : -0.34),
            y: (89 + 10) * LAYER_STEP_Y + explodeOffsetY,
            z: wz,
          };
        }
      }
      return chimneyWorld;
    },
  };
}
