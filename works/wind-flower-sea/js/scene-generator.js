/**
 * 风吹花海设计（宏大风谷精细版） - 640x440 离屏程序化像素画与双遮罩生成器
 * 升级亮点：
 * 1. 画布提升至 640x440，构图延伸至雪峰远山、远方风车群、彩林村落与无边花海；
 * 2. 生态彩林支持 5 大树种（苍翠松树、火红枫树、粉白樱花、金黄银杏、挂果苹果树），
 *    全部烘焙进树层纹理 + 像素对齐的外扩树冠摆动遮罩；
 * 3. 花海彻底重绘：左右 22 条带耕土垄沟的超密彩色花带（2500+ 朵独立精细花簇），
 *    依然严格烘焙为唯一一张单图纹理 + 贴边/外扩双灰度遮罩；
 * 4. 精细红顶木屋（瓦片、木板墙、窗台花槽、木桶）、巨型风车磨坊塔、河岸石桥与水车槽；
 * 5. 保留单朵红郁金香高清放大对比资产（贴边遮罩 vs 多留空间）。
 */
(function (global) {
  'use strict';

  const WIDTH = 640;
  const HEIGHT = 440;

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function createPixelCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = false;
    return { canvas: c, ctx };
  }

  function px(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function grayStr(v) {
    const c = Math.max(0, Math.min(255, Math.round(v)));
    return `rgb(${c},${c},${c})`;
  }

  /**
   * 形态学水平 + 微垂直外扩膨胀算法（“多留空间”遮罩）
   * 保护底部低权重根区不被动摇，对中高权重花头/树冠向右（顺风侧）与两侧充分留白。
   */
  function dilateMaskCanvas(tightCanvas, radiusLeft, radiusRight, radiusUp) {
    const w = tightCanvas.width;
    const h = tightCanvas.height;
    const srcCtx = tightCanvas.getContext('2d', { willReadFrequently: true });
    const src = srcCtx.getImageData(0, 0, w, h).data;

    const { canvas: outCanvas, ctx: outCtx } = createPixelCanvas(w, h);
    const outImg = outCtx.createImageData(w, h);
    const dst = outImg.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        let maxVal = src[idx];

        const isRootZone = src[idx] > 0 && src[idx] < 48;
        if (!isRootZone) {
          for (let dy = -1; dy <= radiusUp; dy++) {
            const sy = y + dy;
            if (sy < 0 || sy >= h) continue;
            for (let dx = -radiusRight; dx <= radiusLeft; dx++) {
              const sx = x + dx;
              if (sx < 0 || sx >= w) continue;
              const sVal = src[(sy * w + sx) * 4];
              if (sVal < 58) continue;
              if (dy < 0 && sVal < 175) continue;

              const distX = Math.abs(dx);
              const maxR = dx < 0 ? radiusRight : radiusLeft;
              const falloffX = maxR > 0
                ? Math.max(0, 1.0 - Math.max(0, distX - maxR * 0.58) / (maxR * 0.62))
                : 1.0;
              const falloffY = dy === 0 ? 1.0 : 0.9;
              const candidate = sVal * falloffX * falloffY;
              if (candidate > maxVal) maxVal = candidate;
            }
          }
        }

        const v = Math.max(0, Math.min(255, Math.round(maxVal)));
        dst[idx] = v;
        dst[idx + 1] = v;
        dst[idx + 2] = v;
        dst[idx + 3] = 255;
      }
    }

    outCtx.putImageData(outImg, 0, 0);
    return outCanvas;
  }

  /**
   * 计算中央鹅卵石花路在任意 y 处的中心 X 与半宽
   */
  function getPathBounds(y) {
    const p = Math.max(0, (y - 166) / (HEIGHT - 166));
    const cx = Math.round(318 + Math.sin(p * 2.1) * 4);
    const halfW = Math.round(16 + p * 7);
    return { cx, halfW };
  }

  /**
   * 1. 绘制宏大背景层（晴空雪峰、远景梯田、精细木屋、巨型风车塔、水车河道、木桥、鹅卵石路与耕土花垄）
   */
  function buildBackground() {
    const { canvas, ctx } = createPixelCanvas(WIDTH, HEIGHT);
    const rand = mulberry32(20261228);

    // ===== A. 澄澈高空与远处云霞层 (y = 0..76) =====
    const skyBands = [
      [0, 11, '#4c98de'],
      [11, 11, '#61aaea'],
      [22, 11, '#79bdf2'],
      [33, 12, '#96cff8'],
      [45, 13, '#b8e2fc'],
      [58, 18, '#dcf2ff'],
    ];
    skyBands.forEach(([y, h, c]) => px(ctx, 0, y, WIDTH, h, c));

    // 高空淡淡日晕（左上方斜照光源，解释花海波峰阳光高亮来源！）
    for (let r = 34; r >= 6; r -= 7) {
      ctx.fillStyle = r <= 12 ? 'rgba(255, 252, 224, 0.55)' : 'rgba(255, 248, 210, 0.14)';
      ctx.fillRect(46 - r, 14 - Math.floor(r * 0.5), r * 2, r);
    }

    // ===== B. 宏大雪山群峰与远方山谷层叠山脊 (y = 24..88) =====
    for (let x = 0; x < WIDTH; x++) {
      // 最远层：阿尔卑斯感雪顶群峰
      const peak1 = Math.max(0, 34 - Math.abs(x - 115) * 0.38);
      const peak2 = Math.max(0, 40 - Math.abs(x - 245) * 0.34);
      const peak3 = Math.max(0, 36 - Math.abs(x - 418) * 0.36);
      const peak4 = Math.max(0, 42 - Math.abs(x - 548) * 0.33);
      const ridge = 66 - Math.max(peak1, peak2, peak3, peak4) - Math.sin(x * 0.045) * 2.5;
      const ry = Math.round(ridge);
      if (ry < 74) {
        px(ctx, x, ry, 1, 74 - ry, '#7ea2c9');
        // 向阳左侧冰蓝亮面与山顶积雪
        const isSunlitSlope = (x < 115 && peak1 > 4) || (x > 165 && x < 245 && peak2 > 4)
          || (x > 340 && x < 418 && peak3 > 4) || (x > 465 && x < 548 && peak4 > 4);
        if (isSunlitSlope) px(ctx, x, ry, 1, 74 - ry, '#97b8db');
        const snowLine = 42 + Math.round(Math.sin(x * 0.16) * 2);
        if (ry < snowLine) {
          px(ctx, x, ry, 1, snowLine - ry, isSunlitSlope ? '#f7fbff' : '#d8e9fa');
        }
      }

      // 中远层：青翠连绵山丘 + 远坡自然梯田花坡色块（自然起伏，无生硬彩虹感）
      const midHillY = Math.round(62 + Math.sin(x * 0.014 + 0.5) * 8 + Math.cos(x * 0.032) * 3);
      px(ctx, x, midHillY, 1, 96 - midHillY, '#71b06a');
      if (x > 245 && x < 420) {
        const terrace1 = midHillY + 6 + Math.round(Math.sin(x * 0.035) * 2);
        px(ctx, x, terrace1, 1, 3, x % 3 === 0 ? '#a882db' : '#946cc9'); // 远方薰衣草花坡
      }
      if (x > 435 && x < 610) {
        const terrace2 = midHillY + 7 + Math.round(Math.cos(x * 0.03) * 2);
        px(ctx, x, terrace2, 1, 3, x % 3 === 0 ? '#f5cf53' : '#e6b83e'); // 远方油菜/向日葵金坡
      }

      // 近坡：明亮田园草坪山坡
      const nearHillY = Math.round(78 + Math.sin(x * 0.011 - 0.8) * 5 + Math.cos(x * 0.028) * 2);
      px(ctx, x, nearHillY, 1, 156 - nearHillY, '#66ac52');
    }

    // 远方山脊上的小风车塔身（3 座）+ 东侧山丘白色风向钟楼
    const distantWindmills = [
      { x: 292, y: 63, r: 7 },
      { x: 468, y: 58, r: 8 },
      { x: 585, y: 62, r: 7 },
    ];
    distantWindmills.forEach((m) => {
      px(ctx, m.x - 1, m.y, 3, 12, '#eef4f8');
      px(ctx, m.x + 1, m.y, 1, 12, '#c5d4e2');
      px(ctx, m.x - 2, m.y - 1, 5, 2, '#c94c40');
    });
    // 远坡石砌白色风向钟楼 (x = 374, y = 55)
    px(ctx, 370, 58, 9, 17, '#ece6d8');
    px(ctx, 376, 58, 3, 17, '#cfc6b4');
    px(ctx, 369, 55, 11, 3, '#c7453a');
    px(ctx, 371, 52, 7, 3, '#de5849');
    px(ctx, 374, 49, 1, 3, '#f7d86b'); // 塔尖风向标
    px(ctx, 373, 62, 3, 4, '#ffe594'); // 钟楼暖窗

    // ===== C. 村落草地精细点彩肌理 (y = 82..152) =====
    for (let i = 0; i < 1600; i++) {
      const gx = Math.floor(rand() * WIDTH);
      const gy = 82 + Math.floor(rand() * 70);
      const c = rand() < 0.45 ? '#78be62' : rand() < 0.85 ? '#589b46' : '#96d474';
      px(ctx, gx, gy, rand() < 0.35 ? 2 : 1, 1, c);
    }
    // 几簇草坪小花点缀
    for (let i = 0; i < 42; i++) {
      const fx = Math.floor(rand() * WIDTH);
      const fy = 90 + Math.floor(rand() * 58);
      px(ctx, fx, fy, 1, 1, rand() < 0.5 ? '#fff6a8' : '#ffd1e3');
    }

    // ===== D. 左侧精细田园红顶木屋 (x = 92..196, y = 78..146) =====
    // 地面投影
    px(ctx, 88, 143, 114, 5, 'rgba(38, 74, 30, 0.42)');
    // 砖砌烟囱（炊烟锚点 x = 166, y = 73）
    px(ctx, 161, 74, 11, 22, '#944a38');
    px(ctx, 160, 73, 13, 3, '#6e3225');
    px(ctx, 162, 76, 3, 18, '#b35f4a');
    for (let by = 78; by < 94; by += 4) {
      px(ctx, 161, by, 11, 1, '#733528');
    }
    // 木屋横条木板外墙
    px(ctx, 96, 112, 96, 34, '#f4ebd4');
    px(ctx, 178, 112, 14, 34, '#dfd0b2');
    for (let wy = 115; wy < 146; wy += 4) {
      px(ctx, 96, wy, 96, 1, '#e4d6b8');
      px(ctx, 178, wy, 14, 1, '#cfc0a0');
    }
    // 屋基石墩与木框架
    px(ctx, 94, 143, 100, 3, '#8a8275');
    px(ctx, 96, 112, 96, 2, '#6f4327');
    px(ctx, 96, 112, 3, 32, '#7d4d2e');
    px(ctx, 189, 112, 3, 32, '#693f24');
    // 木门
    px(ctx, 138, 124, 14, 20, '#784829');
    px(ctx, 140, 126, 10, 18, '#9e623a');
    px(ctx, 144, 126, 1, 18, '#784829');
    px(ctx, 147, 134, 2, 2, '#f5d469');
    // 左右双窗 + 窗台彩色花槽（致敬示例图细节）
    [106, 160].forEach((wx) => {
      px(ctx, wx, 121, 18, 15, '#6e4024');
      px(ctx, wx + 2, 123, 14, 10, '#7ab9e6');
      px(ctx, wx + 3, 124, 5, 4, '#bce4ff');
      px(ctx, wx + 8, 123, 2, 10, '#6e4024');
      px(ctx, wx + 2, 128, 14, 1, '#6e4024');
      // 窗台花槽与迷你小花
      px(ctx, wx - 1, 134, 20, 3, '#8c5330');
      px(ctx, wx + 1, 132, 3, 2, '#4ea13c');
      px(ctx, wx + 4, 131, 2, 2, '#f04c42');
      px(ctx, wx + 8, 132, 3, 2, '#4ea13c');
      px(ctx, wx + 11, 131, 2, 2, '#ffd447');
      px(ctx, wx + 14, 131, 2, 2, '#f07ca8');
    });
    // 精细逐片瓦片坡屋顶
    for (let row = 0; row < 30; row++) {
      const rx = 90 + Math.floor(row * 0.25);
      const rw = 108 - Math.floor(row * 0.5);
      const ry = 112 - row;
      const isTileRow = row % 4 === 0;
      px(ctx, rx, ry, rw, 1, isTileRow ? '#ad3126' : row % 4 === 1 ? '#d9483b' : '#eb624e');
      if (row % 4 === 2) {
        for (let tx = rx + ((row / 4) % 2 === 0 ? 3 : 6); tx < rx + rw - 2; tx += 7) {
          px(ctx, tx, ry, 1, 3, '#b5352a');
        }
      }
    }
    px(ctx, 88, 112, 112, 3, '#8a251d');
    // 屋旁木桶、木箱与小彩风车杆
    px(ctx, 76, 135, 11, 11, '#8c5835');
    px(ctx, 77, 136, 9, 9, '#a66d46');
    px(ctx, 76, 138, 11, 1, '#4c3222');
    px(ctx, 76, 143, 11, 1, '#4c3222');
    // 屋右小木箱 + 彩风车杆（风车叶锚点 x = 207, y = 122）
    px(ctx, 198, 137, 10, 9, '#b57b45');
    px(ctx, 199, 138, 8, 7, '#cfa069');
    px(ctx, 206, 122, 2, 24, '#6e4226');

    // ===== E. 巨型荷兰田园风车磨坊（坐落左侧高坡 x = 24..64, y = 66..140）=====
    px(ctx, 22, 138, 44, 5, 'rgba(38, 74, 30, 0.42)');
    for (let y = 78; y < 141; y++) {
      const t = (y - 78) / 63;
      const halfW = Math.round(9 + t * 9);
      px(ctx, 44 - halfW, y, halfW * 2, 1, y % 5 === 0 ? '#cbbba0' : '#efe3cc');
      px(ctx, 44 + halfW - 4, y, 4, 1, '#c7b598');
      if (y % 10 === 0) {
        px(ctx, 44 - halfW, y, halfW * 2, 1, '#8d5a36');
      }
    }
    // 塔顶圆帽
    for (let r = 0; r < 11; r++) {
      const w = 22 - r * 1.8;
      px(ctx, 44 - w / 2, 78 - r, w, 1, r % 2 === 0 ? '#c73f34' : '#e05748');
    }
    // 磨坊小门与圆窗
    px(ctx, 39, 126, 10, 15, '#734528');
    px(ctx, 41, 128, 6, 13, '#965d38');
    px(ctx, 41, 104, 6, 6, '#5c3820');
    px(ctx, 42, 105, 4, 4, '#ffe696');
    // 晾衣绳木桩（在木屋右侧和河岸之间：x = 222 与 x = 282）
    px(ctx, 222, 126, 3, 20, '#6e4226');
    px(ctx, 282, 126, 3, 20, '#6e4226');

    // ===== F. 贯穿全宽的清澈小河与水车槽 (y = 148..168) =====
    const riverMask = createPixelCanvas(WIDTH, HEIGHT);
    for (let x = 0; x < WIDTH; x++) {
      const cy = Math.round(157 + Math.sin(x * 0.015) * 2.2);
      const halfH = 8;
      px(ctx, x, cy - halfH - 2, 1, 2, '#477c37');
      px(ctx, x, cy - halfH, 1, 2, '#a39268');
      px(ctx, x, cy - halfH + 2, 1, halfH * 2 - 3, '#4499d8');
      px(ctx, x, cy - halfH + 2, 1, 3, '#337db8');
      px(ctx, x, cy + 2, 1, 3, '#67b9ee');
      px(ctx, x, cy + halfH - 1, 1, 2, '#96835c');
      px(ctx, x, cy + halfH + 1, 1, 2, '#437534');
      px(riverMask.ctx, x, cy - halfH + 2, 1, halfH * 2 - 3, '#ffffff');
    }
    // 沿花田北侧的精致木栅栏
    for (let fx = 4; fx < WIDTH - 4; fx += 12) {
      if (fx > 294 && fx < 342) continue;
      px(ctx, fx, 165, 2, 8, '#8a5733');
      px(ctx, fx + 1, 165, 1, 8, '#663c20');
    }
    px(ctx, 2, 167, 294, 2, '#a87046');
    px(ctx, 342, 167, WIDTH - 344, 2, '#a87046');

    // 河岸东侧水车底座（水车轴心 x = 562, y = 153）
    px(ctx, 550, 134, 24, 18, '#8c5632');
    px(ctx, 548, 130, 28, 5, '#b84237');
    px(ctx, 553, 140, 6, 7, '#ffe494');

    // ===== G. 中央拱形木桥 (x = 296..340, y = 146..172) =====
    px(ctx, 297, 147, 42, 24, '#875430');
    for (let by = 148; by < 170; by += 3) {
      px(ctx, 298, by, 40, 2, '#ba7c4a');
      px(ctx, 298, by + 2, 40, 1, '#6b3f20');
    }
    px(ctx, 295, 144, 4, 28, '#663a1e');
    px(ctx, 337, 144, 4, 28, '#663a1e');
    px(ctx, 296, 145, 2, 26, '#9e6238');
    px(ctx, 338, 145, 2, 26, '#9e6238');
    // 桥头小灯笼柱
    [296, 338].forEach((lx) => {
      px(ctx, lx - 1, 141, 4, 4, '#ffe27a');
      px(ctx, lx, 142, 2, 2, '#fff9d6');
    });

    // 通向木屋门前的小石径
    for (let i = 0; i < 14; i++) {
      const sx = 194 + i * 7 + Math.round((rand() - 0.5) * 3);
      const sy = 143 + Math.round(Math.sin(i * 0.4) * 2);
      px(ctx, sx, sy, 6, 4, '#cfc5b0');
      px(ctx, sx + 1, sy, 4, 1, '#e6decb');
    }

    // ===== H. 花田耕土垄沟与绿叶底座 (y = 172..440，铺满左右全幅无空边) =====
    px(ctx, 0, 172, WIDTH, HEIGHT - 172, '#4c8c3a');
    for (let row = 0; row < 22; row++) {
      const rowY = 176 + row * 12;
      if (rowY >= HEIGHT) break;
      px(ctx, 0, rowY + 6, WIDTH, 4, '#6b4a33');
      px(ctx, 0, rowY + 8, WIDTH, 2, '#573b27');
      px(ctx, 0, rowY + 1, WIDTH, 5, '#4c8e39');
      for (let tx = 2; tx < WIDTH - 2; tx += 5) {
        if (rand() < 0.55) px(ctx, tx, rowY + 7, 2, 1, '#7d573d');
        if (rand() < 0.65) px(ctx, tx, rowY + 3, 2, 2, '#3d782d');
      }
    }

    // ===== I. 贯穿花海的精细鹅卵石花路 + 路旁田园路灯/指向木牌/木长椅 =====
    for (let y = 170; y < HEIGHT; y++) {
      const { cx, halfW } = getPathBounds(y);
      px(ctx, cx - halfW - 2, y, 2, 1, '#447a32');
      px(ctx, cx + halfW, y, 2, 1, '#447a32');
      px(ctx, cx - halfW, y, halfW * 2, 1, '#b8ae99');
    }
    for (let sy = 172; sy < HEIGHT - 3; sy += 6) {
      const { cx, halfW } = getPathBounds(sy);
      let x = cx - halfW + 2;
      while (x < cx + halfW - 5) {
        const sw = 5 + Math.floor(rand() * 5);
        const sh = 4 + Math.floor(rand() * 2);
        const clampedW = Math.min(sw, cx + halfW - 2 - x);
        if (clampedW >= 3) {
          const tone = rand();
          const baseCol = tone < 0.33 ? '#d8d0be' : tone < 0.66 ? '#c8bfab' : '#beb49e';
          px(ctx, x, sy + (rand() < 0.5 ? 0 : 1), clampedW, sh, baseCol);
          px(ctx, x + 1, sy + (rand() < 0.5 ? 0 : 1), Math.max(1, clampedW - 2), 1, '#ece5d6');
          px(ctx, x, sy + sh, clampedW, 1, '#948b78');
        }
        x += sw + 2;
      }
    }

    // 路旁复古铁艺暖光路灯柱（4 盏，日落/夜晚发暖光！）
    const lampCoords = [];
    [214, 304, 392].forEach((ly, idx) => {
      const { cx, halfW } = getPathBounds(ly);
      const side = idx % 2 === 0 ? -1 : 1;
      const lx = side < 0 ? cx - halfW - 3 : cx + halfW + 2;
      px(ctx, lx, ly - 15, 2, 16, '#3b424d');
      px(ctx, lx - 1, ly, 4, 2, '#2a3038');
      px(ctx, lx - 2, ly - 17, 6, 2, '#2a3038');
      px(ctx, lx - 1, ly - 15, 4, 4, '#ffe585');
      px(ctx, lx, ly - 14, 2, 2, '#fffbe0');
      lampCoords.push({ x: lx + 1, y: ly - 13 });
    });
    // 桥头右下方木质指向路牌 + 路边小木长椅
    const signBounds = getPathBounds(184);
    const sx = signBounds.cx + signBounds.halfW + 3;
    px(ctx, sx, 174, 2, 12, '#6b4024');
    px(ctx, sx - 2, 175, 11, 4, '#c78c52');
    px(ctx, sx - 1, 176, 8, 1, '#5e371e');
    const benchBounds = getPathBounds(260);
    const bx = benchBounds.cx - benchBounds.halfW - 14;
    px(ctx, bx, 255, 12, 3, '#a86b3d');
    px(ctx, bx, 259, 12, 2, '#8c552e');
    px(ctx, bx + 1, 258, 2, 5, '#5c361c');
    px(ctx, bx + 9, 258, 2, 5, '#5c361c');

    return {
      bgCanvas: canvas,
      riverMaskCanvas: riverMask.canvas,
      anchors: {
        chimney: { x: 166, y: 73 },
        smallPinwheel: { x: 207, y: 122 },
        bigWindmill: { x: 44, y: 80 },
        waterwheel: { x: 562, y: 155 },
        clotheslineStart: { x: 223, y: 128 },
        clotheslineEnd: { x: 283, y: 128 },
        distantWindmills,
        lampCoords,
        warmLights: [
          { x: 115, y: 128, r: 22 }, // 木屋左窗
          { x: 169, y: 128, r: 22 }, // 木屋右窗
          { x: 44, y: 107, r: 16 },  // 磨坊窗
          { x: 297, y: 143, r: 18 }, // 桥头左灯笼
          { x: 339, y: 143, r: 18 }, // 桥头右灯笼
          { x: 556, y: 143, r: 16 }, // 水车屋窗
          { x: 374, y: 64, r: 14 },  // 远山钟楼窗
          ...lampCoords.map((p) => ({ x: p.x, y: p.y, r: 24 })),
        ],
        getPathBounds,
      },
    };
  }

  /**
   * 2. 多树种四季生态彩林（全部接入全局风场遮罩）：
   *    - 苍翠针叶松树 (pine)
   *    - 火红秋枫树 (maple)
   *    - 粉白樱花树 (sakura)
   *    - 金黄银杏树 (ginkgo)
   *    - 挂果田园苹果树 (apple)
   */
  function buildRichForest() {
    const color = createPixelCanvas(WIDTH, HEIGHT);
    const maskTight = createPixelCanvas(WIDTH, HEIGHT);
    px(maskTight.ctx, 0, 0, WIDTH, HEIGHT, '#000000');
    const rand = mulberry32(445566);

    function drawPineTree(cx, baseY, scale) {
      const h = Math.round(52 * scale);
      const trunkH = Math.round(11 * scale);
      // 影子与树干
      px(color.ctx, cx - 12 * scale, baseY - 2, 24 * scale, 4, 'rgba(30, 62, 26, 0.42)');
      px(color.ctx, cx - 2 * scale, baseY - trunkH, 5 * scale, trunkH, '#5c3820');
      px(color.ctx, cx - 1 * scale, baseY - trunkH, 2 * scale, trunkH, '#784b2d');

      // 4 层锯齿状针叶松塔
      const layers = 4;
      for (let l = 0; l < layers; l++) {
        const layerBottom = baseY - trunkH - Math.round(l * 9.5 * scale) + 4;
        const layerH = Math.round((16 - l * 1.4) * scale);
        const maxHalfW = Math.round((16 - l * 3.1) * scale);
        for (let row = 0; row < layerH; row++) {
          const py = layerBottom - row;
          const t = row / layerH;
          const halfW = Math.max(1, Math.round(maxHalfW * (1.0 - t * 0.88)));
          const overallH = Math.max(0, Math.min(1, (baseY - py) / h));
          const mVal = Math.round(Math.pow(overallH, 1.35) * 255);
          for (let ox = -halfW; ox <= halfW; ox++) {
            const x = cx + ox;
            let col = '#23593a';
            if (ox < -halfW * 0.25) col = '#357d52'; // 向阳亮面
            if (row > layerH * 0.55 && ox <= 0) col = '#4a9e67';
            if (ox > halfW * 0.35) col = '#19422b'; // 背阴深绿
            if (row === 0 && (Math.abs(ox) % 3 === 1)) continue; // 锯齿松针底边
            px(color.ctx, x, py, 1, 1, col);
            px(maskTight.ctx, x, py, 1, 1, grayStr(mVal));
          }
        }
      }
    }

    function drawBroadleafTree(cx, baseY, scale, palette, fruitColors) {
      const trunkW = Math.round(6 * scale);
      const trunkH = Math.round(20 * scale);
      const topY = baseY - trunkH;

      px(color.ctx, cx - 15 * scale, baseY - 2, 30 * scale, 5, 'rgba(32, 64, 26, 0.4)');
      // 树干与分杈
      px(color.ctx, cx - trunkW / 2, topY, trunkW, trunkH, '#6b4024');
      px(color.ctx, cx - trunkW / 2 + 1, topY, 2, trunkH, '#8c5735');
      px(color.ctx, cx + trunkW / 2 - 2, topY, 2, trunkH, '#4f2d18');
      px(color.ctx, cx - 6 * scale, topY - 3, 5 * scale, 2, '#6b4024');
      px(color.ctx, cx + 2 * scale, topY - 4, 5 * scale, 2, '#5c361d');

      const blobs = [
        { dx: -13, dy: -8, r: 10, c: palette.shadow },
        { dx: 13, dy: -7, r: 10, c: palette.shadow },
        { dx: 0, dy: -16, r: 14, c: palette.mid },
        { dx: -9, dy: -15, r: 11, c: palette.mid },
        { dx: 9, dy: -14, r: 10, c: palette.mid },
        { dx: -3, dy: -24, r: 11, c: palette.light },
        { dx: -9, dy: -21, r: 7, c: palette.highlight },
        { dx: 5, dy: -21, r: 7, c: palette.light },
        { dx: -1, dy: -28, r: 6, c: palette.highlight },
      ];

      const canopyTop = topY - 36 * scale;
      const canopyBottom = baseY;

      blobs.forEach((b) => {
        const bx = Math.round(cx + b.dx * scale);
        const by = Math.round(topY + b.dy * scale);
        const r = Math.round(b.r * scale);
        for (let oy = -r; oy <= r; oy++) {
          for (let ox = -r; ox <= r; ox++) {
            const d2 = ox * ox + oy * oy;
            if (d2 <= r * r + (rand() < 0.28 ? 2 : -1)) {
              const x = bx + ox;
              const y = by + oy;
              // 精致叶片像素点彩
              let col = b.c;
              if (rand() < 0.14) col = palette.highlight;
              else if (rand() < 0.12) col = palette.shadow;
              px(color.ctx, x, y, 1, 1, col);

              const hRatio = Math.max(0, Math.min(1, (canopyBottom - y) / (canopyBottom - canopyTop)));
              const mVal = Math.round(Math.pow(hRatio, 1.32) * 255);
              px(maskTight.ctx, x, y, 1, 1, grayStr(mVal));
            }
          }
        }
      });

      // 可选果实/亮点花簇
      if (fruitColors && fruitColors.length > 0) {
        for (let i = 0; i < 12; i++) {
          const fx = Math.round(cx + (rand() - 0.5) * 26 * scale);
          const fy = Math.round(topY - (6 + rand() * 22) * scale);
          const fc = fruitColors[Math.floor(rand() * fruitColors.length)];
          px(color.ctx, fx, fy, 2, 2, fc);
          px(color.ctx, fx, fy, 1, 1, '#fff3cc');
        }
      }
    }

    const PALETTES = {
      apple: { shadow: '#26612e', mid: '#3a863f', light: '#5bb04e', highlight: '#89d463' },
      maple: { shadow: '#8c221d', mid: '#c93826', light: '#eb5e28', highlight: '#ff9636' },
      sakura: { shadow: '#c76b90', mid: '#eb96b6', light: '#ffc2d9', highlight: '#fff0f6' },
      ginkgo: { shadow: '#b57b18', mid: '#e0a522', light: '#fad038', highlight: '#fff17a' },
    };

    // 精心排布的四季彩林天际线（松树 + 红枫 + 粉樱 + 金黄银杏 + 挂果树）
    // 左侧风车旁与小屋后方的松林与红枫
    drawPineTree(14, 134, 0.92);
    drawPineTree(74, 126, 0.85);
    drawBroadleafTree(228, 118, 0.78, PALETTES.maple, null); // 远坡火红枫树
    drawPineTree(262, 116, 0.88); // 远坡苍翠松树
    // 中右侧丰盛生态彩林（与示例图的草坪树林位置呼应并极大丰富！）
    drawBroadleafTree(326, 136, 0.96, PALETTES.sakura, ['#ffffff', '#ff8cb8']); // 粉白樱花树
    drawBroadleafTree(376, 138, 1.05, PALETTES.apple, ['#e83f33', '#ff9d2e']); // 挂果苹果树
    drawBroadleafTree(426, 134, 0.98, PALETTES.ginkgo, null); // 金黄银杏树
    drawPineTree(468, 136, 1.08); // 挺拔高大冷杉松树
    drawBroadleafTree(512, 138, 1.02, PALETTES.maple, ['#ffd24c']); // 炽烈红枫树
    drawPineTree(602, 136, 1.04); // 东侧松树
    drawBroadleafTree(626, 140, 0.88, PALETTES.sakura, ['#ffffff']); // 东端樱花

    // 树冠外扩留白遮罩（左右充分膨胀，确保大风摇摆树冠边缘绝不裁切）
    const maskPadded = dilateMaskCanvas(maskTight.canvas, 6, 9, 2);

    return {
      treeCanvas: color.canvas,
      treeMaskCanvas: maskPadded,
    };
  }

  /**
   * 绘制单朵精致像素花（高密度排布专用，每朵都有根部锁定 + 花茎渐变 + 立体花头高光）
   */
  function drawDenseFlower(colorCtx, maskCtx, x, baseY, type, variant) {
    const stemH = 5 + (variant % 3); // 5~7px 高度，使每条花带饱满茂密
    const headY = baseY - stemH;

    // 1. 根部严格固定（mask = 0）
    px(colorCtx, x - 1, baseY - 1, 3, 2, '#285e24');
    px(maskCtx, x - 1, baseY - 1, 3, 2, grayStr(0));

    // 2. 花茎与双叶（由下至上平滑灰阶 0 -> 185）
    for (let i = 0; i < stemH; i++) {
      const py = baseY - 1 - i;
      const t = i / stemH;
      px(colorCtx, x, py, 1, 1, t > 0.45 ? '#55a63e' : '#3a7d2d');
      const w = t < 0.2 ? 0 : Math.pow((t - 0.2) / 0.8, 1.2) * 185;
      px(maskCtx, x, py, 1, 1, grayStr(w));

      if (i === 2) {
        px(colorCtx, x - 2, py, 2, 1, '#449135');
        px(colorCtx, x + 1, py - 1, 2, 1, '#5fb048');
        px(maskCtx, x - 2, py, 2, 1, grayStr(w * 0.85));
        px(maskCtx, x + 1, py - 1, 2, 1, grayStr(w * 0.95));
      }
    }

    const put = (dx, dy, pw, ph, col, weight) => {
      px(colorCtx, x + dx, headY + dy, pw, ph, col);
      px(maskCtx, x + dx, headY + dy, pw, ph, grayStr(weight));
    };

    if (type === 'redTulip') {
      put(-2, -2, 5, 3, '#d92f29', 238);
      put(-2, -4, 2, 2, '#f24b3d', 252);
      put(1, -4, 2, 2, '#f24b3d', 252);
      put(0, -3, 1, 2, '#ff856b', 255);
      put(-1, 0, 3, 1, '#a11d1a', 218);
    } else if (type === 'yellowTulip') {
      put(-2, -2, 5, 3, '#f2bc24', 238);
      put(-2, -4, 2, 2, '#ffd845', 252);
      put(1, -4, 2, 2, '#ffd845', 252);
      put(0, -3, 1, 2, '#fff49c', 255);
      put(-1, 0, 3, 1, '#c78b14', 218);
    } else if (type === 'orangeTulip') {
      put(-2, -2, 5, 3, '#eb6e1f', 238);
      put(-2, -4, 2, 2, '#ff8e33', 252);
      put(1, -4, 2, 2, '#ff8e33', 252);
      put(0, -3, 1, 2, '#ffc266', 255);
      put(-1, 0, 3, 1, '#b84812', 218);
    } else if (type === 'pinkTulip') {
      put(-2, -2, 5, 3, '#e8689e', 238);
      put(-2, -4, 2, 2, '#ff91bf', 252);
      put(1, -4, 2, 2, '#ff91bf', 252);
      put(0, -3, 1, 2, '#ffd1e6', 255);
      put(-1, 0, 3, 1, '#ba4376', 218);
    } else if (type === 'lavender') {
      put(-1, -5, 3, 5, '#7e52c7', 240);
      put(0, -6, 2, 3, '#a67aeb', 255);
      put(-1, -3, 1, 2, '#c8abff', 250);
      put(-1, -1, 2, 2, '#5c369e', 220);
    } else if (type === 'daisy') {
      put(-2, -3, 5, 3, '#eef4ff', 245);
      put(-1, -4, 3, 5, '#ffffff', 255);
      put(0, -2, 1, 1, '#ffcf33', 252);
    } else {
      // 矢车菊蓝
      put(-2, -3, 5, 3, '#3c8ce8', 244);
      put(-1, -4, 3, 4, '#6eb5ff', 255);
      put(0, -2, 1, 1, '#d9f0ff', 252);
    }
  }

  /**
   * 3. 烘焙「2,500+ 朵超密彩色花海 = 1 张图」+ 贴边遮罩 + 外扩留白遮罩
   *    采用示例图同款的 22 条紧密花垄彩带布局，肩并肩铺满整片视野！
   */
  function buildUltraDenseFlowerField() {
    const color = createPixelCanvas(WIDTH, HEIGHT);
    const maskTight = createPixelCanvas(WIDTH, HEIGHT);
    px(maskTight.ctx, 0, 0, WIDTH, HEIGHT, '#000000');

    const rand = mulberry32(20268888);

    // 与示例图呼应的经典色彩花带顺序（左右错色，层次绚丽！）
    const leftSequence = [
      'redTulip', 'yellowTulip', 'lavender', 'pinkTulip', 'daisy', 'orangeTulip',
      'redTulip', 'yellowTulip', 'lavender', 'pinkTulip', 'daisy', 'orangeTulip',
      'redTulip', 'yellowTulip', 'bluebell', 'pinkTulip', 'daisy', 'orangeTulip',
      'redTulip', 'yellowTulip', 'lavender', 'pinkTulip',
    ];
    const rightSequence = [
      'pinkTulip', 'daisy', 'orangeTulip', 'redTulip', 'yellowTulip', 'lavender',
      'pinkTulip', 'daisy', 'orangeTulip', 'redTulip', 'yellowTulip', 'lavender',
      'pinkTulip', 'daisy', 'orangeTulip', 'redTulip', 'yellowTulip', 'bluebell',
      'pinkTulip', 'daisy', 'orangeTulip', 'redTulip',
    ];

    let flowerCount = 0;

    for (let row = 0; row < 22; row++) {
      const rowBaseY = 183 + row * 12;
      if (rowBaseY >= HEIGHT + 2) break;

      // 每条花垄内种植前后错落 2 排极密花簇，彻底铺满至画幅最左右边缘！
      for (let subRow = 0; subRow < 2; subRow++) {
        const yCenter = rowBaseY - 3 + subRow * 4;
        const { cx, halfW } = getPathBounds(yCenter);
        const startX = subRow === 0 ? 2 : 5;

        for (let x = startX; x < WIDTH - 2; x += 5) {
          const jx = x + Math.round((rand() - 0.5) * 2);
          const jy = yCenter + Math.round((rand() - 0.5) * 2);

          // 严格避让中央鹅卵石小路与路旁路灯/长椅
          if (jx > cx - halfW - 3 && jx < cx + halfW + 3) continue;
          if (jy > 250 && jy < 268 && jx > cx - halfW - 16 && jx < cx - halfW) continue;

          const isLeft = jx < cx;
          let type = isLeft ? leftSequence[row % leftSequence.length] : rightSequence[row % rightSequence.length];
          // 5% 极少量自然杂色花点缀，既保持宏观壮丽彩带又不死板
          if (rand() < 0.04) {
            const extras = ['daisy', 'yellowTulip', 'pinkTulip'];
            type = extras[Math.floor(rand() * extras.length)];
          }

          drawDenseFlower(color.ctx, maskTight.ctx, jx, jy, type, Math.floor(rand() * 3));
          flowerCount++;
        }
      }
    }

    // 生成“多留空间”外扩遮罩（顺风侧向右外扩 7px、左侧扩 4px、上方扩 1px）
    const maskPadded = dilateMaskCanvas(maskTight.canvas, 4, 7, 1);

    return {
      flowerCanvas: color.canvas,
      flowerMaskTightCanvas: maskTight.canvas,
      flowerMaskPaddedCanvas: maskPadded,
      flowerCount,
    };
  }

  /**
   * 4. 步骤 ③ 专用：单朵高清像素红郁金香（64x64）贴边 vs 多留空间对比资产
   */
  function buildTulipCloseup() {
    const S = 64;
    const color = createPixelCanvas(S, S);
    const maskTight = createPixelCanvas(S, S);
    px(maskTight.ctx, 0, 0, S, S, '#000000');

    const cx = 28;
    const rootY = 56;
    const headBaseY = 29;

    const put = (x, y, w, h, col, maskVal) => {
      px(color.ctx, x, y, w, h, col);
      px(maskTight.ctx, x, y, w, h, grayStr(maskVal));
    };

    put(cx - 5, rootY, 10, 2, '#3a6e2d', 0);
    for (let y = headBaseY; y <= rootY; y++) {
      const t = (rootY - y) / (rootY - headBaseY);
      const m = t < 0.18 ? 0 : Math.round(Math.pow((t - 0.18) / 0.82, 1.25) * 185);
      put(cx - 1, y, 3, 1, '#3f8a34', m);
      put(cx - 1, y, 1, 1, '#61b54c', m);
    }

    for (let i = 0; i < 12; i++) {
      const ly = rootY - 4 - i;
      const m = Math.round(Math.max(0, (i - 1) / 11) * 145);
      put(cx - 3 - Math.floor(i * 0.65), ly, 3, 1, '#4ca13d', m);
      put(cx + 2 + Math.floor(i * 0.6), ly - 1, 3, 1, '#3d8732', m);
    }

    const petalRows = [
      [29, -4, 9, '#9e1e1c', 210],
      [28, -6, 13, '#bd2722', 220],
      [27, -7, 15, '#cf2e28', 228],
      [26, -8, 17, '#de372f', 234],
      [25, -9, 19, '#e84136', 240],
      [24, -9, 19, '#ee4a3e', 244],
      [23, -9, 19, '#f25444', 247],
      [22, -9, 19, '#f25444', 250],
      [21, -9, 19, '#ed473a', 252],
      [20, -8, 17, '#e63e32', 254],
      [19, -8, 6, '#f5624e', 255],
      [19, -2, 5, '#ff7d63', 255],
      [19, 3, 6, '#f5624e', 255],
      [18, -8, 5, '#f76e57', 255],
      [18, -1, 3, '#ff9075', 255],
      [18, 4, 5, '#f76e57', 255],
      [17, -7, 3, '#ff856b', 255],
      [17, 0, 1, '#ff9e85', 255],
      [17, 5, 3, '#ff856b', 255],
      [16, -6, 2, '#ffa185', 255],
      [16, 5, 2, '#ffa185', 255],
    ];
    petalRows.forEach(([y, xo, w, col, m]) => put(cx + xo, y, w, 1, col, m));
    put(cx - 5, 21, 2, 5, '#ff8369', 252);
    put(cx - 1, 20, 2, 6, '#ff9c80', 254);
    put(cx + 4, 22, 2, 4, '#c72a24', 248);

    const maskPadded = dilateMaskCanvas(maskTight.canvas, 8, 14, 2);

    return {
      tulipCanvas: color.canvas,
      tulipMaskTightCanvas: maskTight.canvas,
      tulipMaskPaddedCanvas: maskPadded,
    };
  }

  /**
   * 为用户上传的自定义静态花海图自动生成贴边遮罩与外扩留白遮罩
   */
  function generateMasksForCustomImage(img) {
    const color = createPixelCanvas(WIDTH, HEIGHT);
    const scale = Math.max(WIDTH / img.width, HEIGHT / img.height);
    const dw = Math.round(img.width * scale);
    const dh = Math.round(img.height * scale);
    const dx = Math.round((WIDTH - dw) / 2);
    const dy = Math.round((HEIGHT - dh) / 2);
    color.ctx.drawImage(img, dx, dy, dw, dh);

    const src = color.ctx.getImageData(0, 0, WIDTH, HEIGHT).data;
    const maskTight = createPixelCanvas(WIDTH, HEIGHT);
    const out = maskTight.ctx.createImageData(WIDTH, HEIGHT);

    for (let y = 0; y < HEIGHT; y++) {
      const yNorm = y / HEIGHT;
      for (let x = 0; x < WIDTH; x++) {
        const i = (y * WIDTH + x) * 4;
        const r = src[i] / 255;
        const g = src[i + 1] / 255;
        const b = src[i + 2] / 255;
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        let weight = 0;
        if (yNorm > 0.28) {
          const localBand = ((y % 12) / 12);
          const stemGrad = Math.max(0, 1.0 - localBand * 1.15);
          const floralBoost = (sat > 0.25 && !(b > r * 1.15 && b > g * 1.05)) ? 0.58 : 0.2;
          weight = Math.min(1, stemGrad * 0.72 + floralBoost * (lum > 0.22 ? 1 : 0.3));
          if (lum < 0.14) weight = 0;
        }

        const v = Math.round(weight * 255);
        out.data[i] = v;
        out.data[i + 1] = v;
        out.data[i + 2] = v;
        out.data[i + 3] = 255;
      }
    }

    maskTight.ctx.putImageData(out, 0, 0);
    const maskPadded = dilateMaskCanvas(maskTight.canvas, 4, 7, 1);
    return {
      customColorCanvas: color.canvas,
      customMaskTightCanvas: maskTight.canvas,
      customMaskPaddedCanvas: maskPadded,
    };
  }

  function generateAllAssets() {
    const bg = buildBackground();
    const trees = buildRichForest();
    const flowers = buildUltraDenseFlowerField();
    const tulip = buildTulipCloseup();

    return {
      width: WIDTH,
      height: HEIGHT,
      bgCanvas: bg.bgCanvas,
      riverMaskCanvas: bg.riverMaskCanvas,
      anchors: bg.anchors,
      treeCanvas: trees.treeCanvas,
      treeMaskCanvas: trees.treeMaskCanvas,
      flowerCanvas: flowers.flowerCanvas,
      flowerMaskTightCanvas: flowers.flowerMaskTightCanvas,
      flowerMaskPaddedCanvas: flowers.flowerMaskPaddedCanvas,
      flowerCount: flowers.flowerCount,
      tulipCanvas: tulip.tulipCanvas,
      tulipMaskTightCanvas: tulip.tulipMaskTightCanvas,
      tulipMaskPaddedCanvas: tulip.tulipMaskPaddedCanvas,
    };
  }

  global.FlowerSeaAssets = {
    WIDTH,
    HEIGHT,
    generateAllAssets,
    generateMasksForCustomImage,
  };
})(window);
