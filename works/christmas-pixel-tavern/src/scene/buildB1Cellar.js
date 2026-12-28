import { PixelLayerBuffer } from '../engine/pixelCanvas.js';
import { GRID_SCALE, GRID_SIZE, ROOM_MIN, ROOM_MAX, TREE_CENTER } from '../config/layout.js';

/**
 * 绘制一枚带齿与辐条的像素黄铜齿轮
 */
function buildGearBuffers(radius, teethCount, thickness = 8, rimColor = 'BRASS_MID', hiColor = 'CANDLE_GOLD') {
  const size = Math.ceil((radius + 6) * 2);
  const c = Math.floor(size / 2);
  const bufs = [];

  for (let ly = 0; ly < thickness; ly++) {
    const b = new PixelLayerBuffer(size, size);
    const isTop = ly === thickness - 1;
    const isBot = ly === 0;
    const bodyCol = isTop ? hiColor : (isBot ? 'BRASS_DARK' : rimColor);

    // 齿轮外齿
    for (let t = 0; t < teethCount; t++) {
      const ang = (t / teethCount) * Math.PI * 2;
      const tx = Math.round(c + Math.cos(ang) * (radius + 1.5));
      const tz = Math.round(c + Math.sin(ang) * (radius + 1.5));
      b.fillRect(tx - 1, tz - 1, 3, 3, bodyCol, 'OUTLINE');
    }

    // 外圈环
    b.drawRing(c, c, radius, Math.max(3, radius - 4), bodyCol, 'OUTLINE');

    // 4 根十字辐条
    for (let s = 0; s < 4; s++) {
      const a = (s * Math.PI) / 2;
      const x1 = Math.round(c + Math.cos(a) * (radius - 3));
      const z1 = Math.round(c + Math.sin(a) * (radius - 3));
      b.drawLine(c, c, x1, z1, bodyCol);
      b.drawLine(c + 1, c, x1 + 1, z1, bodyCol);
      b.drawLine(c, c + 1, x1, z1 + 1, bodyCol);
    }

    // 中心轮毂
    b.fillCircle(c, c, Math.max(3, Math.floor(radius * 0.28)), isTop ? 'STAR_WHITE' : 'BRASS_DARK', 'OUTLINE');
    b.fillCircle(c, c, 2, 'DARK_IRON');

    bufs.push(b);
  }
  return { bufs, size };
}

/**
 * 阶段 2 模块 1：B1 隐秘地下机关酒窖（Layers 0–27）
 * - 石砖地基与排水沟、发光橡木酒窖、魔法冰泉冷却池
 * - 中央三组咬合旋转黄铜像素齿轮 + 贯通一楼的黄铜驱动轴
 */
export function buildB1Cellar(mainBuffers, wallMaps, spriteStack) {
  const getWallBuf = (dir, layer) => {
    if (!wallMaps[dir].has(layer)) {
      wallMaps[dir].set(layer, new PixelLayerBuffer(GRID_SIZE, GRID_SIZE, GRID_SCALE));
    }
    return wallMaps[dir].get(layer);
  };

  // 1. 地下基座与石板地面 (Layers 0–4，外沿包裹典雅深红木剖面裙板，告别冷灰生硬底边)
  for (let l = 0; l <= 4; l++) {
    const buf = mainBuffers[l];
    if (l <= 2) {
      buf.fillRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, ROOM_MAX - ROOM_MIN, 'WALL_OUTER', 'OUTLINE');
      buf.fillRect(ROOM_MIN + 3, ROOM_MIN + 3, ROOM_MAX - ROOM_MIN - 6, ROOM_MAX - ROOM_MIN - 6, 'STONE_DARK');
    } else if (l === 3) {
      buf.fillRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, ROOM_MAX - ROOM_MIN, 'WOOD_DARK', 'OUTLINE');
      buf.fillDitherRect(ROOM_MIN + 3, ROOM_MIN + 3, ROOM_MAX - ROOM_MIN - 6, ROOM_MAX - ROOM_MIN - 6, 'STONE_DARK', 'STONE_MID', 'brick');
    } else {
      buf.fillRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, ROOM_MAX - ROOM_MIN, 'WOOD_DARK', 'OUTLINE');
      // Layer 4 精绘石板地砖 + 暖光池 + 冰泉冷光池
      buf.fillDitherRect(ROOM_MIN + 3, ROOM_MIN + 3, ROOM_MAX - ROOM_MIN - 6, ROOM_MAX - ROOM_MIN - 6, 'STONE_MID', 'STONE_DARK', 'brick');
      // 排水石沟
      buf.fillRect(110, 36, 4, 184, 'SHADOW_DEEP');
      buf.fillRect(150, 36, 4, 184, 'SHADOW_DEEP');
      // 齿轮机坑凹槽镶边
      buf.fillCircle(TREE_CENTER.x, TREE_CENTER.z, 32, 'SHADOW_DEEP', 'BRASS_DARK');
      buf.drawRing(TREE_CENTER.x, TREE_CENTER.z, 34, 31, 'BRASS_MID', 'OUTLINE');
      // 暖光地砖映射（酒窖提灯 + 齿轮炉光）
      buf.paintWarmLightPool(70, 90, 36, ['WOOD_LIGHT', 'WOOD_WARM', 'STONE_WARM'], ['STONE_MID', 'STONE_DARK']);
      buf.paintWarmLightPool(70, 168, 34, ['WOOD_LIGHT', 'WOOD_WARM', 'STONE_WARM'], ['STONE_MID', 'STONE_DARK']);
      buf.paintWarmLightPool(TREE_CENTER.x, TREE_CENTER.z, 44, ['WOOD_WARM', 'STONE_WARM'], ['STONE_MID']);
      // 东侧冰泉冷蓝倒影池
      buf.paintWarmLightPool(190, 110, 44, ['ICE_CYAN', 'SNOW_BLUE', 'NIGHT_BLUE'], ['STONE_MID', 'STONE_DARK']);
    }
  }

  // 2. 四周地下石砖穹墙（外裙板采用典雅深木色 + 内部暖石砖，视觉高贵统一）
  for (let l = 5; l <= 27; l++) {
    const isBand = l === 14 || l === 26;
    const wallCol = isBand ? 'WOOD_WARM' : (l % 4 === 0 ? 'WALL_OUTER' : 'WOOD_DARK');
    const isTorch = l >= 15 && l <= 19;

    const wN = getWallBuf('N', l);
    wN.fillRect(ROOM_MIN, ROOM_MIN, ROOM_MAX - ROOM_MIN, 5, wallCol, 'OUTLINE');
    for (let px = 48; px <= 208; px += 32) {
      wN.fillRect(px - 3, ROOM_MIN + 2, 6, 4, 'STONE_LIGHT', 'OUTLINE');
      if (isTorch) wN.fillRect(px - 1, ROOM_MIN + 5, 3, 2, l === 17 ? 'STAR_WHITE' : 'CANDLE_GOLD');
    }

    const wS = getWallBuf('S', l);
    wS.fillRect(ROOM_MIN, ROOM_MAX - 5, ROOM_MAX - ROOM_MIN, 5, wallCol, 'OUTLINE');

    const wW = getWallBuf('W', l);
    wW.fillRect(ROOM_MIN, ROOM_MIN, 5, ROOM_MAX - ROOM_MIN, wallCol, 'OUTLINE');
    for (let pz = 52; pz <= 200; pz += 36) {
      wW.fillRect(ROOM_MIN + 2, pz - 3, 4, 6, 'STONE_LIGHT', 'OUTLINE');
      if (isTorch) wW.fillRect(ROOM_MIN + 5, pz - 1, 2, 3, l === 17 ? 'STAR_WHITE' : 'CANDLE_GOLD');
    }

    const wE = getWallBuf('E', l);
    wE.fillRect(ROOM_MAX - 5, ROOM_MIN, 5, ROOM_MAX - ROOM_MIN, wallCol, 'OUTLINE');
    for (let pz = 52; pz <= 200; pz += 36) {
      wE.fillRect(ROOM_MAX - 6, pz - 3, 4, 6, 'STONE_LIGHT', 'OUTLINE');
      if (isTorch) wE.fillRect(ROOM_MAX - 7, pz - 1, 2, 3, pz < 168 ? 'ICE_CYAN' : 'CANDLE_GOLD');
    }
  }

  // 3. 西侧陈年橡木酒窖：3 排双层酒桶架 + 12 个横置圆肚酒桶 + 品酒台 (Layers 5–24)
  const barrelRows = [
    { x: 38, zStart: 48, count: 4 },
    { x: 64, zStart: 48, count: 4 },
    { x: 38, zStart: 146, count: 3 },
  ];
  for (const row of barrelRows) {
    for (let i = 0; i < row.count; i++) {
      const bx = row.x;
      const bz = row.zStart + i * 20;
      // 下层酒桶 (Layers 6..14) + 上层酒桶 (Layers 16..23)
      for (const tierBase of [6, 16]) {
        for (let dy = 0; dy <= 7; dy++) {
          const l = tierBase + dy;
          const b = mainBuffers[l];
          // 圆形横截面随高度收窄，做出逼真圆肚橡木桶
          const halfW = dy === 0 || dy === 7 ? 3 : (dy === 1 || dy === 6 ? 5 : 6);
          const col = dy >= 6 ? 'WOOD_LIGHT' : (dy <= 1 ? 'WOOD_DARK' : 'WOOD_WARM');
          b.fillRect(bx, bz + (6 - halfW), 16, halfW * 2, col, 'OUTLINE');
          // 两条铁箍
          b.fillRect(bx + 3, bz + (6 - halfW), 2, halfW * 2, 'DARK_IRON');
          b.fillRect(bx + 11, bz + (6 - halfW), 2, halfW * 2, 'DARK_IRON');
          // 桶口黄铜龙头
          if (dy === 3 || dy === 4) {
            b.fillRect(bx + 16, bz + 5, 2, 2, 'CANDLE_GOLD');
          }
        }
        // 木支撑架
        mainBuffers[tierBase - 1].fillRect(bx + 1, bz + 1, 14, 10, 'WOOD_DARK', 'OUTLINE');
      }
    }
  }

  // 西南品酒工作台与堆叠酒箱 (x=66..96, z=156..196)
  for (let l = 5; l <= 15; l++) {
    const b = mainBuffers[l];
    if (l <= 12) {
      // 桌腿
      b.fillRect(68, 160, 3, 3, 'WOOD_DARK');
      b.fillRect(92, 160, 3, 3, 'WOOD_DARK');
      b.fillRect(68, 184, 3, 3, 'WOOD_DARK');
      b.fillRect(92, 184, 3, 3, 'WOOD_DARK');
    } else if (l <= 14) {
      b.fillRect(66, 158, 30, 30, l === 14 ? 'WOOD_LIGHT' : 'WOOD_WARM', 'OUTLINE');
    } else {
      // 桌面酒瓶与亮提灯
      b.fillRect(72, 164, 4, 4, 'RED_BRIGHT', 'OUTLINE');
      b.fillRect(79, 168, 4, 4, 'PINE_LIGHT', 'OUTLINE');
      b.fillRect(85, 174, 5, 5, 'CANDLE_GOLD', 'OUTLINE');
      b.setPixel(87, 176, 'STAR_WHITE');
    }
  }

  // 4. 东侧魔法冰泉冷却池 (x=164..216, z=48..166, Layers 2–18)
  for (let l = 3; l <= 10; l++) {
    const b = mainBuffers[l];
    // 石砌冰泉池壁
    b.fillRect(164, 48, 52, 118, 'STONE_MID', 'OUTLINE');
    if (l <= 7) {
      b.fillRect(169, 53, 42, 108, l < 6 ? 'NIGHT_BLUE' : 'SNOW_BLUE');
    } else if (l === 8) {
      // 发光冰泉水面 + 同心波纹
      b.fillDitherRect(169, 53, 42, 108, 'SNOW_BLUE', 'ICE_CYAN', 'checker');
      b.drawRing(190, 92, 14, 12, 'SNOW_WHITE');
      b.drawRing(190, 92, 7, 5, 'ICE_CYAN');
      b.drawRing(188, 134, 11, 9, 'SNOW_WHITE');
    } else {
      // 池沿镂空，仅保留石框 + 四角蓝光冰晶柱
      b.clearRect(169, 53, 42, 108);
      if (l === 10) {
        b.strokeRect(164, 48, 52, 118, 'ICE_CYAN');
      }
    }
  }
  // 池边冰砖与冷藏蓝瓶架 (Layers 5..18)
  for (let l = 5; l <= 18; l++) {
    const b = mainBuffers[l];
    if (l <= 13) {
      b.fillRect(172, 174, 14, 12, l >= 12 ? 'SNOW_WHITE' : 'ICE_CYAN', 'OUTLINE');
      b.fillRect(190, 176, 12, 12, l >= 12 ? 'SNOW_WHITE' : 'SNOW_BLUE', 'OUTLINE');
    }
    // 东墙冷库酒架
    if (l <= 17) {
      b.fillRect(204, 174, 16, 32, l % 5 === 0 ? 'WOOD_LIGHT' : 'WOOD_DARK', 'OUTLINE');
      if (l % 5 === 2) {
        for (let bz = 178; bz <= 200; bz += 5) {
          b.fillRect(207, bz, 4, 3, 'ICE_CYAN');
          b.fillRect(213, bz, 4, 3, 'GLASS_BLUE');
        }
      }
    }
  }

  // 5. 中央贯通一楼的黄铜主传动轴 (Layers 5–27) + 4 根地下黄铜承重柱
  for (let l = 5; l <= 27; l++) {
    const b = mainBuffers[l];
    // 主传动轴直达圣诞树底座
    b.fillCircle(TREE_CENTER.x, TREE_CENTER.z, 4, l % 4 === 0 ? 'CANDLE_GOLD' : 'BRASS_MID', 'OUTLINE');
    // 4 根黄铜包边石柱支撑一楼大厅
    const pillars = [
      [112, 112],
      [146, 112],
      [112, 196],
      [146, 196],
    ];
    for (const [px, pz] of pillars) {
      const col = l <= 7 || l >= 25 ? 'BRASS_MID' : 'STONE_LIGHT';
      b.fillRect(px - 3, pz - 3, 6, 6, col, 'OUTLINE');
    }
  }

  // 6. 创建 3 组独立子轴旋转黄铜像素齿轮（直接挂到 B1 段，爆炸视图随 B1 同步移动）
  const mainGearData = buildGearBuffers(21, 16, 7, 'BRASS_MID', 'CANDLE_GOLD');
  const leftGearData = buildGearBuffers(12, 10, 6, 'GOLD_TRIM', 'STAR_WHITE');
  const rightGearData = buildGearBuffers(12, 10, 6, 'GOLD_TRIM', 'STAR_WHITE');

  const gearMain = spriteStack.createSubAxisStack({
    id: 'b1_gear_main',
    buffers: mainGearData.bufs,
    gridX: TREE_CENTER.x,
    gridZ: TREE_CENTER.z,
    baseLayer: 8,
    segmentId: 'B1',
    sliceWidth: mainGearData.size,
    sliceHeight: mainGearData.size,
  });

  const gearLeft = spriteStack.createSubAxisStack({
    id: 'b1_gear_left',
    buffers: leftGearData.bufs,
    gridX: TREE_CENTER.x - 35,
    gridZ: TREE_CENTER.z,
    baseLayer: 10,
    segmentId: 'B1',
    sliceWidth: leftGearData.size,
    sliceHeight: leftGearData.size,
  });

  const gearRight = spriteStack.createSubAxisStack({
    id: 'b1_gear_right',
    buffers: rightGearData.bufs,
    gridX: TREE_CENTER.x + 35,
    gridZ: TREE_CENTER.z,
    baseLayer: 10,
    segmentId: 'B1',
    sliceWidth: rightGearData.size,
    sliceHeight: rightGearData.size,
  });

  return { gearMain, gearLeft, gearRight };
}
