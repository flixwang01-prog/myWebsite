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
    label: 'Web 3D 场景',
    labelEn: 'WEB 3D',
    description: '基于浏览器与 Three.js 的实时交互三维场景',
    emptyTitle: 'Web 3D 场景作品整理中',
    emptySubtitle: 'CURATING REAL-TIME WEB 3D SCENES',
    emptyNote: '即将收录更多可直接于浏览器内实时渲染与交互的网页三维场景。'
  },
  {
    id: 'shader',
    label: 'WebGL 着色器',
    labelEn: 'SHADER',
    description: '基于 WebGL / GLSL 的实时 2D 着色器实验与交互视觉场景',
    emptyTitle: 'WebGL 着色器作品整理中',
    emptySubtitle: 'CURATING WEBGL & GLSL SHADERS',
    emptyNote: '用于收录基于 GLSL 片元着色器、像素风场与交互视觉的网页实时作品。'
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
    description: '独立剪辑短片与动态影像作品',
    emptyTitle: '独立影像作品策展筹备中',
    emptySubtitle: 'CURATING STANDALONE FILMS & MOTION',
    emptyNote: '用于收录独立影像短片、剪辑与视觉实验作品（各建模项目的配套演示视频已整合至对应作品详情页内观看）。'
  },
  {
    id: 'design',
    label: '视觉与品牌设计',
    labelEn: 'DESIGN',
    description: '品牌视觉识别、LOGO 配色规范、矢量图形与平面设计作品',
    emptyTitle: '视觉与品牌设计作品整理中',
    emptySubtitle: 'CURATING BRAND & VISUAL DESIGN',
    emptyNote: '用于收录品牌 LOGO、色彩体系、矢量图形与延展视觉设计作品。'
  }
];

export const WORKS = [
  {
    id: 'street-corner',
    index: '01',
    category: 'web3d',
    categoryLabel: 'Web 3D 场景',
    formatBadge: 'WEB 3D · THREE.JS · VIDEO',
    title: '緑の街角',
    subtitle: 'Reclaimed Street Corner Diorama',
    year: '2026',
    cover: './works/street-corner/cover-plate.jpg',
    summary:
      '被自然重新占领的日式街角微缩场景，融合程序化建筑、老榕树、溪流水波与实录短片。',
    overview: [
      '完全使用纯原生 JavaScript 与 Three.js (r170) 程序化构建的实时三维微缩街角，不依赖外部模型资产，所有建筑外立面、室内陈设、老榕树气根、破碎路面与涌泉水波均由代码实时生成。',
      '同一作品页面内集成多种浏览体验：除了多角度剧照、鼠标自由拖拽探索的「互动场景」与实时「电影模式」外，还可直接在上方切换至「演示视频」观看 45 秒全流程实录短片。'
    ],
    tags: ['Three.js', 'WebGL', 'Procedural 3D', 'Web Audio', 'Showcase Video'],
    specs: [
      { label: '媒介形式', value: '实时交互网页 3D / 电影运镜 / 实录短片' },
      { label: '核心技术', value: 'Three.js r170 · GLSL Shader · Web Audio API' },
      { label: '实录短片', value: '1920 × 1080 · 30fps · 45s（页内直接播放）' },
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
        label: '播放 45s 实录视频',
        labelEn: 'VIDEO',
        stageTab: 'video',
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
    ],
    video: {
      type: 'local',
      src: './works/street-corner/showcase.mp4',
      poster: './works/street-corner/still-02.jpg',
      tabLabel: '演示视频 · VIDEO'
    }
  },

  {
    id: 'seaside-konbini',
    index: '02',
    category: 'web3d',
    categoryLabel: 'Web 3D 场景',
    formatBadge: 'WEB 3D · THREE.JS',
    title: 'しおかぜマート',
    subtitle: 'Midsummer Dusk Seaside Konbini Diorama',
    year: '2026',
    cover: './works/seaside-konbini/cover.png',
    summary:
      '盛夏黄昏的海边便利店微缩场景，呈现暖光橱窗室内、轻卡货车、消波块与透明海浪。',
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
    formatBadge: 'SOLIDWORKS · 3D · VIDEO',
    title: '自动果汁打包外卖站',
    subtitle: 'Automated Juice Packaging Station',
    year: '2026',
    cover: './works/auto-juice-station/cover.jpg',
    summary:
      '集成上杯、压盖、贴标、杯托合流与开袋装箱流程的桌面级全自动饮品打包装备。',
    overview: [
      '针对茶饮与鲜榨果汁外卖高峰期打包痛点设计的紧凑型桌面自动化工作站（包络尺寸 980 × 640 × 720 mm）。整机采用 3030 铝型材框架与前后分区隔断结构，内部集成了四工位 DF70 分度转盘、三螺旋分盖压盖模组、自适应锥面贴标机构、双通道杯托穿梭推料台，以及负压吸盘开袋撑袋与两轴龙门机械手。',
      '本作品整合了完整工程展示内容：可在上方标签页自由切换浏览 12 张 SolidWorks / Blender 工程渲染图集、观看 42 秒全流程工程动作动画（含 HUD 标注与原创配乐），或直接进入「3D 模型预览」360° 交互检视去壳剖切装配体。'
    ],
    tags: ['SolidWorks', 'Mechanical CAD', 'Blender Animation', 'STL 3D'],
    specs: [
      { label: '关联项目', value: '第十六届上图杯 · 机械结构设计' },
      { label: '建模平台', value: 'SolidWorks 装配体（9 大子装配体 / 70+ 零件）' },
      { label: '整机尺寸', value: '980 × 640 × 720 mm' },
      { label: '核心机构', value: '4 工位转盘 · 螺旋压盖 · 贴标 · 开袋装箱' },
      { label: '演示视频', value: '1920 × 1080 · 30fps · 42s 工程流程动画' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '播放 42s 工程演示视频',
        labelEn: 'VIDEO',
        stageTab: 'video',
        primary: true
      },
      {
        label: '3D 模型交互预览',
        labelEn: '3D VIEW',
        stageTab: 'model3d',
        primary: false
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
    video: {
      type: 'local',
      src: './works/auto-juice-station/animation.mp4',
      poster: './works/auto-juice-station/video-poster.jpg',
      tabLabel: '演示视频 · VIDEO'
    },
    model3d: {
      src: './works/auto-juice-station/assembly.stl',
      format: 'stl',
      zUp: false,
      background: '#17191e',
      color: '#d4d7dc'
    }
  },

  {
    id: 'wujiaochang-logo',
    index: '04',
    category: 'design',
    categoryLabel: '品牌视觉设计',
    formatBadge: 'BRAND · SVG · COLOR SYSTEM',
    title: '创领五角场品牌LOGO填色设计',
    subtitle: 'Innovation Leads Wujiaochang — Brand Color System',
    year: '2026',
    cover: './works/wujiaochang-logo/scheme-main-wucaizhiju.png',
    summary:
      '紧扣五角场“彩蛋”地标与五大创新方向，保留原线稿呈献《五彩智聚》主推方案、两套备选及完整色值规范。',
    overview: [
      '紧扣五角场“彩蛋”地标与五大方向，在严格保留原线稿结构的基础上，呈献主推方案《五彩智聚·创领未来》与两套差异化备选方案。主推方案以五条环带对应五大内涵：科创深蓝锚定“创新策源地”，首发橙红彰显“创业首发站”活力，琥珀金激活商圈“创流引力场”，智服青碧诠释“创服新E站”温度，灵感幻紫融汇大学路“创作灵感源”。',
      '中心网格由青蓝渐跃至橙金、文字采用杨浦墨蓝规范，兼顾高辨识度与延展美感；另附科技向《智算星河》与人文向《书香潮涌》两套备选方案及完整的 HEX / RGB / CMYK 标准色值表与 SVG 矢量源文件，可延展至徽章、帆布袋、赛事导视及数字媒体等文创场景。'
    ],
    tags: ['Brand Identity', 'Color System', 'SVG Vector', 'Visual Design'],
    specs: [
      { label: '征集主题', value: '五角场街道社区营商办 · 品牌 LOGO 填色设计' },
      { label: '方案构成', value: '主推《五彩智聚》+ 备选《智算星河》《书香潮涌》' },
      { label: '交付规格', value: 'A4 300dpi 效果图 · SVG 矢量源文件 · 标准色值表' },
      { label: '延展场景', value: '徽章 / 帆布袋 / 赛事导视 / 数字媒体' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '查看标准色值表 (PDF)',
        labelEn: 'COLOR PDF',
        href: './works/wujiaochang-logo/color-palette.pdf',
        primary: true,
        external: true
      },
      {
        label: '查看 SVG 矢量源文件',
        labelEn: 'SVG SOURCE',
        href: 'https://github.com/flixwang01-prog/myWebsite/tree/main/works/wujiaochang-logo/svg',
        primary: false,
        external: true
      }
    ],
    gallery: [
      {
        src: './works/wujiaochang-logo/scheme-main-wucaizhiju.png',
        caption: '主推方案《五彩智聚·创领未来》— 五条环带分应五大创新方向'
      },
      {
        src: './works/wujiaochang-logo/scheme-alt1-zhisuanxinghe.png',
        caption: '备选方案一《智算星河·青蓝领航》— 人工智能与智慧平台科技向配色'
      },
      {
        src: './works/wujiaochang-logo/scheme-alt2-shuxiangchaoyong.png',
        caption: '备选方案二《书香潮涌·人文暖阳》— 文创商圈与双创大赛人文向配色'
      },
      {
        src: './works/wujiaochang-logo/color-palette.png',
        caption: '标准色值规范表 — 三套方案完整 HEX / RGB / CMYK 色值对照'
      }
    ]
  },

  {
    id: 'wind-flower-sea',
    index: '05',
    category: 'shader',
    categoryLabel: 'WebGL 着色器',
    formatBadge: 'WEBGL 2D · GLSL SHADER',
    title: '风吹花海设计',
    subtitle: 'Wind-Swept Flower Valley — Single-Image 2D GLSL Shader',
    year: '2026',
    cover: './works/wind-flower-sea/cover.png',
    summary:
      '仅凭 1 张单图与外扩灰度遮罩驱动 5,200+ 朵像素花海，融合斜向波峰高亮、四季彩林与风力交互行人。',
    overview: [
      '基于原生 WebGL 与自定义 GLSL 片元着色器构建的「宏大风谷」2D 交互像素场景：在 640 × 440 离屏画布中程序化烘焙 22 条超密彩色花垄（共 5,213 朵花）及严格像素对齐的双版本黑白灰度遮罩，以黑色（0.0）锁死花根、灰阶渐弯花茎、顺风侧外扩留白的白色（1.0）驱动花头摆动，并叠加分块随机相位、斜向行波延迟与波峰暖金阳光高亮。',
      '统一全局风场同步驱动雪峰风车、五树种四季彩林（苍松/红枫/樱花/银杏/苹果树）、漫天落叶花瓣、半透明气流风痕及 5 位物理反应行人（强风吹飞草帽、吹翻红阳伞、披风猎猎与农妇蹲身避风）。支持 5 步原理教学拆解、4 种时空氛围（晴日/日落/萤火夜/暴雨）、遮罩与热力图调试视图，还可直接在花海上滑动鼠标“手绘一阵风”或上传自定义花海图。'
    ],
    tags: ['WebGL', 'GLSL Shader', 'Pixel Art', 'Wind Field', 'Interactive'],
    specs: [
      { label: '媒介形式', value: '实时交互 WebGL 2D 着色器场景' },
      { label: '画布规模', value: '640 × 440 像素画 · 单图烘焙 5,213 朵花 / 22 条花垄' },
      { label: '核心技术', value: 'GLSL 外扩灰度遮罩 · 斜向波峰高亮 · 统一风场物理' },
      { label: '交互玩法', value: '5 步原理切换 · 4 种时空氛围 · 鼠标手绘风场 · 自定义传图' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '进入互动场景',
        labelEn: 'INTERACTIVE',
        href: './works/wind-flower-sea/index.html',
        primary: true
      },
      {
        label: '查看方法拆解文档',
        labelEn: 'METHOD DOC',
        href: 'https://github.com/flixwang01-prog/myWebsite/blob/main/works/wind-flower-sea/docs/method-breakdown.md',
        primary: false,
        external: true
      },
      {
        label: '查看 AI 编程提示词',
        labelEn: 'AI PROMPT',
        href: 'https://github.com/flixwang01-prog/myWebsite/blob/main/works/wind-flower-sea/docs/ai-prompt.md',
        primary: false,
        external: true
      }
    ],
    gallery: [
      {
        src: './works/wind-flower-sea/cover.png',
        caption: '晴日宏大风谷 — 22 条超密花垄、五树种彩林、风浪波峰高亮与风力交互行人'
      },
      {
        src: './works/wind-flower-sea/still-sunset.png',
        caption: '日落暮光氛围 — 斜照暖金光束掠过花海、磨坊木屋与远山风车'
      },
      {
        src: './works/wind-flower-sea/still-night.png',
        caption: '星月萤火之夜 — 夜幕冷色花浪、木桥灯火与随风飘散的流萤'
      },
      {
        src: './works/wind-flower-sea/still-mask-split.png',
        caption: '原图 ｜ 外扩灰度遮罩分屏视图 — 直观呈现根部锁定与花头留白外扩原理'
      }
    ]
  },

  {
    id: 'boat-voyage',
    index: '06',
    category: 'web3d',
    categoryLabel: 'Web 3D 场景',
    formatBadge: 'WEB 3D · WEBGPU · FLUID',
    title: '小船航行',
    subtitle: 'Little Tugboat Voyage — WebGPU Miniature Harbor Diorama',
    year: '2026',
    cover: './works/boat-voyage/cover.png',
    summary:
      '基于原生 WebGPU 与实时流体物理打造的微缩海湾物语，支持巨轮拖带靠泊、货筏拖运、浅海捕鱼与四时段光影切换。',
    overview: [
      '完全基于原生 WebGPU API 与自定义 WGSL 渲染 / 计算管线打造的玩具微缩感 3D 海湾世界：水体采用实时网格流体物理模拟、摆线风浪与 Voronoi 焦散纹理，并结合平面反射、移轴景深（Tilt-Shift DOF）与合成海浪汽笛音效，呈现出立体软陶般的清透海湾质感。',
      '可自由驾驶橘色小拖轮巡航群岛，体验「巨轮拖带靠泊」「彩旗货筏拖运」「浅海珊瑚捕鱼」三项港湾委托；支持暖阳港湾、灯火微醺、薄暮探照与星夜灯塔四套天色氛围，以及微缩跟拍、群岛俯瞰、渔村集市三机位自由切换（需使用支持 WebGPU 的 Chrome / Edge 桌面浏览器体验）。'
    ],
    tags: ['WebGPU', 'WGSL', 'Fluid Simulation', 'Tilt-Shift DOF', 'Web Audio'],
    specs: [
      { label: '媒介形式', value: '原生 WebGPU 实时交互 3D 微缩海湾' },
      { label: '核心技术', value: 'WebGPU · WGSL 流体物理计算 · 移轴景深 · Web Audio' },
      { label: '港湾玩法', value: '巨轮靠泊 · 货筏拖运 · 珊瑚捕鱼 · 鸣笛交互' },
      { label: '天色机位', value: '暖阳 / 微醺 / 薄暮 / 星夜 · 三机位 + 船顶探照灯' },
      { label: '运行要求', value: '支持 WebGPU 的现代桌面浏览器（Chrome / Edge）' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '进入互动航行',
        labelEn: 'INTERACTIVE',
        href: './works/boat-voyage/index.html',
        primary: true
      }
    ],
    gallery: [
      {
        src: './works/boat-voyage/cover.png',
        caption: '暖阳港湾 — 红色条纹灯塔、木质码头、浅海珊瑚礁与拖轮实时水波尾迹'
      },
      {
        src: './works/boat-voyage/still-twilight.png',
        caption: '灯火微醺 — 暮色海面高光与亮起的灯塔、木屋和浮标暖光'
      },
      {
        src: './works/boat-voyage/still-night.png',
        caption: '星夜灯塔 — 旋转探照光束掠过深蓝海湾与微缩渔村灯火'
      },
      {
        src: './works/boat-voyage/still-harbor.png',
        caption: '群岛俯瞰（纯净赏景）— 清透浅海焦散、游动鱼群与完整港湾布局'
      }
    ]
  },

  {
    id: 'christmas-pixel-tavern',
    index: '07',
    category: 'web3d',
    categoryLabel: 'Web 3D 场景',
    formatBadge: 'WEB 3D · SPRITE STACK',
    title: '圣诞像素酒馆',
    subtitle: 'Winter Hearth Tavern — 160-Layer 3D Pixel-Stack Diorama',
    year: '2026',
    cover: './works/christmas-pixel-tavern/cover.png',
    summary:
      '由 160 层水平像素切片堆叠而成的 3D 圣诞奇幻酒馆，内含 52 位八向角色、地下机关酒窖、旋转圣诞树与五段爆炸拆解。',
    overview: [
      '采用经典精灵堆叠（Sprite Stacking）技法与 Three.js 打造的立体像素微缩酒馆：整栋建筑与家具全部绘制在 160 层 256 × 256 离屏像素切片中，以 NearestFilter 严格锁定锐利像素质感与 40 色圣诞暖调色盘，涵盖 B1 隐秘地下齿轮酒窖、1F 壁炉主厅、1.5F 悬空送酒环轨小火车、2F 台球与钢琴娱乐回廊及顶层星灯桁架。',
      '内置 52 位造型与动作解耦的八向 45° 像素角色，随相机 360° 旋转自动切换朝向并精准遵循楼层深度遮挡；支持一键触发「3D 打印激光生长」「五段弹性爆炸拆解」「地板暗门机关」与「导演台 Z 轴 0–159 层实时剖切」等丰富的空间演出模式。'
    ],
    tags: ['Three.js', 'Sprite Stacking', 'Pixel Art 3D', '8-Dir Sprites', 'Diorama'],
    specs: [
      { label: '媒介形式', value: 'Three.js 3D 精灵堆叠交互微缩场景' },
      { label: '切片结构', value: '160 层 256×256 水平像素切片（B1 / 1F / 1.5F / 2F / 屋顶）' },
      { label: '角色生态', value: '52 位八向 45° 像素角色 · 9 套复用动作 · 精准遮挡' },
      { label: '空间演出', value: '3D 打印生长 · 五段爆炸拆解 · 地下机关 · Z 轴实时剖切' },
      { label: '归档年份', value: '2026' }
    ],
    actions: [
      {
        label: '进入互动场景',
        labelEn: 'INTERACTIVE',
        href: './works/christmas-pixel-tavern/index.html',
        primary: true
      },
      {
        label: '查看提示词工程套件',
        labelEn: 'PROMPT SUITE',
        href: 'https://github.com/flixwang01-prog/myWebsite/tree/main/works/christmas-pixel-tavern/docs/prompts',
        primary: false,
        external: true
      }
    ],
    gallery: [
      {
        src: './works/christmas-pixel-tavern/cover.png',
        caption: 'Winter Hearth 酒馆全景 — 中庭旋转圣诞树、暖火壁炉、二楼台球回廊与 52 位像素宾客'
      },
      {
        src: './works/christmas-pixel-tavern/still-rotated.png',
        caption: '旋转 90° 视角 — 乐队舞台、吧台细节与全员 45° 八向自动切面效果'
      },
      {
        src: './works/christmas-pixel-tavern/still-exploded.png',
        caption: '五段弹性爆炸拆解 — 同步展开屋顶星灯桁架、2F、1.5F 环轨、1F 大厅与 B1 地下酒窖'
      },
      {
        src: './works/christmas-pixel-tavern/still-trapdoor.png',
        caption: '地下暗门机关开启 — 掀开一楼地毯暗门窥见 B1 齿轮酒窖空间'
      }
    ]
  }

  /* ============================================================================
   * 新增作品模板参考（取消注释并填入真实路径即可在导航页自动展示）
   * 若建模作品配有演示视频，直接在同一对象中加入 video 字段即可合并展示！
   * ============================================================================ */

  /*
  // 1) HTML 网页建模模板 (category: 'web3d'，可选附加 video)
  ,{
    id: 'my-web-scene',
    index: '04',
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
    ],
    // 可选：配套演示视频（同一作品内切换标签观看）
    video: {
      type: 'local',
      src: './works/my-web-scene/demo.mp4',
      poster: './works/my-web-scene/cover.png'
    }
  }
  */

  /*
  // 2) SolidWorks 建模模板 (category: 'solidworks'，可选同时附带 gallery + video + model3d)
  ,{
    id: 'my-cad-assembly',
    index: '05',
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
      '可在详情窗口中切换浏览高清 KeyShot 渲染图集、演示视频或直接在浏览器内 360° 交互旋转查看 3D 几何体。'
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
    video: {
      type: 'local',
      src: './works/my-cad-assembly/animation.mp4',
      poster: './works/my-cad-assembly/render-01.png'
    },
    model3d: {
      src: './works/my-cad-assembly/model.stl', // 支持 .stl / .glb / .gltf
      format: 'stl', // 可选 'stl' | 'glb' | 'gltf'（不填也可自动按扩展名识别）
      background: '#EAE8E1'
    }
  }
  */

  /*
  // 3) 独立视频影像模板 (category: 'video')
  // 适用于无关联建模工程的独立短片；支持本地文件 (type: 'local') 或 B站/YouTube 嵌入链接 (type: 'embed')
  ,{
    id: 'my-motion-film',
    index: '06',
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
