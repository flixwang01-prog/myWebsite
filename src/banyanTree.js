import * as THREE from 'three';
import { PALETTE, SIDEWALK_Y, TREE_BASE } from './config.js';
import {
  addOutlinedMesh,
  createFoliageMaterial,
  createToonMaterial,
  spherizeNormals,
} from './materials.js';
import { createBarkTexture } from './textures.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Merge multiple non-indexed BufferGeometries into one sculpted fluffy leaf-cluster geometry.
 */
function createFluffyLeafClusterGeometry() {
  const lobes = [
    { pos: [0, 0, 0], scale: [1.15, 0.78, 1.05] },
    { pos: [0.46, 0.14, 0.22], scale: [0.78, 0.62, 0.75] },
    { pos: [-0.42, 0.10, -0.24], scale: [0.80, 0.60, 0.76] },
    { pos: [0.08, 0.34, -0.30], scale: [0.72, 0.56, 0.72] },
  ];

  const geos = lobes.map((l) => {
    const raw = new THREE.IcosahedronGeometry(0.68, 1);
    const g = raw.index ? raw.toNonIndexed() : raw;
    g.scale(l.scale[0], l.scale[1], l.scale[2]);
    g.translate(l.pos[0], l.pos[1], l.pos[2]);
    return g;
  });

  let totalVerts = 0;
  geos.forEach((g) => {
    totalVerts += g.attributes.position.count;
  });

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;
  geos.forEach((g) => {
    g.computeVertexNormals();
    const p = g.attributes.position.array;
    const n = g.attributes.normal.array;
    positions.set(p, offset * 3);
    normals.set(n, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  spherizeNormals(merged, new THREE.Vector3(0, 0.12, 0), 0.80);
  return merged;
}

export function createBanyanTree(scene) {
  const group = new THREE.Group();
  group.name = 'banyan_tree';
  const rng = seededRand(1212);

  const barkTex = createBarkTexture();
  const barkMat = createToonMaterial({
    color: 0xffffff,
    map: barkTex,
    dappled: true,
    interior: true,
    rimStrength: 0.18,
  });

  const canopyMat = createFoliageMaterial({
    color: 0xffffff,
    windAmp: 0.085,
    windFreq: 1.35,
    translucency: 0.62,
  });

  const hangingLeafMat = createFoliageMaterial({
    color: PALETTE.emeraldLeaf,
    windAmp: 0.12,
    windFreq: 1.75,
    translucency: 0.66,
  });

  const cx = TREE_BASE.x;
  const cy = TREE_BASE.y;
  const cz = TREE_BASE.z;

  // -------------------------------------------------------
  // 1. Braided Fluted Trunk & Buttress Roots gripping Floor 1 & Piercing Slabs
  // -------------------------------------------------------
  for (let i = 0; i < 7; i++) {
    const a0 = (i / 7) * Math.PI * 2;
    const spreadBase = 1.15 + rng() * 0.65;
    const twist = a0 + 0.85;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + Math.cos(a0) * spreadBase, cy - 0.05, cz + Math.sin(a0) * spreadBase),
      new THREE.Vector3(cx + Math.cos(a0 + 0.2) * 0.68, cy + 2.2, cz + Math.sin(a0 + 0.2) * 0.68),
      new THREE.Vector3(cx + Math.cos(a0 + 0.5) * 0.48, cy + 5.6, cz + Math.sin(a0 + 0.5) * 0.48),
      new THREE.Vector3(cx + Math.cos(twist) * 0.62, cy + 9.4, cz + Math.sin(twist) * 0.62),
      new THREE.Vector3(cx + Math.cos(twist + 0.3) * 1.15, 11.4 + rng() * 0.8, cz + Math.sin(twist + 0.3) * 1.15),
    ]);
    const radius = 0.24 + (i % 2) * 0.08;
    const tGeo = new THREE.TubeGeometry(curve, 20, radius, 8, false);
    addOutlinedMesh(group, tGeo, barkMat, { outlineThickness: 0.011 });
  }

  // Spreading Surface Roots gripping tiles & creeping toward doorways
  for (let r = 0; r < 6; r++) {
    const a = (r / 6) * Math.PI * 2 + 0.3;
    const len = 1.9 + rng() * 1.1;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cx + Math.cos(a) * 0.65, cy + 0.55, cz + Math.sin(a) * 0.65),
      new THREE.Vector3(cx + Math.cos(a) * (len * 0.55), cy + 0.14, cz + Math.sin(a) * (len * 0.55)),
      new THREE.Vector3(cx + Math.cos(a + 0.15) * len, cy + 0.02, cz + Math.sin(a + 0.15) * len),
    ]);
    addOutlinedMesh(group, new THREE.TubeGeometry(rootCurve, 10, 0.11, 6, false), barkMat, {
      outlineThickness: 0.008,
    });
  }

  // -------------------------------------------------------
  // 2. Primary & Secondary Spreading Crown Limbs (y = 10.6..15.4)
  // -------------------------------------------------------
  const branchTips = [];
  const branchConfigs = [
    { angle: 0.2, reach: 6.4, yMid: 12.6, yEnd: 13.8 }, // toward +X (over street & newsstand)
    { angle: 0.9, reach: 6.6, yMid: 12.4, yEnd: 13.2 }, // toward +X/+Z (over intersection & pond!)
    { angle: 1.65, reach: 5.8, yMid: 12.8, yEnd: 13.6 }, // toward +Z (over front sidewalk)
    { angle: 2.35, reach: 5.4, yMid: 12.6, yEnd: 14.0 }, // toward -X/+Z (front-left)
    { angle: 3.1, reach: 5.6, yMid: 12.9, yEnd: 14.3 }, // toward -X
    { angle: 3.85, reach: 5.2, yMid: 12.7, yEnd: 14.4 }, // toward -X/-Z
    { angle: 4.65, reach: 4.9, yMid: 13.0, yEnd: 14.6 }, // toward -Z
    { angle: 5.45, reach: 5.8, yMid: 12.5, yEnd: 13.9 }, // toward +X/-Z
    { angle: 0.6, reach: 3.8, yMid: 14.6, yEnd: 15.8 }, // upper sunlit crown peak
  ];

  branchConfigs.forEach((b, idx) => {
    const dx = Math.cos(b.angle);
    const dz = Math.sin(b.angle);
    const p0 = new THREE.Vector3(cx + dx * 0.7, 10.2 + (idx % 2) * 0.4, cz + dz * 0.7);
    const p1 = new THREE.Vector3(cx + dx * (b.reach * 0.55), b.yMid, cz + dz * (b.reach * 0.55));
    const p2 = new THREE.Vector3(cx + dx * b.reach, b.yEnd, cz + dz * b.reach);
    const limbCurve = new THREE.CatmullRomCurve3([p0, p1, p2]);
    addOutlinedMesh(group, new THREE.TubeGeometry(limbCurve, 14, 0.22, 8, false), barkMat, {
      outlineThickness: 0.010,
    });
    branchTips.push(p1, p2);

    // Forked secondary boughs
    [-0.42, 0.42].forEach((offsetAng) => {
      const sa = b.angle + offsetAng;
      const sx = Math.cos(sa);
      const sz = Math.sin(sa);
      const sp1 = p1.clone().lerp(p2, 0.45);
      const sp2 = new THREE.Vector3(
        cx + sx * (b.reach * 0.92),
        b.yEnd - 0.35 + rng() * 0.85,
        cz + sz * (b.reach * 0.92)
      );
      const subCurve = new THREE.CatmullRomCurve3([sp1, sp2]);
      addOutlinedMesh(group, new THREE.TubeGeometry(subCurve, 8, 0.12, 6, false), barkMat, {
        outlineThickness: 0.008,
      });
      branchTips.push(sp1.clone().lerp(sp2, 0.55), sp2);
    });
  });

  // -------------------------------------------------------
  // 3. Painterly Cel-Shaded Translucent Umbrella Canopy (~240 Sculpted Clusters)
  // -------------------------------------------------------
  const clusterGeo = createFluffyLeafClusterGeometry();
  const clusterTransforms = [];
  const clusterColors = [];
  const dummy = new THREE.Object3D();

  const colDeep = new THREE.Color(PALETTE.emeraldDeep);
  const colMid = new THREE.Color(PALETTE.emeraldBright);
  const colSun = new THREE.Color(PALETTE.chartreuseLeaf);

  // Distribute airy foliage clouds around branch tips while preserving sunlit roof-crater gaps!
  branchTips.forEach((tip) => {
    const count = 8;
    for (let k = 0; k < count; k++) {
      const a = rng() * Math.PI * 2;
      const rad = 0.3 + rng() * 1.65;
      const px = tip.x + Math.cos(a) * rad;
      const pz = tip.z + Math.sin(a) * rad;
      const py = tip.y + (rng() - 0.32) * 1.65;

      // Keep crisp central skylight gaps directly above the roof crater so Tyndall beams shine cleanly
      const distCenter = Math.hypot(px - (cx + 0.5), pz - (cz + 0.6));
      if (distCenter < 1.35 && py < 14.5) continue;

      dummy.position.set(px, py, pz);
      dummy.rotation.set((rng() - 0.5) * 0.45, rng() * Math.PI * 2, (rng() - 0.5) * 0.45);
      const sc = 0.72 + rng() * 0.68;
      dummy.scale.set(sc * 1.12, sc * 0.88, sc * 1.05);
      dummy.updateMatrix();
      clusterTransforms.push(dummy.matrix.clone());

      // Stratify color: cool emerald shade underneath -> bright emerald -> sunlit chartreuse top
      const heightFactor = THREE.MathUtils.clamp((py - 11.4) / 4.2, 0, 1);
      const sunFactor = THREE.MathUtils.clamp((px + 4.0) / 10.0, 0, 1) * 0.35;
      const c = colDeep.clone().lerp(colMid, THREE.MathUtils.clamp(heightFactor * 1.15, 0, 1));
      c.lerp(colSun, THREE.MathUtils.smoothstep(heightFactor + sunFactor, 0.52, 1.05));
      clusterColors.push(c);
    }
  });

  const canopyInst = new THREE.InstancedMesh(clusterGeo, canopyMat, clusterTransforms.length);
  clusterTransforms.forEach((m, idx) => {
    canopyInst.setMatrixAt(idx, m);
    canopyInst.setColorAt(idx, clusterColors[idx]);
  });
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;
  group.add(canopyInst);

  // -------------------------------------------------------
  // 4. Sinuous Cascading Aerial Roots Hugging Columns & Walls (Clear Front Sightlines!)
  // -------------------------------------------------------
  const aerialSpecs = [
    // Hugging left-front column (-7.2, 1.6) & balcony edge
    {
      pts: [
        [-6.6, 12.1, 0.8],
        [-7.1, 9.2, 1.5],
        [-7.05, 6.4, 1.85],
        [-7.18, 3.6, 1.75],
        [-7.05, SIDEWALK_Y, 1.9],
      ],
    },
    // Hugging front-center column (-2.6, 1.6) & wrapping balcony rail
    {
      pts: [
        [-2.9, 11.8, 0.4],
        [-2.7, 8.8, 1.4],
        [-2.9, 6.2, 1.82],
        [-2.6, 3.8, 2.25],
        [-2.75, SIDEWALK_Y, 1.95],
      ],
    },
    // Hugging awning left side & front pier (-5.8, 1.7)
    {
      pts: [
        [-4.9, 11.9, 1.2],
        [-5.6, 8.6, 1.85],
        [-5.9, 5.8, 2.05],
        [-6.05, 3.1, 1.9],
        [-5.85, SIDEWALK_Y, 1.95],
      ],
    },
    // Hugging right-back column (1.6, -2.8) & graffiti wall
    {
      pts: [
        [1.1, 11.8, -3.1],
        [1.7, 8.9, -3.2],
        [1.92, 6.0, -3.35],
        [1.82, 3.2, -3.25],
        [1.95, SIDEWALK_Y, -3.4],
      ],
    },
    // Hugging back-right pier (1.6, -7.2)
    {
      pts: [
        [1.2, 12.1, -6.2],
        [1.85, 8.8, -6.8],
        [1.95, 5.6, -6.5],
        [1.88, 2.6, -6.7],
        [2.05, SIDEWALK_Y, -6.8],
      ],
    },
    // Hugging inner central trunk & wrapping Floor 2 jagged slab rim
    {
      pts: [
        [-1.8, 10.8, -2.6],
        [-1.4, 7.6, -2.4],
        [-1.9, 4.9, -2.1],
        [-2.4, 2.5, -2.3],
        [-2.7, 0.28, -2.1],
      ],
    },
    // Hugging back-left wall corner (-7.2, -2.8)
    {
      pts: [
        [-6.8, 12.2, -2.6],
        [-7.4, 8.8, -2.9],
        [-7.5, 5.4, -2.7],
        [-7.45, 2.4, -2.9],
        [-7.55, SIDEWALK_Y, -2.8],
      ],
    },
  ];

  aerialSpecs.forEach((sp) => {
    for (let k = 0; k < 3; k++) {
      const ox = (rng() - 0.5) * 0.26;
      const oz = (rng() - 0.5) * 0.26;
      const pts = sp.pts.map(
        ([px, py, pz], idx) =>
          new THREE.Vector3(
            px + ox * (1.0 - idx * 0.12) + Math.sin(idx * 1.4 + k) * 0.10,
            py,
            pz + oz * (1.0 - idx * 0.12) + Math.cos(idx * 1.3 + k) * 0.10
          )
      );
      const curve = new THREE.CatmullRomCurve3(pts);
      const thick = 0.022 + rng() * 0.026;
      addOutlinedMesh(group, new THREE.TubeGeometry(curve, 18, thick, 5, false), barkMat, {
        outlineThickness: 0.006,
      });
    }
  });

  // Graceful curved leafy vine streamers around the outer crown perimeter (avoiding front-right interior opening)
  const curtainLeafMatrices = [];
  for (let i = 0; i < 22; i++) {
    const tip = branchTips[i % branchTips.length];
    const rx = tip.x + (rng() - 0.5) * 1.1;
    const rz = tip.z + (rng() - 0.5) * 1.1;
    // Keep front-right showcase window clean
    if (rx > -2.0 && rx < 2.4 && rz > -1.5 && rz < 2.8) continue;

    const startY = tip.y - 0.4;
    const dropLen = 1.15 + rng() * 1.35;
    const swayX = (rng() - 0.5) * 0.45;
    const swayZ = (rng() - 0.5) * 0.45;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, startY, rz),
      new THREE.Vector3(rx + swayX * 0.5, startY - dropLen * 0.55, rz + swayZ * 0.5),
      new THREE.Vector3(rx + swayX, startY - dropLen, rz + swayZ),
    ]);
    const rMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.014, 5, false), hangingLeafMat);
    rMesh.castShadow = true;
    group.add(rMesh);

    for (let k = 1; k <= 6; k++) {
      const pt = curve.getPoint(k / 6.5);
      dummy.position.copy(pt);
      dummy.rotation.set(rng(), rng() * Math.PI, rng());
      dummy.scale.setScalar(0.75 + rng() * 0.5);
      dummy.updateMatrix();
      curtainLeafMatrices.push(dummy.matrix.clone());
    }
  }

  const vineLeafGeo = new THREE.DodecahedronGeometry(0.11, 0);
  vineLeafGeo.scale(1.25, 0.42, 0.85);
  spherizeNormals(vineLeafGeo);
  const curtainInst = new THREE.InstancedMesh(vineLeafGeo, hangingLeafMat, curtainLeafMatrices.length);
  curtainLeafMatrices.forEach((m, i) => curtainInst.setMatrixAt(i, m));
  curtainInst.castShadow = true;
  group.add(curtainInst);

  // Overhanging leaf-tip drip coordinates directly over the outdoor street pond
  const dripPoints = [
    { pos: [4.35, 10.6, 4.75], targetY: -0.04, isIndoor: false },
    { pos: [5.45, 10.8, 5.25], targetY: -0.04, isIndoor: false },
  ];

  scene.add(group);

  return {
    group,
    dripPoints,
    update() {},
  };
}
