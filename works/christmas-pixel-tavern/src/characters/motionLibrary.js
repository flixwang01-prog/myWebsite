/**
 * 9 套通用复用动作关键帧库（造型 × 动作彻底解耦）
 * 52 位不同造型的角色共享这套 4 帧循环骨骼偏移参数，复刻视频「80 套造型 × 1 次动作编排」思路
 */
export const MOTION_LIBRARY = {
  idle: {
    fps: 3.2,
    sit: false,
    frames: [
      { bobY: 0, armL: 0, armR: 0, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 0, armL: 0, armR: 0, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 1, armL: 0, armR: 0, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 0, armL: 0, armR: 0, legL: 0, legR: 0, propShift: 0, blink: true },
    ],
  },

  wave: {
    fps: 5.5,
    sit: false,
    frames: [
      { bobY: 0, armL: 0, armR: -4, legL: 0, legR: 0, propShift: -1, blink: false },
      { bobY: 1, armL: 0, armR: -6, legL: 0, legR: 0, propShift: 1, blink: false },
      { bobY: 0, armL: 0, armR: -4, legL: 0, legR: 0, propShift: -1, blink: false },
      { bobY: 1, armL: 0, armR: -5, legL: 0, legR: 0, propShift: 0, blink: true },
    ],
  },

  drink_toast: {
    fps: 3.8,
    sit: false,
    frames: [
      { bobY: 0, armL: 0, armR: -2, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 1, armL: 0, armR: -4, legL: 0, legR: 0, propShift: -2, blink: false },
      { bobY: 1, armL: 0, armR: -4, legL: 0, legR: 0, propShift: -2, blink: false },
      { bobY: 0, armL: 0, armR: -1, legL: 0, legR: 0, propShift: 0, blink: true },
    ],
  },

  sit_eat: {
    fps: 3.4,
    sit: true,
    frames: [
      { bobY: 0, armL: -1, armR: -1, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 0, armL: -2, armR: -1, legL: 0, legR: 0, propShift: -1, blink: false },
      { bobY: 1, armL: -1, armR: -2, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 0, armL: -1, armR: -1, legL: 0, legR: 0, propShift: 0, blink: true },
    ],
  },

  play_instrument: {
    fps: 7.2,
    sit: false,
    frames: [
      { bobY: 0, armL: -2, armR: -1, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 1, armL: -1, armR: -3, legL: 1, legR: 0, propShift: 1, blink: false },
      { bobY: 0, armL: -2, armR: -1, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 1, armL: -3, armR: -2, legL: 0, legR: 1, propShift: -1, blink: false },
    ],
  },

  play_billiards: {
    fps: 4.0,
    sit: false,
    frames: [
      { bobY: 0, armL: -1, armR: -2, legL: 0, legR: 1, propShift: 0, blink: false },
      { bobY: 0, armL: -1, armR: -3, legL: 0, legR: 1, propShift: -2, blink: false },
      { bobY: 1, armL: -2, armR: -1, legL: 1, legR: 0, propShift: 2, blink: false },
      { bobY: 0, armL: -1, armR: -2, legL: 0, legR: 1, propShift: 0, blink: false },
    ],
  },

  play_piano: {
    fps: 6.0,
    sit: true,
    frames: [
      { bobY: 0, armL: -2, armR: -1, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 1, armL: -1, armR: -3, legL: 0, legR: 0, propShift: 1, blink: false },
      { bobY: 0, armL: -3, armR: -1, legL: 0, legR: 0, propShift: -1, blink: false },
      { bobY: 1, armL: -2, armR: -2, legL: 0, legR: 0, propShift: 0, blink: false },
    ],
  },

  bartend_shake: {
    fps: 6.8,
    sit: false,
    frames: [
      { bobY: 0, armL: -3, armR: -3, legL: 0, legR: 0, propShift: -2, blink: false },
      { bobY: 1, armL: -5, armR: -5, legL: 0, legR: 0, propShift: 2, blink: false },
      { bobY: 0, armL: -3, armR: -3, legL: 0, legR: 0, propShift: -2, blink: false },
      { bobY: 1, armL: -4, armR: -4, legL: 0, legR: 0, propShift: 1, blink: false },
    ],
  },

  walk_loop: {
    fps: 6.4,
    sit: false,
    frames: [
      { bobY: 0, armL: -1, armR: 1, legL: -1, legR: 1, propShift: 0, blink: false },
      { bobY: 1, armL: 0, armR: 0, legL: 0, legR: 0, propShift: 0, blink: false },
      { bobY: 0, armL: 1, armR: -1, legL: 1, legR: -1, propShift: 0, blink: false },
      { bobY: 1, armL: 0, armR: 0, legL: 0, legR: 0, propShift: 0, blink: false },
    ],
  },
};
