# Flix Wang — 个人作品导航页（Studio Archive）

一个**零构建（Zero-Build）纯静态**个人作品集与创作导航页，采用现代工业设计画廊极简风格，可直接托管于 **GitHub Pages**。支持长期持续归档 **HTML 网页 3D 建模**、**SolidWorks 工程与工业建模**（渲染图集 + 浏览器内交互式 3D 预览）及 **视频影像作品**。

---

## 目录结构

```text
myWebsite/
├── index.html                  # 个人作品导航页入口（画廊主页 + 统一作品详情浮层）
├── data/
│   ├── site.js                 # 个人署名、定位宣言、关于文本与外链配置
│   └── works.js                # 作品分类与作品清单（新增/编辑作品只需改此文件）
├── assets/
│   ├── css/
│   │   └── styles.css          # 画廊排版、色彩令牌与响应式样式
│   └── js/
│       ├── app.js              # 导航筛选、详情浮层、视频/图集/深链路由逻辑
│       ├── modelViewer.js      # 基于 Three.js 的工作室光影 3D 交互预览器
│       └── stlLoader.js        # 零外部依赖的 Binary / ASCII STL 解析器
├── vendor/
│   └── three/                  # 本地打包的 Three.js r170 核心与常用控制器
├── works/
│   ├── street-corner/          # 作品 01：緑の街角（互动探索、电影模式与 45s 实录视频）
│   ├── seaside-konbini/        # 作品 02：しおかぜマート（盛夏黄昏海边便利店 3D 场景）
│   └── auto-juice-station/     # 作品 03：自动果汁打包外卖站（渲染图、42s 演示视频、STL 3D 与 CAD）
└── README.md                   # 维护与上传指南
```

---

## 一、修改个人信息与联系方式

打开 [`data/site.js`](data/site.js)，直接编辑 `SITE_CONFIG` 对象即可：

- `brand` / `brandSub`：顶部栏品牌署名与副标题
- `heroTitle` / `heroSubtitle` / `heroBio`：首页主标题与个人定位简介
- `aboutTitle` / `aboutText` / `disciplines`：页脚“关于”模块内容
- `links`：GitHub、邮箱（`mailto:...`）、Bilibili、YouTube 等个人外链（取消注释即可生效）

---

## 二、新增作品指南

每次新增作品，只需要两步：
1. 在 `works/<作品英文目录名>/` 下放入作品文件（网页、图片、`.stl` / `.glb`、`.mp4` 等）
2. 在 [`data/works.js`](data/works.js) 的 `WORKS` 数组中添加一条配置对象并提交推送。

### 1. 添加「HTML 网页建模」作品 (`category: 'web3d'`)

将网页建模项目文件夹放到 `works/my-web-scene/`（如果用到公共的 Three.js r170，可在子页面的 `<script type="importmap">` 中引用 `../../vendor/three/build/three.module.js`），并在 `WORKS` 中加入：

```js
{
  id: 'my-web-scene',
  index: '02',
  category: 'web3d',
  categoryLabel: 'HTML 网页建模',
  formatBadge: 'WEB 3D · THREE.JS',
  title: '作品中文标题',
  subtitle: 'English Subtitle',
  year: '2026',
  cover: './works/my-web-scene/cover.png',
  summary: '一句话作品简介，显示在首页画廊卡片。',
  overview: [
    '详情页第一段介绍。',
    '详情页第二段介绍。'
  ],
  tags: ['Three.js', 'WebGL', 'Interactive'],
  specs: [
    { label: '媒介形式', value: '网页实时三维场景' },
    { label: '归档年份', value: '2026' }
  ],
  actions: [
    {
      label: '进入互动场景',
      labelEn: 'LAUNCH',
      href: './works/my-web-scene/index.html',
      primary: true
    }
  ],
  gallery: [
    { src: './works/my-web-scene/cover.png', caption: '场景总览视图' }
  ]
}
```

### 2. 添加「SolidWorks 建模」作品 (`category: 'solidworks'`)

支持 **高清渲染图集**（`gallery`）、**配套演示视频**（`video`）和 **交互式 3D 模型**（`model3d`，直接支持 SolidWorks 导出的 `.stl` 文件，也支持 `.glb` / `.gltf`）。配置后，详情窗顶部会自动显示「渲染图集 / 演示视频 / 3D 模型预览」切换标签，在同一作品内完整呈现。

> 提示：在 SolidWorks 中选择 `另存为 -> STL (*.stl)` 时，建议勾选「二进制（Binary）」并将精度设为适中，控制单文件体积在 20 MB 以内以获得最流畅的网页加载速度；`web3d` 与 `solidworks` 作品均可直接附加 `video` 字段来合并展示对应的演示片。

```js
{
  id: 'planetary-gear',
  index: '03',
  category: 'solidworks',
  categoryLabel: 'SolidWorks 建模',
  formatBadge: 'SOLIDWORKS · CAD / STL',
  title: '行星齿轮减速箱装配体',
  subtitle: 'Planetary Gear Reducer',
  year: '2026',
  cover: './works/planetary-gear/render-01.png',
  summary: '基于 SolidWorks 完成的精密行星减速器全套结构设计、工程配合与渲染表现。',
  overview: [
    '涵盖太阳轮、行星架、内齿圈与壳体配合的完整参数化建模。'
  ],
  tags: ['SolidWorks', 'KeyShot', 'STL 3D'],
  specs: [
    { label: '建模软件', value: 'SolidWorks 2024' },
    { label: '模型预览', value: '支持浏览器 360° 旋转 / 线框切换' },
    { label: '归档年份', value: '2026' }
  ],
  gallery: [
    { src: './works/planetary-gear/render-01.png', caption: '整机等轴测渲染图' },
    { src: './works/planetary-gear/render-02.png', caption: '爆炸视图与内部啮合结构' }
  ],
  model3d: {
    src: './works/planetary-gear/assembly.stl', // 支持 .stl / .glb / .gltf
    format: 'stl',
    zUp: true, // 若模型在页面中躺倒了可设为 false
    background: '#EAE8E1'
  }
}
```

### 3. 添加独立「视频影像」作品 (`category: 'video'`)

适用于**无对应建模工程**的独立视频短片或剪辑作品（如是已有建模作品的配套演示视频，请直接将 `video` 字段写在对应建模作品里即可）。支持直接托管在仓库内的 MP4/WebM 视频（适合几十 MB 以内的短片），或直接嵌入 Bilibili / YouTube 播放器（适合大体积高清视频，加载速度最快）：

```js
{
  id: 'mechanism-reel',
  index: '04',
  category: 'video',
  categoryLabel: '视频影像',
  formatBadge: 'MOTION · VIDEO',
  title: '机构运动与光影渲染短片',
  subtitle: 'Mechanism & Lighting Reel',
  year: '2026',
  cover: './works/mechanism-reel/poster.jpg',
  summary: '展示机械运动仿真与材质光影变化的短片作品。',
  overview: ['剪辑节奏与渲染管线说明。'],
  tags: ['Motion', 'Render', 'Video'],
  specs: [
    { label: '成片规格', value: '1080p · 60fps' },
    { label: '归档年份', value: '2026' }
  ],
  video: {
    // 方式 A：仓库内本地视频
    type: 'local',
    src: './works/mechanism-reel/demo.mp4',
    poster: './works/mechanism-reel/poster.jpg'

    // 方式 B：B站 / YouTube 嵌入播放器（将上方改为以下两行即可）
    // type: 'embed',
    // src: 'https://player.bilibili.com/player.html?bvid=BVxxxxxxxx&page=1&high_quality=1&autoplay=0'
  }
}
```

---

## 三、开启 GitHub Pages 发布

1. 进入 GitHub 仓库的 **Settings → Pages**
2. **Source** 选择 `Deploy from a branch`
3. **Branch** 选择 `main`，目录选择 `/ (root)`，点击 **Save**
4. 等待 1~2 分钟，即可通过 `https://flixwang01-prog.github.io/myWebsite/` 访问你的个人作品导航页。
