import * as THREE from 'three';
import { FLOOR_Y, PALETTE } from './config.js';
import {
  addOutlinedMesh,
  createFoliageMaterial,
  createToonMaterial,
  spherizeNormals,
} from './materials.js';
import {
  createClockFaceTexture,
  createPaintingTexture,
  createWallpaperTexture,
} from './textures.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createBuildingInterior(scene) {
  const group = new THREE.Group();
  group.name = 'building_interior';
  const rng = seededRand(999);

  const woodDarkMat = createToonMaterial({ color: 0x5c3c2e, interior: true, glossy: 0.25 });
  const woodWarmMat = createToonMaterial({ color: 0x9b6e4a, interior: true, glossy: 0.15 });
  const sofaMat = createToonMaterial({ color: 0x628b82, interior: true, rimStrength: 0.24 });
  const sofaCushionMat = createToonMaterial({ color: 0x8cb3a6, interior: true, rimStrength: 0.26 });
  const rustMetalMat = createToonMaterial({ color: 0x8f4938, interior: true, glossy: 0.2 });
  const freezerMat = createToonMaterial({ color: 0xdfeae4, interior: true, glossy: 0.32 });
  const brassMat = createToonMaterial({ color: 0xdab254, interior: true, glossy: 0.55 });
  const paperMat = createToonMaterial({ color: 0xf4eedc, interior: true, side: THREE.DoubleSide });
  const mossMat = createToonMaterial({ color: PALETTE.mossGreen, interior: true, dappled: true });
  const brightMossMat = createToonMaterial({ color: PALETTE.mossBright, interior: true, dappled: true });
  const fernMat = createFoliageMaterial({ color: PALETTE.emeraldBright, windAmp: 0.035, translucency: 0.65 });
  const flowerYellowMat = createToonMaterial({ color: 0xffe466, interior: true });
  const flowerWhiteMat = createToonMaterial({ color: 0xfffaf0, interior: true });

  const f1Y = FLOOR_Y[0];

  // -------------------------------------------------------
  // 1. Old Upright Piano (-4.2, 0.28, -2.85) angled into sunbeam & front-right sightline
  // -------------------------------------------------------
  const piano = new THREE.Group();
  piano.position.set(-4.2, f1Y, -2.85);
  piano.rotation.y = 0.72;

  // Lower & upper upright body
  addOutlinedMesh(piano, new THREE.BoxGeometry(1.48, 1.24, 0.56), woodDarkMat, {
    position: [0, 0.62, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  // Propped top lid
  addOutlinedMesh(piano, new THREE.BoxGeometry(1.48, 0.05, 0.54), woodDarkMat, {
    position: [0, 1.30, -0.04],
    rotation: [-0.26, 0, 0],
    outlineThickness: 0.008,
  });
  // Keyboard bed
  addOutlinedMesh(piano, new THREE.BoxGeometry(1.44, 0.10, 0.36), woodDarkMat, {
    position: [0, 0.72, 0.36],
    outlineThickness: 0.008,
    crease: true,
  });
  // Exposed yellowed ivory keys + black sharps (some crooked)
  const ivoryMat = createToonMaterial({ color: 0xf2e6c8, interior: true });
  const ebonyMat = createToonMaterial({ color: 0x242628, interior: true });
  for (let k = 0; k < 18; k++) {
    if (k === 11) continue; // missing key detail
    const kx = -0.60 + k * 0.071;
    addOutlinedMesh(piano, new THREE.BoxGeometry(0.062, 0.035, 0.22), ivoryMat, {
      position: [kx, 0.78, 0.39],
      rotation: [k === 6 ? 0.09 : 0, 0, k === 13 ? -0.06 : 0],
      outline: false,
    });
    if (k % 7 !== 2 && k % 7 !== 6 && k < 17) {
      addOutlinedMesh(piano, new THREE.BoxGeometry(0.036, 0.045, 0.13), ebonyMat, {
        position: [kx + 0.035, 0.80, 0.34],
        outline: false,
      });
    }
  }
  // Leaning sheet music & brass pedals
  addOutlinedMesh(piano, new THREE.BoxGeometry(0.44, 0.30, 0.02), paperMat, {
    position: [0.05, 1.02, 0.29],
    rotation: [-0.18, 0, 0.08],
    outline: false,
  });
  [-0.08, 0, 0.08].forEach((px) => {
    addOutlinedMesh(piano, new THREE.BoxGeometry(0.04, 0.03, 0.12), brassMat, {
      position: [px, 0.05, 0.30],
      outline: false,
    });
  });
  // Moss & fern at piano base
  addOutlinedMesh(piano, new THREE.SphereGeometry(0.22, 8, 6), brightMossMat, {
    position: [-0.52, 0.05, 0.34],
    scale: [1.4, 0.35, 1.0],
    outline: false,
  });
  group.add(piano);

  // -------------------------------------------------------
  // 2. Dusty Weathered Sofa (-5.35, 0.28, -0.35)
  // -------------------------------------------------------
  const sofa = new THREE.Group();
  sofa.position.set(-5.35, f1Y, -0.35);
  sofa.rotation.y = 0.92;

  addOutlinedMesh(sofa, new THREE.BoxGeometry(1.92, 0.32, 0.86), sofaMat, {
    position: [0, 0.22, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  addOutlinedMesh(sofa, new THREE.BoxGeometry(1.92, 0.62, 0.24), sofaMat, {
    position: [0, 0.64, -0.31],
    rotation: [-0.12, 0, 0],
    outlineThickness: 0.010,
  });
  [-0.86, 0.86].forEach((ax) => {
    addOutlinedMesh(sofa, new THREE.BoxGeometry(0.22, 0.44, 0.84), sofaMat, {
      position: [ax, 0.44, 0],
      outlineThickness: 0.009,
    });
  });
  [-0.45, 0.45].forEach((cx, idx) => {
    addOutlinedMesh(sofa, new THREE.BoxGeometry(0.76, 0.15, 0.64), sofaCushionMat, {
      position: [cx, 0.43, 0.06],
      rotation: [0, idx === 0 ? 0.04 : -0.05, 0],
      outlineThickness: 0.007,
    });
  });
  // Creeping moss & vine across armrest
  addOutlinedMesh(sofa, new THREE.SphereGeometry(0.18, 8, 6), mossMat, {
    position: [0.85, 0.68, 0.12],
    scale: [1.1, 0.4, 1.4],
    outline: false,
  });
  group.add(sofa);

  // -------------------------------------------------------
  // 3. Collapsed Metal Shop Shelves + Scattered Goods
  // -------------------------------------------------------
  function buildShelf(pos, rot) {
    const sh = new THREE.Group();
    sh.position.set(...pos);
    sh.rotation.set(...rot);
    [
      [-0.68, -0.22],
      [0.68, -0.22],
      [-0.68, 0.22],
      [0.68, 0.22],
    ].forEach(([px, pz]) => {
      addOutlinedMesh(sh, new THREE.BoxGeometry(0.05, 1.85, 0.05), rustMetalMat, {
        position: [px, 0.925, pz],
        outlineThickness: 0.006,
      });
    });
    [0.25, 0.78, 1.32, 1.82].forEach((sy) => {
      addOutlinedMesh(sh, new THREE.BoxGeometry(1.42, 0.04, 0.50), rustMetalMat, {
        position: [0, sy, 0],
        outlineThickness: 0.007,
      });
    });
    group.add(sh);
  }
  // Leaning tall shelf against back-left wall
  buildShelf([-5.7, f1Y, -4.3], [0.12, 0.35, -0.58]);
  // Fallen shelf flat on tiles
  buildShelf([-4.1, f1Y + 0.26, -4.85], [1.44, 0.48, 0.18]);

  // Scattered retro tins, jars, and boxes on Floor 1
  const propColors = [0xd66b58, 0x5da8b5, 0xe8c458, 0xc9be9f, 0x76b874];
  for (let i = 0; i < 24; i++) {
    const px = -6.4 + rng() * 4.2;
    const pz = -5.8 + rng() * 2.6;
    const pMat = createToonMaterial({ color: propColors[i % propColors.length], interior: true, glossy: 0.2 });
    const geo =
      i % 3 === 0
        ? new THREE.CylinderGeometry(0.065, 0.065, 0.15, 8)
        : new THREE.BoxGeometry(0.18, 0.12, 0.14);
    addOutlinedMesh(group, geo, pMat, {
      position: [px, f1Y + 0.07, pz],
      rotation: [rng() * 1.4, rng() * Math.PI, rng() * 1.4],
      outlineThickness: 0.005,
    });
  }

  // -------------------------------------------------------
  // 4. Rusted Ice-Cream / Display Freezer (-0.4, 0.28, -4.65)
  // -------------------------------------------------------
  const freezer = new THREE.Group();
  freezer.position.set(-0.4, f1Y, -4.65);
  freezer.rotation.y = -0.24;
  addOutlinedMesh(freezer, new THREE.BoxGeometry(1.65, 0.88, 0.82), freezerMat, {
    position: [0, 0.44, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  addOutlinedMesh(freezer, new THREE.BoxGeometry(1.69, 0.14, 0.85), rustMetalMat, {
    position: [0, 0.07, 0],
    outlineThickness: 0.008,
  });
  // Ajar crooked glass lid
  addOutlinedMesh(freezer, new THREE.BoxGeometry(0.84, 0.04, 0.78), freezerMat, {
    position: [-0.36, 0.94, -0.08],
    rotation: [-0.32, 0.12, 0.16],
    outlineThickness: 0.007,
  });
  // Weeds & moss growing out from open freezer
  for (let w = 0; w < 6; w++) {
    const h = 0.34 + rng() * 0.24;
    const g = new THREE.ConeGeometry(0.08, h, 5);
    g.translate(0, h * 0.5, 0);
    addOutlinedMesh(freezer, g, fernMat, {
      position: [0.15 + (rng() - 0.5) * 0.5, 0.82, (rng() - 0.5) * 0.35],
      rotation: [(rng() - 0.5) * 0.5, rng() * Math.PI, (rng() - 0.5) * 0.5],
      outline: false,
    });
  }
  group.add(freezer);

  // -------------------------------------------------------
  // 5. Overturned Cafe Tables & Chairs
  // -------------------------------------------------------
  function buildCafeTable(pos, rot) {
    const tbl = new THREE.Group();
    tbl.position.set(...pos);
    tbl.rotation.set(...rot);
    addOutlinedMesh(tbl, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 14), woodWarmMat, {
      position: [0, 0.72, 0],
      outlineThickness: 0.008,
    });
    addOutlinedMesh(tbl, new THREE.CylinderGeometry(0.045, 0.055, 0.70, 8), rustMetalMat, {
      position: [0, 0.35, 0],
      outlineThickness: 0.007,
    });
    addOutlinedMesh(tbl, new THREE.CylinderGeometry(0.28, 0.32, 0.05, 10), rustMetalMat, {
      position: [0, 0.025, 0],
      outlineThickness: 0.007,
    });
    group.add(tbl);
  }
  // Upright sunlit cafe table
  buildCafeTable([-0.9, f1Y, -1.75], [0, 0.3, 0]);
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.045, 0.04, 0.09, 8), freezerMat, {
    position: [-0.82, f1Y + 0.79, -1.70],
    outlineThickness: 0.005,
  });
  // Tipped cafe table
  buildCafeTable([-2.1, f1Y + 0.44, 0.35], [1.42, 0.4, 0.3]);

  function buildChair(pos, rot) {
    const ch = new THREE.Group();
    ch.position.set(...pos);
    ch.rotation.set(...rot);
    addOutlinedMesh(ch, new THREE.BoxGeometry(0.42, 0.045, 0.42), woodWarmMat, {
      position: [0, 0.42, 0],
      outlineThickness: 0.007,
    });
    addOutlinedMesh(ch, new THREE.BoxGeometry(0.42, 0.44, 0.045), woodWarmMat, {
      position: [0, 0.64, -0.19],
      outlineThickness: 0.007,
    });
    [
      [-0.17, -0.17],
      [0.17, -0.17],
      [-0.17, 0.17],
      [0.17, 0.17],
    ].forEach(([lx, lz]) => {
      addOutlinedMesh(ch, new THREE.CylinderGeometry(0.02, 0.02, 0.42, 6), woodDarkMat, {
        position: [lx, 0.21, lz],
        outlineThickness: 0.005,
      });
    });
    group.add(ch);
  }
  buildChair([-0.2, f1Y, -1.5], [0, -0.8, 0]);
  buildChair([-1.5, f1Y + 0.21, -2.0], [0.2, 0.9, 1.48]); // knocked on its side in shallow water
  buildChair([-2.7, f1Y + 0.21, 0.7], [-1.46, 0.3, 0.2]);
  buildChair([0.2, f1Y, -0.4], [0, 2.2, 0]);

  // -------------------------------------------------------
  // 6. Crooked Hanging Chandelier (Dangling from Floor 2 Ceiling)
  // -------------------------------------------------------
  const chandelierPivot = new THREE.Group();
  chandelierPivot.position.set(-1.85, FLOOR_Y[1] - 0.12, -0.85);
  chandelierPivot.rotation.set(0.22, 0.3, -0.52);

  addOutlinedMesh(chandelierPivot, new THREE.CylinderGeometry(0.02, 0.02, 1.45, 6), brassMat, {
    position: [0, -0.72, 0],
    outlineThickness: 0.006,
  });
  addOutlinedMesh(chandelierPivot, new THREE.CylinderGeometry(0.18, 0.12, 0.16, 10), brassMat, {
    position: [0, -1.42, 0],
    outlineThickness: 0.008,
  });
  const bulbGlassMat = createToonMaterial({ color: 0xfff8dc, interior: true, glossy: 0.6 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const armLen = 0.44;
    addOutlinedMesh(chandelierPivot, new THREE.BoxGeometry(armLen, 0.03, 0.03), brassMat, {
      position: [Math.cos(a) * armLen * 0.5, -1.42, Math.sin(a) * armLen * 0.5],
      rotation: [0, -a, 0],
      outlineThickness: 0.005,
    });
    if (i !== 2) {
      addOutlinedMesh(chandelierPivot, new THREE.SphereGeometry(0.085, 8, 8), bulbGlassMat, {
        position: [Math.cos(a) * armLen, -1.33, Math.sin(a) * armLen],
        outlineThickness: 0.005,
      });
    }
  }
  group.add(chandelierPivot);

  // -------------------------------------------------------
  // 7. Tilted Wall Clock & Crooked Picture Frames (Intact Back Walls)
  // -------------------------------------------------------
  const clockMat = createToonMaterial({ color: 0xffffff, map: createClockFaceTexture(), interior: true });
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), woodDarkMat, {
    position: [-1.4, f1Y + 2.45, -7.14],
    rotation: [Math.PI * 0.5, 0, -0.28],
    outlineThickness: 0.008,
  });
  const clockFace = new THREE.Mesh(new THREE.CircleGeometry(0.28, 18), clockMat);
  clockFace.position.set(-1.4, f1Y + 2.45, -7.09);
  clockFace.rotation.z = -0.28;
  group.add(clockFace);

  const frameSpecs = [
    { pos: [-4.8, f1Y + 2.18, -7.14], rot: [0, 0, 0.16], w: 0.85, h: 0.64, idx: 0 },
    { pos: [-3.6, f1Y + 2.05, -7.14], rot: [0, 0, -0.22], w: 0.66, h: 0.52, idx: 1 },
    { pos: [-7.14, f1Y + 2.15, -3.5], rot: [0, Math.PI * 0.5, 0.14], w: 0.82, h: 0.60, idx: 2 },
    { pos: [-7.14, f1Y + 2.25, -1.4], rot: [0, Math.PI * 0.5, -0.18], w: 0.72, h: 0.54, idx: 0 },
  ];
  frameSpecs.forEach((f) => {
    const fGrp = new THREE.Group();
    fGrp.position.set(...f.pos);
    fGrp.rotation.set(...f.rot);
    addOutlinedMesh(fGrp, new THREE.BoxGeometry(f.w, f.h, 0.06), woodDarkMat, {
      outlineThickness: 0.007,
    });
    const artMat = createToonMaterial({ color: 0xffffff, map: createPaintingTexture(f.idx), interior: true });
    const art = new THREE.Mesh(new THREE.PlaneGeometry(f.w - 0.10, f.h - 0.10), artMat);
    art.position.z = 0.032;
    fGrp.add(art);
    group.add(fGrp);
  });

  // -------------------------------------------------------
  // 8. Corner Wooden Crates & Scattered Book Pages
  // -------------------------------------------------------
  const cratePositions = [
    [-6.45, f1Y + 0.30, -6.25, 0.12],
    [-5.75, f1Y + 0.25, -6.45, -0.24],
    [-6.25, f1Y + 0.84, -6.30, 0.38],
  ];
  cratePositions.forEach(([cx, cy, cz, ry]) => {
    addOutlinedMesh(group, new THREE.BoxGeometry(0.62, 0.52, 0.62), woodWarmMat, {
      position: [cx, cy, cz],
      rotation: [0, ry, 0],
      outlineThickness: 0.008,
      crease: true,
    });
  });

  // Fallen open books
  const bookColors = [0x4c7c92, 0xb6543a, 0x5c8b5e, 0xd8a84e];
  [
    [-4.8, f1Y + 0.03, -2.5],
    [-3.1, f1Y + 0.03, -0.5],
    [-5.8, f1Y + 0.03, 0.8],
    [-1.4, f1Y + 0.03, -3.5],
  ].forEach(([bx, by, bz], idx) => {
    const bMat = createToonMaterial({ color: bookColors[idx], interior: true });
    addOutlinedMesh(group, new THREE.BoxGeometry(0.30, 0.04, 0.22), bMat, {
      position: [bx, by, bz],
      rotation: [0, rng() * Math.PI, 0],
      outlineThickness: 0.005,
    });
    addOutlinedMesh(group, new THREE.BoxGeometry(0.26, 0.025, 0.19), paperMat, {
      position: [bx, by + 0.022, bz],
      rotation: [0, rng() * Math.PI, 0],
      outline: false,
    });
  });

  // ~28 scattered curled ivory book pages
  const pageGeo = new THREE.PlaneGeometry(0.16, 0.21, 3, 2);
  const pPos = pageGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    pPos.setZ(i, Math.sin(pPos.getX(i) * 14.0) * 0.018);
  }
  pageGeo.computeVertexNormals();
  pageGeo.rotateX(-Math.PI * 0.5);

  for (let i = 0; i < 28; i++) {
    const px = -6.6 + rng() * 7.2;
    const pz = -6.4 + rng() * 7.4;
    const onWater = px > -4.2 && px < 0.7 && pz > -2.6 && pz < 1.2;
    const py = onWater ? 0.348 : f1Y + 0.015;
    const page = new THREE.Mesh(pageGeo, paperMat);
    page.position.set(px, py, pz);
    page.rotation.y = rng() * Math.PI * 2;
    group.add(page);
  }

  // -------------------------------------------------------
  // 9. Encroaching Interior Flora (Ferns, Moss & Sunlit Wildflowers)
  // -------------------------------------------------------
  function addFernCluster(x, y, z, scale = 1.0) {
    const fGrp = new THREE.Group();
    fGrp.position.set(x, y, z);
    const frondCount = 7;
    for (let i = 0; i < frondCount; i++) {
      const a = (i / frondCount) * Math.PI * 2 + rng() * 0.35;
      const len = (0.48 + rng() * 0.26) * scale;
      const frondGeo = new THREE.ConeGeometry(0.11 * scale, len, 4);
      frondGeo.scale(1.4, 1.0, 0.22);
      frondGeo.translate(0, len * 0.5, 0);
      addOutlinedMesh(fGrp, frondGeo, fernMat, {
        rotation: [0.68 + rng() * 0.32, a, 0],
        outline: false,
      });
    }
    group.add(fGrp);
  }

  // Ferns & moss spreading along inner wall bases, window sills & pond margins
  const fernSpots = [
    [-6.6, f1Y, 1.1, 1.15],
    [-4.8, f1Y, 1.25, 1.0],
    [-2.4, f1Y, 1.32, 0.95],
    [1.15, f1Y, -2.5, 1.1],
    [1.18, f1Y, -0.2, 1.0],
    [-6.8, f1Y, -2.2, 1.2],
    [-6.8, f1Y, -5.0, 1.05],
    [-3.6, f1Y, -6.7, 1.1],
    [-1.2, f1Y, -6.6, 1.0],
    [-4.2, f1Y + 0.58, 1.65, 0.72], // growing on front window sill
    [1.65, f1Y + 0.84, -4.8, 0.75], // growing on side window sill
  ];
  fernSpots.forEach(([fx, fy, fz, sc]) => addFernCluster(fx, fy, fz, sc));

  // Moss cushions lining inner edges + blooming wildflowers in sunlit interior spots
  for (let i = 0; i < 24; i++) {
    const alongBack = i < 10;
    const mx = alongBack ? -6.9 + rng() * 8.0 : -6.95 + rng() * 0.5;
    const mz = alongBack ? -6.95 + rng() * 0.5 : -6.8 + rng() * 8.2;
    const mGeo = new THREE.DodecahedronGeometry(0.24 + rng() * 0.16, 1);
    mGeo.scale(1.3, 0.42, 1.1);
    spherizeNormals(mGeo);
    addOutlinedMesh(group, mGeo, i % 2 === 0 ? mossMat : brightMossMat, {
      position: [mx, f1Y + 0.04, mz],
      outline: false,
    });
  }

  // Sunlit indoor wildflowers
  for (let i = 0; i < 18; i++) {
    const wx = -5.5 + rng() * 6.5;
    const wz = -4.2 + rng() * 5.6;
    if (wx > -4.0 && wx < 0.5 && wz > -2.4 && wz < 1.1) continue; // skip pond center
    const flGeo = new THREE.DodecahedronGeometry(0.06, 0);
    addOutlinedMesh(group, flGeo, i % 2 === 0 ? flowerYellowMat : flowerWhiteMat, {
      position: [wx, f1Y + 0.16, wz],
      outline: false,
    });
  }

  // -------------------------------------------------------
  // 10. Floor 2 & Floor 3 Ruined Interior Details
  // -------------------------------------------------------
  const f2Y = FLOOR_Y[1];
  const wallpaperMat = createToonMaterial({
    color: 0xffffff,
    map: createWallpaperTexture(),
    interior: true,
    dappled: true,
  });

  // Interior wallpaper backing panels on Floor 2 back & left walls
  const wp1 = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 2.9), wallpaperMat);
  wp1.position.set(-4.8, f2Y + 1.5, -7.16);
  group.add(wp1);
  const wp2 = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.9), wallpaperMat);
  wp2.rotation.y = Math.PI * 0.5;
  wp2.position.set(-7.16, f2Y + 1.5, -4.9);
  group.add(wp2);

  // Leaning wooden bookshelf on Floor 2 filled with tiny colorful books
  const shelf2 = new THREE.Group();
  shelf2.position.set(-6.1, f2Y, -5.8);
  shelf2.rotation.set(0, 0.25, -0.14);
  addOutlinedMesh(shelf2, new THREE.BoxGeometry(1.45, 1.95, 0.42), woodWarmMat, {
    position: [0, 0.98, 0],
    outlineThickness: 0.009,
    crease: true,
  });
  for (let row = 0; row < 3; row++) {
    for (let b = 0; b < 7; b++) {
      const bMat = createToonMaterial({ color: bookColors[(row + b) % bookColors.length], interior: true });
      addOutlinedMesh(shelf2, new THREE.BoxGeometry(0.11, 0.26, 0.28), bMat, {
        position: [-0.52 + b * 0.16, 0.38 + row * 0.52, 0.12],
        rotation: [0, 0, (rng() - 0.5) * 0.22],
        outline: false,
      });
    }
  }
  group.add(shelf2);

  // Overturned study desk & chair on Floor 2
  const desk2 = new THREE.Group();
  desk2.position.set(-4.2, f2Y, -0.6);
  desk2.rotation.set(0.08, 0.4, 0.22);
  addOutlinedMesh(desk2, new THREE.BoxGeometry(1.25, 0.08, 0.72), woodWarmMat, {
    position: [0, 0.74, 0],
    outlineThickness: 0.008,
  });
  [-0.54, 0.54].forEach((dx) => {
    addOutlinedMesh(desk2, new THREE.BoxGeometry(0.08, 0.72, 0.64), woodDarkMat, {
      position: [dx, 0.36, 0],
      outlineThickness: 0.007,
    });
  });
  group.add(desk2);
  buildChair([-3.5, f2Y + 0.21, -0.2], [1.45, 0.7, 0.2]);

  // Floor 2 & Floor 3 creeping ferns along jagged slab fractures
  addFernCluster(-1.2, f2Y, -1.6, 0.95);
  addFernCluster(-2.8, f2Y, 1.0, 0.9);
  addFernCluster(-4.8, FLOOR_Y[2], -0.8, 0.85);

  // Floor 3 rusted filing cabinet tilted near back corner
  addOutlinedMesh(group, new THREE.BoxGeometry(0.68, 1.25, 0.56), rustMetalMat, {
    position: [-6.1, FLOOR_Y[2] + 0.62, -5.2],
    rotation: [0.15, 0.45, -0.22],
    outlineThickness: 0.009,
    crease: true,
  });

  scene.add(group);

  return {
    group,
    update(t) {
      // Gentle draft sway on the crooked hanging chandelier
      chandelierPivot.rotation.z = -0.52 + Math.sin(t * 0.9) * 0.022;
      chandelierPivot.rotation.x = 0.22 + Math.cos(t * 0.7) * 0.016;
    },
  };
}
