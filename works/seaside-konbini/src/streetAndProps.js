import * as THREE from 'three';
import {
  createToonMaterial,
  addOutlinedMesh,
  createStoreGlassMaterial,
  createEmissiveMaterial,
} from './materials.js';
import { createRoadSignTexture } from './textures.js';

export function createStreetAndProps(scene) {
  const group = new THREE.Group();
  group.name = 'street-and-props';

  const metalMat = createToonMaterial({ color: 0x9aa4b8, rimStrength: 0.20, glossy: 0.35 });
  const darkMetalMat = createToonMaterial({ color: 0x353e59, rimStrength: 0.14 });
  const concretePoleMat = createToonMaterial({ color: 0xc2c8d4, rimStrength: 0.16 });
  const whitePaintMat = createToonMaterial({ color: 0xf4f2ed, rimStrength: 0.20 });
  const creamWallMat = createToonMaterial({ color: 0xf0e6d8, rimStrength: 0.16 });

  // 1. Light-Blue Japanese Kei Truck parked in left stall (x = 0.05, z = 5.65, y = 0.12)
  const truck = new THREE.Group();
  truck.position.set(0.05, 0.12, 5.65);
  truck.rotation.y = Math.PI + 0.04; // Facing North toward store (-Z)

  const truckBlueMat = createToonMaterial({ color: 0x8cc9e8, rimStrength: 0.26, glossy: 0.62, steps: 4 });
  const cabRoofMat = createToonMaterial({ color: 0xfaf5eb, rimStrength: 0.22, glossy: 0.55 });
  const tireMat = createToonMaterial({ color: 0x262c3d, rimStrength: 0.12 });
  const bumperMat = createToonMaterial({ color: 0x4b536b, rimStrength: 0.18 });
  const glassMat = createStoreGlassMaterial({ opacity: 0.24 });

  // Chassis & Flatbed
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.38, 0.14, 2.86), darkMetalMat, {
    position: [0, 0.28, 0],
    outlineThickness: 0.009,
  });
  // Flatbed floor + folded side gates
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.42, 0.10, 1.72), truckBlueMat, {
    position: [0, 0.40, -0.52],
    outlineThickness: 0.010,
    crease: true,
  });
  // Side & rear bed rails
  addOutlinedMesh(truck, new THREE.BoxGeometry(0.07, 0.32, 1.72), truckBlueMat, {
    position: [-0.68, 0.58, -0.52],
    outlineThickness: 0.008,
    crease: true,
  });
  addOutlinedMesh(truck, new THREE.BoxGeometry(0.07, 0.32, 1.72), truckBlueMat, {
    position: [0.68, 0.58, -0.52],
    outlineThickness: 0.008,
    crease: true,
  });
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.42, 0.32, 0.07), truckBlueMat, {
    position: [0, 0.58, -1.35],
    outlineThickness: 0.008,
    crease: true,
  });

  // Flat-nosed Kei Cab lower body & roof
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.40, 0.54, 1.06), truckBlueMat, {
    position: [0, 0.62, 0.88],
    outlineThickness: 0.011,
    crease: true,
  });
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.36, 0.12, 0.96), cabRoofMat, {
    position: [0, 1.38, 0.80],
    outlineThickness: 0.009,
    crease: true,
  });
  // Cab rear bulkhead & pillars
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.36, 0.52, 0.12), truckBlueMat, {
    position: [0, 1.12, 0.40],
    outlineThickness: 0.008,
  });
  for (const px of [-0.62, 0.62]) {
    addOutlinedMesh(truck, new THREE.BoxGeometry(0.09, 0.54, 0.09), truckBlueMat, {
      position: [px, 1.12, 1.30],
      rotation: [-0.14, 0, 0],
      outline: false,
    });
  }
  // Windshield & interior seat silhouette
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.48), glassMat);
  windshield.position.set(0, 1.12, 1.34);
  windshield.rotation.x = -0.14;
  truck.add(windshield);
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.06, 0.28, 0.30), cabRoofMat, {
    position: [0, 0.92, 0.64],
    outline: false,
  });

  // Front Bumper, Japanese yellow kei plate, and soft warm-amber parking headlights
  addOutlinedMesh(truck, new THREE.BoxGeometry(1.44, 0.16, 0.14), bumperMat, {
    position: [0, 0.34, 1.44],
    outlineThickness: 0.008,
  });
  const plateMat = createToonMaterial({ color: 0xf7d863, rimStrength: 0.1 });
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.03), plateMat);
  plate.position.set(0, 0.36, 1.51);
  truck.add(plate);

  const headLightMat = createEmissiveMaterial(0xffe7b8, 1.12);
  for (const hx of [-0.48, 0.48]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 12), headLightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(hx, 0.58, 1.41);
    truck.add(hl);
  }
  // Taillights
  const tailMat = createEmissiveMaterial(0xeb685e, 1.05);
  for (const tx of [-0.52, 0.52]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.04), tailMat);
    tl.position.set(tx, 0.35, -1.42);
    truck.add(tl);
  }
  // Side mirrors
  for (const mx of [-0.76, 0.76]) {
    addOutlinedMesh(truck, new THREE.BoxGeometry(0.07, 0.14, 0.09), darkMetalMat, {
      position: [mx, 0.96, 1.28],
      outlineThickness: 0.005,
    });
  }
  // 4 Wheels
  const wheelPos = [
    [-0.64, 0.22, 0.90],
    [0.64, 0.22, 0.90],
    [-0.64, 0.22, -0.88],
    [0.64, 0.22, -0.88],
  ];
  for (const [wx, wy, wz] of wheelPos) {
    addOutlinedMesh(truck, new THREE.CylinderGeometry(0.22, 0.22, 0.16, 16), tireMat, {
      position: [wx, wy, wz],
      rotation: [0, 0, Math.PI / 2],
      outlineThickness: 0.007,
    });
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.17, 12), metalMat);
    hub.rotation.z = Math.PI / 2;
    hub.position.set(wx, wy, wz);
    truck.add(hub);
  }
  // Small mint beach cooler box resting on flatbed
  addOutlinedMesh(
    truck,
    new THREE.BoxGeometry(0.46, 0.32, 0.34),
    createToonMaterial({ color: 0x7cd3b5, glossy: 0.4 }),
    {
      position: [0.22, 0.61, -0.45],
      rotation: [0, 0.18, 0],
      outlineThickness: 0.007,
      crease: true,
    }
  );
  group.add(truck);

  // 2. Pedestrian Guardrails (街角护栏) & Roadside Drainage Gutters / Grates (排水沟)
  function addGuardrailSegment(x1, z1, x2, z2, yBase = 0.16) {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const midX = (x1 + x2) * 0.5;
    const midZ = (z1 + z2) * 0.5;

    const seg = new THREE.Group();
    seg.position.set(midX, yBase, midZ);
    seg.rotation.y = angle;

    const posts = Math.max(2, Math.round(len / 1.15) + 1);
    for (let i = 0; i < posts; i++) {
      const pz = -len * 0.5 + (len * i) / (posts - 1);
      addOutlinedMesh(seg, new THREE.CylinderGeometry(0.032, 0.032, 0.62, 8), whitePaintMat, {
        position: [0, 0.31, pz],
        outlineThickness: 0.005,
      });
    }
    for (const ry of [0.28, 0.54]) {
      addOutlinedMesh(seg, new THREE.CylinderGeometry(0.025, 0.025, len, 8), whitePaintMat, {
        position: [0, ry, 0],
        rotation: [Math.PI / 2, 0, 0],
        outlineThickness: 0.005,
      });
    }
    group.add(seg);
  }

  // Corner sidewalk guardrails (leaving crosswalk openings clear!)
  addGuardrailSegment(7.55, 0.2, 7.55, 4.9, 0.16);
  addGuardrailSegment(7.55, -5.2, 7.55, -1.6, 0.16);
  addGuardrailSegment(-4.25, 7.75, -4.25, 12.4, 0.02); // West coastal road edge
  addGuardrailSegment(8.1, -5.35, 12.6, -5.35, 0.02);  // North seawall road edge

  // Drainage Gutters & Steel Grates along South & East curbs
  const gutterStripMat = createToonMaterial({ color: 0x39425c, rimStrength: 0.06 });
  const grateMat = createToonMaterial({ color: 0x76829e, rimStrength: 0.12 });
  // South curb gutter
  const gS = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.015, 0.26), gutterStripMat);
  gS.position.set(1.6, 0.005, 7.75);
  group.add(gS);
  // East curb gutter
  const gE = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.015, 12.8), gutterStripMat);
  gE.position.set(7.92, 0.005, 1.0);
  group.add(gE);

  for (const gx of [-2.4, 0.8, 4.4, 7.2]) {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.02, 0.24), grateMat);
    grate.position.set(gx, 0.008, 7.75);
    group.add(grate);
  }
  for (const gz of [-3.2, 1.2, 4.4]) {
    const grate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 0.55), grateMat);
    grate.position.set(7.92, 0.008, gz);
    group.add(grate);
  }

  // 3. Street Corner Traffic Signal Pole (x = 7.42, z = 7.38) — subtle slow light cycle!
  const sigGroup = new THREE.Group();
  sigGroup.position.set(7.42, 0.16, 7.38);
  addOutlinedMesh(sigGroup, new THREE.CylinderGeometry(0.08, 0.10, 4.4, 10), concretePoleMat, {
    position: [0, 2.2, 0],
    outlineThickness: 0.009,
  });
  addOutlinedMesh(sigGroup, new THREE.CylinderGeometry(0.05, 0.05, 2.1, 8), metalMat, {
    position: [1.05, 4.05, 0],
    rotation: [0, 0, Math.PI / 2],
    outlineThickness: 0.006,
  });
  // Signal Housing
  addOutlinedMesh(sigGroup, new THREE.BoxGeometry(0.92, 0.34, 0.26), darkMetalMat, {
    position: [1.55, 4.05, 0],
    outlineThickness: 0.008,
  });
  const sigGreenMat = createEmissiveMaterial(0x52e0a8, 1.25);
  const sigAmberMat = createEmissiveMaterial(0xf5bc56, 0.25);
  const sigRedMat = createEmissiveMaterial(0xeb635e, 0.25);

  const lensGeo = new THREE.SphereGeometry(0.095, 10, 10);
  const lensG = new THREE.Mesh(lensGeo, sigGreenMat);
  lensG.position.set(1.28, 4.05, 0.13);
  const lensY = new THREE.Mesh(lensGeo, sigAmberMat);
  lensY.position.set(1.55, 4.05, 0.13);
  const lensR = new THREE.Mesh(lensGeo, sigRedMat);
  lensR.position.set(1.82, 4.05, 0.13);
  sigGroup.add(lensG, lensY, lensR);
  group.add(sigGroup);

  // 4. Curved-Arm Streetlamps (at x = 7.35, z = 3.25 and x = 12.15, z = 7.35)
  const lampBulbMat = createEmissiveMaterial(0xffe09c, 1.25);
  function addStreetlamp(x, z, rotY) {
    const sl = new THREE.Group();
    sl.position.set(x, 0.16, z);
    sl.rotation.y = rotY;
    addOutlinedMesh(sl, new THREE.CylinderGeometry(0.06, 0.08, 4.2, 10), metalMat, {
      position: [0, 2.1, 0],
      outlineThickness: 0.008,
    });
    addOutlinedMesh(sl, new THREE.CylinderGeometry(0.04, 0.04, 1.15, 8), metalMat, {
      position: [0.48, 4.25, 0],
      rotation: [0, 0, Math.PI / 2 - 0.25],
      outline: false,
    });
    addOutlinedMesh(sl, new THREE.BoxGeometry(0.42, 0.10, 0.24), metalMat, {
      position: [0.98, 4.38, 0],
      outlineThickness: 0.006,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.16), lampBulbMat);
    bulb.position.set(0.98, 4.32, 0);
    sl.add(bulb);

    const pt = new THREE.PointLight(0xffd088, 1.15, 9.0, 1.55);
    pt.position.set(0.98, 4.0, 0);
    sl.add(pt);
    group.add(sl);
  }
  addStreetlamp(7.35, 3.25, 0);
  addStreetlamp(11.45, 7.35, -Math.PI / 2);

  // 5. Road Signs & Convex Corner Mirror (とまれ, うみへ →)
  // Stop sign near crosswalk (x = 4.95, z = 7.45)
  const stopGroup = new THREE.Group();
  stopGroup.position.set(4.95, 0.12, 7.45);
  addOutlinedMesh(stopGroup, new THREE.CylinderGeometry(0.035, 0.035, 2.3, 8), metalMat, {
    position: [0, 1.15, 0],
    outlineThickness: 0.005,
  });
  const stopTex = createRoadSignTexture('stop');
  const stopFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.62),
    createToonMaterial({ map: stopTex, transparent: true, side: THREE.DoubleSide })
  );
  stopFace.position.set(0, 2.25, 0.04);
  stopGroup.add(stopFace);
  group.add(stopGroup);

  // Blue Beach Directional Sign at alley mouth (x = -1.68, z = 7.25)
  const beachSign = new THREE.Group();
  beachSign.position.set(-1.68, 0.14, 7.25);
  addOutlinedMesh(beachSign, new THREE.CylinderGeometry(0.035, 0.035, 2.45, 8), metalMat, {
    position: [0, 1.22, 0],
    outlineThickness: 0.005,
  });
  const beachTex = createRoadSignTexture('beach');
  const beachFace = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.44, 0.05),
    [
      metalMat, metalMat, metalMat, metalMat,
      createToonMaterial({ map: beachTex, rimStrength: 0.12 }),
      metalMat,
    ]
  );
  beachFace.position.set(0, 2.35, 0);
  beachSign.add(beachFace);
  group.add(beachSign);

  // Iconic Orange-Hooded Convex Corner Mirror at (-4.15, 7.35)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(-4.05, 0.14, 7.45);
  mirrorGroup.rotation.y = 0.65;
  addOutlinedMesh(mirrorGroup, new THREE.CylinderGeometry(0.038, 0.042, 2.75, 8), metalMat, {
    position: [0, 1.375, 0],
    outlineThickness: 0.006,
  });
  const orangeMat = createToonMaterial({ color: 0xf4844e, rimStrength: 0.22 });
  addOutlinedMesh(mirrorGroup, new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18), orangeMat, {
    position: [0, 2.65, 0.04],
    rotation: [Math.PI / 2, 0, 0],
    outlineThickness: 0.007,
  });
  const mirrorGlass = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 14, 14, 0, Math.PI * 2, 0, Math.PI * 0.4),
    createToonMaterial({ color: 0xdbeeff, glossy: 0.95, rimStrength: 0.35 })
  );
  mirrorGlass.rotation.x = Math.PI / 2;
  mirrorGlass.position.set(0, 2.65, 0.06);
  mirrorGroup.add(mirrorGlass);
  group.add(mirrorGroup);

  // 6. Concrete Utility Poles & Swaying Criss-Crossing Overhead Power Lines
  const poleSpecs = [
    { x: -4.15, z: 7.25, hasTrans: false }, // Alley corner pole
    { x: 7.25, z: 12.15, hasTrans: true },  // Far SE corner pole
    { x: 7.25, z: -4.85, hasTrans: false }, // North-East corner pole
  ];
  const poleAnchors = [];
  for (const ps of poleSpecs) {
    const pGroup = new THREE.Group();
    const baseY = ps.z > 7.6 ? 0.0 : 0.14;
    pGroup.position.set(ps.x, baseY, ps.z);

    addOutlinedMesh(pGroup, new THREE.CylinderGeometry(0.11, 0.17, 6.4, 12), concretePoleMat, {
      position: [0, 3.2, 0],
      outlineThickness: 0.011,
    });
    // Steel crossarms
    for (const cy of [5.4, 6.0]) {
      addOutlinedMesh(pGroup, new THREE.BoxGeometry(1.45, 0.08, 0.08), metalMat, {
        position: [0, cy, 0],
        outlineThickness: 0.005,
      });
      // Ceramic insulators
      for (const ix of [-0.55, 0, 0.55]) {
        addOutlinedMesh(pGroup, new THREE.CylinderGeometry(0.035, 0.04, 0.10, 8), whitePaintMat, {
          position: [ix, cy + 0.08, 0],
          outline: false,
        });
      }
    }
    if (ps.hasTrans) {
      addOutlinedMesh(pGroup, new THREE.CylinderGeometry(0.24, 0.24, 0.68, 12), metalMat, {
        position: [0.34, 4.75, 0],
        outlineThickness: 0.008,
      });
    }
    group.add(pGroup);
    poleAnchors.push(new THREE.Vector3(ps.x, baseY + 6.05, ps.z));
  }

  // Build sagging catenary wire lines between poles + store weatherhead (-1.2, 4.65, -2.0)
  const wireMat = new THREE.LineBasicMaterial({ color: 0x20273d });
  const weatherhead = new THREE.Vector3(-1.2, 4.65, -2.0);
  const wireConnections = [
    [poleAnchors[0], poleAnchors[1], -0.55, 0.85],
    [poleAnchors[0], poleAnchors[1], 0.0, 0.72],
    [poleAnchors[0], poleAnchors[1], 0.55, 0.90],
    [poleAnchors[1], poleAnchors[2], -0.45, 0.95],
    [poleAnchors[1], poleAnchors[2], 0.45, 0.82],
    [poleAnchors[0], poleAnchors[2], -0.35, 0.78],
    [poleAnchors[0], weatherhead, 0.0, 0.48],
    [poleAnchors[2], weatherhead, 0.0, 0.42],
  ];

  const dynamicWires = [];
  for (const [pA, pB, off, sag] of wireConnections) {
    const start = pA.clone().add(new THREE.Vector3(off * 0.5, 0, off * 0.5));
    const end = pB.clone().add(new THREE.Vector3(off * 0.5, 0, off * 0.5));
    const segCount = 22;
    const pts = new Float32Array((segCount + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const line = new THREE.Line(geo, wireMat);
    group.add(line);
    dynamicWires.push({ start, end, sag, segCount, geo, phase: off * 2.1 });
  }

  // 7. Alley Coastal Wall, Swaying Seaside Foliage & Hanging Glass Wind Chime (風鈴)
  // Low cream stucco alley boundary walls along x = -4.38 (leaving gap z in [-2.6, -0.7] for beach stairs)
  addOutlinedMesh(group, new THREE.BoxGeometry(0.24, 0.95, 7.6), creamWallMat, {
    position: [-4.38, 0.62, 3.3],
    outlineThickness: 0.010,
    crease: true,
  });
  addOutlinedMesh(group, new THREE.BoxGeometry(0.24, 0.95, 2.7), creamWallMat, {
    position: [-4.38, 0.62, -4.15],
    outlineThickness: 0.010,
    crease: true,
  });

  // Coastal Anime Foliage Clusters along the alley wall (gentle sea-breeze sway!)
  const trunkMat = createToonMaterial({ color: 0x7b5c46, rimStrength: 0.14 });
  const leafMatA = createToonMaterial({ color: 0x5ca87b, rimStrength: 0.25, steps: 4 });
  const leafMatB = createToonMaterial({ color: 0x7cd39c, rimStrength: 0.28, steps: 4 });
  const swayingFoliage = [];

  function addCoastalShrub(x, y, z, scale = 1.0) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    addOutlinedMesh(pivot, new THREE.CylinderGeometry(0.06 * scale, 0.09 * scale, 0.95 * scale, 8), trunkMat, {
      position: [0, 0.45 * scale, 0],
      outlineThickness: 0.008,
    });
    const puffOffsets = [
      [0, 1.05, 0, 0.48],
      [-0.30, 0.92, 0.16, 0.36],
      [0.32, 0.96, -0.14, 0.38],
      [0.08, 1.24, 0.18, 0.34],
    ];
    puffOffsets.forEach(([px, py, pz, r], i) => {
      addOutlinedMesh(
        pivot,
        new THREE.IcosahedronGeometry(r * scale, 1),
        i % 2 === 0 ? leafMatA : leafMatB,
        {
          position: [px * scale, py * scale, pz * scale],
          outlineThickness: 0.010,
        }
      );
    });
    group.add(pivot);
    swayingFoliage.push({ pivot, phase: x + z });
  }
  addCoastalShrub(-3.95, 0.14, 4.35, 1.15);
  addCoastalShrub(-3.85, 0.14, -4.65, 1.05);
  addCoastalShrub(-3.95, 0.14, 1.15, 0.85);

  // Hanging Glass Wind Chime (風鈴) on timber bracket projecting into the alley (x = -1.78, y = 2.75, z = 1.35)
  addOutlinedMesh(group, new THREE.BoxGeometry(0.44, 0.05, 0.05), trunkMat, {
    position: [-1.68, 2.86, 1.35],
    outline: false,
  });
  const chimePivot = new THREE.Group();
  chimePivot.position.set(-1.84, 2.84, 1.35);
  // String
  chimePivot.add(
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6),
      whitePaintMat
    )
  );
  // Glass bell dome
  const bellMat = new THREE.MeshBasicMaterial({
    color: 0x9ce8ff,
    transparent: true,
    opacity: 0.72,
  });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.65), bellMat);
  bell.position.set(0, -0.16, 0);
  chimePivot.add(bell);
  // Coral paper strip (短冊) hanging below
  const tanzakuPivot = new THREE.Group();
  tanzakuPivot.position.set(0, -0.26, 0);
  const tanzaku = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.26, 0.008),
    createToonMaterial({ color: 0xff927a, side: THREE.DoubleSide })
  );
  tanzaku.position.set(0, -0.14, 0);
  tanzakuPivot.add(tanzaku);
  chimePivot.add(tanzakuPivot);
  group.add(chimePivot);

  scene.add(group);

  return {
    group,
    update(time) {
      // 1. Update catenary swaying overhead power lines
      for (const w of dynamicWires) {
        const posAttr = w.geo.attributes.position;
        const swayAmp = 0.045 * Math.sin(time * 1.45 + w.phase);
        for (let i = 0; i <= w.segCount; i++) {
          const t = i / w.segCount;
          const x = THREE.MathUtils.lerp(w.start.x, w.end.x, t);
          const z = THREE.MathUtils.lerp(w.start.z, w.end.z, t);
          const parabola = 4.0 * t * (1.0 - t);
          const y = THREE.MathUtils.lerp(w.start.y, w.end.y, t) - parabola * w.sag;
          posAttr.setXYZ(i, x + swayAmp * parabola, y, z + swayAmp * 0.6 * parabola);
        }
        posAttr.needsUpdate = true;
      }

      // 2. Gentle breeze sway on coastal greenery
      for (const f of swayingFoliage) {
        f.pivot.rotation.z = Math.sin(time * 1.55 + f.phase) * 0.032;
        f.pivot.rotation.x = Math.cos(time * 1.25 + f.phase) * 0.020;
      }

      // 3. Wind chime & paper strip flutter
      chimePivot.rotation.z = Math.sin(time * 2.2) * 0.09 + Math.sin(time * 4.1) * 0.03;
      tanzakuPivot.rotation.z = Math.sin(time * 3.4 + 0.5) * 0.16;
      tanzakuPivot.rotation.x = Math.cos(time * 2.8) * 0.08;

      // 4. Slow restrained traffic signal phase (16s cycle)
      const sc = time % 16.0;
      if (sc < 8.5) {
        sigGreenMat.color.setHex(0x52e0a8).multiplyScalar(1.25);
        sigAmberMat.color.setHex(0xf5bc56).multiplyScalar(0.18);
        sigRedMat.color.setHex(0xeb635e).multiplyScalar(0.18);
      } else if (sc < 11.0) {
        sigGreenMat.color.setHex(0x52e0a8).multiplyScalar(0.18);
        sigAmberMat.color.setHex(0xf5bc56).multiplyScalar(1.25);
        sigRedMat.color.setHex(0xeb635e).multiplyScalar(0.18);
      } else {
        sigGreenMat.color.setHex(0x52e0a8).multiplyScalar(0.18);
        sigAmberMat.color.setHex(0xf5bc56).multiplyScalar(0.18);
        sigRedMat.color.setHex(0xeb635e).multiplyScalar(1.25);
      }
    },
  };
}
