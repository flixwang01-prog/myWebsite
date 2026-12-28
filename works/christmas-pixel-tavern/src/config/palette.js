// 工作室级圣诞暖调像素色盘（色相偏移暖紫暗部 + 丰润木质琥珀暖光 + 通透冰蓝雪夜窗景）
export const PALETTE = {
  // 夜空与柔润暖酒红描边（深梅紫切面封顶，稳固明暗层级，绝不让白墙抢戏）
  BG_MIDNIGHT: '#151021',
  OUTLINE: '#3A1E33',
  SHADOW_DEEP: '#47253B',
  WALL_OUTER: '#3D2036',
  CAP_PLUM: '#341A2E',

  // 温润做旧蜂蜜赭石灰泥墙（告别惨白塑料墙！）
  PLASTER_SHADE: '#9B6347',
  PLASTER_WARM: '#B87A56',
  PLASTER_LIGHT: '#CF9268',

  // 木质与地板梯阶（柔和低对比自然暖橡木纹，彻底告别生硬网格线）
  WOOD_DARK: '#5F322A',
  WOOD_MID: '#864A33',
  WOOD_PLANK_ALT: '#9E5C3B',
  WOOD_WARM: '#B36C40',
  WOOD_LIGHT: '#D48F52',
  WOOD_GLOW: '#F2BE72',

  // 暖米河卵石材（壁炉与地下石砖）
  STONE_DARK: '#56455A',
  STONE_MID: '#7D6A7E',
  STONE_LIGHT: '#A894A0',
  STONE_WARM: '#C7AE9E',

  // 圣诞红与天鹅绒织物
  RED_DARK: '#661D2F',
  RED_MID: '#9E2B3D',
  RED_BRIGHT: '#DB4343',
  PLUM_DARK: '#6D2C4D',
  PLUM_LIGHT: '#9D466D',

  // 圣诞松绿（从深松针到暖光嫩绿高光）
  PINE_DARK: '#1C4D39',
  PINE_MID: '#2F7B4B',
  PINE_LIGHT: '#56B35F',
  PINE_BRIGHT: '#97DC74',
  FELT_GREEN: '#288B63',

  // 黄铜、暖橙火光与奶油烛光
  BRASS_DARK: '#824E27',
  BRASS_MID: '#C68838',
  FIRE_ORANGE: '#F08834',
  CANDLE_GOLD: '#FFCF66',
  STAR_WHITE: '#FFF6CC',

  // 透亮冷蓝雪夜窗景与冰泉（强冷暖对比）
  NIGHT_BLUE: '#263C6B',
  SNOW_BLUE: '#4875B5',
  ICE_CYAN: '#86C7F2',
  SNOW_WHITE: '#EDF7FF',

  // 装饰点缀色
  CREAM_CLOTH: '#F6E5CC',
  TEAL_RUG: '#285C70',
  TEAL_LIGHT: '#4D95AB',
  GOLD_TRIM: '#EBB344',
  CHOC_BROWN: '#5C3328',
  LASER_CYAN: '#5BF5E6',
  GLASS_BLUE: '#6DB6DB',
  DARK_IRON: '#34293F',
  WARM_PINK: '#E8859A',
};

const rgbaCache = new Map();

export function hexToRgba(colorKeyOrHex) {
  if (!colorKeyOrHex) return [0, 0, 0, 0];
  const hex = PALETTE[colorKeyOrHex] || colorKeyOrHex;
  let cached = rgbaCache.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) : 255;
  cached = [r, g, b, a];
  rgbaCache.set(hex, cached);
  return cached;
}

for (const key of Object.keys(PALETTE)) {
  hexToRgba(key);
}
