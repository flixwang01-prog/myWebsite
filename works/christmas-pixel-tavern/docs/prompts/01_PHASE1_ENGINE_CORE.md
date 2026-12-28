# 阶段 1 提示词：精灵堆叠渲染内核与互动验证台（Phase 1 / 4）

> **使用说明**：在空项目目录中作为**第 1 轮提示词**发送给 AI 编程助手。完成后请先运行 `npm run dev` 验证底盘是否 60FPS 清晰运转，再发送阶段 2 提示词。

---

我们正在分 **4 个阶段** 协作构建一个名为 **「3D 像素圣诞奇幻酒馆（精灵堆叠 + 八向角色 + 空间奇观剖面演出）」** 的 Web 互动程序。

**当前是第 1 阶段（Phase 1 / 4）：搭建项目骨架、40 色像素色盘、离屏像素绘制工具、160 层精灵堆叠渲染内核、正交 360° 摄影机、剖面演出控制器与调试验证台。**

> 请暂不绘制完整酒馆家具与 52 位角色（分别留待阶段 2 和阶段 3），但**必须把所有共享数据结构、模块文件名、层号区间与公共 API 一次定型**，确保后续阶段无需推倒重构。

---

## 一、初始化项目与目录结构

请创建 **Vite + Vanilla JavaScript (ES Modules) + Three.js** 项目 `christmas-pixel-tavern/`，本阶段实现以下文件：

```text
christmas-pixel-tavern/
├── index.html
├── package.json                  # 依赖 three，开发依赖 vite
└── src/
    ├── main.js                   # 主渲染循环、事件挂载与阶段 1 验证场景
    ├── config/
    │   ├── palette.js            # 40 色圣诞暖调严格像素色盘
    │   └── layout.js             # 256×256 网格、160 层 5 段架构定义、机位预设
    ├── engine/
    │   ├── pixelCanvas.js        # 离屏整数像素画布封装与像素绘图原语
    │   ├── spriteStack.js        # 核心精灵堆叠引擎（主轴栈 + 独立子轴栈 + 爆炸/剖切/背墙剔除）
    │   ├── cameraRig.js          # 正交等轴摄影机、阻尼 360° 旋转、像素清晰缩放、机位插值
    │   └── showcaseCtrl.js       # 3D 打印逐层生长、五段爆炸拆解、Z 轴剖切、机关状态机
    └── ui/
        └── hudConsole.js         # 复古暗紫金像素风 HUD 控制台（层号遥测 + 滑块 + 按钮）
```

---

## 二、核心模块详细规格

### 1. `src/config/palette.js` — 严格 40 色圣诞暖调像素色盘
导出 `PALETTE` 常量对象（Hex 字符串 + 预解析 RGBA 数组供离屏 `Uint8ClampedArray` 高速写入），涵盖以下色阶：
- **夜空与描边**：`BG_MIDNIGHT: '#161224'`, `OUTLINE: '#1F1429'`, `SHADOW_DEEP: '#2D1B36'`, `WALL_OUTER: '#36223C'`
- **木质梯阶（5 档）**：`WOOD_DARK: '#4A2B29'`, `WOOD_MID: '#6E3E2E'`, `WOOD_WARM: '#9A5D38'`, `WOOD_LIGHT: '#C5834B'`, `WOOD_GLOW: '#E6AF65'`
- **石材与地下室（4 档）**：`STONE_DARK: '#3E394F'`, `STONE_MID: '#635C73'`, `STONE_LIGHT: '#8E889E'`, `STONE_WARM: '#A8978E'`
- **圣诞红与酒馆织物（5 档）**：`RED_DARK: '#5A1E2B'`, `RED_MID: '#8C2836'`, `RED_BRIGHT: '#C93B3B'`, `PLUM_DARK: '#6A2C4A'`, `PLUM_LIGHT: '#923F61'`
- **松绿与台球绿（4 档）**：`PINE_DARK: '#1C4735'`, `PINE_MID: '#2F6E49'`, `PINE_LIGHT: '#4FA05B'`, `FELT_GREEN: '#2A8C64'`
- **黄铜、暖光与火焰（5 档）**：`BRASS_DARK: '#784B28'`, `BRASS_MID: '#B87D36'`, `FIRE_ORANGE: '#E88235'`, `CANDLE_GOLD: '#F7C65E'`, `STAR_WHITE: '#FFF4C2'`
- **雪夜冷蓝与冰泉（4 档）**：`NIGHT_BLUE: '#1E2E52'`, `SNOW_BLUE: '#38578A'`, `ICE_CYAN: '#78B2DC'`, `SNOW_WHITE: '#E8F3FF'`
- **补充家具与装饰点缀色（9 档）**：`CREAM_CLOTH: '#F2DFC4'`, `TEAL_RUG: '#27596B'`, `TEAL_LIGHT: '#468799'`, `GOLD_TRIM: '#E0A83E'`, `CHOC_BROWN: '#543026'`, `LASER_CYAN: '#5BF5E6'`, `GLASS_BLUE: '#62A3C4'`, `DARK_IRON: '#2A2736'`, `WARM_PINK: '#D97B8A'`

### 2. `src/config/layout.js` — 统一空间与 5 段切片契约
导出全局常量（供 Phase 2/3/4 严格共用）：
- `GRID_SIZE = 256`（每层像素宽/深），`GRID_CENTER = 128`，`ROOM_MIN = 24`，`ROOM_MAX = 232`
- `TOTAL_LAYERS = 160`（索引 `0..159`）
- `PIXEL_UNIT = 0.08`（1 像素对应世界宽度），`LAYER_STEP_Y = 0.0725`（每层垂直高度间隔；标高换算：`heightM = ((layer - 28) * LAYER_STEP_Y).toFixed(2)`，使 Layer 28 = `0.00 m`，Layer 0 = `-2.03 m`，Layer 159 = `+9.50 m`）
- `SEGMENTS` 数组（5 个建筑段，定义层号区间、名称与爆炸拆解垂直目标偏移量）：
  - `SEG_B1`: `{ id: 'B1', label: 'B1 隐秘地下机关酒窖', start: 0, end: 27, explodeY: -2.6 }`
  - `SEG_1F`: `{ id: '1F', label: '1F 圣诞酒馆主大厅', start: 28, end: 75, explodeY: 0.0 }`
  - `SEG_15F`: `{ id: '15F', label: '1.5F 悬空送酒环轨', start: 76, end: 91, explodeY: 1.8 }`
  - `SEG_2F`: `{ id: '2F', label: '2F 回廊与娱乐区', start: 92, end: 145, explodeY: 3.9 }`
  - `SEG_ROOF`: `{ id: 'ROOF', label: '屋顶星灯木构桁架', start: 146, end: 159, explodeY: 6.6 }`
- `CAMERA_PRESETS`：预设机位（`angleA`: yaw `45°` 西南望东北、`angleB`: yaw `-45°` 东南望西北即参考图 2/3 主视角、`treeFocus`、`stageFocus`、`poolFocus`、`cellarFocus`）。

### 3. `src/engine/pixelCanvas.js` — 高性能整数像素缓冲区
封装类 `PixelLayerBuffer(width = 256, height = 256)`，底层直接操作 `Uint8ClampedArray`（避免 Canvas2D 抗锯齿污染）：
- `setPixel(x, z, colorKeyOrHex)`（越界安全 + 整数取整）
- `clearRect(x, z, w, h)`（挖空像素，用于楼梯井/暗门/窗户开口）
- `fillRect(x, z, w, h, color, outlineColor?)`
- `fillDitherRect(x, z, w, h, colorA, colorB, mode = 'checker' | 'woodPlank' | 'diamondRug')`
- `fillCircle(cx, cz, r, color, outlineColor?)`
- `drawRing(cx, cz, rOuter, rInner, color, outlineColor?)`
- `drawLine(x0, z0, x1, z1, color)`（Bresenham 整数像素直线）
- `applyAutoOutline(outlineColor)`（为透明边界相邻的不透明像素可选描边）
- `toDataTexture()`：输出 `THREE.DataTexture`，**强制** `magFilter = THREE.NearestFilter`、`minFilter = THREE.NearestFilter`、`generateMipmaps = false`、`colorSpace = THREE.SRGBColorSpace`、`flipY = false`。

### 4. `src/engine/spriteStack.js` — 精灵堆叠核心渲染器
封装类 `SpriteStackRenderer(scene)`：
- **主轴切片栈（`mainLayers[0..159]`）**：
  - 将每层 `PixelLayerBuffer` 烘焙为水平 `PlaneGeometry(GRID_SIZE * PIXEL_UNIT, GRID_SIZE * PIXEL_UNIT)`（绕 X 轴 `-Math.PI/2` 水平放置），材质为 `MeshBasicMaterial({ map, alphaTest: 0.5, transparent: false, depthWrite: true, depthTest: true, side: THREE.DoubleSide })`。
  - 支持每帧根据 `showcaseCtrl` 状态实时更新每层的：
    - `visible`（由 `maxVisibleLayer` 剖切值、屋顶开关以及智能背墙控制）
    - `position.y`（基础高度 `layer * LAYER_STEP_Y + segmentExplodeOffsetY`）
- **独立子轴堆叠栈（`createSubAxisStack(config)`）**：
  - 允许创建独立的旋转/移动子切片组（用于阶段 2 的**自转圣诞树**、**B1 咬合齿轮组**、**悬空送酒小火车**与**可掀开暗门**），可绑定到指定建筑段 `segmentId` 同步参与爆炸拆解与剖切隐藏！
- **智能背墙切层支持**：预留 `registerWallSlices(direction: 'N'|'S'|'E'|'W', meshes)` 接口，当相机旋转时自动隐藏面向镜头的遮挡外墙，确保 360° 内部通透。

### 5. `src/engine/cameraRig.js` — 正交等轴摄影机
- 使用 `THREE.OrthographicCamera`，固定经典等轴俯角（约 `35.264°`），支持鼠标左键拖拽自由 360° 水平旋转（带平滑阻尼）、滚轮离散清晰缩放、右键拖拽平移。
- 提供 `getYawDeg()`（返回 `0..360` 标准化水平角度，供八向精灵公式使用）、`setPreset(presetName)`（平滑缓动切机位）、`setAutoOrbit(enabled)`。
- 严格设置 `renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })`，背景色 `PALETTE.BG_MIDNIGHT`，`renderer.domElement.style.imageRendering = 'pixelated'`。

### 6. `src/engine/showcaseCtrl.js` & `src/ui/hudConsole.js`
- 实现状态机驱动四大核心状态：
  - `clipLayer`（`0..159` 实时剖切）
  - `printProgress`（3D 打印模式：`0 → 160` 逐层生长，支持 `1x/2x/4x` 速度与重播）
  - `explodeTarget`（`0` 合并 ↔ `1` 五段弹簧弹性展开）
  - `roofVisible`（默认 `false` 以便俯瞰，可一键开合）、`trapdoorOpen`（暗门开合插值 `0..1`）
- 构建复古像素风半透明 HUD（右上角显示 `LAYER XXX / 160 | HEIGHT +X.XXm | YAW XXX° | FPS XX`，底部/右侧提供剖切滑块、楼层快捷按钮、3D 打印、爆炸拆解、机位预设按钮，并可折叠）。

---

## 三、阶段 1 验证场景与验收标准

在 `src/main.js` 中先编写一个**轻量程序化验证场景**（阶段 2 将无缝替换为完整酒馆）：
1. 用 `PixelLayerBuffer` 生成覆盖全部 5 个建筑段（0–159 层）的占位像素塔结构（含 B1 旋转测试齿轮子轴 + 1F/2F 楼板框 + 屋顶框），验证 160 层满载性能。
2. 在中心放置 1 个**八向 45° 调试像素人偶公告板**（8 个角度分别画上不同颜色朝向标记与数字 `0–7`），旋转镜头时验证每跨越 45° 精准切换，且能被上层切片正确遮挡。

**本阶段完成后请验证**：
- `npm install && npm run dev` 零报错启动；
- 画面像素边缘像刀切一样锐利，无丝毫模糊或抗锯齿；
- 160 层全开稳定 **60FPS**；
- 拖拽 360° 旋转、滚轮缩放、Z 轴滑块剖切、3D 打印逐层生长、五段爆炸拆解、八向调试人偶 45° 切换全部工作正常。
