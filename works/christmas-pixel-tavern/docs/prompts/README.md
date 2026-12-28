# 3D 像素圣诞奇幻酒馆 — AI 编程提示词工程套件

> **灵感来源**：B 站视频 [如何让像素画拥有3D效果？gpt6.3 Astra来演示教学 (BV1fPS8zREuU)](https://www.bilibili.com/video/BV1fPS8zREuU/)（UP 主：小小妮子欢乐多）  
> **核心技法**：精灵堆叠（Sprite Stacking / 160 层水平像素切片） + 八向 45° 角色精灵（造型/动作解耦）  
> **大胆升级**：B1 隐秘地下机关酒窖 + 穿层机械自转圣诞树 + 1.5F 悬空送酒环轨小火车 + 四大剖面演出模式（3D 打印生长 / 五段爆炸拆解 / 实时 Z 轴剖切 / 多机位微距）

---

## 文件结构与使用策略

本套件提供**两种执行路线**，你可以根据所用 AI 编程助手的上下文容量和单次输出上限自由选择：

| 文件 | 用途 | 适用场景 |
| :--- | :--- | :--- |
| [00_MASTER_PROMPT.md](./00_MASTER_PROMPT.md) | **完整总提示词（Master Prompt）** | 一次性发给强代理型编程 AI（如 Antigravity / Claude Code / Codex / Cursor Agent / GPT 强推理模型），或作为项目级系统设计说明书（`SPEC.md`）。 |
| [01_PHASE1_ENGINE_CORE.md](./01_PHASE1_ENGINE_CORE.md) | **阶段 1：渲染引擎与验证台** | **强烈推荐的渐进式路线第 1 步**：先跑通 60FPS 精灵堆叠内核、360° 共轴旋转、八向 45° 切面算法和剖面控制器骨架。 |
| [02_PHASE2_TAVERN_SLICES.md](./02_PHASE2_TAVERN_SLICES.md) | **阶段 2：160 层酒馆切片与空间奇观** | 渐进式路线第 2 步：填充 B1 地下齿轮酒窖、1F 酒馆大厅、1.5F 悬空环轨与自转圣诞树、2F 娱乐回廊、顶层星灯桁架。 |
| [03_PHASE3_CHARACTERS_8DIR.md](./03_PHASE3_CHARACTERS_8DIR.md) | **阶段 3：八向角色与 52 人生态** | 渐进式路线第 3 步：实现造型×动作解耦的 8 向像素人物引擎、9 套复用动作、52 位客人与店员精确落位与依次入场演出。 |
| [04_PHASE4_SPECTACLE_POLISH.md](./04_PHASE4_SPECTACLE_POLISH.md) | **阶段 4：剖面演出与氛围终极抛光** | 渐进式路线第 4 步：补齐 3D 打印激光扫层 HUD、五段弹性爆炸视图、地板暗门机关动画、小火车巡航、壁炉火光/窗外飘雪与多机位镜头。 |

---

## 推荐执行方式（如何获得最高成片率）

### 路线 A：四阶段渐进式生成（推荐，成片最精致）
1. 在你的 AI 编程工具中新建空目录 `christmas-pixel-tavern/`。
2. **第 1 轮**：复制 `01_PHASE1_ENGINE_CORE.md` 中「可复制提示词正文」发送给 AI；运行 `npm run dev` 验证画面能 60FPS 旋转且像素锐利无模糊。
3. **第 2 轮**：在同一对话中发送 `02_PHASE2_TAVERN_SLICES.md` 正文，并**附上你保存的 3 张参考截图**，让 AI 对齐暖色调与家具密度；运行验收 B1/1F/1.5F/2F/屋顶全部切片与剖面滑块。
4. **第 3 轮**：发送 `03_PHASE3_CHARACTERS_8DIR.md` 正文；运行验收 52 位角色是否随视角每 45° 切换朝向、且被二楼护栏/吧台正确遮挡。
5. **第 4 轮**：发送 `04_PHASE4_SPECTACLE_POLISH.md` 正文；运行验收 3D 打印生长、爆炸拆解、暗门开关、旋转圣诞树与悬空送酒小火车完整演出。

### 路线 B：一镜到底全量生成
- 若使用支持长程自主多文件编写的 Agent（例如 Antigravity 搭配 `/goal` 或 `/boost`），可直接把 `00_MASTER_PROMPT.md` 全文 + 3 张参考图一次性交给 Agent，让它按内部里程碑自主完成编码、启动开发服务器并用浏览器逐项验收。

---

## 常见问题与一键纠偏话术（Anti-Drift Rescue Prompts）

如果在生成过程中发现大模型“偷懒”或偏离了像素画 3D 美学，直接复制下面对应的纠偏句发送即可：

### 1. AI 偷懒用普通 Three.js 彩色方块 / 圆柱代替了精灵堆叠
> **纠偏话术**：
> 「你目前在场景中直接使用了 `BoxGeometry` / `CylinderGeometry` 拼装家具，这违背了核心要求。请严格改回 **Sprite Stacking（水平像素切片堆叠）**：所有建筑、墙体、家具、壁炉、吧台、楼梯和地下齿轮必须绘制到 `160` 层 `256×256` 离屏像素切片缓冲区中，再以 `NearestFilter` + `alphaTest: 0.5` 的正交堆叠平面渲染，不允许出现平滑斜坡几何体或连续 Phong 渐变。」

### 2. 像素画面发糊、出现锯齿闪烁或颜色脏乱
> **纠偏话术**：
> 「请检查像素画质约束：(1) 所有 `CanvasTexture` / `DataTexture` 必须设置 `magFilter = NearestFilter`、`minFilter = NearestFilter`、`generateMipmaps = false`；(2) WebGLRenderer 关闭 `antialias` 并设置 `canvas.style.imageRendering = 'pixelated'`；(3) 严格限制全场景仅使用 `palette.js` 中定义的 40 色圣诞暖调色盘，并为木地板/墙面/屋顶增加 1px 深紫褐像素轮廓线与棋盘格抖动纹理（Dithering）。」

### 3. 一楼人物穿透二楼地板，或角色旋转时没有 45° 切面
> **纠偏话术**：
> 「请检查角色深度与朝向：(1) 角色网格必须开启 `depthTest: true`、`depthWrite: true` 和 `alphaTest: 0.5`，其 Y 轴脚底坐标严格对齐所属楼层的切片世界高度（且在爆炸视图开启时叠加同楼段的 `explodeOffsetY`）；(2) 在渲染循环中每帧根据 `dirIndex = Math.round(((cameraYawDeg - char.facingDeg) % 360 + 360) % 360 / 45) % 8` 切换角色 UV 偏移，并在调试面板显示当前视角角度与朝向索引。」

### 4. 室内太暗或缺乏参考图那种“暖融融圣诞酒馆”氛围
> **纠偏话术**：
> 「请增强参考图的暖光氛围层次：将环境背景设为深午夜靛紫 `#161224`，在壁炉、圣诞树、吧台蜡烛和二楼台球三吊灯周围绘制分层像素阶梯暖光晕（琥珀金 `#F6C86E` → 暖橙 `#DF853E`，通过像素圆点/低透明度暖色切层叠加，不要用模糊的大面积高斯光斑），窗外统一采用冷蓝雪夜 `#2F4878` + 飘落白雪像素点，形成强烈的冷暖对比。」
