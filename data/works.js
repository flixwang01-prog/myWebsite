/**
 * 作品分类与作品清单配置
 * 新增作品只需将文件放入 works/<项目目录>/，并在此文件 WORKS 数组中添加一项即可。
 */

export const CATEGORIES = [
  {
    id: 'all',
    label: '全部',
    labelEn: 'ALL',
    description: '按时间与媒介归档的全部已收录作品'
  },
  {
    id: 'web3d',
    label: 'HTML 网页建模',
    labelEn: 'WEB 3D',
    description: '基于浏览器与 Three.js 的实时交互三维场景',
    emptyTitle: 'HTML 网页建模作品整理中',
    emptySubtitle: 'CURATING REAL-TIME WEB 3D SCENES',
    emptyNote: '即将收录更多可直接于浏览器内实时渲染与交互的网页三维场景。'
  },
  {
    id: 'solidworks',
    label: 'SolidWorks 建模',
    labelEn: 'SOLIDWORKS CAD',
    description: '机械结构、工业造型渲染图集与交互式 3D 模型预览',
    emptyTitle: 'SolidWorks 作品策展筹备中',
    emptySubtitle: 'CURATING CAD & INDUSTRIAL MODELS',
    emptyNote: '即将收录机械装配体、工业造型高清渲染图与支持浏览器旋转查看的 STL / GLB 交互模型。'
  },
  {
    id: 'video',
    label: '视频影像',
    labelEn: 'VIDEO',
    description: '动态视觉演示、剪辑短片与光影实验',
    emptyTitle: '影像作品策展筹备中',
    emptySubtitle: 'CURATING MOTION & FILMS',
    emptyNote: '即将收录动态演示、渲染成片与影像短片，支持在页面内直接流畅播放。'
  }
];

export const WORKS = [
  {
    id: 'street-corner',
    index: '01',
    category: 'web3d',
    categoryLabel: 'HTML 网页建模',
    formatBadge: 'WEB 3D · THREE.JS',
    title: '緑の街角',
    subtitle: 'Reclaimed Street Corner Diorama',
    year: '2026',
    cover: './works/street-corner/cover.png',
    summary:
      '一座被自然重新占领的日式街角微缩三维场景，融合程序化建筑、垂枝榕树、溪流水波与电影级自动运镜。',
    overview: [
      '完全使用纯原生 JavaScript 与 Three.js (r170) 程序化构建的实时三维微缩街角，不依赖外部模型资产，所有建筑外立面、室内陈设、老榕树气根、破碎路面与涌泉水波均由代码实时生成。',
      '作品同时提供两种浏览方式：支持鼠标自由旋转缩放的「互动探索模式」，以及配备镜头调度、泛光与日系胶片调色、程序化环境声景的「电影模式」。'
    ],
    tags: ['Three.js', 'WebGL', 'Procedural 3D', 'Web Audio'],
    specs: [
      { label: '媒介形式', value: '实时交互网页 3D / 电影运镜' },
      { label: '核心技术', value: 'Three.js r170 · GLSL Shader · Web Audio API' },
      { label: '交互方式', value: '拖拽旋转 / 滚轮缩放 / 电影模式 Space 播放' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '进入互动场景',
        labelEn: 'INTERACTIVE',
        href: './works/street-corner/index.html',
        primary: true
      },
      {
        label: '观看电影模式',
        labelEn: 'CINEMA MODE',
        href: './works/street-corner/cinema.html',
        primary: false
      }
    ],
    gallery: [
      {
        src: './works/street-corner/cover.png',
        caption: '緑の街角 — 实时 WebGL 场景视图'
      }
    ]
  }

  /* ============================================================================
   * 新增作品模板参考（取消注释并填入真实路径即可在导航页自动展示）
   * ============================================================================ */

  /*
  // 1) HTML 网页建模模板 (category: 'web3d')
  ,{
    id: 'my-web-scene',
    index: '02',
    category: 'web3d',
    categoryLabel: 'HTML 网页建模',
    formatBadge: 'WEB 3D · HTML5',
    title: '作品中文标题',
    subtitle: 'English Project Subtitle',
    year: '2026',
    cover: './works/my-web-scene/cover.png',
    summary: '简短的一句话作品描述，展示在首页画廊卡片中。',
    overview: [
      '详情浮层第一段说明：设计背景、建模思路或交互亮点。',
      '详情浮层第二段说明：技术实现细节与运行环境说明。'
    ],
    tags: ['Three.js', 'GLSL', 'Interactive'],
    specs: [
      { label: '媒介形式', value: '网页实时渲染' },
      { label: '交互方式', value: '鼠标拖拽 / 滚轮缩放' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '打开全屏体验',
        labelEn: 'LAUNCH',
        href: './works/my-web-scene/index.html',
        primary: true
      }
    ],
    gallery: [
      { src: './works/my-web-scene/cover.png', caption: '场景总览截图' }
    ]
  }
  */

  /*
  // 2) SolidWorks 建模模板 (category: 'solidworks')
  // 同时支持高清渲染图集 (gallery) 与可交互旋转 3D 模型 (model3d，支持 .stl / .glb / .gltf)
  ,{
    id: 'my-cad-assembly',
    index: '02',
    category: 'solidworks',
    categoryLabel: 'SolidWorks 建模',
    formatBadge: 'SOLIDWORKS · CAD / STL',
    title: '精密机械传动机构',
    subtitle: 'Planetary Gear Reducer Assembly',
    year: '2026',
    cover: './works/my-cad-assembly/render-01.png',
    summary: '基于 SolidWorks 设计的参数化行星齿轮减速机构，包含完整零件装配与材质渲染。',
    overview: [
      '使用 SolidWorks 完成全部核心零件建模、公差配合检查与工程装配。',
      '可在详情窗口中切换浏览高清 KeyShot 渲染图集，或直接在浏览器内 360° 交互旋转查看 3D 几何体。'
    ],
    tags: ['SolidWorks', 'KeyShot', 'Mechanical CAD', 'STL'],
    specs: [
      { label: '建模软件', value: 'SolidWorks 2024' },
      { label: '渲染方式', value: 'KeyShot Studio 金属拉丝材质' },
      { label: '模型格式', value: 'STL / GLB 实时 3D 预览' },
      { label: '归档年份', value: '2026' }
    ],
    gallery: [
      { src: './works/my-cad-assembly/render-01.png', caption: '等轴测装配渲染图' },
      { src: './works/my-cad-assembly/render-02.png', caption: '爆炸视图与内部结构' }
    ],
    model3d: {
      src: './works/my-cad-assembly/model.stl', // 支持 .stl / .glb / .gltf
      format: 'stl', // 可选 'stl' | 'glb' | 'gltf'（不填也可自动按扩展名识别）
      background: '#EAE8E1'
    }
  }
  */

  /*
  // 3) 视频影像模板 (category: 'video')
  // 支持本地视频文件 (type: 'local') 或 B站/YouTube 嵌入链接 (type: 'embed')
  ,{
    id: 'my-motion-film',
    index: '03',
    category: 'video',
    categoryLabel: '视频影像',
    formatBadge: 'MOTION · 4K VIDEO',
    title: '光影结构短片实验',
    subtitle: 'Light & Mechanism Short Reel',
    year: '2026',
    cover: './works/my-motion-film/poster.jpg',
    summary: '结合三维渲染镜头与节奏剪辑的短片演示，探索机械运动与光影质感。',
    overview: [
      '展示作品剪辑结构、镜头调度与声音设计思路。'
    ],
    tags: ['Motion', 'Blender', 'Editing'],
    specs: [
      { label: '成片规格', value: '1080p / 60fps' },
      { label: '归档年份', value: '2026' }
    ],
    video: {
      type: 'local', // 本地 MP4/WebM 用 'local'；B站/YouTube 外链播放器用 'embed'
      src: './works/my-motion-film/demo.mp4',
      poster: './works/my-motion-film/poster.jpg'
      // 若使用 B站嵌入示例：
      // type: 'embed',
      // src: 'https://player.bilibili.com/player.html?bvid=BVxxxxxxxx&page=1&high_quality=1&autoplay=0'
    }
  }
  */
];
