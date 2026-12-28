import { ROOM_MIN, ROOM_MAX, TREE_CENTER } from '../config/layout.js';

/**
 * 阶段 2 模块 5：可掀开冰雪木构屋梁与垂吊星灯穹顶（Layers 146–159）
 * 默认处于掀开隐藏态，点击「屋顶穹顶」或「爆炸拆解」时优雅呈现
 */
export function buildRoofTruss(mainBuffers) {
  for (let l = 146; l <= 159; l++) {
    const b = mainBuffers[l];
    const step = l - 146; // 0..13
    const inset = step * 3;
    const x0 = ROOM_MIN + inset;
    const z0 = ROOM_MIN + inset;
    const w = ROOM_MAX - ROOM_MIN - inset * 2;
    const h = ROOM_MAX - ROOM_MIN - inset * 2;

    if (w < 24 || h < 24) break;

    // 1. 外圈坡屋檐木构框架 + 厚实像素积雪
    const rimCol = step <= 2 ? 'WOOD_WARM' : (step % 2 === 0 ? 'SNOW_WHITE' : 'ICE_CYAN');
    const rimThickness = 5;
    b.fillRect(x0, z0, w, rimThickness, rimCol, 'OUTLINE');
    b.fillRect(x0, z0 + h - rimThickness, w, rimThickness, rimCol, 'OUTLINE');
    b.fillRect(x0, z0, rimThickness, h, rimCol, 'OUTLINE');
    b.fillRect(x0 + w - rimThickness, z0, rimThickness, h, rimCol, 'OUTLINE');

    // 2. 屋檐冰凌与彩灯点缀 (Layers 146..148)
    if (l <= 148) {
      for (let px = ROOM_MIN + 4; px < ROOM_MAX - 4; px += 8) {
        b.setPixel(px, ROOM_MAX + 1, l === 146 ? 'ICE_CYAN' : 'CANDLE_GOLD');
        b.setPixel(px, ROOM_MIN - 1, l === 146 ? 'ICE_CYAN' : 'CANDLE_GOLD');
      }
      for (let pz = ROOM_MIN + 4; pz < ROOM_MAX - 4; pz += 8) {
        b.setPixel(ROOM_MIN - 1, pz, l === 146 ? 'ICE_CYAN' : 'CANDLE_GOLD');
        b.setPixel(ROOM_MAX + 1, pz, l === 146 ? 'ICE_CYAN' : 'CANDLE_GOLD');
      }
    }

    // 3. 挑空木构人字桁架横梁 (Layers 147..152)
    if (l >= 147 && l <= 152) {
      const beamCol = l === 152 ? 'WOOD_LIGHT' : 'WOOD_DARK';
      for (const bx of [68, 128, 188]) {
        if (bx > x0 + 4 && bx < x0 + w - 4) {
          b.fillRect(bx - 2, z0 + 4, 4, h - 8, beamCol, 'OUTLINE');
        }
      }
      for (const bz of [78, 154]) {
        if (bz > z0 + 4 && bz < z0 + h - 4) {
          b.fillRect(x0 + 4, bz - 2, w - 8, 4, beamCol, 'OUTLINE');
        }
      }
    }

    // 4. 顶部中央透明星空天窗框 + 垂吊圣诞金星吊灯串 (Layers 153..159)
    if (l >= 153 && l <= 158) {
      b.drawRing(TREE_CENTER.x, 128, 26, 22, l === 158 ? 'GOLD_TRIM' : 'WOOD_WARM', 'OUTLINE');
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const sx = Math.round(TREE_CENTER.x + Math.cos(a) * 24);
        const sz = Math.round(128 + Math.sin(a) * 24);
        b.fillRect(sx - 1, sz - 1, 3, 3, l % 2 === 0 ? 'STAR_WHITE' : 'CANDLE_GOLD');
      }
    }
  }
}
