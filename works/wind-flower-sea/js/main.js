/**
 * 风吹花海设计（宏大风谷精细版） - WebGL 主渲染管线与交互控制程序
 */
(function (global) {
  'use strict';

  const { WIDTH, HEIGHT, generateAllAssets, generateMasksForCustomImage } = global.FlowerSeaAssets;
  const { QUAD_VERT, BG_RIVER_FRAG, WIND_SWAY_FRAG } = global.FlowerSeaShaders;
  const { GlobalWindSystem } = global.FlowerSeaWind;

  const STAGE_PRESETS = {
    rigid: {
      id: 'rigid',
      badge: '步骤 ① · 连根都在跑？',
      title: '直接平移整张超密花田图，所有花根脱离耕土并露出边缘空隙',
      rigidShiftTest: true,
      usePaddedMask: true,
      enableBlockJitter: false,
      enableWave: false,
      debugView: 0,
      tulipCompare: false,
      showVillageFX: true,
      showPollen: false,
      showWindRibbons: false,
      showPedestrians: false,
      windStrength: 0.65,
    },
    mask: {
      id: 'mask',
      badge: '步骤 ② · 黑色固定，白色摆动',
      title: '黑白灰度遮罩锁住每条花垄的根部（黑=0），花茎渐进弯曲、花头摆幅最大（白=1）',
      rigidShiftTest: false,
      usePaddedMask: true,
      enableBlockJitter: false,
      enableWave: false,
      debugView: 2,
      tulipCompare: false,
      showVillageFX: true,
      showPollen: false,
      showWindRibbons: false,
      showPedestrians: false,
      windStrength: 0.72,
    },
    padding: {
      id: 'padding',
      badge: '步骤 ③ · 给花瓣多留空间',
      title: '单朵红郁金香放大对比：左侧贴边遮罩会切掉弯曲花瓣，右侧外扩留白遮罩完整弯曲',
      rigidShiftTest: false,
      usePaddedMask: true,
      enableBlockJitter: false,
      enableWave: false,
      debugView: 0,
      tulipCompare: true,
      showVillageFX: false,
      showPollen: false,
      showWindRibbons: false,
      showPedestrians: false,
      windStrength: 0.84,
    },
    wave: {
      id: 'wave',
      badge: '步骤 ④ · 错开节奏，吹出高亮花浪',
      title: '分块错开相位（+0.2s/+0.5s/+0.7s）+ 斜向行波延迟 + 波峰阳光高亮，整片花海翻涌成浪',
      rigidShiftTest: false,
      usePaddedMask: true,
      enableBlockJitter: true,
      enableWave: true,
      debugView: 0,
      tulipCompare: false,
      showVillageFX: true,
      showPollen: false,
      showWindRibbons: true,
      showPedestrians: false,
      windStrength: 0.76,
    },
    full: {
      id: 'full',
      badge: '步骤 ⑤ · 宏大风谷全联动',
      title: '超密彩色花海 + 五树种彩林 + 波峰高亮风浪 + 气流风痕 + 5 位风力交互行人（试着把风力拉到 0.85+ 或点“狂风骤起”！）',
      rigidShiftTest: false,
      usePaddedMask: true,
      enableBlockJitter: true,
      enableWave: true,
      debugView: 0,
      tulipCompare: false,
      showVillageFX: true,
      showPollen: true,
      showWindRibbons: true,
      showPedestrians: true,
      windStrength: 0.76,
    },
  };

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader compile error: ' + log);
    }
    return sh;
  }

  function createProgram(gl, vsSrc, fsSrc) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error('Program link error: ' + log);
    }
    return prog;
  }

  function createPixelTexture(gl, sourceCanvas) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
    return tex;
  }

  function updatePixelTexture(gl, tex, sourceCanvas) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceCanvas);
  }

  function initApp() {
    const glCanvas = document.getElementById('glCanvas');
    const fxCanvas = document.getElementById('fxCanvas');
    const hudCanvas = document.getElementById('hudCanvas');

    glCanvas.width = WIDTH;
    glCanvas.height = HEIGHT;
    fxCanvas.width = WIDTH;
    fxCanvas.height = HEIGHT;

    const gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (!gl) {
      document.getElementById('stageTitle').textContent = '当前浏览器不支持 WebGL，请使用现代 Chrome / Edge 打开。';
      return;
    }

    const fxCtx = fxCanvas.getContext('2d');
    fxCtx.imageSmoothingEnabled = false;
    const hudCtx = hudCanvas.getContext('2d');

    // 1. 生成 640x440 宏大风谷像素资产、彩林与超密花海单图
    const assets = generateAllAssets();
    const wind = new GlobalWindSystem(WIDTH, HEIGHT, assets.anchors);

    const flowerStatsEl = document.getElementById('flowerStatsBadge');
    if (flowerStatsEl) {
      flowerStatsEl.textContent = `单图烘焙 ${assets.flowerCount.toLocaleString()} 朵花 · 5 树种彩林 · 5 位风力行人`;
    }

    // 2. 编译着色器
    const bgProg = createProgram(gl, QUAD_VERT, BG_RIVER_FRAG);
    const swayProg = createProgram(gl, QUAD_VERT, WIND_SWAY_FRAG);

    const quadData = new Float32Array([
      -1,  1,  0, 0,
       1,  1,  1, 0,
      -1, -1,  0, 1,
      -1, -1,  0, 1,
       1,  1,  1, 0,
       1, -1,  1, 1,
    ]);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, quadData, gl.STATIC_DRAW);

    // 3. 上传像素风纹理
    const textures = {
      bg: createPixelTexture(gl, assets.bgCanvas),
      riverMask: createPixelTexture(gl, assets.riverMaskCanvas),
      trees: createPixelTexture(gl, assets.treeCanvas),
      treeMask: createPixelTexture(gl, assets.treeMaskCanvas),
      flowers: createPixelTexture(gl, assets.flowerCanvas),
      flowerMaskTight: createPixelTexture(gl, assets.flowerMaskTightCanvas),
      flowerMaskPadded: createPixelTexture(gl, assets.flowerMaskPaddedCanvas),
      tulip: createPixelTexture(gl, assets.tulipCanvas),
      tulipMaskTight: createPixelTexture(gl, assets.tulipMaskTightCanvas),
      tulipMaskPadded: createPixelTexture(gl, assets.tulipMaskPaddedCanvas),
    };

    const state = {
      activeStage: 'full',
      paused: false,
      isCustomImage: false,
      rigidShiftTest: false,
      usePaddedMask: true,
      enableBlockJitter: true,
      enableWave: true,
      pixelSnap: true,
      highlightIntensity: 1.2, // 鲜明风浪波峰阳光高亮
      debugView: 0,
      tulipCompare: false,
      showVillageFX: true,
      showPollen: true,
      showWindRibbons: true,
      showPedestrians: true,
      showAnnotations: true,
    };

    function bindQuad(prog) {
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
      const posLoc = gl.getAttribLocation(prog, 'aPos');
      const uvLoc = gl.getAttribLocation(prog, 'aUv');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
      gl.enableVertexAttribArray(uvLoc);
      gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);
    }

    function drawSwayLayer(colorTex, maskTex, opts) {
      gl.useProgram(swayProg);
      bindQuad(swayProg);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, colorTex);
      gl.uniform1i(gl.getUniformLocation(swayProg, 'uColorTex'), 0);

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, maskTex);
      gl.uniform1i(gl.getUniformLocation(swayProg, 'uMaskTex'), 1);

      gl.uniform2f(gl.getUniformLocation(swayProg, 'uTexSize'), opts.texW, opts.texH);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uTime'), wind.time);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uWindStrength'), wind.strength);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uGustPhase'), wind.gustPhase);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uCloudPhase'), wind.cloudPhase);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uMaxAmpPx'), opts.maxAmpPx);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uArcDroop'), opts.arcDroop);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uHighlightIntensity'), opts.highlightIntensity);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uRigidShiftTest'), opts.rigidShiftTest ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uEnableBlockJitter'), opts.enableBlockJitter ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uEnableWave'), opts.enableWave ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uPixelSnap'), state.pixelSnap ? 1.0 : 0.0);
      gl.uniform2f(gl.getUniformLocation(swayProg, 'uBlockGrid'), opts.gridX || 10.0, opts.gridY || 6.0);
      gl.uniform1i(gl.getUniformLocation(swayProg, 'uDebugView'), opts.debugView || 0);
      gl.uniform1i(gl.getUniformLocation(swayProg, 'uAtmosphere'), opts.ignoreAtmosphere ? 0 : wind.atmosphere);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uLightningFlash'), opts.ignoreAtmosphere ? 0.0 : wind.lightningFlash);
      gl.uniform2f(gl.getUniformLocation(swayProg, 'uCursorUv'), wind.cursorUv.x, wind.cursorUv.y);
      gl.uniform2f(gl.getUniformLocation(swayProg, 'uCursorVel'), wind.cursorVel.x, wind.cursorVel.y);
      gl.uniform1f(gl.getUniformLocation(swayProg, 'uCursorActive'), opts.ignoreCursor ? 0.0 : wind.cursorActive);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function renderScene() {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

      // 步骤 ③：单朵红郁金香「贴边遮罩 vs 多留空间」左右放大对比
      if (state.tulipCompare) {
        gl.viewport(0, 0, WIDTH, HEIGHT);
        gl.clearColor(0.09, 0.13, 0.18, 1.0);
        gl.clear(gl.COLOR_BUFFER_BIT);

        const boxSize = 248;
        const leftX = 48;
        const rightX = WIDTH - 48 - boxSize;
        const boxY = 82;

        gl.viewport(leftX, boxY, boxSize, boxSize);
        drawSwayLayer(textures.tulip, textures.tulipMaskTight, {
          texW: 64,
          texH: 64,
          maxAmpPx: 12.0,
          arcDroop: 0.24,
          highlightIntensity: 0.6,
          rigidShiftTest: false,
          enableBlockJitter: false,
          enableWave: false,
          debugView: state.debugView === 1 ? 1 : 0,
          ignoreAtmosphere: true,
          ignoreCursor: true,
        });

        gl.viewport(rightX, boxY, boxSize, boxSize);
        drawSwayLayer(textures.tulip, textures.tulipMaskPadded, {
          texW: 64,
          texH: 64,
          maxAmpPx: 12.0,
          arcDroop: 0.24,
          highlightIntensity: 0.6,
          rigidShiftTest: false,
          enableBlockJitter: false,
          enableWave: false,
          debugView: state.debugView === 1 ? 1 : 0,
          ignoreAtmosphere: true,
          ignoreCursor: true,
        });

        gl.viewport(0, 0, WIDTH, HEIGHT);
        return;
      }

      gl.viewport(0, 0, WIDTH, HEIGHT);
      gl.clearColor(0.28, 0.54, 0.26, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const flowerMaskTex = state.usePaddedMask ? textures.flowerMaskPadded : textures.flowerMaskTight;

      // Pass 1: 背景 + 河面波光 + 流云投影
      if (!state.isCustomImage && state.debugView !== 1) {
        gl.useProgram(bgProg);
        bindQuad(bgProg);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures.bg);
        gl.uniform1i(gl.getUniformLocation(bgProg, 'uBgTex'), 0);

        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, textures.riverMask);
        gl.uniform1i(gl.getUniformLocation(bgProg, 'uRiverMaskTex'), 1);

        gl.uniform2f(gl.getUniformLocation(bgProg, 'uTexSize'), WIDTH, HEIGHT);
        gl.uniform1f(gl.getUniformLocation(bgProg, 'uTime'), wind.time);
        gl.uniform1f(gl.getUniformLocation(bgProg, 'uWindStrength'), wind.strength);
        gl.uniform1f(gl.getUniformLocation(bgProg, 'uCloudPhase'), wind.cloudPhase);
        gl.uniform1i(gl.getUniformLocation(bgProg, 'uAtmosphere'), wind.atmosphere);
        gl.uniform1f(gl.getUniformLocation(bgProg, 'uLightningFlash'), wind.lightningFlash);
        gl.drawArrays(gl.TRIANGLES, 0, 6);

        // Pass 2: 多树种生态彩林（松树/红枫/粉樱/银杏/苹果树），共用全局风场与波峰高光
        if (state.debugView !== 2) {
          drawSwayLayer(textures.trees, textures.treeMask, {
            texW: WIDTH,
            texH: HEIGHT,
            maxAmpPx: 6.8,
            arcDroop: 0.16,
            highlightIntensity: state.highlightIntensity * 0.65,
            rigidShiftTest: false,
            enableBlockJitter: state.enableBlockJitter,
            enableWave: state.enableWave,
            debugView: 0,
            gridX: 7.0,
            gridY: 3.0,
          });
        }
      }

      // Pass 3: 整片超密花海单图着色器（22 条花垄 2500+ 花簇，波峰高亮 + 波谷微暗）
      drawSwayLayer(textures.flowers, flowerMaskTex, {
        texW: WIDTH,
        texH: HEIGHT,
        maxAmpPx: 7.2,
        arcDroop: 0.25,
        highlightIntensity: state.highlightIntensity,
        rigidShiftTest: state.rigidShiftTest,
        enableBlockJitter: state.enableBlockJitter,
        enableWave: state.enableWave,
        debugView: state.debugView,
        gridX: 10.0,
        gridY: 6.0,
      });
    }

    function syncHudSize() {
      const rect = glCanvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (hudCanvas.width !== targetW || hudCanvas.height !== targetH) {
        hudCanvas.width = targetW;
        hudCanvas.height = targetH;
      }
      return { w: targetW, h: targetH, dpr };
    }

    function drawTag(ctx, text, x, y, bgColor, textColor, dpr) {
      ctx.font = `700 ${Math.round(12 * dpr)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
      const padX = 9 * dpr;
      const h = 23 * dpr;
      const tw = ctx.measureText(text).width;
      const rw = tw + padX * 2;
      const rx = x - rw / 2;
      const ry = y - h / 2;

      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.roundRect(rx, ry, rw, h, 5 * dpr);
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x, y + 0.5 * dpr);
    }

    function renderHudOverlay() {
      const { w, h, dpr } = syncHudSize();
      hudCtx.clearRect(0, 0, w, h);

      // 1. 步骤 ③ 单朵红郁金香对比专用标注
      if (state.tulipCompare) {
        const sx = w / WIDTH;
        const sy = h / HEIGHT;
        const boxW = 248 * sx;
        const boxH = 248 * sy;
        const leftX = 48 * sx;
        const rightX = (WIDTH - 48 - 248) * sx;
        const topY = (HEIGHT - 82 - 248) * sy;

        hudCtx.lineWidth = 2.2 * dpr;
        hudCtx.strokeStyle = 'rgba(244, 92, 78, 0.92)';
        hudCtx.strokeRect(leftX, topY, boxW, boxH);
        hudCtx.strokeStyle = 'rgba(84, 214, 128, 0.95)';
        hudCtx.strokeRect(rightX, topY, boxW, boxH);

        drawTag(hudCtx, '贴边遮罩（花瓣被裁切）', leftX + boxW / 2, topY - 16 * dpr, 'rgba(214, 58, 46, 0.92)', '#ffffff', dpr);
        drawTag(hudCtx, '多留空间（完整自然弯曲）', rightX + boxW / 2, topY - 16 * dpr, 'rgba(42, 168, 92, 0.92)', '#ffffff', dpr);

        const thumbSize = 54 * dpr;
        const drawMaskThumb = (canvasImg, cx, label) => {
          const tx = cx - thumbSize / 2;
          const ty = topY + boxH - thumbSize - 8 * dpr;
          hudCtx.save();
          hudCtx.imageSmoothingEnabled = false;
          hudCtx.fillStyle = '#000';
          hudCtx.fillRect(tx - 2, ty - 2, thumbSize + 4, thumbSize + 4);
          hudCtx.drawImage(canvasImg, tx, ty, thumbSize, thumbSize);
          hudCtx.strokeStyle = 'rgba(255,255,255,0.65)';
          hudCtx.lineWidth = 1.2 * dpr;
          hudCtx.strokeRect(tx, ty, thumbSize, thumbSize);
          hudCtx.restore();

          hudCtx.font = `600 ${Math.round(11 * dpr)}px "Microsoft YaHei", sans-serif`;
          hudCtx.fillStyle = '#e6eef5';
          hudCtx.textAlign = 'center';
          hudCtx.fillText(label, cx, topY + boxH + 18 * dpr);
        };

        drawMaskThumb(assets.tulipMaskTightCanvas, leftX + boxW - thumbSize * 0.72, '轮廓外全黑 = 无法采样移出像素');
        drawMaskThumb(assets.tulipMaskPaddedCanvas, rightX + boxW - thumbSize * 0.72, '外扩白色留白 = 完整拉动花瓣');
        drawTag(hudCtx, 'VS', w / 2, topY + boxH / 2, 'rgba(255, 206, 72, 0.95)', '#1c2128', dpr);
        return;
      }

      if (!state.showAnnotations) return;

      // 2. 步骤 ① 整图刚性平移警告
      if (state.rigidShiftTest) {
        drawTag(hudCtx, '⚠ 整图刚性平移：花根脱离花垄 + 两侧露出空边', w * 0.5, h * 0.88, 'rgba(214, 58, 46, 0.92)', '#fff', dpr);
        return;
      }

      // 3. 灰度遮罩图例条
      if (state.debugView === 1 || state.debugView === 2) {
        const barW = 14 * dpr;
        const barH = h * 0.42;
        const bx = w - 26 * dpr;
        const by = h * 0.30;
        const grad = hudCtx.createLinearGradient(0, by, 0, by + barH);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#000000');
        hudCtx.fillStyle = grad;
        hudCtx.fillRect(bx, by, barW, barH);
        hudCtx.strokeStyle = 'rgba(255,255,255,0.85)';
        hudCtx.lineWidth = 1.5 * dpr;
        hudCtx.strokeRect(bx, by, barW, barH);

        drawTag(hudCtx, '越白 = 摆幅 & 高光越强', bx - 72 * dpr, by + 10 * dpr, 'rgba(18, 26, 34, 0.88)', '#fff', dpr);
        drawTag(hudCtx, '黑色 = 花根固定不动', bx - 68 * dpr, by + barH - 10 * dpr, 'rgba(18, 26, 34, 0.88)', '#d0dae5', dpr);

        if (state.debugView === 2) {
          drawTag(hudCtx, '动态高亮花海原图', w * 0.25, 22 * dpr, 'rgba(18, 26, 34, 0.84)', '#fff', dpr);
          drawTag(hudCtx, state.usePaddedMask ? '外扩遮罩（多留空间）' : '贴边遮罩', w * 0.75, 22 * dpr, 'rgba(18, 26, 34, 0.84)', '#ffd966', dpr);
        }
        return;
      }

      // 4. 步骤 ④ 或分块相位热力图：网格 + 延迟标签 + 斜向花浪箭头
      if (state.activeStage === 'wave' || state.debugView === 3) {
        const fieldTop = h * (174 / HEIGHT);
        const fieldH = h - fieldTop;
        const cols = 6;
        const rows = 4;
        const cellW = w / cols;
        const cellH = fieldH / rows;

        hudCtx.save();
        hudCtx.strokeStyle = 'rgba(255, 238, 150, 0.42)';
        hudCtx.lineWidth = 1 * dpr;
        hudCtx.setLineDash([4 * dpr, 4 * dpr]);
        for (let c = 1; c < cols; c++) {
          hudCtx.beginPath();
          hudCtx.moveTo(c * cellW, fieldTop);
          hudCtx.lineTo(c * cellW, h);
          hudCtx.stroke();
        }
        for (let r = 0; r < rows; r++) {
          hudCtx.beginPath();
          hudCtx.moveTo(0, fieldTop + r * cellH);
          hudCtx.lineTo(w, fieldTop + r * cellH);
          hudCtx.stroke();
        }
        hudCtx.restore();

        if (state.enableBlockJitter) {
          const sampleOffsets = [
            { c: 0, r: 0, txt: '+0.5s' },
            { c: 1, r: 2, txt: '+0.2s' },
            { c: 2, r: 3, txt: '+0.7s' },
            { c: 4, r: 0, txt: '+0.3s' },
            { c: 5, r: 2, txt: '+0.8s' },
            { c: 3, r: 3, txt: '+0.4s' },
          ];
          sampleOffsets.forEach(({ c, r, txt }) => {
            drawTag(
              hudCtx,
              txt,
              (c + 0.5) * cellW,
              fieldTop + (r + 0.5) * cellH,
              'rgba(18, 28, 38, 0.78)',
              '#ffe46b',
              dpr
            );
          });
        }

        if (state.enableWave) {
          const ay = fieldTop + fieldH * 0.46;
          const ax1 = w * 0.14;
          const ax2 = w * 0.86;
          hudCtx.save();
          hudCtx.strokeStyle = '#ffdc4a';
          hudCtx.fillStyle = '#ffdc4a';
          hudCtx.lineWidth = 3.2 * dpr;
          hudCtx.beginPath();
          hudCtx.moveTo(ax1, ay);
          hudCtx.lineTo(ax2 - 12 * dpr, ay);
          hudCtx.stroke();
          hudCtx.beginPath();
          hudCtx.moveTo(ax2, ay);
          hudCtx.lineTo(ax2 - 14 * dpr, ay - 7 * dpr);
          hudCtx.lineTo(ax2 - 14 * dpr, ay + 7 * dpr);
          hudCtx.closePath();
          hudCtx.fill();
          hudCtx.restore();

          drawTag(hudCtx, '越往右 越晚动 · 波峰自带阳光高亮', w * 0.5, ay - 18 * dpr, 'rgba(18, 24, 32, 0.90)', '#ffdc4a', dpr);
        }
      }
    }

    // ================= UI 控件绑定 =================
    const stageButtons = Array.from(document.querySelectorAll('[data-stage]'));
    const viewButtons = Array.from(document.querySelectorAll('[data-view]'));
    const atmoButtons = Array.from(document.querySelectorAll('[data-atmo]'));
    const stageViewport = document.querySelector('.stage-viewport');
    const windSlider = document.getElementById('windSlider');
    const windValueLabel = document.getElementById('windValueLabel');
    const windSegmentsContainer = document.getElementById('windSegments');
    const windStatusPill = document.getElementById('windStatusPill');
    const highlightSlider = document.getElementById('highlightSlider');
    const highlightValueLabel = document.getElementById('highlightValueLabel');
    const stageBadge = document.getElementById('stageBadge');
    const stageTitle = document.getElementById('stageTitle');

    const chkPaddedMask = document.getElementById('chkPaddedMask');
    const chkBlockJitter = document.getElementById('chkBlockJitter');
    const chkWave = document.getElementById('chkWave');
    const chkPixelSnap = document.getElementById('chkPixelSnap');
    const chkRibbons = document.getElementById('chkRibbons');
    const chkPedestrians = document.getElementById('chkPedestrians');
    const chkAnnotations = document.getElementById('chkAnnotations');
    const btnPause = document.getElementById('btnPause');
    const btnGustPulse = document.getElementById('btnGustPulse');
    const fileInput = document.getElementById('customImageInput');
    const btnResetImage = document.getElementById('btnResetImage');

    const segmentEls = [];
    for (let i = 0; i < 12; i++) {
      const seg = document.createElement('button');
      seg.type = 'button';
      seg.className = 'wind-seg';
      seg.title = `设定风力为 ${((i + 1) / 12).toFixed(2)}`;
      seg.dataset.idx = String(i);
      seg.addEventListener('click', () => {
        const val = Number(((i + 1) / 12).toFixed(2));
        wind.setStrength(val);
        renderWindReadout();
      });
      windSegmentsContainer.appendChild(seg);
      segmentEls.push(seg);
    }

    function renderWindReadout() {
      const cur = wind.strength;
      windSlider.value = String(cur.toFixed(2));
      windValueLabel.textContent = cur.toFixed(2);
      const activeCount = Math.round(cur * 12);
      segmentEls.forEach((el, idx) => {
        el.classList.toggle('is-active', idx < activeCount);
      });
      if (windStatusPill) {
        windStatusPill.hidden = !state.showPedestrians || state.tulipCompare;
        const status = wind.getWindStatusLabel();
        windStatusPill.textContent = status.text;
        windStatusPill.dataset.level = status.level;
      }
    }

    function syncControlsFromState() {
      stageButtons.forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.stage === state.activeStage);
      });
      viewButtons.forEach((btn) => {
        btn.classList.toggle('is-active', Number(btn.dataset.view) === state.debugView);
      });
      chkPaddedMask.checked = state.usePaddedMask;
      chkBlockJitter.checked = state.enableBlockJitter;
      chkWave.checked = state.enableWave;
      chkPixelSnap.checked = state.pixelSnap;
      chkRibbons.checked = state.showWindRibbons;
      chkPedestrians.checked = state.showPedestrians;
      chkAnnotations.checked = state.showAnnotations;
      highlightSlider.value = String(state.highlightIntensity.toFixed(2));
      highlightValueLabel.textContent = `${Math.round(state.highlightIntensity * 100)}%`;
    }

    function applyStagePreset(stageId) {
      const preset = STAGE_PRESETS[stageId];
      if (!preset) return;
      state.activeStage = stageId;
      state.rigidShiftTest = preset.rigidShiftTest;
      state.usePaddedMask = preset.usePaddedMask;
      state.enableBlockJitter = preset.enableBlockJitter;
      state.enableWave = preset.enableWave;
      state.debugView = preset.debugView;
      state.tulipCompare = preset.tulipCompare;
      state.showVillageFX = preset.showVillageFX;
      state.showPollen = preset.showPollen;
      state.showWindRibbons = preset.showWindRibbons;
      state.showPedestrians = preset.showPedestrians;

      stageBadge.textContent = preset.badge;
      stageTitle.textContent = preset.title;
      wind.setStrength(preset.windStrength);
      renderWindReadout();
      syncControlsFromState();
    }

    stageButtons.forEach((btn) => {
      btn.addEventListener('click', () => applyStagePreset(btn.dataset.stage));
    });

    viewButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.debugView = Number(btn.dataset.view);
        if (state.tulipCompare && state.debugView !== 0 && state.debugView !== 1) {
          state.tulipCompare = false;
        }
        syncControlsFromState();
      });
    });

    // 四时空氛围切换（晴日午后 / 黄金日落 / 星月萤火 / 暴雨狂风）
    atmoButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = Number(btn.dataset.atmo);
        if (state.tulipCompare) applyStagePreset('full');
        wind.setAtmosphere(mode);
        atmoButtons.forEach((b) => b.classList.toggle('is-active', Number(b.dataset.atmo) === mode));
        renderWindReadout();
      });
    });

    // 鼠标在花海舞台上滑动/拖曳 -> 实时手绘一阵风！
    let lastPointer = null;
    let isPointerDown = false;
    stageViewport.addEventListener('pointerdown', (e) => {
      isPointerDown = true;
      const rect = stageViewport.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      lastPointer = { x: nx, y: ny };
      wind.applyCursorGust(nx, ny, 3.0, 0.0, true);
    });
    window.addEventListener('pointerup', () => { isPointerDown = false; });
    stageViewport.addEventListener('pointermove', (e) => {
      if (state.tulipCompare) return;
      const rect = stageViewport.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const vx = lastPointer ? (nx - lastPointer.x) * 65 : 1.0;
      const vy = lastPointer ? (ny - lastPointer.y) * 65 : 0.0;
      lastPointer = { x: nx, y: ny };
      wind.applyCursorGust(nx, ny, vx, vy, isPointerDown);
    });
    stageViewport.addEventListener('pointerleave', () => { lastPointer = null; });

    windSlider.addEventListener('input', (e) => {
      wind.setStrength(parseFloat(e.target.value));
      renderWindReadout();
    });

    highlightSlider.addEventListener('input', (e) => {
      state.highlightIntensity = parseFloat(e.target.value);
      highlightValueLabel.textContent = `${Math.round(state.highlightIntensity * 100)}%`;
    });

    btnGustPulse.addEventListener('click', () => {
      if (state.activeStage !== 'full') {
        applyStagePreset('full');
      }
      wind.triggerGustPulse();
    });

    chkPaddedMask.addEventListener('change', (e) => { state.usePaddedMask = e.target.checked; });
    chkBlockJitter.addEventListener('change', (e) => { state.enableBlockJitter = e.target.checked; });
    chkWave.addEventListener('change', (e) => { state.enableWave = e.target.checked; });
    chkPixelSnap.addEventListener('change', (e) => { state.pixelSnap = e.target.checked; });
    chkRibbons.addEventListener('change', (e) => { state.showWindRibbons = e.target.checked; });
    chkPedestrians.addEventListener('change', (e) => { state.showPedestrians = e.target.checked; });
    chkAnnotations.addEventListener('change', (e) => { state.showAnnotations = e.target.checked; });

    btnPause.addEventListener('click', () => {
      state.paused = !state.paused;
      btnPause.textContent = state.paused ? '▶ 继续播放' : '⏸ 暂停动画';
    });

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          const custom = generateMasksForCustomImage(img);
          updatePixelTexture(gl, textures.flowers, custom.customColorCanvas);
          updatePixelTexture(gl, textures.flowerMaskTight, custom.customMaskTightCanvas);
          updatePixelTexture(gl, textures.flowerMaskPadded, custom.customMaskPaddedCanvas);
          state.isCustomImage = true;
          state.tulipCompare = false;
          state.rigidShiftTest = false;
          state.showVillageFX = false;
          state.showPollen = true;
          state.showWindRibbons = true;
          btnResetImage.hidden = false;
          stageBadge.textContent = '自定义花海图';
          stageTitle.textContent = '已自动生成外扩灰度遮罩并套用风浪高亮 Shader（可切换“黑白遮罩”查看）';
          syncControlsFromState();
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });

    btnResetImage.addEventListener('click', () => {
      updatePixelTexture(gl, textures.flowers, assets.flowerCanvas);
      updatePixelTexture(gl, textures.flowerMaskTight, assets.flowerMaskTightCanvas);
      updatePixelTexture(gl, textures.flowerMaskPadded, assets.flowerMaskPaddedCanvas);
      state.isCustomImage = false;
      fileInput.value = '';
      btnResetImage.hidden = true;
      applyStagePreset('full');
    });

    applyStagePreset('full');

    let lastTs = performance.now();
    let uiSyncAcc = 0;
    function frame(ts) {
      const dt = (ts - lastTs) / 1000;
      lastTs = ts;

      if (!state.paused) {
        wind.update(dt);
        if (wind.isPulseActive()) {
          uiSyncAcc += dt;
          if (uiSyncAcc >= 0.05) {
            uiSyncAcc = 0;
            renderWindReadout();
          }
        } else if (uiSyncAcc > 0) {
          uiSyncAcc = 0;
          renderWindReadout();
        }
      }

      renderScene();
      wind.renderPixelFX(fxCtx, {
        hideAllFX: state.tulipCompare || state.debugView === 1 || state.debugView === 2,
        showVillageFX: state.showVillageFX && !state.isCustomImage,
        showPollen: state.showPollen,
        showWindRibbons: state.showWindRibbons,
        showPedestrians: state.showPedestrians,
      });
      renderHudOverlay();

      requestAnimationFrame(frame);
    }

    requestAnimationFrame(frame);
  }

  window.addEventListener('DOMContentLoaded', initApp);
})(window);
