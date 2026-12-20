/**
 * 个人站点基础信息与外链配置
 * 仅需修改此处文字和链接，即可更新整个控制台的署名、简介与联系方式。
 */
export const SITE_CONFIG = {
  brand: 'FLIX WANG',
  brandSub: 'UNIT FW-01',
  pageTitle: 'Flix Wang — UNIT FW-01 · 个人造物控制台',
  metaDescription:
    'Flix Wang 个人主页与跨媒介作品控制台 — 收录 Web 3D 实时场景、SolidWorks 机械装配体与动态演示短片。',
  heroBio: '用代码和机械结构，搭几个能摸得到的小世界。',
  heroHint: '拖拽旋转 3D 机构 · 拨动左下仪表盘调节展开与光角',
  aboutTitle: '关于 UNIT FW-01',
  aboutTitleEn: 'ABOUT · FW-01',
  aboutText:
    '平时喜欢在浏览器里用代码写一些可交互的三维微缩场景，也用 SolidWorks 做过桌面级自动化设备的整机结构与运动仿真。这个主页做成了一台控制台：默认待机是可把玩的 3D 机械光学仪，按下左侧任意通道键即可调出对应作品。',
  disciplines: [
    'Web 3D / WebGL 实时交互建模',
    'SolidWorks 机械与工业结构设计',
    '动态影像、短片与视觉叙事'
  ],
  links: [
    {
      label: 'GitHub',
      handle: '@flixwang01-prog',
      href: 'https://github.com/flixwang01-prog',
      external: true
    }
    // 后续可按需取消注释并填写你自己的邮箱或主页链接：
    // {
    //   label: 'Email',
    //   handle: 'yourname@example.com',
    //   href: 'mailto:yourname@example.com',
    //   external: false
    // },
    // {
    //   label: 'Bilibili',
    //   handle: '个人主页',
    //   href: 'https://space.bilibili.com/你的UID',
    //   external: true
    // },
    // {
    //   label: 'YouTube',
    //   handle: '@yourhandle',
    //   href: 'https://www.youtube.com/@yourhandle',
    //   external: true
    // }
  ],
  bgm: {
    // 留空时默认使用内置 Web Audio 氛围合成器配乐；
    // 如需替换为自定义音乐，将音频文件放入 assets/audio/ 并填写路径，例如 './assets/audio/bgm.mp3'
    src: '',
    title: 'FW-01 AMBIENT',
    volume: 0.42
  },
  copyrightYear: '2026'
};
