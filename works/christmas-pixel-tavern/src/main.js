import * as THREE from 'three';
import { PALETTE } from './config/palette.js';
import { GRID_SCALE, GRID_SIZE, TOTAL_LAYERS } from './config/layout.js';
import { ROSTER } from './config/roster.js';
import { PixelLayerBuffer } from './engine/pixelCanvas.js';
import { SpriteStackRenderer } from './engine/spriteStack.js';
import { createSharedLightUniforms, updateSharedLightUniforms } from './engine/pixelLighting.js';
import { CameraRig } from './engine/cameraRig.js';
import { ShowcaseController } from './engine/showcaseCtrl.js';
import { buildB1Cellar } from './scene/buildB1Cellar.js';
import { build1FTavern } from './scene/build1FTavern.js';
import { build15FSpectacle } from './scene/build15FSpectacle.js';
import { build2FBalcony } from './scene/build2FBalcony.js';
import { buildRoofTruss } from './scene/buildRoofTruss.js';
import { CharacterSystem } from './characters/characterSystem.js';
import { AtmosphereFX } from './fx/atmosphereFx.js';
import { LightingFX } from './fx/lightingFx.js';
import { SectionFX } from './fx/sectionFx.js';
import { HudConsole } from './ui/hudConsole.js';

function bootstrap() {
  const container = document.getElementById('app');
  const hudRoot = document.getElementById('hud-root');
  const debugLabelsEl = document.getElementById('debug-labels');

  // 1. 初始化 WebGL 渲染器（透明底以透出深邃午夜径向渐变背光，强制关闭抗锯齿）
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  // 2. 初始化摄影机、世界空间像素光影矩阵、精灵堆叠渲染器与剖面演出控制器
  const cameraRig = new CameraRig(renderer.domElement);
  const sharedLightUniforms = createSharedLightUniforms();
  const spriteStack = new SpriteStackRenderer(scene, sharedLightUniforms);
  const showcaseCtrl = new ShowcaseController();

  // 3. 程序化构建 160 层 512×512 (2×超采样圆润精雕) 主切片 + 四面可智能剖切外墙栈 + 空间奇观独立子轴
  const mainBuffers = new Array(TOTAL_LAYERS);
  for (let i = 0; i < TOTAL_LAYERS; i++) {
    mainBuffers[i] = new PixelLayerBuffer(GRID_SIZE, GRID_SIZE, GRID_SCALE);
  }
  const wallMaps = {
    N: new Map(),
    S: new Map(),
    E: new Map(),
    W: new Map(),
  };

  const b1Refs = buildB1Cellar(mainBuffers, wallMaps, spriteStack);
  const f1Refs = build1FTavern(mainBuffers, wallMaps, spriteStack);
  const spectacleRefs = build15FSpectacle(mainBuffers, spriteStack);
  build2FBalcony(mainBuffers, wallMaps);
  buildRoofTruss(mainBuffers);

  // 烘焙主轴 160 层与四面外墙至 GPU NearestFilter 纹理栈
  spriteStack.bakeMainLayers(mainBuffers);
  for (const dir of ['N', 'S', 'E', 'W']) {
    spriteStack.bakeWallSlices(dir, wallMaps[dir]);
  }

  // 4. 初始化 52 位八向角色系统（共享统一暖光场）、微光晕与粒子/剖面特效
  const characterSystem = new CharacterSystem(scene, spriteStack, sharedLightUniforms);
  const lightingFX = new LightingFX(scene, spriteStack);
  const atmosphereFX = new AtmosphereFX(scene, spriteStack);
  const sectionFX = new SectionFX(scene, spriteStack);

  // 5. 初始化导演级像素控制台
  const hud = new HudConsole(hudRoot, debugLabelsEl, {
    onSliceChange(layer) {
      showcaseCtrl.setClipLayer(layer);
    },
    onQuickSegment(layer, roof) {
      showcaseCtrl.roofVisible = roof;
      showcaseCtrl.setClipLayer(layer);
      if (layer <= 27) {
        showcaseCtrl.toggleExplode(false);
      }
    },
    onStart3DPrint() {
      characterSystem.hideAllForBuild();
      showcaseCtrl.start3DPrint(false);
      hud.showSubtitle('正在逐层 3D 打印 160 层精灵切片...', 3400);
    },
    onToggleExplode() {
      showcaseCtrl.toggleExplode();
      if (showcaseCtrl.explodeTarget > 0.5) {
        // 爆炸拆解时自动拉远镜头居中框住全部 5 个悬浮楼段
        cameraRig.targetZoom = 0.63;
        cameraRig.desiredTarget.set(0.0, 5.45, 0.2);
      } else {
        cameraRig.targetZoom = 1.02;
        cameraRig.desiredTarget.set(0.0, 3.8, 0.4);
      }
    },
    onToggleTrapdoor() {
      showcaseCtrl.toggleTrapdoor();
      if (showcaseCtrl.trapdoorTarget > 0.5) {
        hud.showSubtitle('地板机关暗门已开启 — 下方显露 B1 隐秘齿轮酒窖！', 3200);
      }
    },
    onToggleRoof() {
      showcaseCtrl.toggleRoof();
    },
    onToggleTree() {
      showcaseCtrl.treeSpinEnabled = !showcaseCtrl.treeSpinEnabled;
    },
    onToggleTrain() {
      showcaseCtrl.trainEnabled = !showcaseCtrl.trainEnabled;
    },
    onReplayEntrance() {
      if (showcaseCtrl.clipLayer < 100) {
        showcaseCtrl.setClipLayer(145);
      }
      characterSystem.playEntranceSequence(() => {
        hud.showSubtitle('现在，五十二位客人和店员都到齐了。', 4800);
      });
    },
    onToggleOrbit() {
      cameraRig.setAutoOrbit(!cameraRig.autoOrbit);
    },
    onToggleDebug8() {
      showcaseCtrl.debug8Dir = !showcaseCtrl.debug8Dir;
    },
    onSelectPreset(presetId) {
      cameraRig.setPreset(presetId);
      if (presetId === 'cellarFocus') {
        // 切到 B1 地下酒窖微距时自动将剖面切至 B1 顶部，一览旋转齿轮与冰泉！
        showcaseCtrl.setClipLayer(27);
        showcaseCtrl.toggleExplode(false);
        hud.showSubtitle('B1 隐秘地下机关酒窖：黄铜齿轮阵列 × 魔法冰泉 × 陈年酒桶', 4000);
      } else if (showcaseCtrl.clipLayer < 145) {
        showcaseCtrl.setClipLayer(145);
      }
    },
  });

  // 3D 打印完成时自动衔接触发 52 位八向角色依次入场演出！
  showcaseCtrl.onPrintComplete = () => {
    characterSystem.playEntranceSequence(() => {
      hud.showSubtitle('现在，五十二位客人和店员都到齐了。', 5000);
    });
  };

  // 响应式窗口缩放
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    cameraRig.onResize(window.innerWidth, window.innerHeight);
  });

  // 6. 60FPS 主渲染与机械动画循环
  let lastTime = performance.now();
  let elapsed = 0;
  let treeAngle = 0;
  let trainT = 0.08;
  let fpsSmooth = 60;
  let hudTick = 0;

  function animate(now) {
    requestAnimationFrame(animate);
    const rawDt = (now - lastTime) / 1000;
    lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    elapsed += dt;
    fpsSmooth = fpsSmooth * 0.92 + (1 / Math.max(0.001, rawDt)) * 0.08;

    cameraRig.update(dt);
    showcaseCtrl.update(dt);

    const state = showcaseCtrl.getState();
    const camYawDeg = cameraRig.getYawDeg();

    // 驱动精灵堆叠主栈、四面背墙剖切与所有子轴爆炸偏移
    spriteStack.update(state, camYawDeg);
    updateSharedLightUniforms(sharedLightUniforms, elapsed, spriteStack);

    // 驱动空间奇观机械动力学：
    // 1) 中央圣诞树与 B1 咬合黄铜齿轮同步传动！
    if (state.treeSpinEnabled) {
      treeAngle += dt * 0.28;
      spectacleRefs.spinningTree.group.rotation.y = treeAngle;
      b1Refs.gearMain.group.rotation.y = treeAngle * 1.4;
      b1Refs.gearLeft.group.rotation.y = -treeAngle * 2.24;
      b1Refs.gearRight.group.rotation.y = -treeAngle * 2.24;
    }

    // 2) 1F 地板双开暗门平滑翻开 (绕 Z 轴外翻 82°)
    const trapAngle = state.trapdoorFactor * THREE.MathUtils.degToRad(82);
    f1Refs.trapdoorLeft.group.rotation.z = trapAngle;
    f1Refs.trapdoorRight.group.rotation.z = -trapAngle;

    // 3) 1.5F 悬空蒸汽送酒小火车绕轨巡航
    if (state.trainEnabled) {
      trainT = (trainT + dt * 0.045) % 1;
    }
    const chimneyWorldPos = spectacleRefs.updateTrain(
      trainT,
      spriteStack.getSegmentExplodeOffset('15F')
    );

    // 4) 更新 52 位八向角色（45° 动态朝向切换 + 复用动作 + 深度遮挡）
    const charTags = characterSystem.update(dt, camYawDeg, state, cameraRig.camera, debugLabelsEl);

    // 5) 更新暖光光场、像素粒子氛围特效与剖面演出辅助线
    lightingFX.update(elapsed, state);
    atmosphereFX.update(dt, elapsed, state, treeAngle, chimneyWorldPos);
    const segTags = sectionFX.update(state, cameraRig.camera);

    renderer.render(scene, cameraRig.camera);

    // 节流刷新 DOM 遥测 HUD (~20Hz，零 DOM 抖动开销)
    hudTick += dt;
    if (hudTick >= 0.05) {
      hudTick = 0;
      hud.updateTelemetry({
        showcaseState: state,
        cameraYawDeg: camYawDeg,
        arrivedGuests: characterSystem.getArrivedCount(),
        totalGuests: ROSTER.length,
        fps: fpsSmooth,
        autoOrbit: cameraRig.autoOrbit,
        segTags,
        charTags,
      });
    }
  }

  // 暴露调试句柄方便验证与探索
  window.__TAVERN__ = { cameraRig, showcaseCtrl, characterSystem, spriteStack };

  requestAnimationFrame(animate);
}

bootstrap();
