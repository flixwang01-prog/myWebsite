import * as THREE from 'three';
import {
  BLDG_MAX_X,
  BLDG_MAX_Z,
  BLDG_MIN_X,
  BLDG_MIN_Z,
  FLOOR_Y,
  PALETTE,
  SIDEWALK_Y,
} from './config.js';
import {
  addOutlinedMesh,
  createClothMaterial,
  createFoliageMaterial,
  createSculptedFoliageClusterGeo,
  createToonMaterial,
} from './materials.js';
import {
  createConcreteTexture,
  createGraffitiWallTexture,
  createTileFloorTexture,
} from './textures.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Create jagged floor slab with central banyan tree burst crater and collapsed front-right corner.
 */
function createJaggedSlabGeometry(points, holeCenter, holeRadius, thickness = 0.22, rng) {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();

  if (holeRadius > 0.2) {
    const hole = new THREE.Path();
    const segs = 14;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const r = holeRadius * (0.86 + rng() * 0.28);
      const hx = holeCenter[0] + Math.cos(a) * r;
      const hz = holeCenter[1] + Math.sin(a) * r;
      if (i === 0) hole.moveTo(hx, hz);
      else hole.lineTo(hx, hz);
    }
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.rotateX(Math.PI * 0.5);
  return geo;
}

export function createBuildingExterior(scene) {
  const group = new THREE.Group();
  group.name = 'building_exterior';
  const rng = seededRand(888);

  const concreteTex0 = createConcreteTexture(0);
  const concreteTex1 = createConcreteTexture(1);
  const graffitiTex = createGraffitiWallTexture();
  const tileTex = createTileFloorTexture();

  const wallMat = createToonMaterial({
    color: 0xfaf7ef,
    map: concreteTex0,
    dappled: true,
    interior: false,
    rimStrength: 0.16,
  });
  const slabMat = createToonMaterial({
    color: 0xf7f3ea,
    map: concreteTex1,
    dappled: true,
    interior: false,
    rimStrength: 0.14,
  });
  const graffitiMat = createToonMaterial({
    color: 0xffffff,
    map: graffitiTex,
    dappled: true,
    rimStrength: 0.16,
  });
  const tileFloorMat = createToonMaterial({
    color: 0xffffff,
    map: tileTex,
    dappled: true,
    interior: true,
    glossy: 0.14,
  });
  const rustMat = createToonMaterial({ color: PALETTE.rustRed, glossy: 0.20 });
  const darkMetalMat = createToonMaterial({ color: 0x3b4442, glossy: 0.25 });
  const mossMat = createToonMaterial({ color: PALETTE.mossGreen, dappled: true });
  const glassMat = createToonMaterial({
    color: 0xa6dce6,
    transparent: true,
    opacity: 0.42,
    glossy: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ivyMat = createFoliageMaterial({ color: PALETTE.emeraldBright, windAmp: 0.045, translucency: 0.55 });
  const ivyDarkMat = createFoliageMaterial({ color: PALETTE.emeraldDeep, windAmp: 0.04, translucency: 0.4 });
  const blossomMat = createFoliageMaterial({ color: PALETTE.bougainvillea, windAmp: 0.055, translucency: 0.45 });
  const blossomLightMat = createFoliageMaterial({ color: PALETTE.bougainvilleaLight, windAmp: 0.055, translucency: 0.5 });

  // -------------------------------------------------------
  // 1. Floor 1 Tile Base Slab
  // -------------------------------------------------------
  const f1SlabGeo = new THREE.BoxGeometry(BLDG_MAX_X - BLDG_MIN_X, 0.08, BLDG_MAX_Z - BLDG_MIN_Z);
  addOutlinedMesh(group, f1SlabGeo, tileFloorMat, {
    position: [(BLDG_MIN_X + BLDG_MAX_X) * 0.5, FLOOR_Y[0] - 0.04, (BLDG_MIN_Z + BLDG_MAX_Z) * 0.5],
    outlineThickness: 0.008,
    crease: true,
    creaseOpacity: 0.25,
  });

  // -------------------------------------------------------
  // 2. Jagged Collapsed Floor Slabs (Floor 2, Floor 3, Roof) + Protruding Rebar
  // -------------------------------------------------------
  // Floor 2 (~65% intact, front-right collapsed away for clear interior views)
  const f2Pts = [
    [-7.4, -7.4],
    [1.8, -7.4],
    [1.8, -3.5],
    [1.1, -2.5],
    [-0.1, -1.8],
    [-0.9, -0.5],
    [-1.4, 0.9],
    [-2.5, 1.8],
    [-7.4, 1.8],
  ];
  const f2Geo = createJaggedSlabGeometry(f2Pts, [-2.3, -2.5], 2.15, 0.22, rng);
  f2Geo.translate(0, FLOOR_Y[1], 0);
  addOutlinedMesh(group, f2Geo, slabMat, {
    outlineThickness: 0.010,
    crease: true,
    creaseOpacity: 0.34,
  });

  // Floor 3 (~46% intact, stepped back more)
  const f3Pts = [
    [-7.4, -7.4],
    [1.8, -7.4],
    [1.8, -5.0],
    [0.5, -4.0],
    [-0.7, -3.0],
    [-2.2, -1.6],
    [-3.8, -0.3],
    [-4.8, 1.8],
    [-7.4, 1.8],
  ];
  const f3Geo = createJaggedSlabGeometry(f3Pts, [-2.3, -2.5], 2.35, 0.22, rng);
  f3Geo.translate(0, FLOOR_Y[2], 0);
  addOutlinedMesh(group, f3Geo, slabMat, {
    outlineThickness: 0.010,
    crease: true,
    creaseOpacity: 0.34,
  });

  // Roof (~35% intact, dramatic sunlit crater opening overhead)
  const roofPts = [
    [-7.4, -7.4],
    [1.6, -7.4],
    [0.2, -5.6],
    [-1.4, -4.4],
    [-3.1, -2.6],
    [-5.0, -1.2],
    [-6.0, 1.5],
    [-7.4, 1.8],
  ];
  const roofGeo = createJaggedSlabGeometry(roofPts, [-2.7, -3.0], 1.75, 0.24, rng);
  roofGeo.translate(0, FLOOR_Y[3], 0);
  addOutlinedMesh(group, roofGeo, slabMat, {
    outlineThickness: 0.010,
    crease: true,
    creaseOpacity: 0.35,
  });

  // Protruding bent rusty rebar rods along all jagged broken slab edges
  function addEdgeRebars(pts, yTop, countSkip = 1) {
    for (let i = 1; i < pts.length - 1; i += countSkip) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      if (!p2) continue;
      // Only jagged interior diagonal edges
      if (Math.abs(p1[0] - p2[0]) < 0.05 || Math.abs(p1[1] - p2[1]) < 0.05) continue;
      for (let k = 0; k < 3; k++) {
        const t = 0.2 + k * 0.3;
        const rx = THREE.MathUtils.lerp(p1[0], p2[0], t);
        const rz = THREE.MathUtils.lerp(p1[1], p2[1], t);
        const nx = 0.45 + rng() * 0.35;
        const nz = 0.45 + rng() * 0.35;
        const curve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(rx, yTop - 0.11, rz),
          new THREE.Vector3(rx + nx * 0.35, yTop - 0.10 + (rng() - 0.5) * 0.08, rz + nz * 0.35),
          new THREE.Vector3(rx + nx * 0.65, yTop - 0.22 - rng() * 0.18, rz + nz * 0.65),
        ]);
        addOutlinedMesh(group, new THREE.TubeGeometry(curve, 5, 0.022, 5, false), rustMat, {
          outlineThickness: 0.006,
        });
      }
    }
  }
  addEdgeRebars(f2Pts, FLOOR_Y[1]);
  addEdgeRebars(f3Pts, FLOOR_Y[2]);
  addEdgeRebars(roofPts, FLOOR_Y[3]);

  // -------------------------------------------------------
  // 3. Structural Columns & Snapped Beams
  // -------------------------------------------------------
  const columns = [
    { x: -7.2, z: -7.2, h: FLOOR_Y[3] - SIDEWALK_Y + 0.5 },
    { x: -7.2, z: -2.8, h: FLOOR_Y[3] - SIDEWALK_Y + 0.3 },
    { x: -7.2, z: 1.6, h: FLOOR_Y[3] - SIDEWALK_Y + 0.2 },
    { x: -2.6, z: -7.2, h: FLOOR_Y[3] - SIDEWALK_Y + 0.3 },
    { x: 1.6, z: -7.2, h: FLOOR_Y[3] - SIDEWALK_Y - 0.2 },
    { x: 1.6, z: -2.8, h: FLOOR_Y[2] - SIDEWALK_Y + 0.6 },
    { x: 1.6, z: 1.6, h: FLOOR_Y[1] - SIDEWALK_Y + 1.15 }, // snapped corner column revealing Floor 1/2!
    { x: -2.6, z: 1.6, h: FLOOR_Y[2] - SIDEWALK_Y + 0.5 },
  ];
  columns.forEach((col) => {
    const cGeo = new THREE.BoxGeometry(0.36, col.h, 0.36);
    addOutlinedMesh(group, cGeo, concreteTex0 ? wallMat : slabMat, {
      position: [col.x, SIDEWALK_Y + col.h * 0.5, col.z],
      outlineThickness: 0.010,
      crease: true,
    });
  });
  // Rebar sticking out of snapped corner column (1.6, 1.6)
  for (let i = 0; i < 4; i++) {
    const ox = (i % 2 === 0 ? -1 : 1) * 0.08;
    const oz = (i < 2 ? -1 : 1) * 0.08;
    const yTop = SIDEWALK_Y + FLOOR_Y[1] - SIDEWALK_Y + 1.15;
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.6 + ox, yTop - 0.05, 1.6 + oz),
      new THREE.Vector3(1.6 + ox * 1.6, yTop + 0.28, 1.6 + oz * 1.6),
      new THREE.Vector3(1.6 + ox * 2.2, yTop + 0.42, 1.6 + oz * 1.1),
    ]);
    addOutlinedMesh(group, new THREE.TubeGeometry(c, 5, 0.022, 5, false), rustMat, {
      outlineThickness: 0.006,
    });
  }

  // -------------------------------------------------------
  // 4. Exterior Walls, Broken Windows, Collapsed Wall Hole & Awning
  // -------------------------------------------------------
  function addWallBlock(x, y, z, w, h, d, mat = wallMat) {
    const geo = new THREE.BoxGeometry(w, h, d);
    return addOutlinedMesh(group, geo, mat, {
      position: [x, y + h * 0.5, z],
      outlineThickness: 0.010,
      crease: true,
      creaseOpacity: 0.30,
    });
  }

  // Back wall (-Z at z = -7.3)
  addWallBlock(-2.8, FLOOR_Y[0], -7.3, 9.2, 3.35, 0.24, wallMat); // F1 full back wall
  addWallBlock(-4.8, FLOOR_Y[1], -7.3, 5.2, 3.15, 0.24, wallMat); // F2 left back
  addWallBlock(0.5, FLOOR_Y[1], -7.3, 2.5, 3.15, 0.24, wallMat); // F2 right back (window gap between)
  addWallBlock(-2.0, FLOOR_Y[1], -7.3, 2.8, 0.92, 0.24, wallMat); // F2 back window sill
  addWallBlock(-4.9, FLOOR_Y[2], -7.3, 4.9, 2.95, 0.24, wallMat); // F3 back left
  addWallBlock(0.2, FLOOR_Y[2], -7.3, 2.8, 1.45, 0.24, wallMat); // F3 partial back right

  // Left wall (-X at x = -7.3)
  addWallBlock(-7.3, FLOOR_Y[0], -2.8, 0.24, 3.35, 9.2, wallMat); // F1 full left wall
  addWallBlock(-7.3, FLOOR_Y[1], -4.9, 0.24, 3.15, 4.8, wallMat); // F2 left back
  addWallBlock(-7.3, FLOOR_Y[1], 0.3, 0.24, 3.15, 2.8, wallMat); // F2 left front (window gap)
  addWallBlock(-7.3, FLOOR_Y[1], -1.8, 0.24, 0.95, 2.1, wallMat); // F2 left window sill
  addWallBlock(-7.3, FLOOR_Y[2], -4.5, 0.24, 2.95, 5.6, wallMat); // F3 left back
  addWallBlock(-7.3, FLOOR_Y[2], -0.2, 0.24, 1.65, 3.4, wallMat); // F3 stepped front

  // Front facade (+Z at z = 1.7) — wide shattered storefront windows & open doorway!
  addWallBlock(-6.6, FLOOR_Y[0], 1.7, 1.5, 3.35, 0.24, graffitiMat); // F1 left corner pier
  addWallBlock(-3.7, FLOOR_Y[0], 1.7, 4.3, 0.56, 0.24, wallMat); // Low window sill
  addWallBlock(-3.7, FLOOR_Y[0] + 2.85, 1.7, 4.3, 0.50, 0.24, wallMat); // Top transom lintel
  addWallBlock(1.15, FLOOR_Y[0], 1.7, 1.3, 3.35, 0.24, graffitiMat); // F1 right corner pier

  // Rusted storefront window frame mullions + jagged glass shards
  [-5.75, -3.7, -1.65].forEach((mx) => {
    addOutlinedMesh(group, new THREE.BoxGeometry(0.08, 2.32, 0.10), darkMetalMat, {
      position: [mx, FLOOR_Y[0] + 1.72, 1.7],
      outlineThickness: 0.007,
    });
  });
  // Shattered triangular glass shards in frame corners
  const shardSpecs = [
    [-5.52, FLOOR_Y[0] + 0.85, 1.7, 0.42, 0.58, 0],
    [-4.02, FLOOR_Y[0] + 2.65, 1.7, 0.48, 0.44, Math.PI],
    [-1.92, FLOOR_Y[0] + 0.78, 1.7, 0.36, 0.46, 0.15],
    [-3.42, FLOOR_Y[0] + 2.68, 1.7, 0.40, 0.38, -2.9],
  ];
  shardSpecs.forEach(([sx, sy, sz, sw, sh, rz]) => {
    const sGeo = new THREE.ConeGeometry(sw * 0.5, sh, 3);
    sGeo.scale(1.0, 1.0, 0.05);
    const shard = new THREE.Mesh(sGeo, glassMat);
    shard.position.set(sx, sy, sz);
    shard.rotation.z = rz;
    group.add(shard);
  });

  // Floor 2 front facade (left half intact with broken window & balcony; right half collapsed!)
  addWallBlock(-6.4, FLOOR_Y[1], 1.7, 1.9, 3.15, 0.24, wallMat);
  addWallBlock(-4.1, FLOOR_Y[1], 1.7, 2.7, 0.92, 0.24, wallMat);
  addWallBlock(-4.1, FLOOR_Y[1] + 2.65, 1.7, 2.7, 0.50, 0.24, wallMat);
  // Broken Floor 2 balcony slab & rusted railing
  addOutlinedMesh(group, new THREE.BoxGeometry(4.4, 0.14, 0.88), slabMat, {
    position: [-4.9, FLOOR_Y[1] - 0.04, 2.15],
    outlineThickness: 0.009,
    crease: true,
  });
  for (let rx = -6.9; rx <= -3.0; rx += 0.55) {
    addOutlinedMesh(group, new THREE.CylinderGeometry(0.024, 0.024, 0.88, 6), rustMat, {
      position: [rx, FLOOR_Y[1] + 0.44, 2.54],
      rotation: [0.05, 0, (rng() - 0.5) * 0.14],
      outlineThickness: 0.006,
    });
  }
  addOutlinedMesh(group, new THREE.BoxGeometry(4.2, 0.05, 0.05), rustMat, {
    position: [-4.9, FLOOR_Y[1] + 0.88, 2.54],
    rotation: [0, 0, -0.05],
    outlineThickness: 0.006,
  });

  // Right facade (+X at x = 1.7) — giant collapsed wall hole & broken side window + graffiti!
  addWallBlock(1.7, FLOOR_Y[0], -6.5, 0.24, 3.35, 1.7, graffitiMat); // Back-right pier
  addWallBlock(1.7, FLOOR_Y[0], -4.8, 0.24, 0.82, 2.2, wallMat); // Side window sill
  addWallBlock(1.7, FLOOR_Y[0] + 2.75, -4.8, 0.24, 0.60, 2.2, wallMat); // Side window header
  addWallBlock(1.7, FLOOR_Y[0], -3.35, 0.24, 3.35, 0.9, graffitiMat); // Pier before collapsed hole
  // Big open hole from z = -2.9 to z = +1.1 (only low broken rubble wall at z = 0.6..1.2)
  addWallBlock(1.7, FLOOR_Y[0], 0.9, 0.24, 0.68, 1.3, graffitiMat);
  // Floor 2 right facade (back-right stepped ruin with graffiti & AC units)
  addWallBlock(1.7, FLOOR_Y[1], -5.2, 0.24, 3.15, 4.2, graffitiMat);
  addWallBlock(1.7, FLOOR_Y[1], -2.4, 0.24, 1.35, 1.6, wallMat);

  // Rusted AC outdoor units on right facade
  [
    [2.05, FLOOR_Y[1] + 1.05, -5.8],
    [2.05, FLOOR_Y[1] + 1.15, -4.1],
  ].forEach(([ax, ay, az], idx) => {
    const acMat = createToonMaterial({ color: 0xc8c4b8, glossy: 0.18 });
    addOutlinedMesh(group, new THREE.BoxGeometry(0.42, 0.56, 0.82), acMat, {
      position: [ax, ay, az],
      rotation: [idx * 0.08, 0, -0.09],
      outlineThickness: 0.008,
      crease: true,
    });
    const fanGrill = new THREE.Mesh(new THREE.CircleGeometry(0.20, 14), darkMetalMat);
    fanGrill.rotation.y = Math.PI * 0.5;
    fanGrill.position.set(ax + 0.215, ay, az - 0.1);
    group.add(fanGrill);
  });

  // Half-collapsed corrugated shop awning over front entrance
  const awningMat = createToonMaterial({ color: 0x568478, glossy: 0.16, side: THREE.DoubleSide });
  const awningGeo = new THREE.BoxGeometry(3.4, 0.08, 1.35);
  addOutlinedMesh(group, awningGeo, awningMat, {
    position: [-0.25, FLOOR_Y[0] + 2.95, 2.38],
    rotation: [0.32, 0, -0.10],
    outlineThickness: 0.009,
    crease: true,
  });

  // Fallen concrete rubble piles & mossy bricks around collapsed openings
  for (let i = 0; i < 16; i++) {
    const isRight = i < 9;
    const rx = isRight ? 1.3 + rng() * 1.1 : -3.8 + rng() * 5.0;
    const rz = isRight ? -2.9 + rng() * 3.8 : 1.3 + rng() * 0.95;
    const ry = SIDEWALK_Y + 0.06;
    const rw = 0.22 + rng() * 0.34;
    const rh = 0.14 + rng() * 0.20;
    const rd = 0.20 + rng() * 0.30;
    addOutlinedMesh(group, new THREE.BoxGeometry(rw, rh, rd), i % 3 === 0 ? mossMat : slabMat, {
      position: [rx, ry, rz],
      rotation: [rng() * 0.5, rng() * Math.PI, rng() * 0.5],
      outlineThickness: 0.007,
    });
  }

  // -------------------------------------------------------
  // 5. Exterior Boston Ivy & Bougainvillea Climbing Walls
  // -------------------------------------------------------
  const ivyMatrices = [];
  const ivyDarkMatrices = [];
  const blossomMatrices = [];
  const dummy = new THREE.Object3D();

  function scatterWallFoliage(x0, y0, z0, x1, y1, z1, count, blossomRatio = 0.28) {
    for (let i = 0; i < count; i++) {
      const f = rng();
      const px = THREE.MathUtils.lerp(x0, x1, f) + (rng() - 0.5) * 0.45;
      const py = THREE.MathUtils.lerp(y0, y1, f) + (rng() - 0.5) * 0.45;
      const pz = THREE.MathUtils.lerp(z0, z1, f) + (rng() - 0.5) * 0.35;
      dummy.position.set(px, py, pz);
      dummy.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      const sc = 0.75 + rng() * 0.95;
      dummy.scale.set(sc, sc * 0.85, sc);
      dummy.updateMatrix();
      if (rng() < blossomRatio) {
        blossomMatrices.push(dummy.matrix.clone());
      } else if (rng() > 0.45) {
        ivyMatrices.push(dummy.matrix.clone());
      } else {
        ivyDarkMatrices.push(dummy.matrix.clone());
      }
    }
  }

  // Front facade & awning Boston ivy + bougainvillea
  scatterWallFoliage(-7.2, 0.5, 1.9, -5.8, 6.2, 1.9, 52, 0.24);
  scatterWallFoliage(-6.8, 3.6, 2.45, -2.9, 4.3, 2.55, 36, 0.36);
  scatterWallFoliage(-1.6, 2.9, 2.25, 1.6, 3.5, 2.55, 34, 0.34);
  scatterWallFoliage(1.1, 0.5, 1.88, 1.7, 4.2, 1.88, 28, 0.25);

  // Right facade (+X) climbing vines & bougainvillea
  scatterWallFoliage(1.9, 0.8, -6.8, 1.9, 6.4, -3.2, 56, 0.32);
  scatterWallFoliage(1.9, 3.8, -4.5, 1.9, 5.2, -1.6, 28, 0.30);

  // Back/left parapet overgrowth
  scatterWallFoliage(-7.35, 2.2, -7.2, -7.35, 9.8, -0.5, 64, 0.18);
  scatterWallFoliage(-7.1, 3.4, -7.45, 1.2, 9.9, -7.45, 58, 0.20);

  const tuftGeo = createSculptedFoliageClusterGeo(0.18, [1.25, 0.95, 0.42]);
  const blossomGeo = createSculptedFoliageClusterGeo(0.08, [1.15, 0.85, 0.65]);

  const ivyInst = new THREE.InstancedMesh(tuftGeo, ivyMat, ivyMatrices.length);
  ivyMatrices.forEach((m, i) => ivyInst.setMatrixAt(i, m));
  ivyInst.castShadow = true;
  ivyInst.receiveShadow = true;
  group.add(ivyInst);

  const ivyDarkInst = new THREE.InstancedMesh(tuftGeo, ivyDarkMat, ivyDarkMatrices.length);
  ivyDarkMatrices.forEach((m, i) => ivyDarkInst.setMatrixAt(i, m));
  ivyDarkInst.castShadow = true;
  ivyDarkInst.receiveShadow = true;
  group.add(ivyDarkInst);

  const blossomInst = new THREE.InstancedMesh(blossomGeo, blossomLightMat, blossomMatrices.length);
  blossomMatrices.forEach((m, i) => blossomInst.setMatrixAt(i, m));
  blossomInst.castShadow = true;
  group.add(blossomInst);

  // Tight clusters of small bougainvillea bracts on awning, balcony & right wall
  const bractGeo = createSculptedFoliageClusterGeo(0.068, [1.1, 0.8, 0.9]);
  [
    [-4.5, FLOOR_Y[1] + 0.52, 2.62],
    [-3.2, FLOOR_Y[1] + 0.34, 2.60],
    [-0.2, FLOOR_Y[0] + 3.02, 2.72],
    [1.94, FLOOR_Y[1] + 1.85, -4.9],
  ].forEach(([bx, by, bz]) => {
    for (let k = 0; k < 6; k++) {
      addOutlinedMesh(group, bractGeo, k % 2 === 0 ? blossomMat : blossomLightMat, {
        position: [bx + (rng() - 0.5) * 0.42, by + (rng() - 0.5) * 0.24, bz + (rng() - 0.5) * 0.24],
        rotation: [rng() * Math.PI, rng() * Math.PI, rng() * Math.PI],
        outline: false,
      });
    }
  });

  // -------------------------------------------------------
  // 6. Fluttering Torn Curtains & Cloth Strips
  // -------------------------------------------------------
  const curtainMat = createClothMaterial({ color: 0xf4efe0, opacity: 0.88, windAmp: 0.18 });
  const clothBlueMat = createClothMaterial({ color: 0x9ec8c8, opacity: 0.90, windAmp: 0.22 });

  const curtainSpecs = [
    { pos: [-5.1, FLOOR_Y[0] + 2.08, 1.56], rotY: 0.08, w: 0.65, h: 1.55, mat: curtainMat },
    { pos: [-2.2, FLOOR_Y[0] + 2.02, 1.56], rotY: -0.1, w: 0.58, h: 1.65, mat: curtainMat },
    { pos: [-4.9, FLOOR_Y[1] + 1.98, 1.56], rotY: 0.12, w: 0.72, h: 1.35, mat: curtainMat },
    { pos: [1.56, FLOOR_Y[0] + 2.05, -5.5], rotY: Math.PI * 0.5, w: 0.62, h: 1.45, mat: curtainMat },
    // Cloth strips hanging from broken balcony & awning
    { pos: [-3.4, FLOOR_Y[1] - 0.58, 2.58], rotY: 0.2, w: 0.28, h: 1.05, mat: clothBlueMat },
    { pos: [1.15, FLOOR_Y[0] + 2.42, 2.88], rotY: -0.35, w: 0.24, h: 0.92, mat: clothBlueMat },
  ];
  curtainSpecs.forEach((c) => {
    const cGeo = new THREE.PlaneGeometry(c.w, c.h, 6, 10);
    const mesh = new THREE.Mesh(cGeo, c.mat);
    mesh.position.set(...c.pos);
    mesh.rotation.y = c.rotY;
    mesh.castShadow = true;
    group.add(mesh);
  });

  // Drip emitter points for wildlifeAndFx.js
  const dripPoints = [
    { pos: [-2.2, FLOOR_Y[1] - 0.24, -0.9], targetY: 0.34, isIndoor: true },
    { pos: [-0.8, FLOOR_Y[1] - 0.24, -1.5], targetY: 0.34, isIndoor: true },
    { pos: [-3.0, FLOOR_Y[1] - 0.24, -0.2], targetY: 0.34, isIndoor: true },
    { pos: [1.28, FLOOR_Y[0] + 2.75, 2.82], targetY: -0.04, isIndoor: false },
  ];

  scene.add(group);

  return {
    group,
    dripPoints,
    update() {},
  };
}
