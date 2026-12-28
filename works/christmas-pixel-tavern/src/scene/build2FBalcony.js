import { PixelLayerBuffer } from '../engine/pixelCanvas.js';
import { GRID_SCALE, GRID_SIZE, ROOM_MIN, ROOM_MAX } from '../config/layout.js';
import { drawWindowOnWall } from './build1FTavern.js';

/**
 * 512×512 精雕圆润版 2F 回廊与娱乐区（Layers 92–145）
 * - 温润做旧蜂蜜赭石灰泥内墙 + 深梅紫木切面封顶（彻底修正惨白顶墙明暗倒置！）
 * - 圆角滚边软包沙发、拱顶五彩书架、曲面红木立式钢琴、圆角台球桌与圆顶绿罩吊灯
 * - 柔和地板木纹 + 家具/墙脚 Contact AO
 */
export function build2FBalcony(mainBuffers, wallMaps) {
  const getWallBuf = (dir, layer) => {
    if (!wallMaps[dir].has(layer)) {
      wallMaps[dir].set(layer, new PixelLayerBuffer(GRID_SIZE, GRID_SIZE, GRID_SCALE));
    }
    return wallMaps[dir].get(layer);
  };

  const MEZZ_END_Z = 98;
  const MEZZ_DEPTH = MEZZ_END_Z - ROOM_MIN;

  // 1. 二楼柔和木地板 + 暖光池 + Contact AO + 地毯 (Layers 92–95)
  for (let l = 92; l <= 95; l++) {
    const b = mainBuffers[l];
    if (l <= 93) {
      b.fillRoundedRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, MEZZ_DEPTH, 2.0, 'WOOD_DARK', 'OUTLINE');
    } else if (l === 94) {
      b.fillDitherRect(ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, MEZZ_DEPTH - 4, 'WOOD_WARM', 'WOOD_MID', 'woodPlank');
      b.strokeRect(ROOM_MIN + 1, ROOM_MIN + 1, ROOM_MAX - ROOM_MIN - 2, MEZZ_DEPTH - 2, 'OUTLINE');
    } else {
      b.fillDitherRect(ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, MEZZ_DEPTH - 4, 'WOOD_WARM', 'WOOD_MID', 'woodPlank');
      b.paintWarmLightPool(54, 64, 28, ['WOOD_GLOW', 'WOOD_LIGHT', 'WOOD_WARM'], ['WOOD_WARM', 'WOOD_MID', 'WOOD_PLANK_ALT']);
      b.paintWarmLightPool(104, 64, 30, ['WOOD_GLOW', 'WOOD_LIGHT', 'WOOD_WARM'], ['WOOD_WARM', 'WOOD_MID', 'WOOD_PLANK_ALT']);
      b.paintWarmLightPool(148, 56, 26, ['WOOD_GLOW', 'WOOD_LIGHT', 'WOOD_WARM'], ['WOOD_WARM', 'WOOD_MID', 'WOOD_PLANK_ALT']);
      b.paintWarmLightPool(208, 66, 32, ['WOOD_GLOW', 'WOOD_LIGHT', 'WOOD_WARM'], ['WOOD_WARM', 'WOOD_MID', 'WOOD_PLANK_ALT']);

      // 2F 家具与墙脚柔和 Contact AO
      b.paintSoftAO(ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, 4, 4, 0.72);
      b.paintSoftAO(44, 52, 22, 22, 4, 0.76);
      b.paintSoftAO(86, 54, 38, 22, 4, 0.76);
      b.paintSoftAO(138, 34, 22, 16, 4, 0.74);
      b.paintSoftAO(196, 48, 26, 40, 4, 0.74);

      const rug = (rx, rz, rw, rh, cA, cB) => {
        b.fillDitherRect(rx, rz, rw, rh, cA, cB, 'diamondRug');
        b.strokeRect(rx, rz, rw, rh, 'OUTLINE');
        b.strokeRect(rx + 1, rz + 1, rw - 2, rh - 2, 'GOLD_TRIM');
      };
      rug(36, 46, 38, 34, 'TEAL_RUG', 'TEAL_LIGHT');
      rug(84, 46, 40, 38, 'TEAL_RUG', 'SHADOW_DEEP');
      rug(136, 44, 28, 30, 'TEAL_RUG', 'TEAL_LIGHT');
      rug(166, 42, 24, 28, 'RED_DARK', 'PLUM_DARK');
    }
  }

  // 2. 二楼前缘圆润木护栏与松枝彩灯花环 (Layers 96–111)
  for (let l = 96; l <= 111; l++) {
    const b = mainBuffers[l];
    const spans = [
      [28, 113],
      [143, 228],
    ];
    for (const [x0, x1] of spans) {
      if (l === 96 || l === 109 || l === 110) {
        b.fillRoundedRect(x0, 94, x1 - x0, 4, 1.5, l === 110 ? 'WOOD_GLOW' : 'WOOD_WARM', 'OUTLINE');
      } else if (l < 109) {
        for (let px = x0; px <= x1 - 2; px += 6) {
          b.fillCircle(px + 1, 96, 1.1, 'WOOD_DARK');
        }
      }
      if (l >= 105 && l <= 111) {
        for (let px = x0; px <= x1; px += 1.5) {
          const wave = Math.round(Math.sin(px * 0.25) * 1.3);
          if (l === 108 + wave || l === 109 + wave) {
            const col = Math.round(px) % 12 === 0 ? 'RED_BRIGHT' : (Math.round(px) % 8 === 0 ? 'CANDLE_GOLD' : 'PINE_BRIGHT');
            b.fillCircle(px, 98.2, 0.9, col);
          }
        }
      }
      if (l <= 111) {
        for (const postX of [x0 + 1.5, x1 - 1.5]) {
          if (l < 108) b.fillRoundedRect(postX - 1.5, 94, 3, 4, 1.0, 'WOOD_DARK', 'OUTLINE');
          else b.fillCircle(postX, 96, 1.9, l === 110 ? 'STAR_WHITE' : 'CANDLE_GOLD', 'BRASS_DARK');
        }
      }
    }
  }

  // 3. 二楼「温润做旧蜂蜜赭石灰泥 + 弧形木托 + 深梅紫木切面封顶」（告别惨白外框！）
  for (let l = 96; l <= 145; l++) {
    const isSkirt = l <= 104;
    const isTopCap = l >= 142;
    const isTrim = l === 105;

    const paintPanel = (buf, x, z, w, h) => {
      if (isTopCap) {
        buf.fillRect(x, z, w, h, 'CAP_PLUM', 'OUTLINE');
      } else if (isTrim) {
        buf.fillRect(x, z, w, h, 'WOOD_DARK', 'OUTLINE');
      } else if (isSkirt) {
        buf.fillDitherRect(x, z, w, h, 'WOOD_MID', 'WOOD_DARK', 'woodPlankV');
      } else {
        buf.fillDitherRect(x, z, w, h, 'PLASTER_WARM', 'PLASTER_SHADE', 'plaster');
      }
    };

    const wN = getWallBuf('N', l);
    wN.fillRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, 2, 'CAP_PLUM', 'OUTLINE');
    paintPanel(wN, ROOM_MIN + 2, ROOM_MIN + 2, ROOM_MAX - ROOM_MIN - 4, 3);
    for (let px = ROOM_MIN; px <= ROOM_MAX - 5; px += 26) {
      wN.fillRoundedRect(px, ROOM_MIN, 5, 6, 1.0, isTopCap ? 'CAP_PLUM' : 'WOOD_DARK', 'OUTLINE');
      if (l >= 133 && l <= 141) {
        const brace = Math.round(((l - 132) / 9) * 4.0);
        wN.fillRoundedRect(px + 5, ROOM_MIN + 3, brace, 2, 0.8, 'WOOD_DARK');
      }
      if (l >= 120 && l <= 125 && px > ROOM_MIN + 10 && px < ROOM_MAX - 20) {
        wN.fillCircle(px + 2.5, ROOM_MIN + 6.2, l === 123 ? 1.5 : 1.2, l === 123 ? 'STAR_WHITE' : 'CANDLE_GOLD');
      }
    }

    const wW = getWallBuf('W', l);
    wW.fillRect(ROOM_MIN, ROOM_MIN, 2, MEZZ_DEPTH, 'CAP_PLUM', 'OUTLINE');
    paintPanel(wW, ROOM_MIN + 2, ROOM_MIN + 2, 3, MEZZ_DEPTH - 4);
    for (let pz = ROOM_MIN; pz <= MEZZ_END_Z - 5; pz += 24) {
      wW.fillRoundedRect(ROOM_MIN, pz, 6, 5, 1.0, isTopCap ? 'CAP_PLUM' : 'WOOD_DARK', 'OUTLINE');
    }

    const wE = getWallBuf('E', l);
    wE.fillRect(ROOM_MAX - 2, ROOM_MIN, 2, MEZZ_DEPTH, 'CAP_PLUM', 'OUTLINE');
    paintPanel(wE, ROOM_MAX - 5, ROOM_MIN + 2, 3, MEZZ_DEPTH - 4);
    for (let pz = ROOM_MIN; pz <= MEZZ_END_Z - 5; pz += 24) {
      wE.fillRoundedRect(ROOM_MAX - 6, pz, 6, 5, 1.0, isTopCap ? 'CAP_PLUM' : 'WOOD_DARK', 'OUTLINE');
    }
  }

  drawWindowOnWall(getWallBuf, 'N', 52, 108, 136);
  drawWindowOnWall(getWallBuf, 'N', 112, 108, 136);
  drawWindowOnWall(getWallBuf, 'N', 166, 108, 136);
  drawWindowOnWall(getWallBuf, 'N', 194, 108, 136);
  drawWindowOnWall(getWallBuf, 'N', 216, 108, 136);
  drawWindowOnWall(getWallBuf, 'W', 62, 108, 136);
  drawWindowOnWall(getWallBuf, 'E', 62, 108, 136);

  // 钢琴后方北墙圆润圣诞大花环
  for (let l = 114; l <= 132; l++) {
    const wN = getWallBuf('N', l);
    const dy = l - 123;
    for (let dx = -8; dx <= 8; dx += 0.5) {
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= 8.2 && d >= 4.0) {
        const col = (Math.round(dx * 2) + l) % 6 === 0 ? 'RED_BRIGHT' : ((Math.round(dx * 2) + l) % 9 === 0 ? 'CANDLE_GOLD' : 'PINE_BRIGHT');
        wN.setPixel(148 + dx, ROOM_MIN + 5.5, col);
      }
    }
    if (l <= 116) wN.fillRoundedRect(145.5, ROOM_MIN + 5, 5, 2, 0.8, 'RED_BRIGHT');
  }

  // 4. 最西端圆角麻将角 (x=44..66, z=52..74)
  for (let l = 96; l <= 108; l++) {
    const b = mainBuffers[l];
    if (l <= 103) {
      b.fillCircle(47.5, 55.5, 1.5, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(62.5, 55.5, 1.5, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(47.5, 70.5, 1.5, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(62.5, 70.5, 1.5, 'WOOD_DARK', 'OUTLINE');
    } else if (l <= 106) {
      b.fillRoundedRect(44, 52, 22, 22, 3.0, l === 106 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 106 ? 'WOOD_GLOW' : null);
      if (l === 106) b.fillRoundedRect(46, 54, 18, 18, 2.0, 'FELT_GREEN', 'PINE_DARK');
    } else {
      b.fillRoundedRect(49, 56, 12, 1.8, 0.6, 'SNOW_WHITE');
      b.fillRoundedRect(49, 68, 12, 1.8, 0.6, 'SNOW_WHITE');
      b.fillRoundedRect(48, 58, 1.8, 10, 0.6, 'SNOW_WHITE');
      b.fillRoundedRect(60, 58, 1.8, 10, 0.6, 'SNOW_WHITE');
      b.fillCircle(53, 62, 0.7, 'SNOW_WHITE');
      b.fillCircle(56, 64, 0.7, 'PINE_BRIGHT');
      b.fillCircle(55, 61, 0.7, 'RED_BRIGHT');
    }
  }
  for (const [cx, cz] of [[55, 48], [55, 79], [39, 63], [71, 63]]) {
    for (let l = 96; l <= 104; l++) {
      mainBuffers[l].fillCircle(cx, cz, l >= 102 ? 2.8 : 2.0, l >= 102 ? 'WOOD_LIGHT' : 'WOOD_DARK', 'OUTLINE');
    }
  }
  for (let l = 96; l <= 112; l++) {
    const b = mainBuffers[l];
    if (l <= 106) b.fillRoundedRect(31, 78, 9, 12, 2.0, l === 106 ? 'WOOD_GLOW' : 'WOOD_WARM', 'OUTLINE');
    else b.fillCircle(35.5, 84, 2.2, l === 110 ? 'STAR_WHITE' : 'CANDLE_GOLD', 'BRASS_DARK');
  }

  // 5. 西中拱顶多彩高大书架 (x=76..102, z=30..39, Layers 96–139)
  const bookColors = ['RED_BRIGHT', 'SNOW_BLUE', 'GOLD_TRIM', 'PINE_LIGHT', 'PLUM_LIGHT', 'CREAM_CLOTH', 'FIRE_ORANGE', 'TEAL_LIGHT'];
  for (let l = 96; l <= 139; l++) {
    const b = mainBuffers[l];
    if (l >= 137) {
      // 柔和拱形书架顶冠
      const archInset = (l - 137) * 3.5;
      b.fillRoundedRect(76 + archInset, 30, 26 - archInset * 2, 10, 2.5, l === 139 ? 'WOOD_GLOW' : 'WOOD_WARM', 'OUTLINE');
      continue;
    }
    const isShelf = (l - 96) % 8 === 0;
    b.fillRect(76, 30, 26, 3, 'WOOD_DARK', 'OUTLINE');
    b.fillRoundedRect(76, 30, 2.2, 10, 0.8, 'WOOD_MID', 'OUTLINE');
    b.fillRoundedRect(99.8, 30, 2.2, 10, 0.8, 'WOOD_MID', 'OUTLINE');
    if (isShelf) {
      b.fillRoundedRect(76, 30, 26, 10, 1.2, 'WOOD_LIGHT', 'OUTLINE');
    } else {
      const shelfIdx = Math.floor((l - 96) / 8);
      for (let bx = 78.5; bx <= 98; bx += 2) {
        const bookH = 5 + ((Math.round(bx) + shelfIdx * 3) % 3);
        const relL = (l - 96) % 8;
        if (relL <= bookH) {
          const col = bookColors[(Math.round(bx) * 3 + shelfIdx * 5) % bookColors.length];
          b.fillRoundedRect(bx, 33, 1.9, 6, 0.5, col);
          if (relL === 3) b.setPixel(bx + 0.5, 38.5, 'CANDLE_GOLD');
        }
      }
    }
  }
  // 滚边软包双紫红对坐沙发 & 圆角茶几
  for (let l = 96; l <= 113; l++) {
    const b = mainBuffers[l];
    if (l <= 104) {
      b.fillRoundedRect(86, 54, 10, 22, 3.0, l === 104 ? 'PLUM_LIGHT' : 'PLUM_DARK', 'OUTLINE', l === 104 ? 'WARM_PINK' : null);
      b.fillRoundedRect(114, 54, 10, 22, 3.0, l === 104 ? 'PLUM_LIGHT' : 'PLUM_DARK', 'OUTLINE', l === 104 ? 'WARM_PINK' : null);
    } else {
      const inset = l >= 111 ? (l - 110) * 0.5 : 0;
      b.fillRoundedRect(86 + inset, 54 + inset, 4.2, 22 - inset * 2, 1.8, 'PLUM_LIGHT', 'OUTLINE');
      b.fillRoundedRect(119.8 - inset, 54 + inset, 4.2, 22 - inset * 2, 1.8, 'PLUM_LIGHT', 'OUTLINE');
    }
    if (l <= 105) b.fillRoundedRect(99, 58, 12, 14, 2.5, l === 105 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 105 ? 'WOOD_GLOW' : null);
    else if (l <= 109) b.fillCircle(105, 65, 1.5, l === 109 ? 'STAR_WHITE' : 'CANDLE_GOLD');
  }

  // 6. 正中曲面红木立式钢琴与圆琴凳 (x=138..160, z=34..52)
  for (let l = 96; l <= 126; l++) {
    const b = mainBuffers[l];
    if (l <= 108) {
      b.fillRoundedRect(138, 34, 22, 11, 2.2, 'RED_DARK', 'OUTLINE');
      if (l <= 99) b.fillRoundedRect(147, 44, 4, 2, 0.8, 'GOLD_TRIM');
    } else if (l <= 112) {
      b.fillRoundedRect(138, 34, 22, 16, 2.5, 'CHOC_BROWN', 'OUTLINE');
      if (l === 112) {
        b.fillRoundedRect(140, 45, 18, 4, 1.0, 'SNOW_WHITE');
        for (let kx = 141.5; kx <= 156; kx += 2.5) b.fillRect(kx, 45, 1, 2, 'OUTLINE');
      }
    } else {
      const crownTrim = l >= 124 ? (l - 123) * 0.6 : 0;
      b.fillRoundedRect(138 + crownTrim, 34, 22 - crownTrim * 2, 11, 2.2, l === 126 ? 'RED_MID' : 'RED_DARK', 'OUTLINE');
      if (l >= 115 && l <= 121) b.fillRoundedRect(145, 45, 8, 2, 0.8, 'CREAM_CLOTH', 'OUTLINE');
    }
    if (l <= 105) b.fillCircle(149, 57, l <= 102 ? 2.4 : 3.8, l === 105 ? 'PLUM_LIGHT' : 'WOOD_DARK', 'OUTLINE');
  }

  // 7. 东中滚边软包红沙发与圆角茶几
  for (let l = 96; l <= 113; l++) {
    const b = mainBuffers[l];
    if (l <= 104) b.fillRoundedRect(168, 36, 22, 10, 3.0, l === 104 ? 'RED_BRIGHT' : 'RED_MID', 'OUTLINE', l === 104 ? 'WARM_PINK' : null);
    else b.fillRoundedRect(168, 36, 22, 4.2, 2.0, 'RED_BRIGHT', 'OUTLINE');
    if (l <= 105) b.fillRoundedRect(172, 50, 14, 9, 2.2, l === 105 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 105 ? 'WOOD_GLOW' : null);
    if (l === 106) b.fillCircle(179, 54.5, 1.8, 'CREAM_CLOTH', 'OUTLINE');
  }

  // 8. 最东端圆角橡木台球桌 + 球形彩球 + 3 盏圆顶绿罩吊灯 (x=196..222, z=48..88)
  for (let l = 96; l <= 112; l++) {
    const b = mainBuffers[l];
    if (l <= 105) {
      b.fillCircle(200, 52, 2.2, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(218, 52, 2.2, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(200, 84, 2.2, 'WOOD_DARK', 'OUTLINE');
      b.fillCircle(218, 84, 2.2, 'WOOD_DARK', 'OUTLINE');
    } else if (l <= 110) {
      b.fillRoundedRect(196, 48, 26, 40, 3.5, l === 110 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE', l === 110 ? 'WOOD_GLOW' : null);
      if (l >= 109) {
        b.fillRoundedRect(200, 52, 18, 32, 2.0, 'FELT_GREEN', 'PINE_DARK');
        for (const [px, pz] of [[200, 52], [218, 52], [200, 68], [218, 68], [200, 84], [218, 84]]) {
          b.fillCircle(px, pz, 1.4, 'OUTLINE', 'GOLD_TRIM');
        }
      }
    } else if (l === 111) {
      b.fillCircle(209, 76, 1.1, 'SNOW_WHITE');
      b.fillCircle(209, 62, 1.1, 'CANDLE_GOLD');
      b.fillCircle(206, 60, 1.1, 'RED_BRIGHT');
      b.fillCircle(212, 60, 1.1, 'SNOW_BLUE');
      b.fillCircle(208, 58, 1.1, 'OUTLINE');
      b.fillCircle(211, 58, 1.1, 'WARM_PINK');
    }
  }
  for (let l = 130; l <= 144; l++) {
    const b = mainBuffers[l];
    if (l >= 142) b.fillRoundedRect(208, 52, 2, 32, 0.8, 'DARK_IRON');
    else if (l >= 136) {
      for (const lz of [56, 68, 80]) b.fillCircle(209, lz, 0.9, 'BRASS_MID');
    } else {
      const domeT = (l - 130) / 6;
      const rad = 4.6 * Math.sqrt(Math.max(0.08, 1 - domeT * domeT));
      for (const lz of [56, 68, 80]) {
        if (l === 130) b.fillCircle(209, lz, 2.0, 'STAR_WHITE');
        else b.fillCircle(209, lz, rad, l === 131 ? 'CANDLE_GOLD' : 'PINE_LIGHT', 'OUTLINE', 'PINE_BRIGHT');
      }
    }
  }

  // 9. 一楼挑空双悬垂锻铁烛火吊灯环 + 承重暗橡木跨梁（杜绝无支撑悬空漂浮！）
  for (const [cx, cz, beamDir] of [[66, 144, 'W'], [184, 164, 'E']]) {
    for (let l = 104; l <= 115; l++) {
      const b = mainBuffers[l];
      if (l === 104 || l === 105) {
        b.drawRing(cx, cz, 7.6, 5.8, l === 105 ? 'BRASS_MID' : 'DARK_IRON', 'OUTLINE');
      } else if (l >= 106 && l <= 109) {
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const kx = cx + Math.cos(a) * 6.7;
          const kz = cz + Math.sin(a) * 6.7;
          b.fillCircle(kx, kz, l === 109 ? 0.9 : 0.8, l === 109 ? 'STAR_WHITE' : (l === 108 ? 'CANDLE_GOLD' : 'CREAM_CLOTH'));
        }
      }
      if (l >= 106 && l <= 113) b.fillCircle(cx, cz, 0.7, 'BRASS_DARK');
      // 悬臂雕花木承重横梁（稳稳锚定在二楼阳台梁与侧墙之间）
      if (l >= 113 && l <= 115) {
        if (beamDir === 'W') b.fillRoundedRect(cx - 2, 96, 4, cz - 92, 1.2, l === 115 ? 'WOOD_MID' : 'WOOD_DARK', 'OUTLINE');
        else b.fillRoundedRect(cx - 2, 96, 4, cz - 92, 1.2, l === 115 ? 'WOOD_MID' : 'WOOD_DARK', 'OUTLINE');
      }
    }
  }
}
