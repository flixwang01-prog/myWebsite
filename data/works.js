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
      '作品同时提供三种浏览体验：支持鼠标自由旋转缩放的「互动探索模式」、配备镜头调度与 Web Audio 程序化环境声景的「电影模式」，以及预先录制归档的实录短片。'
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
      },
      {
        label: '观看实录短片',
        labelEn: 'SHOWCASE FILM',
        href: '#work=street-corner-film',
        primary: false
      }
    ],
    gallery: [
      {
        src: './works/street-corner/cover.png',
        caption: '緑の街角 — 整体等轴测场景与老榕树树冠'
      },
      {
        src: './works/street-corner/still-02.jpg',
        caption: '街角路面、废弃车辆与莲叶涌泉水塘'
      },
      {
        src: './works/street-corner/still-03.jpg',
        caption: '「喫茶みどり」街角入口与午后丁达尔光束'
      }
    ]
  },

  {
    id: 'seaside-konbini',
    index: '02',
    category: 'web3d',
    categoryLabel: 'HTML 网页建模',
    formatBadge: 'WEB 3D · THREE.JS',
    title: 'しおかぜマート',
    subtitle: 'Midsummer Dusk Seaside Konbini Diorama',
    year: '2026',
    cover: './works/seaside-konbini/cover.png',
    summary:
      '盛夏黄昏的海边便利店微缩三维场景，汇集暖光橱窗室内陈设、轻卡货车、防波堤消波块、灯塔与透明海浪。',
    overview: [
      '以仲夏暮色为氛围基调的程序化 WebGL 微缩景观：落地玻璃幕墙后是明亮温暖的便利店收银台、热食柜与自助咖啡机；门前停放着亮起微弱示宽灯的日式轻卡，后方则是通向海湾沙滩的木质阶梯与救生圈。',
      '围绕地台四周构筑了混凝土防波堤、四脚消波块（Tetrapods）以及自动旋转光束的海岸小灯塔，并结合自定义半透明树脂感海浪着色器与 UnrealBloomPass 暮光泛光。'
    ],
    tags: ['Three.js', 'WebGL', 'Cel Shading', 'UnrealBloom'],
    specs: [
      { label: '媒介形式', value: '实时交互网页 3D 微缩景观' },
      { label: '核心技术', value: 'Three.js r170 · UnrealBloomPass · Custom Toon Shader' },
      { label: '交互方式', value: '鼠标拖拽旋转 / 滚轮缩放检视海景与室内' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '进入互动场景',
        labelEn: 'INTERACTIVE',
        href: './works/seaside-konbini/index.html',
        primary: true
      }
    ],
    gallery: [
      {
        src: './works/seaside-konbini/cover.png',
        caption: 'しおかぜマート — 盛夏黄昏海边便利店立体微缩视图'
      }
    ]
  },

  {
    id: 'auto-juice-station',
    index: '03',
    category: 'solidworks',
    categoryLabel: 'SolidWorks 建模',
    formatBadge: 'SOLIDWORKS · CAD / STL',
    title: '自动果汁打包外卖站',
    subtitle: 'Automated Juice Packaging Station · 第十六届上图杯',
    year: '2026',
    cover: './works/auto-juice-station/cover.jpg',
    summary:
      '集成自动上杯、螺旋分杯压盖、锥面贴标、双杯托合流供给与自动开袋装箱的桌面级全自动饮品打包装备设计。',
    overview: [
      '针对茶饮与鲜榨果汁外卖高峰期打包痛点设计的紧凑型桌面自动化工作站（包络尺寸 980 × 640 × 720 mm）。整机采用 3030 铝型材框架与前后分区隔断结构，内部集成了四工位 DF70 分度转盘、三螺旋分盖压盖模组、自适应锥面贴标机构、双通道杯托穿梭推料台，以及负压吸盘开袋撑袋与两轴龙门机械手。',
      '工程仓库包含完整 SolidWorks 顶层装配体与 9 大子装配体（70 余个零件），详情窗口提供多角度工程图集与 Blender 渲染视图，并可直接切换至「3D 模型预览」在浏览器中 360° 交互检视去壳剖切装配体。'
    ],
    tags: ['SolidWorks', 'Mechanical CAD', 'Blender', 'STL 3D'],
    specs: [
      { label: '建模平台', value: 'SolidWorks 装配体（9 大子装配体 / 70+ 零件）' },
      { label: '整机尺寸', value: '980 × 640 × 720 mm' },
      { label: '核心机构', value: '4 工位分度转盘 · 螺旋压盖 · 锥面贴标 · 开袋装箱' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '观看 42s 工程流程演示片',
        labelEn: 'WATCH VIDEO',
        href: '#work=auto-juice-video',
        primary: true
      },
      {
        label: '查看 SolidWorks 源文件',
        labelEn: 'CAD SOURCE',
        href: 'https://github.com/flixwang01-prog/myWebsite/tree/main/works/auto-juice-station/cad',
        primary: false,
        external: true
      }
    ],
    gallery: [
      {
        src: './works/auto-juice-station/cover.jpg',
        caption: '整机外观渲染 — HMI 触控屏、急停按钮与透视亚克力视窗'
      },
      {
        src: './works/auto-juice-station/renders/Master_01_Iso_Full.png',
        caption: 'SolidWorks 整机等轴测总装配视图'
      },
      {
        src: './works/auto-juice-station/renders/Master_02_Iso_Internal_FrontRight.png',
        caption: '去壳内部机构透视图（前右视角）'
      },
      {
        src: './works/auto-juice-station/renders/Master_03_Iso_Internal_RearLeft.png',
        caption: '去壳内部机构透视图（后左视角）'
      },
      {
        src: './works/auto-juice-station/renders/Master_05_Top_Internal.png',
        caption: '顶视内部布局（分度转盘 / 杯托供料 / 打包工位分区）'
      },
      {
        src: './works/auto-juice-station/renders/blender_0735.jpg',
        caption: '内部细节特写 — 龙门双杯夹爪、星轮分托机构与防烫杯套栈'
      },
      {
        src: './works/auto-juice-station/renders/blender_0430.jpg',
        caption: '锥面贴标机构与分度转盘工位特写'
      },
      {
        src: './works/auto-juice-station/renders/blender_0860.jpg',
        caption: '负压开袋撑袋与外卖纸袋输出工位'
      },
      {
        src: './works/auto-juice-station/renders/Sub_02_Rotary_Indexing.png',
        caption: '子装配体 02 — DF70 四工位分度转盘模组'
      },
      {
        src: './works/auto-juice-station/renders/Sub_03_Capping_Module.png',
        caption: '子装配体 03 — 螺旋分盖与浮动压盖模组'
      },
      {
        src: './works/auto-juice-station/renders/Sub_04_Labeling_Module.png',
        caption: '子装配体 04 — 锥面贴标机构模组'
      },
      {
        src: './works/auto-juice-station/renders/Sub_07_Transfer_Lowering.png',
        caption: '子装配体 07 — 两轴龙门移载与双杯夹爪模组'
      }
    ],
    model3d: {
      src: './works/auto-juice-station/assembly.stl',
      format: 'stl',
      zUp: false,
      background: '#EAE8E1'
    }
  },

  {
    id: 'auto-juice-video',
    index: '04',
    category: 'video',
    categoryLabel: '视频影像',
    formatBadge: 'MOTION · 1080P VIDEO',
    title: '自动果汁打包外卖站 · 工程流程演示片',
    subtitle: '42s Industrial Process Animation',
    year: '2026',
    cover: './works/auto-juice-station/video-poster.jpg',
    summary:
      '基于 SolidWorks 模型导入 Blender 构建的 42 秒全流程工程动画短片，完整演示单/双杯切换打包动作与信息可视化 HUD。',
    overview: [
      '通过 Python 脚本在 Blender 中重建全套 SolidWorks 装配体关节运动、材质灯光与相机运镜，完整呈现从入杯测高、螺旋压盖、锥面贴标、杯托输送、双杯抓取到开袋装箱出料的连续作业节拍。',
      '成片包含机械透视剖切镜头、关键机构标注 HUD 叠层以及同步定制的 42 秒轻电子背景配乐。'
    ],
    tags: ['Blender', 'SolidWorks', 'Motion', 'HUD Design'],
    specs: [
      { label: '成片规格', value: '1920 × 1080 · 30fps · 42s' },
      { label: '制作管线', value: 'SolidWorks STL + Blender Python 动画 + 原创配乐' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '查看 SolidWorks 装配体与 3D 预览',
        labelEn: 'VIEW CAD',
        href: '#work=auto-juice-station',
        primary: false
      }
    ],
    video: {
      type: 'local',
      src: './works/auto-juice-station/animation.mp4',
      poster: './works/auto-juice-station/video-poster.jpg'
    }
  },

  {
    id: 'street-corner-film',
    index: '05',
    category: 'video',
    categoryLabel: '视频影像',
    formatBadge: 'REALTIME CAPTURE · VIDEO',
    title: '緑の街角 · 电影级运镜实录短片',
    subtitle: 'Reclaimed Street Corner Cinematic Film',
    year: '2026',
    cover: './works/street-corner/still-02.jpg',
    summary:
      '由「緑の街角」实时 WebGL 场景电影模式直录而成的 45 秒运镜短片，配合程序化合成的微风、水滴与鸟鸣声景。',
    overview: [
      '将程序化 Three.js 场景中的多段电影镜头调度（全景俯瞰、街角水塘推近、咖啡店室内穿行、天桥与老榕树仰望）与 Web Audio API 实时生成的环境声景同步录制成片。',
      '既可直接在当前窗口流畅观看高清实录版本，也可切换至实时交互网页版自由探索细节。'
    ],
    tags: ['Three.js Cinema', 'WebGL Capture', 'Web Audio', 'Short Film'],
    specs: [
      { label: '成片规格', value: '1920 × 1080 · 30fps · 45s' },
      { label: '制作方式', value: 'Three.js 实时运镜录制 + Web Audio 程序化声景' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '查看交互网页建模版',
        labelEn: 'VIEW WEB 3D',
        href: '#work=street-corner',
        primary: false
      },
      {
        label: '启动浏览器电影模式',
        labelEn: 'LIVE CINEMA',
        href: './works/street-corner/cinema.html',
        primary: false
      }
    ],
    video: {
      type: 'local',
      src: './works/street-corner/showcase.mp4',
      poster: './works/street-corner/still-02.jpg'
    }
  }

  /* ============================================================================
   * 新增作品模板参考（取消注释并填入真实路径即可在导航页自动展示）
   * ============================================================================ */

  /*
  // 1) HTML 网页建模模板 (category: 'web3d')
  ,{
    id: 'my-web-scene',
    index: '06',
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
    index: '07',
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
    index: '08',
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
