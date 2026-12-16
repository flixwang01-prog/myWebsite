import * as THREE from 'three';
import { PALETTE, SIDEWALK_Y, STREET_Y } from './config.js';
import {
  addOutlinedMesh,
  createFoliageMaterial,
  createSculptedFoliageClusterGeo,
  createToonMaterial,
  spherizeNormals,
} from './materials.js';
import {
  createBarricadeTexture,
  createBillboardTexture,
  createBusStopTexture,
  createConcreteTexture,
  createGraffitiWallTexture,
  createNeonSignTexture,
  createVendingMachineTexture,
} from './textures.js';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createStreetProps(scene) {
  const group = new THREE.Group();
  group.name = 'street_props';
  const rng = seededRand(2026);

  const concreteMat = createToonMaterial({ color: 0xffffff, map: createConcreteTexture(0), dappled: true });
  const graffitiMat = createToonMaterial({ color: 0xffffff, map: createGraffitiWallTexture(), dappled: true });
  const rustMat = createToonMaterial({ color: PALETTE.rustRed, glossy: 0.20, dappled: true });
  const darkMetalMat = createToonMaterial({ color: 0x3b4448, glossy: 0.30, dappled: true });
  const handrailMat = createToonMaterial({ color: 0x62828e, glossy: 0.25, dappled: true });
  const rubberMat = createToonMaterial({ color: 0x2c3234, glossy: 0.12, dappled: true });
  const mossMat = createToonMaterial({ color: PALETTE.mossGreen, dappled: true });
  const brightMossMat = createToonMaterial({ color: PALETTE.mossBright, dappled: true });
  const foliageMat = createFoliageMaterial({ color: PALETTE.emeraldBright, windAmp: 0.06, translucency: 0.55 });
  const blossomMat = createFoliageMaterial({ color: PALETTE.bougainvilleaLight, windAmp: 0.06, translucency: 0.45 });
  const flowerYellowMat = createToonMaterial({ color: 0xffe45c });
  const flowerWhiteMat = createToonMaterial({ color: 0xfffaf0 });

  // -------------------------------------------------------
  // 1. Broken Pedestrian Overpass Remnant (Back-Right Street)
  // -------------------------------------------------------
  const overpass = new THREE.Group();
  const deckY = 4.55;
  // Support pier at (4.6, 0.24, -5.5)
  addOutlinedMesh(overpass, new THREE.CylinderGeometry(0.46, 0.52, deckY - SIDEWALK_Y, 12), graffitiMat, {
    position: [4.6, SIDEWALK_Y + (deckY - SIDEWALK_Y) * 0.5, -5.5],
    outlineThickness: 0.011,
  });
  addOutlinedMesh(overpass, new THREE.BoxGeometry(1.15, 0.45, 2.4), concreteMat, {
    position: [4.6, deckY - 0.22, -5.5],
    outlineThickness: 0.010,
    crease: true,
  });

  // Jagged fractured bridge deck spanning x in [3.4, 8.8], z in [-7.6, -3.5]
  const deckShape = new THREE.Shape();
  deckShape.moveTo(3.4, -7.5);
  deckShape.lineTo(8.7, -7.5);
  deckShape.lineTo(8.7, -4.4);
  deckShape.lineTo(7.4, -3.7);
  deckShape.lineTo(6.1, -4.3);
  deckShape.lineTo(4.7, -3.5);
  deckShape.lineTo(3.4, -4.2);
  deckShape.closePath();

  const deckGeo = new THREE.ExtrudeGeometry(deckShape, { depth: 0.36, bevelEnabled: false });
  deckGeo.rotateX(Math.PI * 0.5);
  deckGeo.translate(0, deckY, 0);
  addOutlinedMesh(overpass, deckGeo, concreteMat, {
    outlineThickness: 0.011,
    crease: true,
    creaseOpacity: 0.35,
  });

  // Partial descending staircase stub toward back-right corner with concrete stringers & pier
  for (let s = 0; s < 6; s++) {
    addOutlinedMesh(overpass, new THREE.BoxGeometry(1.4, 0.16, 0.36), concreteMat, {
      position: [7.6, deckY - 0.28 - s * 0.26, -7.65 - s * 0.18],
      outlineThickness: 0.008,
      crease: true,
    });
  }
  [6.92, 8.28].forEach((sx) => {
    addOutlinedMesh(overpass, new THREE.BoxGeometry(0.14, 0.24, 1.85), concreteMat, {
      position: [sx, deckY - 0.96, -8.10],
      rotation: [-0.96, 0, 0],
      outlineThickness: 0.007,
    });
  });
  addOutlinedMesh(overpass, new THREE.CylinderGeometry(0.24, 0.28, 3.0, 10), concreteMat, {
    position: [7.6, 1.5, -8.52],
    outlineThickness: 0.009,
  });

  // Blue-gray pipe handrails along bridge sides
  [-7.3, -4.0].forEach((hz, idx) => {
    const len = idx === 0 ? 5.1 : 3.4;
    const hx = idx === 0 ? 6.0 : 5.2;
    addOutlinedMesh(overpass, new THREE.BoxGeometry(len, 0.05, 0.05), handrailMat, {
      position: [hx, deckY + 0.92, hz],
      outlineThickness: 0.006,
    });
    for (let p = 0; p < 4; p++) {
      addOutlinedMesh(overpass, new THREE.CylinderGeometry(0.03, 0.03, 0.92, 6), handrailMat, {
        position: [hx - len * 0.42 + p * (len * 0.28), deckY + 0.46, hz],
        outlineThickness: 0.005,
      });
    }
  });

  // Bent rusty rebar rods protruding from snapped overpass edge
  [
    [4.4, -3.6],
    [5.2, -3.8],
    [6.6, -4.0],
    [7.7, -3.9],
  ].forEach(([rx, rz]) => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, deckY - 0.18, rz),
      new THREE.Vector3(rx + 0.12, deckY - 0.16, rz + 0.42),
      new THREE.Vector3(rx + 0.22, deckY - 0.38, rz + 0.78),
    ]);
    addOutlinedMesh(overpass, new THREE.TubeGeometry(c, 5, 0.024, 5, false), rustMat, {
      outlineThickness: 0.006,
    });
  });

  // Cascading ivy & small bougainvillea clusters along snapped overpass edge
  const overpassLeafGeo = createSculptedFoliageClusterGeo(0.15, [1.25, 0.9, 0.55]);
  const smallBlossomGeo = createSculptedFoliageClusterGeo(0.068, [1.1, 0.85, 0.85]);
  for (let i = 0; i < 20; i++) {
    const vx = 3.6 + rng() * 4.8;
    const vz = -4.2 + rng() * 0.6;
    const vy = deckY - rng() * 0.8;
    addOutlinedMesh(overpass, overpassLeafGeo, foliageMat, {
      position: [vx, vy, vz],
      rotation: [rng() * 0.5, rng() * Math.PI, rng() * 0.5],
      outline: false,
    });
    if (i % 3 === 0) {
      for (let b = 0; b < 3; b++) {
        addOutlinedMesh(overpass, smallBlossomGeo, blossomMat, {
          position: [vx + (rng() - 0.5) * 0.25, vy - 0.08 + rng() * 0.16, vz + 0.14],
          rotation: [rng(), rng(), rng()],
          outline: false,
        });
      }
    }
  }
  group.add(overpass);

  // -------------------------------------------------------
  // 2. Tilted Traffic Light (2.55, 0.24, 2.55) with Rare Flicker FX
  // -------------------------------------------------------
  const tlGroup = new THREE.Group();
  tlGroup.position.set(2.42, SIDEWALK_Y, 2.42);
  tlGroup.rotation.set(0.11, 0.48, -0.10);

  addOutlinedMesh(tlGroup, new THREE.CylinderGeometry(0.085, 0.11, 5.2, 10), darkMetalMat, {
    position: [0, 2.6, 0],
    outlineThickness: 0.009,
  });
  // Cantilever horizontal arm over the intersection
  addOutlinedMesh(tlGroup, new THREE.CylinderGeometry(0.055, 0.068, 2.8, 8), darkMetalMat, {
    position: [1.35, 4.85, 0],
    rotation: [0, 0, Math.PI * 0.5],
    outlineThickness: 0.008,
  });
  // Signal housing
  addOutlinedMesh(tlGroup, new THREE.BoxGeometry(1.12, 0.42, 0.34), darkMetalMat, {
    position: [2.15, 4.78, 0],
    outlineThickness: 0.009,
    crease: true,
  });
  // 3 Signal Lenses (Red, Amber, Green — green has rare flicker!)
  const offLensMat = createToonMaterial({ color: 0x262e2c, glossy: 0.5 });
  const greenLensMat = new THREE.MeshStandardMaterial({
    color: 0x2a5442,
    emissive: new THREE.Color(0x4effa6),
    emissiveIntensity: 0.0,
    roughness: 0.3,
  });
  [-0.32, 0, 0.32].forEach((lx, idx) => {
    const lensMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14),
      idx === 2 ? greenLensMat : offLensMat
    );
    lensMesh.rotation.x = Math.PI * 0.5;
    lensMesh.position.set(2.15 + lx, 4.78, 0.16);
    tlGroup.add(lensMesh);
    // Cracked visor hood (missing on middle lens)
    if (idx !== 1) {
      addOutlinedMesh(tlGroup, new THREE.CylinderGeometry(0.125, 0.125, 0.14, 10, 1, true, 0, Math.PI), darkMetalMat, {
        position: [2.15 + lx, 4.80, 0.22],
        rotation: [Math.PI * 0.5, 0, idx === 0 ? 0.25 : -0.15],
        outline: false,
      });
    }
  });
  // Climbing vine spiraling up traffic pole
  for (let v = 0; v < 10; v++) {
    const t = v / 9;
    const a = t * Math.PI * 3.5;
    const lGeo = new THREE.DodecahedronGeometry(0.14, 0);
    spherizeNormals(lGeo);
    addOutlinedMesh(tlGroup, lGeo, foliageMat, {
      position: [Math.cos(a) * 0.12, 0.5 + t * 3.8, Math.sin(a) * 0.12],
      outline: false,
    });
  }
  const tlLight = new THREE.PointLight(0x52ffa8, 0.0, 4.5, 2.0);
  tlLight.position.set(2.15, 4.78, 0.45);
  tlGroup.add(tlLight);
  group.add(tlGroup);

  // -------------------------------------------------------
  // 3. Tilted Streetlight (-5.6, 0.24, 2.55)
  // -------------------------------------------------------
  const slGroup = new THREE.Group();
  slGroup.position.set(-5.6, SIDEWALK_Y, 2.45);
  slGroup.rotation.set(0.14, 0.2, 0.18);
  addOutlinedMesh(slGroup, new THREE.CylinderGeometry(0.06, 0.085, 4.6, 8), rustMat, {
    position: [0, 2.3, 0],
    outlineThickness: 0.008,
  });
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.55, 0),
    new THREE.Vector3(0.25, 4.95, 0.35),
    new THREE.Vector3(0.55, 4.82, 0.82),
  ]);
  addOutlinedMesh(slGroup, new THREE.TubeGeometry(neckCurve, 8, 0.045, 6, false), rustMat, {
    outlineThickness: 0.007,
  });
  // Broken lamp hood hanging high
  addOutlinedMesh(slGroup, new THREE.ConeGeometry(0.26, 0.18, 10), darkMetalMat, {
    position: [0.55, 4.74, 0.82],
    rotation: [0.25, 0, -0.35],
    outlineThickness: 0.007,
  });
  group.add(slGroup);

  // -------------------------------------------------------
  // 4. Rusted Bus Stop Sign (-1.6, 0.24, 2.58)
  // -------------------------------------------------------
  const busGroup = new THREE.Group();
  busGroup.position.set(-1.6, SIDEWALK_Y, 2.45);
  busGroup.rotation.set(0.08, -0.15, -0.10);
  addOutlinedMesh(busGroup, new THREE.CylinderGeometry(0.18, 0.22, 0.12, 12), concreteMat, {
    position: [0, 0.06, 0],
    outlineThickness: 0.008,
  });
  addOutlinedMesh(busGroup, new THREE.CylinderGeometry(0.032, 0.036, 1.85, 8), rustMat, {
    position: [0, 0.96, 0],
    outlineThickness: 0.006,
  });
  const busFaceMat = createToonMaterial({ color: 0xffffff, map: createBusStopTexture(), dappled: true });
  addOutlinedMesh(busGroup, new THREE.CylinderGeometry(0.28, 0.28, 0.04, 18), busFaceMat, {
    position: [0, 1.88, 0],
    rotation: [Math.PI * 0.5, 0, 0],
    outlineThickness: 0.007,
  });
  // Faded timetable box
  addOutlinedMesh(busGroup, new THREE.BoxGeometry(0.28, 0.40, 0.05), createToonMaterial({ color: 0xebe3cd }), {
    position: [0, 1.15, 0],
    outlineThickness: 0.006,
  });
  group.add(busGroup);

  // -------------------------------------------------------
  // 5. Broken Vending Machine with Weeds Growing Out (-4.1, 0.24, 2.02)
  // -------------------------------------------------------
  const vmGroup = new THREE.Group();
  vmGroup.position.set(-4.1, SIDEWALK_Y, 2.04);
  vmGroup.rotation.y = 0.04;
  const vmBodyMat = createToonMaterial({ color: 0xe6dfd0, dappled: true, glossy: 0.22 });
  const vmFrontMat = createToonMaterial({ color: 0xffffff, map: createVendingMachineTexture(), dappled: true });
  addOutlinedMesh(vmGroup, new THREE.BoxGeometry(1.12, 1.82, 0.72), vmBodyMat, {
    position: [0, 0.91, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  const vmFront = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 1.76), vmFrontMat);
  vmFront.position.set(0, 0.91, 0.365);
  vmGroup.add(vmFront);
  // Lush weeds & wildflowers bursting from shattered display pane!
  for (let w = 0; w < 9; w++) {
    const h = 0.28 + rng() * 0.25;
    const wGeo = new THREE.ConeGeometry(0.075, h, 5);
    wGeo.translate(0, h * 0.5, 0);
    addOutlinedMesh(vmGroup, wGeo, foliageMat, {
      position: [-0.32 + rng() * 0.64, 1.05 + rng() * 0.35, 0.38],
      rotation: [0.65 + rng() * 0.4, (rng() - 0.5) * 0.8, (rng() - 0.5) * 0.5],
      outline: false,
    });
  }
  addOutlinedMesh(vmGroup, new THREE.DodecahedronGeometry(0.06, 0), flowerYellowMat, {
    position: [0.18, 1.38, 0.52],
    outline: false,
  });
  group.add(vmGroup);

  // -------------------------------------------------------
  // 6. Vine-Swallowed Newsstand (2.35, 0.24, -1.25)
  // -------------------------------------------------------
  const nsGroup = new THREE.Group();
  nsGroup.position.set(2.38, SIDEWALK_Y, -1.25);
  const nsWoodMat = createToonMaterial({ color: 0x5c8c88, dappled: true });
  const nsTrimMat = createToonMaterial({ color: 0xdfd8c4, dappled: true });
  addOutlinedMesh(nsGroup, new THREE.BoxGeometry(1.15, 1.95, 1.75), nsWoodMat, {
    position: [0, 0.975, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  // Counter shelf + yellowing newspapers & magazines
  addOutlinedMesh(nsGroup, new THREE.BoxGeometry(0.45, 0.08, 1.55), nsTrimMat, {
    position: [0.64, 0.88, 0],
    outlineThickness: 0.007,
  });
  for (let m = 0; m < 6; m++) {
    addOutlinedMesh(nsGroup, new THREE.BoxGeometry(0.24, 0.06, 0.30), createToonMaterial({ color: 0xede3c4 }), {
      position: [0.65, 0.94, -0.52 + m * 0.22],
      rotation: [0, (rng() - 0.5) * 0.3, 0],
      outline: false,
    });
  }
  // Slanted tin awning roof
  addOutlinedMesh(nsGroup, new THREE.BoxGeometry(1.45, 0.08, 1.95), rustMat, {
    position: [0.12, 2.02, 0],
    rotation: [0, 0, -0.18],
    outlineThickness: 0.009,
  });
  // Sculpted clinging ivy & small blossom clusters nearly swallowing the kiosk
  const nsIvyGeo = createSculptedFoliageClusterGeo(0.16, [0.55, 1.05, 1.25]);
  for (let i = 0; i < 22; i++) {
    addOutlinedMesh(nsGroup, nsIvyGeo, foliageMat, {
      position: [(rng() - 0.2) * 1.05, 0.32 + rng() * 1.85, (rng() - 0.5) * 1.82],
      rotation: [rng() * 0.4, rng() * Math.PI, rng() * 0.4],
      outline: false,
    });
    if (i % 4 === 0) {
      for (let b = 0; b < 3; b++) {
        addOutlinedMesh(nsGroup, smallBlossomGeo, blossomMat, {
          position: [0.55 + rng() * 0.22, 1.4 + rng() * 0.65, (rng() - 0.5) * 1.6],
          outline: false,
        });
      }
    }
  }
  group.add(nsGroup);

  // -------------------------------------------------------
  // 7. Fallen Pylon Billboard & Dead Neon Sign Wreckage
  // -------------------------------------------------------
  // Snapped pedestal stub on front-left sidewalk
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.14, 0.16, 0.65, 8), rustMat, {
    position: [-6.4, SIDEWALK_Y + 0.32, 2.35],
    rotation: [0.18, 0, 0.12],
    outlineThickness: 0.008,
  });
  // Fallen billboard panel lying diagonally on front-left street
  const bbGroup = new THREE.Group();
  bbGroup.position.set(-6.2, STREET_Y + 0.14, 5.7);
  bbGroup.rotation.set(-1.38, 0.42, 0.22);
  addOutlinedMesh(bbGroup, new THREE.BoxGeometry(2.65, 1.38, 0.14), rustMat, {
    outlineThickness: 0.010,
    crease: true,
  });
  const bbPoster = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 1.20),
    createToonMaterial({ color: 0xffffff, map: createBillboardTexture(), dappled: true })
  );
  bbPoster.position.z = 0.075;
  bbGroup.add(bbPoster);
  group.add(bbGroup);
  // Grass & moss climbing over fallen billboard edge
  for (let i = 0; i < 5; i++) {
    addOutlinedMesh(group, new THREE.DodecahedronGeometry(0.22, 1), foliageMat, {
      position: [-6.8 + i * 0.45, STREET_Y + 0.12, 5.95 + (rng() - 0.5) * 0.4],
      outline: false,
    });
  }

  // Dead neon sign (crooked vertical projecting sign on corner + fallen wreckage on sidewalk)
  const neonMat = createToonMaterial({ color: 0xffffff, map: createNeonSignTexture(), dappled: true });
  const signProj = new THREE.Group();
  signProj.position.set(1.98, 4.75, 1.35);
  signProj.rotation.set(0.12, 0.15, -0.22);
  addOutlinedMesh(signProj, new THREE.BoxGeometry(0.22, 2.15, 0.85), neonMat, {
    outlineThickness: 0.009,
    crease: true,
  });
  // Unlit dead pale-gray neon glass border tubes
  addOutlinedMesh(signProj, new THREE.BoxGeometry(0.26, 1.92, 0.06), createToonMaterial({ color: 0x9aa4a4 }), {
    position: [0, 0, 0.36],
    outline: false,
  });
  group.add(signProj);

  // Fallen dead neon frame in corner rubble
  addOutlinedMesh(group, new THREE.BoxGeometry(1.15, 0.16, 0.58), createToonMaterial({ color: 0xffffff, map: createNeonSignTexture('珈琲', 'CLOSED', '#394648', '#8a7a64') }), {
    position: [2.45, SIDEWALK_Y + 0.09, 0.85],
    rotation: [0.15, 0.72, -0.12],
    outlineThickness: 0.008,
  });

  // -------------------------------------------------------
  // 8. Rusted Bicycle (-2.5, 0.24, 2.45) & Stacked Tires (3.3, 0.24, -3.5)
  // -------------------------------------------------------
  const bike = new THREE.Group();
  bike.position.set(-2.5, SIDEWALK_Y, 2.38);
  bike.rotation.set(-0.22, 0.38, 0.12);
  [-0.48, 0.48].forEach((wx) => {
    addOutlinedMesh(bike, new THREE.TorusGeometry(0.28, 0.032, 8, 18), rubberMat, {
      position: [wx, 0.30, 0],
      outlineThickness: 0.006,
    });
    addOutlinedMesh(bike, new THREE.TorusGeometry(0.24, 0.015, 6, 14), rustMat, {
      position: [wx, 0.30, 0],
      outline: false,
    });
  });
  // Frame tubes, handlebars, saddle & front basket with weeds
  addOutlinedMesh(bike, new THREE.BoxGeometry(0.75, 0.04, 0.04), rustMat, {
    position: [0, 0.44, 0],
    rotation: [0, 0, -0.25],
    outlineThickness: 0.005,
  });
  addOutlinedMesh(bike, new THREE.CylinderGeometry(0.025, 0.025, 0.62, 6), rustMat, {
    position: [0.36, 0.56, 0],
    rotation: [0, 0, 0.2],
    outline: false,
  });
  addOutlinedMesh(bike, new THREE.BoxGeometry(0.04, 0.04, 0.44), darkMetalMat, {
    position: [0.30, 0.86, 0],
    outline: false,
  });
  addOutlinedMesh(bike, new THREE.BoxGeometry(0.22, 0.18, 0.26), darkMetalMat, {
    position: [0.48, 0.72, 0],
    outlineThickness: 0.006,
  });
  addOutlinedMesh(bike, new THREE.DodecahedronGeometry(0.13, 1), foliageMat, {
    position: [0.48, 0.85, 0],
    outline: false,
  });
  group.add(bike);

  // Stacked rubber tires near overpass pier
  [
    [3.3, SIDEWALK_Y + 0.12, -3.5, 0, 0],
    [3.36, SIDEWALK_Y + 0.34, -3.45, 0.06, -0.05],
    [3.26, SIDEWALK_Y + 0.56, -3.52, -0.05, 0.08],
    [3.88, SIDEWALK_Y + 0.32, -3.38, 1.25, 0.4],
  ].forEach(([tx, ty, tz, rx, rz]) => {
    addOutlinedMesh(group, new THREE.TorusGeometry(0.28, 0.11, 10, 18), rubberMat, {
      position: [tx, ty, tz],
      rotation: [Math.PI * 0.5 + rx, 0, rz],
      outlineThickness: 0.008,
    });
  });
  addOutlinedMesh(group, new THREE.DodecahedronGeometry(0.18, 1), brightMossMat, {
    position: [3.32, SIDEWALK_Y + 0.68, -3.5],
    outline: false,
  });

  // -------------------------------------------------------
  // 9. Overturned Road Barriers
  // -------------------------------------------------------
  const barMat = createToonMaterial({ color: 0xffffff, map: createBarricadeTexture(), dappled: true });
  [
    { pos: [0.95, STREET_Y + 0.18, 5.65], rot: [1.32, 0.55, 0.2] },
    { pos: [5.4, STREET_Y + 0.18, -2.05], rot: [1.38, -0.82, -0.15] },
  ].forEach((b) => {
    const bar = new THREE.Group();
    bar.position.set(...b.pos);
    bar.rotation.set(...b.rot);
    addOutlinedMesh(bar, new THREE.BoxGeometry(1.35, 0.28, 0.08), barMat, {
      position: [0, 0.65, 0],
      outlineThickness: 0.008,
      crease: true,
    });
    [-0.52, 0.52].forEach((lx) => {
      addOutlinedMesh(bar, new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), rustMat, {
        position: [lx, 0.42, 0.1],
        rotation: [0.22, 0, 0],
        outlineThickness: 0.005,
      });
      addOutlinedMesh(bar, new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), rustMat, {
        position: [lx, 0.42, -0.1],
        rotation: [-0.22, 0, 0],
        outlineThickness: 0.005,
      });
    });
    group.add(bar);
  });

  // -------------------------------------------------------
  // 10. Half-Buried Old Car (-2.5, 0.0, 6.2) with Roof Shrubs & Wildflowers
  // -------------------------------------------------------
  const car = new THREE.Group();
  car.position.set(-2.5, STREET_Y + 0.24, 6.2);
  car.rotation.set(0.12, -0.35, -0.06);

  const carPaintMat = createToonMaterial({
    color: 0x8dbdb0,
    glossy: 0.36,
    dappled: true,
    rimStrength: 0.24,
  });
  const carRustPatchMat = createToonMaterial({ color: 0xa4543c, dappled: true });

  // Lower chassis body
  addOutlinedMesh(car, new THREE.BoxGeometry(1.78, 0.62, 3.65), carPaintMat, {
    position: [0, 0.38, 0],
    outlineThickness: 0.011,
    crease: true,
  });
  // Rust bumper & hood patch
  addOutlinedMesh(car, new THREE.BoxGeometry(1.82, 0.16, 0.22), rustMat, {
    position: [0, 0.22, 1.84],
    outlineThickness: 0.008,
  });
  addOutlinedMesh(car, new THREE.BoxGeometry(0.9, 0.04, 0.65), carRustPatchMat, {
    position: [0.25, 0.70, 1.15],
    outline: false,
  });

  // Cabin pillars & roof (open/shattered windows revealing hollow interior + seats & steering wheel)
  addOutlinedMesh(car, new THREE.BoxGeometry(1.62, 0.09, 1.85), carPaintMat, {
    position: [0, 1.24, -0.25],
    outlineThickness: 0.010,
    crease: true,
  });
  [
    [-0.75, 0.56],
    [0.75, 0.56],
    [-0.75, -1.08],
    [0.75, -1.08],
  ].forEach(([px, pz]) => {
    addOutlinedMesh(car, new THREE.BoxGeometry(0.10, 0.62, 0.12), carPaintMat, {
      position: [px, 0.94, pz],
      outlineThickness: 0.006,
    });
  });
  // Interior seats & steering wheel visible inside cabin
  addOutlinedMesh(car, new THREE.BoxGeometry(0.54, 0.48, 0.44), createToonMaterial({ color: 0x6f584c }), {
    position: [-0.36, 0.80, -0.25],
    outline: false,
  });
  addOutlinedMesh(car, new THREE.BoxGeometry(0.54, 0.48, 0.44), createToonMaterial({ color: 0x6f584c }), {
    position: [0.36, 0.80, -0.25],
    outline: false,
  });
  addOutlinedMesh(car, new THREE.TorusGeometry(0.15, 0.025, 6, 12), darkMetalMat, {
    position: [0.36, 0.88, 0.32],
    rotation: [0.4, 0, 0],
    outline: false,
  });
  // Ajar crooked right door
  addOutlinedMesh(car, new THREE.BoxGeometry(0.08, 0.58, 1.02), carPaintMat, {
    position: [1.02, 0.42, 0.12],
    rotation: [0, -0.52, 0],
    outlineThickness: 0.008,
  });
  // Headlights
  [-0.58, 0.58].forEach((hx) => {
    addOutlinedMesh(car, new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), createToonMaterial({ color: 0xeae5d0, glossy: 0.6 }), {
      position: [hx, 0.42, 1.82],
      rotation: [Math.PI * 0.5, 0, 0],
      outlineThickness: 0.006,
    });
  });
  // Tires (partially sunken into mossy earth mound)
  [
    [-0.86, 0.18, 1.1],
    [0.86, 0.18, 1.1],
    [-0.86, 0.18, -1.1],
    [0.86, 0.18, -1.1],
  ].forEach(([wx, wy, wz]) => {
    addOutlinedMesh(car, new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14), rubberMat, {
      position: [wx, wy, wz],
      rotation: [0, 0, Math.PI * 0.5],
      outlineThickness: 0.008,
    });
  });

  // Cracked translucent windshield pane
  const windshieldMat = createToonMaterial({
    color: 0xaadbe4,
    transparent: true,
    opacity: 0.48,
    glossy: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.56), windshieldMat);
  windshield.position.set(0, 0.94, 0.61);
  windshield.rotation.x = -0.24;
  car.add(windshield);

  // Rich dark soil mound, sculpted shrubs, ferns & wildflowers growing on car roof & hood!
  const soilDarkMat = createToonMaterial({ color: 0x5d4b3c, dappled: true });
  addOutlinedMesh(car, new THREE.DodecahedronGeometry(0.75, 1), soilDarkMat, {
    position: [0, 1.26, -0.28],
    scale: [1.08, 0.20, 1.12],
    outline: false,
  });
  const carShrubGeo = createSculptedFoliageClusterGeo(0.16, [1.2, 0.8, 1.1]);
  for (let i = 0; i < 9; i++) {
    addOutlinedMesh(car, carShrubGeo, i % 2 === 0 ? foliageMat : brightMossMat, {
      position: [(rng() - 0.5) * 1.05, 1.40 + rng() * 0.20, -0.85 + rng() * 1.05],
      rotation: [rng() * 0.4, rng() * Math.PI, rng() * 0.4],
      outlineThickness: 0.006,
    });
    // Delicate radiating roof fern blade
    if (i < 5) {
      const fGeo = new THREE.ConeGeometry(0.065, 0.34, 4);
      fGeo.scale(1.3, 1.0, 0.25);
      fGeo.translate(0, 0.17, 0);
      addOutlinedMesh(car, fGeo, foliageMat, {
        position: [(rng() - 0.5) * 0.8, 1.38, -0.7 + rng() * 0.85],
        rotation: [0.65, rng() * Math.PI * 2, 0.2],
        outline: false,
      });
    }
    const flGeo = new THREE.DodecahedronGeometry(0.048, 0);
    const fMat = i % 3 === 0 ? blossomMat : i % 3 === 1 ? flowerYellowMat : flowerWhiteMat;
    addOutlinedMesh(car, flGeo, fMat, {
      position: [(rng() - 0.5) * 0.95, 1.56 + rng() * 0.20, -0.78 + rng() * 0.95],
      outline: false,
    });
  }
  // Hood shrub & wildflowers
  addOutlinedMesh(car, carShrubGeo, foliageMat, {
    position: [-0.25, 0.82, 1.22],
    scale: [0.85, 0.75, 0.85],
    outlineThickness: 0.006,
  });
  addOutlinedMesh(car, new THREE.DodecahedronGeometry(0.048, 0), flowerYellowMat, {
    position: [-0.18, 0.98, 1.28],
    outline: false,
  });
  group.add(car);

  // Dark earthy-brown soil drifts & patchy moss mounds burying lower car tires
  for (let m = 0; m < 10; m++) {
    const a = (m / 10) * Math.PI * 2;
    const mGeo = new THREE.DodecahedronGeometry(0.52 + rng() * 0.26, 1);
    mGeo.scale(1.35, 0.36, 1.15);
    spherizeNormals(mGeo);
    addOutlinedMesh(group, mGeo, m % 3 === 0 ? mossMat : soilDarkMat, {
      position: [-2.5 + Math.cos(a) * 1.42, STREET_Y + 0.07, 6.2 + Math.sin(a) * 1.82],
      outline: false,
    });
    if (m % 2 === 0) {
      const grassGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
      grassGeo.translate(0, 0.14, 0);
      addOutlinedMesh(group, grassGeo, foliageMat, {
        position: [-2.5 + Math.cos(a) * 1.55, STREET_Y + 0.12, 6.2 + Math.sin(a) * 1.9],
        rotation: [(rng() - 0.5) * 0.4, rng() * Math.PI, (rng() - 0.5) * 0.4],
        outline: false,
      });
    }
  }

  // -------------------------------------------------------
  // 11. Concrete Utility Pole & Vine-Trellis Power Lines
  // -------------------------------------------------------
  const poleX = 7.35;
  const poleZ = -1.65;
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.13, 0.20, 8.8, 10), concreteMat, {
    position: [poleX, 4.4, poleZ],
    rotation: [0.04, 0, -0.05],
    outlineThickness: 0.010,
  });
  // Steel crossarms & ceramic insulators
  [8.2, 7.5].forEach((cy) => {
    addOutlinedMesh(group, new THREE.BoxGeometry(1.45, 0.08, 0.08), darkMetalMat, {
      position: [poleX, cy, poleZ],
      rotation: [0, 0.45, 0],
      outlineThickness: 0.006,
    });
  });

  // Pole transformer drum
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.24, 0.24, 0.65, 12), createToonMaterial({ color: 0x7e8a8d }), {
    position: [poleX - 0.25, 6.45, poleZ + 0.12],
    outlineThickness: 0.008,
  });

  // Sagging catenary cables across the street corner with vine trellises & bird perches
  const cableMat = createToonMaterial({ color: 0x262d2b });
  const wireAnchors = [
    [new THREE.Vector3(poleX - 0.3, 8.2, poleZ + 0.3), new THREE.Vector3(1.85, 7.6, 1.75), 1.35],
    [new THREE.Vector3(poleX + 0.2, 7.5, poleZ - 0.2), new THREE.Vector3(1.85, 6.9, 1.55), 1.15],
    [new THREE.Vector3(1.85, 7.6, 1.75), new THREE.Vector3(-5.5, 6.6, 2.45), 1.25],
    [new THREE.Vector3(poleX, 7.5, poleZ), new THREE.Vector3(4.8, 5.4, -4.1), 0.95],
  ];

  const powerLinePerches = [];

  wireAnchors.forEach(([pA, pB, sag], idx) => {
    const mid = pA.clone().lerp(pB, 0.5);
    mid.y -= sag;
    const cableCurve = new THREE.CatmullRomCurve3([pA, mid, pB]);
    const cableMesh = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 22, 0.022, 5, false), cableMat);
    cableMesh.castShadow = true;
    group.add(cableMesh);

    // Save clean bird perches along top of primary street-spanning lines
    if (idx < 3) {
      powerLinePerches.push(cableCurve.getPoint(0.38).clone().add(new THREE.Vector3(0, 0.03, 0)));
      powerLinePerches.push(cableCurve.getPoint(0.64).clone().add(new THREE.Vector3(0, 0.03, 0)));
    }

    // Spiraling vine runners & hanging leafy tendrils wound along sagging cables!
    const vinePts = [];
    for (let s = 0; s <= 18; s++) {
      const f = s / 18;
      const basePt = cableCurve.getPoint(f);
      const ang = f * Math.PI * 10.0 + idx;
      vinePts.push(
        new THREE.Vector3(
          basePt.x + Math.cos(ang) * 0.055,
          basePt.y + Math.sin(ang) * 0.055,
          basePt.z + Math.sin(ang * 0.8) * 0.055
        )
      );
    }
    const vineCurve = new THREE.CatmullRomCurve3(vinePts);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(vineCurve, 20, 0.014, 4, false), mossMat));

    const cableLeafGeo = createSculptedFoliageClusterGeo(0.068, [1.2, 0.7, 0.8]);
    for (let k = 1; k <= 14; k++) {
      const f = k / 15;
      const pt = cableCurve.getPoint(f);
      addOutlinedMesh(group, cableLeafGeo, foliageMat, {
        position: [pt.x + (rng() - 0.5) * 0.08, pt.y - 0.04, pt.z + (rng() - 0.5) * 0.08],
        rotation: [rng() * 0.8, rng() * Math.PI, rng() * 0.8],
        outline: false,
      });
      if (k % 4 === 0) {
        addOutlinedMesh(group, smallBlossomGeo, blossomMat, {
          position: [pt.x, pt.y - 0.08, pt.z],
          scale: 0.72,
          outline: false,
        });
      }
      // Dainty hanging 0.35m leafy vine streamer
      if (k % 3 === 0) {
        const dropC = new THREE.CatmullRomCurve3([
          pt.clone(),
          pt.clone().add(new THREE.Vector3((rng() - 0.5) * 0.08, -0.18, (rng() - 0.5) * 0.08)),
          pt.clone().add(new THREE.Vector3((rng() - 0.5) * 0.12, -0.36, (rng() - 0.5) * 0.12)),
        ]);
        group.add(new THREE.Mesh(new THREE.TubeGeometry(dropC, 5, 0.010, 4, false), mossMat));
        addOutlinedMesh(group, cableLeafGeo, foliageMat, {
          position: [pt.x, pt.y - 0.28, pt.z],
          scale: 0.75,
          outline: false,
        });
      }
    }
  });

  scene.add(group);

  return {
    group,
    trafficLightFx: {
      greenLensMat,
      light: tlLight,
    },
    powerLinePerches,
    update() {},
  };
}
