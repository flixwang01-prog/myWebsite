// 160 层精灵堆叠空间契约、5 段建筑分层定义与机位预设

export const GRID_SIZE = 512; // 升级至 512×512 (4倍精细像素密度，彻底消除方块棱角！)
export const LOGICAL_SIZE = 256;
export const GRID_SCALE = GRID_SIZE / LOGICAL_SIZE; // 2
export const GRID_CENTER = 128;
export const ROOM_MIN = 24;
export const ROOM_MAX = 232;

export const TOTAL_LAYERS = 160; // 0..159
export const PIXEL_UNIT = 0.04; // 512 * 0.04 = 20.48 (保持完全一致的世界尺寸，2倍轴向精度)
export const LOGICAL_UNIT = 0.08; // 逻辑坐标 1 格 = 0.08 世界单位
export const LAYER_STEP_Y = 0.056; // 160 * 0.056 = 8.96m

export const FLOOR_1F_LAYER = 28; // Layer 28 = 0.00 m
export const FLOOR_2F_LAYER = 92; // Layer 92 = +4.64 m

export const TREE_CENTER = { x: 128, z: 154 };
export const TRAPDOOR_RECT = { x: 120, z: 188, w: 36, h: 24 };

export function gridToWorldX(gx) {
  return (gx - GRID_CENTER) * LOGICAL_UNIT;
}

export function gridToWorldZ(gz) {
  return (gz - GRID_CENTER) * LOGICAL_UNIT;
}

export function layerToHeightMeters(layerIndex) {
  return (layerIndex - FLOOR_1F_LAYER) * LAYER_STEP_Y;
}

export const SEGMENTS = [
  { id: 'B1', label: 'B1 隐秘地下机关酒窖', shortLabel: 'B1 酒窖', start: 0, end: 27, explodeY: -2.4 },
  { id: '1F', label: '1F 圣诞酒馆主大厅', shortLabel: '1F 大厅', start: 28, end: 75, explodeY: 0.0 },
  { id: '15F', label: '1.5F 悬空送酒环轨', shortLabel: '1.5F 环轨', start: 76, end: 91, explodeY: 1.6 },
  { id: '2F', label: '2F 回廊与娱乐区', shortLabel: '2F 回廊', start: 92, end: 145, explodeY: 3.4 },
  { id: 'ROOF', label: 'ROOF 星灯木构桁架', shortLabel: '屋顶', start: 146, end: 159, explodeY: 5.5 },
];

export function getSegmentForLayer(layerIndex) {
  for (const seg of SEGMENTS) {
    if (layerIndex >= seg.start && layerIndex <= seg.end) return seg;
  }
  return SEGMENTS[SEGMENTS.length - 1];
}

export function getSegmentById(id) {
  return SEGMENTS.find((s) => s.id === id) || SEGMENTS[1];
}

// 预设机位：推进镜头让酒馆占据 85%+ 主角画幅，四周保留优雅画廊呼吸边距
export const CAMERA_PRESETS = {
  angleB: {
    id: 'angleB',
    label: '视角B (默认)',
    yawDeg: 315,
    zoom: 1.12,
    target: { x: 0.0, y: 4.35, z: 0.2 },
  },
  angleA: {
    id: 'angleA',
    label: '视角A (旋转90°)',
    yawDeg: 45,
    zoom: 1.12,
    target: { x: 0.0, y: 4.35, z: 0.2 },
  },
  treeFocus: {
    id: 'treeFocus',
    label: '圣诞树&中庭',
    yawDeg: 330,
    zoom: 1.75,
    target: { x: gridToWorldX(128), y: 4.1, z: gridToWorldZ(154) },
  },
  stageFocus: {
    id: 'stageFocus',
    label: '乐队舞台',
    yawDeg: 332,
    zoom: 1.95,
    target: { x: gridToWorldX(186), y: 3.3, z: gridToWorldZ(80) },
  },
  poolFocus: {
    id: 'poolFocus',
    label: '二楼台球&钢琴',
    yawDeg: 318,
    zoom: 1.75,
    target: { x: gridToWorldX(176), y: 6.4, z: gridToWorldZ(62) },
  },
  cellarFocus: {
    id: 'cellarFocus',
    label: 'B1 地下酒窖',
    yawDeg: 320,
    zoom: 1.32,
    target: { x: gridToWorldX(128), y: -0.25, z: gridToWorldZ(134) },
  },
};

export const DIR_NAMES = [
  '00 正面',
  '01 右前',
  '02 右侧',
  '03 右后',
  '04 背面',
  '05 左后',
  '06 左侧',
  '07 左前',
];
