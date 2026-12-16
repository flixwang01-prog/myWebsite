import * as THREE from 'three';

// Square Plinth & Elevations
export const BASE_SIZE = 18;
export const HALF_BASE = BASE_SIZE / 2; // 9
export const BASE_DEPTH = 2.6;

export const STREET_Y = 0.0;
export const SIDEWALK_Y = 0.24;
export const FLOOR_Y = [0.28, 3.65, 6.85, 9.95]; // Floor 1 tiles, Floor 2, Floor 3, Roof
export const INDOOR_WATER_Y = 0.34;
export const OUTDOOR_WATER_Y = -0.04;

// Corner Building Footprint (x, z in [-7.4, 1.8])
export const BLDG_MIN_X = -7.4;
export const BLDG_MAX_X = 1.8;
export const BLDG_MIN_Z = -7.4;
export const BLDG_MAX_Z = 1.8;

// Sidewalk Corner Bounds
export const SW_MAX_X = 2.55;
export const SW_MAX_Z = 2.55;

// Banyan Tree Core
export const TREE_BASE = new THREE.Vector3(-2.3, FLOOR_Y[0], -2.5);

// Golden Afternoon Cross-Raking Sun
export const SUN_DIR = new THREE.Vector3(0.52, 0.76, -0.39).normalize();

// Street Pond Basin Center
export const POND_CENTER = new THREE.Vector2(5.2, 5.5);

// Anime Palette Tokens (Three-Render-Two / 三渲二)
export const PALETTE = {
  emeraldBright: 0x4ec263,
  emeraldLeaf: 0x7be06b,
  emeraldDeep: 0x2f8b52,
  chartreuseLeaf: 0xa2ea68,
  mossGreen: 0x5f9c54,
  mossBright: 0x87ba5b,
  goldenSun: 0xffe58f,
  warmGold: 0xffd268,
  concreteLight: 0xdcd8ce,
  concreteMid: 0xbcb8ae,
  concreteDark: 0x8a8780,
  rustRed: 0xb6543a,
  rustDark: 0x8f3c29,
  outlinePine: 0x24342c,
  bougainvillea: 0xe45283,
  bougainvilleaLight: 0xf27a9d,
  skyTeal: 0x82c9e8,
  asphalt: 0x4c5866,
  barkWarm: 0x6f5a4a,
  plinthTrim: 0x2a3330,
};
