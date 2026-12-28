import * as THREE from 'three';
import { PixelLayerBuffer } from '../engine/pixelCanvas.js';
import { MOTION_LIBRARY } from './motionLibrary.js';

// 升级至 32×44 工作室级超细圆润像素角色画幅！
// 彻底告别方块头与直筒身：采用真实椭圆圆脸、柔和溜肩、微张曲线披风/裙摆、流动曲线发束、非对称生活姿态 + 随材质色相偏移的柔润描边！
export const CHAR_FRAME_W = 32;
export const CHAR_FRAME_H = 44;
export const CHAR_DIRS = 8;
export const CHAR_FRAMES = 4;

const SKIN_TONES = {
  light: { base: '#FFE6CC', hi: '#FFF5E8', shade: '#E6AE8A', blush: '#F08C9D' },
  warm: { base: '#F5C8A0', hi: '#FFE4C6', shade: '#CF9268', blush: '#E67E8E' },
  tan: { base: '#DCA076', hi: '#F0BC96', shade: '#AD7048', blush: '#D6707E' },
};

function parseHex(hex) {
  const c = hex.replace('#', '');
  return [
    parseInt(c.slice(0, 2), 16),
    parseInt(c.slice(2, 4), 16),
    parseInt(c.slice(4, 6), 16),
  ];
}

function toHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g).toString(16).padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

function darkenHex(hex, factor = 0.72) {
  const [r, g, b] = parseHex(hex);
  return toHex(r * factor, g * factor * 0.96, b * Math.min(1, factor * 1.08));
}

function lightenHex(hex, add = 36) {
  const [r, g, b] = parseHex(hex);
  return toHex(r + add, g + add * 0.95, b + add * 0.85);
}

function warmRimHex(hex) {
  const [r, g, b] = parseHex(hex);
  return toHex(r * 0.66 + 255 * 0.34, g * 0.66 + 215 * 0.34, b * 0.72 + 130 * 0.28);
}

// 顶级像素工作室核心秘技：随像素材质本身做色相偏移的柔和深色描边（绝不统一死黑框！）
function hueShiftedOutline(r, g, b) {
  // 向暖梅紫方向偏移并压暗至 ~38%
  return toHex(r * 0.36 + 22, g * 0.26 + 10, b * 0.38 + 20);
}

/**
 * 32×44 圆润流畅、非对称生动姿态的二次元像素精灵绘制器
 */
function drawCharacterFrame(sheet, ox, oy, recipe, dir, kf, isSit) {
  const tmp = new PixelLayerBuffer(CHAR_FRAME_W, CHAR_FRAME_H, 1);

  const skin = SKIN_TONES[recipe.skinTone] || SKIN_TONES.light;
  const hairBase = recipe.hairColor;
  const hairShade = darkenHex(hairBase, 0.70);
  const hairHi = warmRimHex(lightenHex(hairBase, 34));
  const outPri = recipe.outfitPrimary;
  const outPriShade = darkenHex(outPri, 0.72);
  const outPriHi = warmRimHex(outPri);
  const outSec = recipe.outfitSecondary;
  const outSecShade = darkenHex(outSec, 0.74);
  const bootCol = '#4A2638';

  const sitDrop = isSit ? 5 : 0;
  const bob = kf.bobY || 0;
  // 非对称生动倾斜：推台球、弹吉他、举杯、挥手时头部与肩部微侧倾，彻底打破对称木偶感！
  const poseLeanX =
    recipe.motion === 'play_billiards' ? 1.5
      : recipe.motion === 'play_instrument' ? (kf.bobY ? 1 : -0.5)
        : recipe.motion === 'wave' ? -0.6
          : 0;

  const cx = 16 + poseLeanX * 0.5;
  const headY = 12 + sitDrop - bob; // 椭圆头中心 Y
  const torsoY = headY + 10;
  const legY = torsoY + 10;

  const isFront = dir === 0;
  const isFrontDiag = dir === 1 || dir === 7;
  const isSide = dir === 2 || dir === 6;
  const isBackDiag = dir === 3 || dir === 5;
  const isBack = dir === 4;
  const sideSign = (dir === 1 || dir === 2 || dir === 3) ? 1 : ((dir === 5 || dir === 6 || dir === 7) ? -1 : 0);

  // 1. 飘逸流动长发 / 弧形双马尾底层
  if ((recipe.hairStyle === 'longStraight' || recipe.hairStyle === 'silverLong') && !isBack) {
    tmp.fillEllipse(cx, headY + 9, 8.2, 8.8, hairShade);
    tmp.fillEllipse(cx, headY + 13, 8.8, 5.2, hairBase);
  }
  if (recipe.hairStyle === 'twinTails' && !isSide) {
    tmp.fillEllipse(cx - 9.5, headY + 3, 2.8, 4.8, hairBase);
    tmp.fillEllipse(cx - 10.5, headY + 9, 2.6, 5.2, hairShade);
    tmp.fillEllipse(cx + 9.5, headY + 3, 2.8, 4.8, hairBase);
    tmp.fillEllipse(cx + 10.5, headY + 9, 2.6, 5.2, hairShade);
    tmp.fillCircle(cx - 8.5, headY + 1, 1.8, outSec);
    tmp.fillCircle(cx + 8.5, headY + 1, 1.8, outSec);
  }

  // 2. 灵动双腿与小圆靴
  if (!isSit) {
    if (isSide) {
      const stride = (kf.legL || 0) * 1.4;
      tmp.fillRoundedRect(cx - 2.5 + stride, legY, 3.6, 6.5, 1.4, outSecShade);
      tmp.fillEllipse(cx - 0.5 + stride, legY + 6.5, 2.8, 1.7, bootCol);
      tmp.fillRoundedRect(cx - 1.0 - stride, legY, 3.6, 6.5, 1.4, outSec);
      tmp.fillEllipse(cx + 1.0 - stride, legY + 6.5, 2.8, 1.7, bootCol);
    } else {
      const lOff = (kf.legL || 0) * 1.3;
      const rOff = (kf.legR || 0) * 1.3;
      tmp.fillRoundedRect(cx - 4.4, legY + lOff, 3.2, 6.5, 1.3, outSecShade);
      tmp.fillEllipse(cx - 3.0, legY + 6.5 + lOff, 2.4, 1.6, bootCol);
      tmp.fillRoundedRect(cx + 1.2, legY + rOff, 3.2, 6.5, 1.3, outSec);
      tmp.fillEllipse(cx + 3.0, legY + 6.5 + rOff, 2.4, 1.6, bootCol);
    }
  } else {
    tmp.fillRoundedRect(cx - 5, legY - 0.5, 10, 3.2, 1.4, outSecShade);
    tmp.fillEllipse(cx - 3.2, legY + 2.4, 2.4, 1.5, bootCol);
    tmp.fillEllipse(cx + 3.2, legY + 2.4, 2.4, 1.5, bootCol);
  }

  // 3. 柔和溜肩 + 微张曲线躯干剪影（告别直角方衣！）
  const isFlared = recipe.outfitStyle === 'festiveDress' || recipe.outfitStyle === 'mageCloak';
  const torsoRx = isSide ? 4.4 : 5.4;
  const hemRx = isFlared ? (isSide ? 6.4 : 7.8) : (isSide ? 4.8 : 6.0);

  // 曲线溜肩上胸 + 垂坠下摆
  tmp.fillEllipse(cx, torsoY + 2.2, torsoRx, 3.8, outPriHi);
  tmp.fillRoundedRect(cx - torsoRx, torsoY + 2.5, torsoRx * 2, 5.5, 2.2, outPri);
  tmp.fillEllipse(cx, torsoY + 8.5, hemRx, 3.4, outPriShade);
  if (isFlared) {
    tmp.fillEllipse(cx, torsoY + 7.2, hemRx * 0.94, 4.0, outPri);
  }

  // 精细服饰特征（领口、围裙、绒毛、披风金扣、围巾、腰带）
  if (recipe.outfitStyle === 'tavernApron') {
    if (!isBack && !isBackDiag) {
      tmp.fillRoundedRect(cx - 3.0, torsoY + 1.5, 6.0, 8.2, 1.8, '#F6E5CC');
      tmp.fillEllipse(cx, torsoY + 8.8, 4.2, 2.0, '#FFF6CC');
    } else {
      tmp.fillRoundedRect(cx - 4.0, torsoY + 4.5, 8.0, 1.6, 0.8, '#F6E5CC');
      tmp.fillEllipse(cx, torsoY + 6.2, 2.6, 1.6, '#FFF6CC');
    }
  } else if (recipe.outfitStyle === 'winterCoat') {
    tmp.fillEllipse(cx, torsoY + 0.8, torsoRx + 1.2, 2.0, '#EDF7FF'); // 蓬松圆弧毛领
    tmp.fillEllipse(cx, torsoY + 9.4, hemRx, 1.8, '#EDF7FF'); // 柔和白毛裙摆
    if (isFront || isFrontDiag) tmp.fillRect(cx + sideSign * 1.2 - 0.5, torsoY + 2, 1.4, 7, outSec);
  } else if (recipe.outfitStyle === 'mageCloak') {
    tmp.fillEllipse(cx, torsoY + 1.2, torsoRx + 1.5, 2.4, outSec);
    tmp.fillEllipse(cx, torsoY + 9.4, hemRx, 1.4, '#EBB344'); // 弧形金边
    if (isBack || isBackDiag) {
      tmp.fillEllipse(cx, torsoY + 2.5, 4.2, 2.6, outSec);
      tmp.fillCircle(cx, torsoY + 3.0, 1.4, '#FFCF66');
    }
  } else if (recipe.outfitStyle === 'festiveDress') {
    tmp.fillEllipse(cx, torsoY + 9.6, hemRx, 1.4, '#FFF6CC'); // 蕾丝裙边
    tmp.fillRoundedRect(cx - 4.2, torsoY + 4.5, 8.4, 1.6, 0.8, outSec);
    if (isBack || isBackDiag) tmp.fillEllipse(cx, torsoY + 5.6, 3.0, 2.0, outSec);
  } else if (recipe.outfitStyle === 'bandJacket') {
    if (isFront || isFrontDiag) tmp.fillRoundedRect(cx - 1.5 + sideSign, torsoY + 1, 3.0, 7.5, 1.0, outSec);
    else if (isBack || isBackDiag) tmp.fillCircle(cx, torsoY + 4.2, 2.6, outSec);
  } else if (recipe.outfitStyle === 'knightTunic') {
    tmp.fillEllipse(cx, torsoY + 1.0, torsoRx + 1.4, 2.2, outSec);
    tmp.fillRoundedRect(cx - torsoRx, torsoY + 5.2, torsoRx * 2, 1.6, 0.7, '#EBB344');
  } else if (recipe.outfitStyle === 'kimonoScarf') {
    tmp.fillEllipse(cx, torsoY + 0.8, torsoRx + 1.6, 2.4, outSec);
    tmp.fillRoundedRect(cx + sideSign * 2.2 - 1, torsoY + 2.2, 2.6, 6.2, 1.1, outSec);
  }

  // 4. 柔和圆润双臂与生动非对称手势（举杯/挥手/弹奏/推杆）
  const armLY = torsoY + 1.8 + (kf.armL || 0) * 1.2;
  const armRY = torsoY + 1.8 + (kf.armR || 0) * 1.2;
  if (!isSide) {
    tmp.fillRoundedRect(cx - torsoRx - 2.2, Math.max(4, armLY), 2.8, 5.4, 1.2, outPri);
    tmp.fillCircle(cx - torsoRx - 0.9, Math.max(6, armLY + 5.2), 1.5, skin.base);
    tmp.fillRoundedRect(cx + torsoRx - 0.6, Math.max(4, armRY), 2.8, 5.4, 1.2, outPriHi);
    tmp.fillCircle(cx + torsoRx + 0.9, Math.max(6, armRY + 5.2), 1.5, skin.base);
  } else {
    const frontArmX = cx + sideSign * 2.4;
    const fy = sideSign > 0 ? armRY : armLY;
    tmp.fillRoundedRect(frontArmX - 1.2, Math.max(4, fy), 2.8, 5.6, 1.2, outPriHi);
    tmp.fillCircle(frontArmX + sideSign * 0.4, Math.max(6, fy + 5.4), 1.5, skin.base);
  }

  // 5. 真正圆润柔和的椭圆瓜子脸（彻底告别方块头！）
  tmp.fillEllipse(cx, headY + 0.4, 6.6, 6.0, skin.base);
  tmp.fillEllipse(cx, headY + 4.2, 4.8, 2.4, skin.shade); // 柔和下颌微影
  tmp.fillEllipse(cx, headY + 3.4, 5.2, 2.6, skin.base);
  tmp.fillEllipse(cx, headY - 2.6, 5.0, 2.2, skin.hi);

  // 灵动闪亮二次元大眼（2×3 虹膜渐变 + 星点高光 + 樱桃软腮红）
  const irisCol = darkenHex(recipe.outfitSecondary, 0.80);
  const pupilCol = '#341A2E';
  if (isFront) {
    if (!kf.blink) {
      tmp.fillRoundedRect(cx - 4.8, headY + 0.2, 2.4, 3.4, 0.8, pupilCol);
      tmp.fillRoundedRect(cx + 2.4, headY + 0.2, 2.4, 3.4, 0.8, pupilCol);
      tmp.setPixel(cx - 3.6, headY + 2.8, irisCol);
      tmp.setPixel(cx + 3.2, headY + 2.8, irisCol);
      tmp.setPixel(cx - 4.4, headY + 0.6, '#FFF6CC');
      tmp.setPixel(cx + 2.8, headY + 0.6, '#FFF6CC');
    } else {
      tmp.fillRoundedRect(cx - 4.8, headY + 1.8, 2.6, 1.0, 0.4, pupilCol);
      tmp.fillRoundedRect(cx + 2.2, headY + 1.8, 2.6, 1.0, 0.4, pupilCol);
    }
    tmp.fillEllipse(cx - 4.4, headY + 3.8, 1.3, 0.7, skin.blush);
    tmp.fillEllipse(cx + 4.4, headY + 3.8, 1.3, 0.7, skin.blush);
  } else if (isFrontDiag) {
    const sh = sideSign * 1.4;
    if (!kf.blink) {
      tmp.fillRoundedRect(cx - 3.8 + sh, headY + 0.2, 2.2, 3.4, 0.8, pupilCol);
      tmp.fillRoundedRect(cx + 2.2 + sh, headY + 0.2, 2.2, 3.4, 0.8, pupilCol);
      tmp.setPixel(cx - 3.4 + sh, headY + 0.6, '#FFF6CC');
      tmp.setPixel(cx + 2.6 + sh, headY + 0.6, '#FFF6CC');
    } else {
      tmp.fillRoundedRect(cx - 3.8 + sh, headY + 1.8, 2.2, 1.0, 0.4, pupilCol);
      tmp.fillRoundedRect(cx + 2.2 + sh, headY + 1.8, 2.2, 1.0, 0.4, pupilCol);
    }
    tmp.fillEllipse(cx - 3.2 + sh, headY + 3.8, 1.2, 0.7, skin.blush);
    tmp.fillEllipse(cx + 3.6 + sh, headY + 3.8, 1.2, 0.7, skin.blush);
  } else if (isSide) {
    const eyeX = sideSign > 0 ? cx + 3.2 : cx - 5.2;
    if (!kf.blink) {
      tmp.fillRoundedRect(eyeX, headY + 0.2, 2.0, 3.4, 0.7, pupilCol);
      tmp.setPixel(eyeX + (sideSign > 0 ? 0.5 : 0.5), headY + 0.6, '#FFF6CC');
    } else {
      tmp.fillRoundedRect(eyeX, headY + 1.8, 2.0, 1.0, 0.4, pupilCol);
    }
    tmp.fillEllipse(eyeX + 0.8, headY + 3.8, 1.2, 0.7, skin.blush);
  }

  // 6. 弧形蓬松手绘感发型（平滑圆弧发冠 + 天使弯月高光 + 参差垂坠碎刘海）
  tmp.fillEllipse(cx, headY - 2.6, 7.6, 4.8, hairBase);
  tmp.fillEllipse(cx, headY - 4.2, 5.4, 1.6, hairHi); // 弯月天使环高光

  if (isBack) {
    tmp.fillEllipse(cx, headY + 0.6, 7.8, 6.8, hairBase);
    tmp.fillEllipse(cx, headY + 5.2, 6.8, 2.6, hairShade);
    tmp.fillEllipse(cx, headY - 1.5, 5.4, 1.2, hairHi);
    if (recipe.hairStyle === 'longStraight' || recipe.hairStyle === 'silverLong') {
      tmp.fillEllipse(cx, headY + 9.5, 7.8, 7.0, hairBase);
      tmp.fillEllipse(cx, headY + 13.5, 6.8, 3.2, hairShade);
      tmp.fillEllipse(cx, headY + 7.2, 5.2, 1.2, hairHi);
    } else if (recipe.hairStyle === 'ponytail') {
      tmp.fillEllipse(cx, headY + 7.2, 3.2, 6.8, hairShade);
      tmp.fillEllipse(cx, headY + 6.4, 2.2, 4.8, hairBase);
      tmp.fillEllipse(cx, headY + 2.0, 3.2, 1.5, outSec);
    } else if (recipe.hairStyle === 'twinTails') {
      tmp.fillEllipse(cx - 9.0, headY + 7.2, 2.8, 7.2, hairBase);
      tmp.fillEllipse(cx + 9.0, headY + 7.2, 2.8, 7.2, hairBase);
      tmp.fillCircle(cx - 8.2, headY + 1.5, 1.8, outSec);
      tmp.fillCircle(cx + 8.2, headY + 1.5, 1.8, outSec);
    }
  } else if (isBackDiag) {
    tmp.fillEllipse(cx - sideSign * 0.6, headY + 0.5, 7.6, 6.4, hairBase);
    tmp.fillEllipse(cx - sideSign * 1.2, headY - 1.6, 5.0, 1.2, hairHi);
    if (recipe.hairStyle === 'longStraight' || recipe.hairStyle === 'silverLong') {
      tmp.fillEllipse(cx - sideSign * 0.8, headY + 8.8, 7.2, 6.4, hairBase);
    } else if (recipe.hairStyle === 'ponytail') {
      tmp.fillEllipse(cx - sideSign * 5.8, headY + 6.2, 2.8, 6.2, hairShade);
      tmp.fillCircle(cx - sideSign * 5.2, headY + 1.5, 1.8, outSec);
    }
  } else if (isSide) {
    const bx = sideSign > 0 ? cx - 3.6 : cx + 3.6;
    tmp.fillEllipse(bx, headY + 1.2, 4.8, 5.8, hairBase);
    tmp.fillEllipse(bx, headY + 5.6, 3.6, 2.2, hairShade);
    if (recipe.hairStyle === 'longStraight' || recipe.hairStyle === 'silverLong') {
      tmp.fillEllipse(bx, headY + 8.8, 4.4, 6.2, hairShade);
    } else if (recipe.hairStyle === 'ponytail') {
      tmp.fillEllipse(bx - sideSign * 4.2, headY + 6.2, 2.4, 6.2, hairBase);
      tmp.fillCircle(bx - sideSign * 3.2, headY + 1.6, 1.6, outSec);
    }
  } else {
    // 柔顺弧形鬓角 + 灵动参差碎刘海
    tmp.fillEllipse(cx - 6.6, headY + 2.4, 1.8, 4.2, hairBase);
    tmp.fillEllipse(cx + 6.6, headY + 2.4, 1.8, 4.2, hairBase);
    tmp.fillEllipse(cx - 3.5, headY - 0.6, 1.8, 1.4, hairBase);
    tmp.fillEllipse(cx - 0.6, headY - 0.2, 1.8, 1.6, hairBase);
    tmp.fillEllipse(cx + 2.8, headY - 0.6, 1.8, 1.4, hairBase);

    if (recipe.hairStyle === 'shortSpiky') {
      tmp.fillEllipse(cx - 4.8, headY - 6.6, 1.6, 1.8, hairHi);
      tmp.fillEllipse(cx + 0.4, headY - 7.4, 1.8, 2.0, hairBase);
      tmp.fillEllipse(cx + 4.8, headY - 6.4, 1.6, 1.8, hairHi);
    } else if (recipe.hairStyle === 'bobCut') {
      tmp.fillEllipse(cx - 6.4, headY + 4.2, 2.0, 4.4, hairShade);
      tmp.fillEllipse(cx + 6.4, headY + 4.2, 2.0, 4.4, hairShade);
    }
  }

  // 优雅曲面魔女尖帽 / 蓬松弯顶圣诞帽
  if (recipe.hairStyle === 'wizardHat') {
    tmp.fillEllipse(cx, headY - 4.2, 10.2, 2.2, '#661D2F');
    tmp.fillEllipse(cx + 0.5, headY - 6.6, 6.2, 2.8, '#9E2B3D');
    tmp.fillEllipse(cx + 2.0, headY - 9.2, 3.8, 2.4, '#DB4343');
    tmp.fillEllipse(cx + 4.2, headY - 10.6, 2.0, 1.4, '#DB4343');
    tmp.fillEllipse(cx, headY - 5.2, 6.8, 1.0, '#EBB344');
  } else if (recipe.hairStyle === 'santaCap') {
    tmp.fillEllipse(cx, headY - 4.2, 8.2, 2.1, '#EDF7FF');
    tmp.fillEllipse(cx + 0.6, headY - 6.6, 6.6, 3.0, '#DB4343');
    tmp.fillEllipse(cx + 3.2, headY - 8.2, 4.0, 2.2, '#DB4343');
    tmp.fillCircle(cx + 7.6, headY - 5.8, 2.4, '#FFF6CC');
  }

  // 7. 精细斜握道具（乐器、酒杯、台球杆、调酒壶、蝴蝶结、眼镜）
  const ps = (kf.propShift || 0) * 1.2;
  if (recipe.accessory === 'glasses' && (isFront || isFrontDiag)) {
    const sh = isFrontDiag ? sideSign * 1.4 : 0;
    tmp.drawRing(cx - 3.6 + sh, headY + 1.8, 2.4, 1.4, '#86C7F2');
    tmp.drawRing(cx + 3.6 + sh, headY + 1.8, 2.4, 1.4, '#86C7F2');
  } else if (recipe.accessory === 'ribbon') {
    tmp.fillEllipse(cx - 2.4, headY - 6.6, 2.4, 1.5, '#DB4343');
    tmp.fillEllipse(cx + 2.4, headY - 6.6, 2.4, 1.5, '#DB4343');
    tmp.fillCircle(cx, headY - 6.6, 1.2, '#FFF6CC');
  } else if (recipe.accessory === 'beerMug') {
    const mx = cx + torsoRx + 1.8;
    const my = Math.max(5, armRY + 0.5 + ps);
    tmp.fillRoundedRect(mx, my, 4.2, 5.2, 1.2, '#FFCF66');
    tmp.fillEllipse(mx + 2.1, my, 2.5, 1.5, '#EDF7FF');
  } else if (recipe.accessory === 'shaker') {
    const mx = cx + torsoRx + 1.6;
    const my = Math.max(4, armRY - 1 + ps);
    tmp.fillRoundedRect(mx, my, 3.4, 6.2, 1.4, '#EDF7FF');
    tmp.fillCircle(mx + 1.7, my, 1.3, '#86C7F2');
  } else if (recipe.accessory === 'guitar' || recipe.accessory === 'bass') {
    const gCol = recipe.accessory === 'guitar' ? '#DB4343' : '#4875B5';
    tmp.drawLine(cx - 7, torsoY + 8 + ps, cx + 9, torsoY - 2 + ps, '#F4BE6A');
    tmp.drawLine(cx - 7, torsoY + 9 + ps, cx + 9, torsoY - 1 + ps, '#AD663B');
    tmp.fillEllipse(cx - 6.5, torsoY + 7 + ps, 3.6, 2.8, gCol);
    tmp.fillCircle(cx - 6.5, torsoY + 7 + ps, 1.2, '#FFF6CC');
  } else if (recipe.accessory === 'drumsticks') {
    tmp.drawLine(cx - 8, armLY + 3, cx - 2, armLY - 3 + ps, '#FFF6CC');
    tmp.drawLine(cx + 8, armRY + 3, cx + 2, armRY - 3 - ps, '#FFF6CC');
  } else if (recipe.accessory === 'cueStick') {
    tmp.drawLine(cx - 10, torsoY + 6, cx + 12, torsoY + 1 + ps, '#F4BE6A');
    tmp.drawLine(cx - 10, torsoY + 7, cx + 12, torsoY + 2 + ps, '#AD663B');
    tmp.fillCircle(cx + 12, torsoY + 1.5 + ps, 1.0, '#86C7F2');
  }

  // 8. 柔和接地椭圆接触阴影（直接写入精灵图集）
  for (let dx = -7; dx <= 7; dx++) {
    for (let dz = -2; dz <= 2; dz++) {
      if ((dx * dx) / 48 + (dz * dz) / 3.8 <= 1) {
        sheet.setPixel(ox + Math.round(cx) + dx, oy + CHAR_FRAME_H - 4 + dz, '#341A2E88');
      }
    }
  }

  // 9. 随像素色相偏移的柔润 1px 描边（不同发色/衣色各自拥有对应的深色描边，丝滑圆润绝不生硬！）
  const nbrs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let py = 0; py < CHAR_FRAME_H; py++) {
    for (let px = 0; px < CHAR_FRAME_W; px++) {
      if (tmp.getAlpha(px, py) > 0) {
        const idx = (py * CHAR_FRAME_W + px) * 4;
        sheet.setPixel(ox + px, oy + py, toHex(tmp.data[idx], tmp.data[idx + 1], tmp.data[idx + 2]));
      } else {
        // 寻找相邻前景像素取平均色做色相偏移柔和描边
        let sr = 0, sg = 0, sb = 0, cnt = 0;
        for (const [dx, dy] of nbrs) {
          if (tmp.getAlpha(px + dx, py + dy) > 0) {
            const nIdx = ((py + dy) * CHAR_FRAME_W + (px + dx)) * 4;
            sr += tmp.data[nIdx];
            sg += tmp.data[nIdx + 1];
            sb += tmp.data[nIdx + 2];
            cnt++;
          }
        }
        if (cnt > 0) {
          sheet.setPixel(ox + px, oy + py, hueShiftedOutline(sr / cnt, sg / cnt, sb / cnt));
        }
      }
    }
  }
}

export function composeCharacterTexture(recipe) {
  const sheetW = CHAR_FRAME_W * CHAR_FRAMES; // 128
  const sheetH = CHAR_FRAME_H * CHAR_DIRS;   // 352
  const sheet = new PixelLayerBuffer(sheetW, sheetH, 1);
  const motionDef = MOTION_LIBRARY[recipe.motion] || MOTION_LIBRARY.idle;

  for (let dir = 0; dir < CHAR_DIRS; dir++) {
    for (let f = 0; f < CHAR_FRAMES; f++) {
      const kf = motionDef.frames[f % motionDef.frames.length];
      drawCharacterFrame(sheet, f * CHAR_FRAME_W, dir * CHAR_FRAME_H, recipe, dir, kf, motionDef.sit);
    }
  }

  const tex = sheet.toDataTexture();
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(1 / CHAR_FRAMES, 1 / CHAR_DIRS);
  return tex;
}
