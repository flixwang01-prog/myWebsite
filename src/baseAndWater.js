import * as THREE from 'three';
import {
  BASE_DEPTH,
  BASE_SIZE,
  FLOOR_Y,
  HALF_BASE,
  INDOOR_WATER_Y,
  OUTDOOR_WATER_Y,
  PALETTE,
  POND_CENTER,
  SIDEWALK_Y,
  SW_MAX_X,
  SW_MAX_Z,
} from './config.js';
import {
  addOutline,
  addOutlinedMesh,
  createFoliageMaterial,
  createToonMaterial,
  sharedUniforms,
  spherizeNormals,
} from './materials.js';
import {
  createAsphaltTexture,
  createBarkTexture,
  createCutawayStrataTexture,
  createManholeTexture,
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
 * Compute smooth ground height depression for the winding spring rivulet and outdoor pond basin.
 */
function sampleRoadElevation(x, z) {
  // Distance to pond ellipse centered at (5.2, 5.5)
  const dx = (x - POND_CENTER.x) / 2.35;
  const dz = (z - POND_CENTER.y) / 1.95;
  const pondDist = Math.hypot(dx, dz);
  const pondDepth = pondDist < 1.15 ? THREE.MathUtils.smoothstep(1.15, 0.25, pondDist) * 0.34 : 0;

  // Winding spring stream channel from broken sidewalk crack (1.3, 2.7) -> (3.2, 4.2) -> pond (4.4, 5.0)
  let streamDepth = 0;
  const pts = [
    [1.3, 2.7],
    [2.1, 3.3],
    [3.0, 4.0],
    [4.0, 4.8],
    [5.0, 5.4],
  ];
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const az = pts[i][1];
    const bx = pts[i + 1][0];
    const bz = pts[i + 1][1];
    const vx = bx - ax;
    const vz = bz - az;
    const lenSq = vx * vx + vz * vz;
    const t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / lenSq, 0, 1);
    const px = ax + vx * t;
    const pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < 0.72) {
      streamDepth = Math.max(streamDepth, THREE.MathUtils.smoothstep(0.72, 0.14, d) * 0.19);
    }
  }

  // Subtle corner runoff notch toward (8.7, 7.6)
  let notchDepth = 0;
  {
    const ax = 6.7;
    const az = 6.2;
    const bx = 8.95;
    const bz = 7.7;
    const vx = bx - ax;
    const vz = bz - az;
    const t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
    if (d < 0.45) {
      notchDepth = THREE.MathUtils.smoothstep(0.45, 0.08, d) * 0.12;
    }
  }

  return -Math.max(pondDepth, streamDepth, notchDepth);
}

export function createBaseAndWater(scene) {
  const group = new THREE.Group();
  group.name = 'base_and_water';
  const rng = seededRand(777);

  const asphaltTex = createAsphaltTexture();
  const strataTex = createCutawayStrataTexture();
  const barkTex = createBarkTexture();
  const manholeTex = createManholeTexture();

  const concreteMat = createToonMaterial({ color: PALETTE.concreteMid, dappled: true });
  const darkConcreteMat = createToonMaterial({ color: PALETTE.concreteDark });
  const rustMat = createToonMaterial({ color: PALETTE.rustRed, glossy: 0.18 });
  const barkMat = createToonMaterial({ color: 0xffffff, map: barkTex, dappled: true });
  const mossMat = createToonMaterial({ color: PALETTE.mossGreen, dappled: true });
  const brightMossMat = createToonMaterial({ color: PALETTE.mossBright, dappled: true });
  const plinthTrimMat = createToonMaterial({ color: PALETTE.plinthTrim, glossy: 0.25 });
  const vineLeafMat = createFoliageMaterial({ color: PALETTE.emeraldBright, windAmp: 0.055, translucency: 0.5 });

  // -------------------------------------------------------
  // 1. Square Plinth Core, Bottom Bezel & Cutaway Sidewalls
  // -------------------------------------------------------
  const trimGeo = new THREE.BoxGeometry(BASE_SIZE + 0.16, 0.16, BASE_SIZE + 0.16);
  addOutlinedMesh(group, trimGeo, plinthTrimMat, {
    position: [0, -BASE_DEPTH - 0.01, 0],
    outlineThickness: 0.010,
    crease: true,
    creaseOpacity: 0.28,
  });

  const strataMat = createToonMaterial({ color: 0xffffff, map: strataTex, shadowTint: 0.22 });
  const plinthCoreGeo = new THREE.BoxGeometry(BASE_SIZE - 0.04, BASE_DEPTH - 0.08, BASE_SIZE - 0.04);
  addOutlinedMesh(group, plinthCoreGeo, strataMat, {
    position: [0, -BASE_DEPTH * 0.5 - 0.04, 0],
    outlineThickness: 0.009,
    crease: true,
    creaseOpacity: 0.22,
  });

  // Fractured overhanging asphalt slab lips + concrete foundation cutaway strips + protruding rebar + drainage pipes
  const asphaltEdgeMat = createToonMaterial({ color: 0x3b444f });
  const slabFoundationMat = createToonMaterial({ color: 0xa8a49b });

  function buildCutawayFace(sideIndex) {
    // 0: +Z front, 1: +X right, 2: -Z back, 3: -X left
    const faceGroup = new THREE.Group();
    faceGroup.rotation.y = sideIndex * (Math.PI * 0.5);

    // Sub-base concrete layer band along the top 0.42m of the cutaway wall
    const subBaseGeo = new THREE.BoxGeometry(BASE_SIZE + 0.03, 0.40, 0.08);
    addOutlinedMesh(faceGroup, subBaseGeo, slabFoundationMat, {
      position: [0, -0.34, HALF_BASE - 0.01],
      outline: false,
      crease: true,
      creaseOpacity: 0.25,
    });

    // Jagged fractured asphalt lip chunks along road edges (and concrete edge under sidewalk)
    const numChunks = 15;
    for (let i = 0; i < numChunks; i++) {
      const t = -HALF_BASE + 0.65 + (i / (numChunks - 1)) * (BASE_SIZE - 1.3);
      const isSidewalkSide = (sideIndex === 2 && -t < SW_MAX_X) || (sideIndex === 3 && t < SW_MAX_Z);
      const w = BASE_SIZE / numChunks + 0.06;
      const h = 0.14 + rng() * 0.08;
      const d = 0.18 + rng() * 0.12;
      const chunkGeo = new THREE.BoxGeometry(w, h, d);
      const yPos = isSidewalkSide ? 0.14 : -0.07;
      addOutlinedMesh(faceGroup, chunkGeo, isSidewalkSide ? concreteMat : asphaltEdgeMat, {
        position: [t, yPos, HALF_BASE + d * 0.25 - 0.02],
        rotation: [(rng() - 0.5) * 0.14, (rng() - 0.5) * 0.08, (rng() - 0.5) * 0.12],
        outlineThickness: 0.008,
      });
    }

    // Organic cutaway soil/rock blocks for collectible diorama relief
    for (let i = 0; i < 6; i++) {
      const rx = -7.2 + rng() * 14.4;
      const ry = -1.9 + rng() * 1.1;
      const rw = 0.8 + rng() * 1.4;
      const rh = 0.4 + rng() * 0.5;
      const rockGeo = new THREE.BoxGeometry(rw, rh, 0.16);
      addOutlinedMesh(faceGroup, rockGeo, darkConcreteMat, {
        position: [rx, ry, HALF_BASE + 0.02],
        rotation: [0, 0, (rng() - 0.5) * 0.25],
        outline: false,
      });
    }

    // Protruding bent rusty rebar rods from concrete foundation strata
    const rebarCount = 9;
    for (let i = 0; i < rebarCount; i++) {
      const rx = -7.8 + (i + rng() * 0.6) * (15.6 / rebarCount);
      const ry = -0.45 + (rng() - 0.5) * 0.22;
      const len = 0.34 + rng() * 0.42;
      const rebarCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx, ry, HALF_BASE - 0.05),
        new THREE.Vector3(rx + (rng() - 0.5) * 0.08, ry + (rng() - 0.5) * 0.06, HALF_BASE + len * 0.55),
        new THREE.Vector3(rx + (rng() - 0.5) * 0.16, ry - 0.08 - rng() * 0.12, HALF_BASE + len),
      ]);
      const rebarGeo = new THREE.TubeGeometry(rebarCurve, 6, 0.026, 6, false);
      addOutlinedMesh(faceGroup, rebarGeo, rustMat, { outlineThickness: 0.007 });
    }

    // Cutaway concrete drainage pipes on +Z (sideIndex 0) and +X (sideIndex 1)
    if (sideIndex === 0 || sideIndex === 1) {
      const pipeX = sideIndex === 0 ? 4.2 : -4.4;
      const pipeGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.36, 16, 1, false);
      pipeGeo.rotateX(Math.PI * 0.5);
      addOutlinedMesh(faceGroup, pipeGeo, concreteMat, {
        position: [pipeX, -0.82, HALF_BASE + 0.05],
        outlineThickness: 0.010,
      });
      const boreGeo = new THREE.CircleGeometry(0.22, 16);
      const boreMat = new THREE.MeshBasicMaterial({ color: 0x1b2421 });
      const bore = new THREE.Mesh(boreGeo, boreMat);
      bore.position.set(pipeX, -0.82, HALF_BASE + 0.235);
      faceGroup.add(bore);

      // Moss cushion under drainage pipe
      const pipeMossGeo = new THREE.SphereGeometry(0.24, 10, 8);
      pipeMossGeo.scale(1.4, 0.6, 0.7);
      addOutlinedMesh(faceGroup, pipeMossGeo, mossMat, {
        position: [pipeX, -1.04, HALF_BASE + 0.10],
        outline: false,
      });
    }

    // Hanging gnarled roots curling down past the plinth rim
    for (let i = 0; i < 7; i++) {
      const rx = -8.0 + rng() * 16.0;
      const startY = -0.35 - rng() * 1.1;
      const endY = -2.35 - rng() * 0.92;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(rx, startY, HALF_BASE - 0.04),
        new THREE.Vector3(rx + (rng() - 0.5) * 0.55, (startY + endY) * 0.5, HALF_BASE + 0.16 + rng() * 0.22),
        new THREE.Vector3(rx + (rng() - 0.5) * 0.75, endY + 0.35, HALF_BASE + 0.10 + rng() * 0.26),
        new THREE.Vector3(rx + (rng() - 0.5) * 0.9, endY, HALF_BASE + 0.04 + rng() * 0.20),
      ]);
      const rThick = 0.045 + rng() * 0.045;
      const rootGeo = new THREE.TubeGeometry(curve, 12, rThick, 7, false);
      addOutlinedMesh(faceGroup, rootGeo, barkMat, { outlineThickness: 0.008 });
    }

    group.add(faceGroup);
  }

  for (let s = 0; s < 4; s++) buildCutawayFace(s);

  // Cascading ivy vines draping over the four plinth edges with instanced swaying leaves
  const edgeLeafTransforms = [];
  const dummy = new THREE.Object3D();
  for (let s = 0; s < 4; s++) {
    const rotY = s * Math.PI * 0.5;
    for (let i = 0; i < 8; i++) {
      const localX = -7.8 + rng() * 15.6;
      const dropLen = 1.4 + rng() * 1.75;
      const startY = (s === 2 || s === 3) ? 0.24 : 0.05;
      const pts = [];
      const segs = 6;
      for (let k = 0; k <= segs; k++) {
        const f = k / segs;
        const p = new THREE.Vector3(
          localX + Math.sin(f * 4.0 + i) * 0.18,
          startY - f * dropLen,
          HALF_BASE + 0.06 + Math.sin(f * 2.5) * 0.10
        );
        p.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
        pts.push(p);
      }
      const vineCurve = new THREE.CatmullRomCurve3(pts);
      const vineGeo = new THREE.TubeGeometry(vineCurve, 10, 0.018, 5, false);
      const vineMesh = new THREE.Mesh(vineGeo, mossMat);
      vineMesh.castShadow = true;
      group.add(vineMesh);

      for (let k = 1; k <= 8; k++) {
        const pt = vineCurve.getPoint(k / 8.5);
        dummy.position.copy(pt);
        dummy.rotation.set(rng() * 0.8, rotY + (rng() - 0.5) * 1.2, (rng() - 0.5) * 0.8);
        dummy.scale.setScalar(0.85 + rng() * 0.7);
        dummy.updateMatrix();
        edgeLeafTransforms.push(dummy.matrix.clone());
      }
    }
  }

  const leafGeo = new THREE.DodecahedronGeometry(0.11, 0);
  leafGeo.scale(1.2, 0.45, 0.85);
  spherizeNormals(leafGeo);
  const edgeLeafInst = new THREE.InstancedMesh(leafGeo, vineLeafMat, edgeLeafTransforms.length);
  edgeLeafTransforms.forEach((m, idx) => edgeLeafInst.setMatrixAt(idx, m));
  edgeLeafInst.castShadow = true;
  group.add(edgeLeafInst);

  // -------------------------------------------------------
  // 2. Sculpted Street Surface & Pond Basin (Zero Z-Fighting)
  // -------------------------------------------------------
  const roadGeo = new THREE.PlaneGeometry(BASE_SIZE, BASE_SIZE, 120, 120);
  roadGeo.rotateX(-Math.PI * 0.5);
  const rPos = roadGeo.attributes.position;
  const rCol = new Float32Array(rPos.count * 3);

  const cAsphalt = new THREE.Color(0xffffff);
  const cMossBed = new THREE.Color(0x9ee082);
  const cPondBed = new THREE.Color(0xeadcb8);

  for (let i = 0; i < rPos.count; i++) {
    const x = rPos.getX(i);
    const z = rPos.getZ(i);
    const dep = sampleRoadElevation(x, z);
    rPos.setY(i, dep);

    const col = cAsphalt.clone();
    if (dep < -0.012) {
      const f = THREE.MathUtils.clamp(-dep / 0.24, 0, 1);
      col.lerp(cMossBed, Math.min(f * 1.25, 0.72));
      col.lerp(cPondBed, THREE.MathUtils.smoothstep(f, 0.28, 0.92));
    }
    rCol[i * 3 + 0] = col.r;
    rCol[i * 3 + 1] = col.g;
    rCol[i * 3 + 2] = col.b;
  }
  roadGeo.setAttribute('color', new THREE.BufferAttribute(rCol, 3));
  roadGeo.computeVertexNormals();

  const roadMat = createToonMaterial({
    color: 0xffffff,
    map: asphaltTex,
    vertexColors: true,
    dappled: true,
    steps: 3,
    rimStrength: 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Clean sculpted sandy-pebble basin bed mesh inside pond/stream (slightly wider mossy collar)
  const bedShape = new THREE.Shape();
  bedShape.moveTo(1.1, -2.45);
  bedShape.quadraticCurveTo(2.6, -2.9, 4.3, -3.95);
  bedShape.quadraticCurveTo(7.65, -3.65, 7.55, -5.7);
  bedShape.quadraticCurveTo(7.35, -7.5, 5.1, -7.45);
  bedShape.quadraticCurveTo(3.0, -7.2, 2.9, -5.3);
  bedShape.quadraticCurveTo(2.2, -4.0, 1.0, -2.95);
  bedShape.closePath();

  const bedGeo = new THREE.ShapeGeometry(bedShape, 28);
  bedGeo.rotateX(-Math.PI * 0.5);
  const bPos = bedGeo.attributes.position;
  const bCol = new Float32Array(bPos.count * 3);
  const cBedRim = new THREE.Color(0x6aa85c);
  const cBedSand = new THREE.Color(0xdac9a6);
  for (let i = 0; i < bPos.count; i++) {
    const bx = bPos.getX(i);
    const bz = bPos.getZ(i);
    const dep = sampleRoadElevation(bx, bz);
    bPos.setY(i, dep + 0.014);
    const t = THREE.MathUtils.clamp(-dep / 0.28, 0, 1);
    const c = cBedRim.clone().lerp(cBedSand, THREE.MathUtils.smoothstep(t, 0.12, 0.85));
    bCol[i * 3 + 0] = c.r;
    bCol[i * 3 + 1] = c.g;
    bCol[i * 3 + 2] = c.b;
  }
  bedGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  bedGeo.computeVertexNormals();
  const bedMesh = new THREE.Mesh(
    bedGeo,
    createToonMaterial({ color: 0xffffff, vertexColors: true, dappled: true, steps: 3, rimStrength: 0.08 })
  );
  bedMesh.receiveShadow = true;
  group.add(bedMesh);

  // -------------------------------------------------------
  // 3. Raised L-Corner Sidewalk, Curbstones, Stone Steps & Planter
  // -------------------------------------------------------
  const swShape = new THREE.Shape();
  swShape.moveTo(-HALF_BASE, -HALF_BASE);
  swShape.lineTo(SW_MAX_X, -HALF_BASE);
  swShape.lineTo(SW_MAX_X, SW_MAX_Z - 1.2);
  swShape.quadraticCurveTo(SW_MAX_X, SW_MAX_Z, SW_MAX_X - 1.2, SW_MAX_Z);
  swShape.lineTo(-HALF_BASE, SW_MAX_Z);
  swShape.closePath();

  const swGeo = new THREE.ExtrudeGeometry(swShape, {
    depth: SIDEWALK_Y,
    bevelEnabled: false,
    curveSegments: 10,
  });
  swGeo.rotateX(Math.PI * 0.5);
  swGeo.translate(0, SIDEWALK_Y, 0);

  const swMat = createToonMaterial({
    color: 0xd5d2c7,
    dappled: true,
    steps: 3,
    rimStrength: 0.14,
  });
  addOutlinedMesh(group, swGeo, swMat, {
    outlineThickness: 0.008,
    crease: true,
    creaseOpacity: 0.25,
  });

  // Cracked individual curbstone blocks lining the sidewalk perimeter
  const curbMat = createToonMaterial({ color: 0xc2bfb5, dappled: true });
  const curbPositions = [];
  for (let x = -8.4; x <= 0.8; x += 1.05) {
    curbPositions.push({ p: [x, SIDEWALK_Y + 0.015, SW_MAX_Z - 0.12], ry: 0 });
  }
  for (let z = -8.4; z <= 0.8; z += 1.05) {
    curbPositions.push({ p: [SW_MAX_X - 0.12, SIDEWALK_Y + 0.015, z], ry: Math.PI * 0.5 });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 3) * (Math.PI * 0.5);
    curbPositions.push({
      p: [SW_MAX_X - 1.2 + Math.sin(a) * 1.08, SIDEWALK_Y + 0.015, SW_MAX_Z - 1.2 + Math.cos(a) * 1.08],
      ry: a,
    });
  }
  curbPositions.forEach((c) => {
    const cGeo = new THREE.BoxGeometry(0.92, 0.09, 0.24);
    addOutlinedMesh(group, cGeo, curbMat, {
      position: c.p,
      rotation: [(rng() - 0.5) * 0.04, c.ry + (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.04],
      outlineThickness: 0.007,
    });
  });

  // Weathered yellow Japanese tactile paving strip near corner crosswalk
  const tactileMat = createToonMaterial({ color: 0xd9c25f, dappled: true });
  for (let i = 0; i < 6; i++) {
    const tGeo = new THREE.BoxGeometry(0.42, 0.02, 0.42);
    addOutlinedMesh(group, tGeo, tactileMat, {
      position: [-0.9 + i * 0.46, SIDEWALK_Y + 0.012, 2.02],
      outline: false,
      crease: true,
      creaseOpacity: 0.25,
    });
  }

  // Moss-covered stone steps leading into the front shop entrance
  for (let s = 0; s < 3; s++) {
    const stepGeo = new THREE.BoxGeometry(1.95 - s * 0.12, 0.11, 0.44);
    addOutlinedMesh(group, stepGeo, concreteMat, {
      position: [-0.3, 0.05 + s * 0.09, 2.52 - s * 0.34],
      outlineThickness: 0.008,
      crease: true,
    });
    const mGeo = new THREE.SphereGeometry(0.18, 8, 6);
    mGeo.scale(1.6, 0.35, 0.9);
    addOutlinedMesh(group, mGeo, brightMossMat, {
      position: [-0.3 + (s - 1) * 0.45, 0.11 + s * 0.09, 2.52 - s * 0.34],
      outline: false,
    });
  }

  // Mossy stone street planter at (-5.6, 0.24, 3.35) with ferns & wildflowers
  const planterGroup = new THREE.Group();
  planterGroup.position.set(-5.6, 0.0, 3.35);
  const wallGeo = new THREE.BoxGeometry(2.4, 0.58, 1.15);
  addOutlinedMesh(planterGroup, wallGeo, concreteMat, {
    position: [0, 0.29, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  const soilGeo = new THREE.BoxGeometry(2.15, 0.12, 0.92);
  addOutlinedMesh(planterGroup, soilGeo, mossMat, {
    position: [0, 0.57, 0],
    outline: false,
  });
  // Lush planter moss mounds, ferns & yellow/pink wildflowers
  const flowerYellowMat = createToonMaterial({ color: 0xffdf59, rimStrength: 0.28 });
  const flowerPinkMat = createToonMaterial({ color: PALETTE.bougainvilleaLight, rimStrength: 0.28 });
  for (let i = 0; i < 10; i++) {
    const bushGeo = new THREE.DodecahedronGeometry(0.24 + rng() * 0.14, 1);
    spherizeNormals(bushGeo);
    addOutlinedMesh(planterGroup, bushGeo, i % 2 === 0 ? vineLeafMat : brightMossMat, {
      position: [-0.85 + rng() * 1.7, 0.64 + rng() * 0.16, -0.3 + rng() * 0.6],
      outlineThickness: 0.008,
    });
    if (i < 7) {
      const fMat = i % 2 === 0 ? flowerYellowMat : flowerPinkMat;
      const flGeo = new THREE.DodecahedronGeometry(0.065, 0);
      addOutlinedMesh(planterGroup, flGeo, fMat, {
        position: [-0.8 + rng() * 1.6, 0.85 + rng() * 0.16, -0.28 + rng() * 0.56],
        outline: false,
      });
    }
  }
  group.add(planterGroup);

  // -------------------------------------------------------
  // 4. Pushed-Open Manhole with Roots & Ferns (3.85, 0.02, 4.55)
  // -------------------------------------------------------
  const mhGroup = new THREE.Group();
  mhGroup.position.set(3.85, 0.0, 4.55);
  const mhRingGeo = new THREE.CylinderGeometry(0.56, 0.58, 0.08, 20);
  addOutlinedMesh(mhGroup, mhRingGeo, darkConcreteMat, {
    position: [0, 0.02, 0],
    outlineThickness: 0.008,
  });
  const mhPitGeo = new THREE.CircleGeometry(0.46, 20);
  mhPitGeo.rotateX(-Math.PI * 0.5);
  const mhPit = new THREE.Mesh(mhPitGeo, new THREE.MeshBasicMaterial({ color: 0x161d1a }));
  mhPit.position.y = 0.062;
  mhGroup.add(mhPit);

  const mhCoverMat = createToonMaterial({ color: 0xffffff, map: manholeTex, glossy: 0.25 });
  const mhCoverGeo = new THREE.CylinderGeometry(0.49, 0.49, 0.06, 20);
  addOutlinedMesh(mhGroup, mhCoverGeo, mhCoverMat, {
    position: [0.22, 0.23, -0.08],
    rotation: [0.35, 0.2, -0.44],
    outlineThickness: 0.009,
  });
  // Roots & ferns pushing up out of the manhole
  for (let i = 0; i < 4; i++) {
    const rCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3((rng() - 0.5) * 0.2, -0.05, (rng() - 0.5) * 0.2),
      new THREE.Vector3((rng() - 0.5) * 0.35, 0.22, (rng() - 0.5) * 0.35),
      new THREE.Vector3((rng() - 0.5) * 0.6, 0.05, (rng() - 0.5) * 0.6),
    ]);
    addOutlinedMesh(mhGroup, new THREE.TubeGeometry(rCurve, 8, 0.04, 6, false), barkMat, {
      outlineThickness: 0.007,
    });
  }
  for (let f = 0; f < 5; f++) {
    const frondGeo = new THREE.ConeGeometry(0.11, 0.45, 5);
    frondGeo.scale(1.2, 1.0, 0.25);
    frondGeo.translate(0, 0.22, 0);
    addOutlinedMesh(mhGroup, frondGeo, vineLeafMat, {
      position: [-0.15 + rng() * 0.2, 0.05, -0.1 + rng() * 0.2],
      rotation: [0.5 + rng() * 0.4, (f / 5) * Math.PI * 2, 0.3],
      outline: false,
    });
  }
  group.add(mhGroup);

  // -------------------------------------------------------
  // 5. Outdoor Crystal Stream & Pond + Dynamic Ripples
  // -------------------------------------------------------
  const maxRipples = 6;
  const outdoorRipples = Array.from({ length: maxRipples }, () => new THREE.Vector4(5.2, 5.5, -100, 0));
  const indoorRipples = Array.from({ length: maxRipples }, () => new THREE.Vector4(-1.8, -0.8, -100, 0));
  let outdoorRippleIdx = 0;
  let indoorRippleIdx = 0;

  function createWaterMaterial(ripplesArr, baseColorHex, deepColorHex, opacityVal) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedUniforms.uTime,
        uRipples: { value: ripplesArr },
        uShallowCol: { value: new THREE.Color(baseColorHex) },
        uDeepCol: { value: new THREE.Color(deepColorHex) },
        uOpacity: { value: opacityVal },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec4 uRipples[6];
        uniform vec3 uShallowCol;
        uniform vec3 uDeepCol;
        uniform float uOpacity;
        varying vec3 vWorldPos;
        varying vec2 vUv;

        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec2 p = vWorldPos.xz;
          float n1 = noise(p * 2.2 + vec2(uTime * 0.45, -uTime * 0.35));
          float n2 = noise(p * 4.4 - vec2(uTime * 0.32, uTime * 0.52));
          float caustic = smoothstep(0.60, 0.78, n1 * 0.55 + n2 * 0.45);

          // Expanding circular ripples from droplets & spring flow
          float rippleRing = 0.0;
          for (int i = 0; i < 6; i++) {
            vec4 r = uRipples[i];
            float age = uTime - r.z;
            if (age > 0.0 && age < 2.6) {
              float d = length(p - r.xy);
              float radius = age * 1.15;
              float ring = exp(-abs(d - radius) * 14.0) * (1.0 - age / 2.6);
              rippleRing += ring * r.w;
            }
          }

          // Continuous spring ripple near source
          float springD = length(p - vec2(4.2, 4.9));
          float springWave = sin(springD * 10.0 - uTime * 4.2) * exp(-springD * 0.85) * 0.16;

          vec3 col = mix(uShallowCol, uDeepCol, n1 * 0.45);
          col += vec3(0.55, 0.86, 0.80) * caustic * 0.42;
          col += vec3(0.96, 1.0, 0.96) * clamp(rippleRing + max(springWave, 0.0), 0.0, 0.90);

          // Crisp anime shoreline foam ring along outer pond perimeter
          float edgeRim = smoothstep(0.14, 0.02, abs(length((p - vec2(5.2, 5.5)) / vec2(2.05, 1.72)) - 0.94));
          col = mix(col, vec3(0.94, 0.99, 0.97), edgeRim * 0.48);

          // Sun sparkle glints
          float glint = smoothstep(0.76, 0.85, n1 * n2 * 1.95);
          col += vec3(1.0, 0.97, 0.80) * glint * 0.72;

          float alpha = clamp(uOpacity + rippleRing * 0.25 + glint * 0.22 + edgeRim * 0.14, 0.35, 0.94);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  // Build water surface covering pond basin + spring channel (negate Z so -PI/2 X-rotation yields +Y normal!)
  const waterShape = new THREE.Shape();
  waterShape.moveTo(1.2, -2.55);
  waterShape.quadraticCurveTo(2.6, -3.0, 4.3, -4.1);
  waterShape.quadraticCurveTo(7.4, -3.8, 7.3, -5.7);
  waterShape.quadraticCurveTo(7.1, -7.3, 5.1, -7.25);
  waterShape.quadraticCurveTo(3.2, -7.0, 3.1, -5.3);
  waterShape.quadraticCurveTo(2.4, -4.0, 1.1, -2.9);
  waterShape.closePath();

  const outdoorWaterGeo = new THREE.ShapeGeometry(waterShape, 24);
  outdoorWaterGeo.rotateX(-Math.PI * 0.5);
  const outdoorWaterMat = createWaterMaterial(outdoorRipples, 0x5be0cc, 0x229996, 0.68);
  const outdoorWater = new THREE.Mesh(outdoorWaterGeo, outdoorWaterMat);
  outdoorWater.position.y = OUTDOOR_WATER_Y;
  outdoorWater.renderOrder = 2;
  group.add(outdoorWater);

  // Mossy border stones & smooth river pebbles framing the shoreline naturally
  const pebblePalette = [0x9da5a0, 0x7e8784, 0xbdb4a0, 0x697673];
  for (let i = 0; i < 62; i++) {
    const a = rng() * Math.PI * 2;
    const isShoreRing = i < 34;
    const rad = isShoreRing ? 1.88 + rng() * 0.34 : rng() * 1.48;
    const px = POND_CENTER.x + Math.cos(a) * rad * 1.06;
    const pz = POND_CENTER.y + Math.sin(a) * rad * 0.88;
    const py = sampleRoadElevation(px, pz) + 0.04;
    const pGeo = new THREE.DodecahedronGeometry(isShoreRing ? 0.12 + rng() * 0.09 : 0.07 + rng() * 0.07, 1);
    pGeo.scale(1.3, 0.55, 1.0);
    const pMat =
      isShoreRing && i % 4 === 0
        ? mossMat
        : createToonMaterial({ color: pebblePalette[i % pebblePalette.length], glossy: 0.22 });
    addOutlinedMesh(group, pGeo, pMat, {
      position: [px, py, pz],
      rotation: [0, rng() * Math.PI, 0],
      outlineThickness: 0.006,
    });
  }

  // Aquatic reeds, cattails & lily pads
  const reedMat = createFoliageMaterial({ color: 0x4ca855, windAmp: 0.09, windFreq: 1.8 });
  const cattailMat = createToonMaterial({ color: 0x6f432b });
  const reedSpots = [
    [3.35, 5.45],
    [3.65, 6.25],
    [6.75, 4.75],
    [6.95, 5.55],
    [4.45, 6.95],
  ];
  reedSpots.forEach(([rx, rz], idx) => {
    for (let k = 0; k < 5; k++) {
      const h = 0.65 + rng() * 0.55;
      const bladeGeo = new THREE.ConeGeometry(0.032, h, 4);
      bladeGeo.translate(0, h * 0.5, 0);
      addOutlinedMesh(group, bladeGeo, reedMat, {
        position: [rx + (rng() - 0.5) * 0.35, -0.14, rz + (rng() - 0.5) * 0.35],
        rotation: [(rng() - 0.5) * 0.25, rng() * Math.PI, (rng() - 0.5) * 0.25],
        outline: false,
      });
    }
    if (idx % 2 === 0) {
      const stemH = 0.88;
      const stemGeo = new THREE.CylinderGeometry(0.018, 0.022, stemH, 6);
      stemGeo.translate(0, stemH * 0.5, 0);
      addOutlinedMesh(group, stemGeo, reedMat, {
        position: [rx, -0.14, rz],
        rotation: [0.06, 0, -0.05],
        outline: false,
      });
      const headGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.18, 8);
      addOutlinedMesh(group, headGeo, cattailMat, {
        position: [rx - 0.04, 0.65, rz + 0.04],
        outlineThickness: 0.007,
      });
    }
  });

  // Lily pads & tiny pink water lilies
  const padMat = createFoliageMaterial({ color: 0x56b963, windAmp: 0.02, translucency: 0.45 });
  const lilySpots = [
    [4.55, 5.15],
    [4.88, 5.42],
    [5.65, 4.95],
    [6.02, 5.25],
    [5.35, 6.25],
    [4.65, 6.05],
    [6.15, 5.95],
    [5.05, 4.75],
  ];
  lilySpots.forEach(([lx, lz], idx) => {
    const padGeo = new THREE.CylinderGeometry(0.18 + rng() * 0.07, 0.18, 0.018, 12, 1, false, 0.2, Math.PI * 1.85);
    addOutlinedMesh(group, padGeo, padMat, {
      position: [lx, OUTDOOR_WATER_Y + 0.01, lz],
      rotation: [0, rng() * Math.PI * 2, 0],
      outlineThickness: 0.005,
    });
    if (idx < 3) {
      const flGeo = new THREE.DodecahedronGeometry(0.065, 0);
      flGeo.scale(1.1, 0.65, 1.1);
      addOutlinedMesh(group, flGeo, flowerPinkMat, {
        position: [lx, OUTDOOR_WATER_Y + 0.04, lz],
        outline: false,
      });
    }
  });

  // 6 Small Fish swimming inside the street pond
  const fishGroup = new THREE.Group();
  const fishList = [];
  const fishColors = [0xf28b42, 0xfff5ec, 0xe85a4a, 0xf6c246, 0x6ac0c8, 0xf59862];
  for (let i = 0; i < 6; i++) {
    const fObj = new THREE.Group();
    const fMat = createToonMaterial({ color: fishColors[i], glossy: 0.35, steps: 2 });
    const bodyGeo = new THREE.SphereGeometry(0.055, 8, 6);
    bodyGeo.scale(0.65, 0.72, 1.85);
    const body = new THREE.Mesh(bodyGeo, fMat);
    fObj.add(body);

    const tailGeo = new THREE.ConeGeometry(0.042, 0.09, 4);
    tailGeo.rotateX(-Math.PI * 0.5);
    tailGeo.translate(0, 0, -0.05);
    const tail = new THREE.Mesh(tailGeo, fMat);
    tail.position.z = -0.085;
    fObj.add(tail);

    fishGroup.add(fObj);
    fishList.push({
      mesh: fObj,
      tail,
      cx: POND_CENTER.x + (rng() - 0.5) * 0.5,
      cz: POND_CENTER.y + (rng() - 0.5) * 0.4,
      rx: 0.65 + rng() * 0.65,
      rz: 0.50 + rng() * 0.55,
      speed: 0.55 + rng() * 0.45,
      phase: (i / 6) * Math.PI * 2,
      dir: i % 2 === 0 ? 1 : -1,
    });
  }
  group.add(fishGroup);

  // -------------------------------------------------------
  // 6. Indoor Shallow Flooded Floor Pond & Ceiling Caustics
  // -------------------------------------------------------
  const indoorWaterShape = new THREE.Shape();
  indoorWaterShape.moveTo(-4.35, 2.55);
  indoorWaterShape.quadraticCurveTo(-2.0, 2.95, 0.75, 2.2);
  indoorWaterShape.quadraticCurveTo(1.1, 0.2, 0.6, -1.35);
  indoorWaterShape.quadraticCurveTo(-1.8, -1.65, -4.1, -1.05);
  indoorWaterShape.quadraticCurveTo(-4.65, 0.8, -4.35, 2.55);

  const indoorWaterGeo = new THREE.ShapeGeometry(indoorWaterShape, 20);
  indoorWaterGeo.rotateX(-Math.PI * 0.5);
  const indoorWaterMat = createWaterMaterial(indoorRipples, 0x72e6d4, 0x3ebaa9, 0.58);
  const indoorWater = new THREE.Mesh(indoorWaterGeo, indoorWaterMat);
  indoorWater.position.y = INDOOR_WATER_Y;
  indoorWater.renderOrder = 2;
  group.add(indoorWater);

  // Animated Caustic Reflection projected onto Floor 2's ceiling underside (y = 3.52)
  const causticGeo = new THREE.PlaneGeometry(5.6, 4.6, 1, 1);
  causticGeo.rotateX(Math.PI * 0.5);
  const causticMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 centered = vUv - 0.5;
        float radial = 1.0 - smoothstep(0.22, 0.49, length(centered));
        float n1 = noise(vUv * 8.5 + vec2(uTime * 0.65, -uTime * 0.45));
        float n2 = noise(vUv * 12.0 - vec2(uTime * 0.52, uTime * 0.60));
        float net = smoothstep(0.54, 0.72, n1 * 0.5 + n2 * 0.5);
        float web = smoothstep(0.46, 0.54, abs(n1 - n2));
        float glow = (net * 0.75 + (1.0 - web) * 0.35) * radial;
        vec3 col = mix(vec3(0.55, 0.94, 0.88), vec3(1.0, 0.96, 0.72), net);
        gl_FragColor = vec4(col, glow * 0.44);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const ceilingCaustics = new THREE.Mesh(causticGeo, causticMat);
  ceilingCaustics.position.set(-1.6, FLOOR_Y[1] - 0.14, -0.5);
  ceilingCaustics.renderOrder = 3;
  group.add(ceilingCaustics);

  scene.add(group);

  let lastSpringRipple = -10;

  function triggerRipple(x, z, isIndoor = false, strength = 0.85) {
    const t = sharedUniforms.uTime.value;
    if (isIndoor) {
      indoorRipples[indoorRippleIdx].set(x, z, t, strength);
      indoorRippleIdx = (indoorRippleIdx + 1) % maxRipples;
    } else {
      outdoorRipples[outdoorRippleIdx].set(x, z, t, strength);
      outdoorRippleIdx = (outdoorRippleIdx + 1) % maxRipples;
    }
  }

  return {
    group,
    triggerRipple,
    update(t) {
      // Periodic gentle spring-flow ripples
      if (t - lastSpringRipple > 0.78) {
        lastSpringRipple = t;
        triggerRipple(4.15 + Math.sin(t) * 0.12, 4.9 + Math.cos(t) * 0.12, false, 0.45);
      }

      // Swim fish smoothly along orbital paths inside pond
      for (const f of fishList) {
        const ang = t * f.speed * f.dir + f.phase;
        const nx = f.cx + Math.cos(ang) * f.rx;
        const nz = f.cz + Math.sin(ang * 1.15) * f.rz;
        const dx = -Math.sin(ang) * f.rx * f.dir * f.speed;
        const dz = Math.cos(ang * 1.15) * 1.15 * f.rz * f.dir * f.speed;
        f.mesh.position.set(nx, -0.17 + Math.sin(t * 2.1 + f.phase) * 0.015, nz);
        f.mesh.rotation.y = Math.atan2(dx, dz);
        f.tail.rotation.y = Math.sin(t * 11.0 + f.phase) * 0.42;
      }
    },
  };
}
