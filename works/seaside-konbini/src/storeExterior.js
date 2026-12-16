import * as THREE from 'three';
import {
  createToonMaterial,
  addOutlinedMesh,
  createStoreGlassMaterial,
  createEmissiveMaterial,
} from './materials.js';
import {
  createFasciaTexture,
  createPoleSignTexture,
  createWelcomeMatTexture,
  createVendingFrontTexture,
  createPosterTexture,
  createTrashBinTexture,
} from './textures.js';

export function createStoreExterior(scene) {
  const group = new THREE.Group();
  group.name = 'store-exterior';

  // Store footprint: x in [-1.5, 6.1] (W=7.6), z in [-4.4, 1.6] (D=6.0), floor y = 0.20, ceiling y = 3.55
  const creamWallMat = createToonMaterial({ color: 0xf7eee0, rimStrength: 0.20, shadowTint: 0.20 });
  const trimBlueMat = createToonMaterial({ color: 0x5ea8d6, rimStrength: 0.22 });
  const mintMat = createToonMaterial({ color: 0x7cd3b5, rimStrength: 0.22 });
  const peachMat = createToonMaterial({ color: 0xff9d76, rimStrength: 0.25, glossy: 0.45 });
  const metalMat = createToonMaterial({ color: 0x8d99ae, rimStrength: 0.22, glossy: 0.35 });
  const darkMetalMat = createToonMaterial({ color: 0x3b445e, rimStrength: 0.16 });
  const roofDeckMat = createToonMaterial({ color: 0x8c93a3, rimStrength: 0.14 });
  const woodMat = createToonMaterial({ color: 0xb9895e, rimStrength: 0.18 });
  const glassMat = createStoreGlassMaterial({ opacity: 0.13 });

  // 1. Store Floor Slab & Solid Back/Alley Walls
  // Floor at y = 0.20 (top face at y = 0.20)
  addOutlinedMesh(group, new THREE.BoxGeometry(7.6, 0.08, 6.0), creamWallMat, {
    position: [2.3, 0.18, -1.4],
    outline: false,
    crease: true,
  });

  // North back wall (z = -4.34, x in [-1.5, 6.1])
  addOutlinedMesh(group, new THREE.BoxGeometry(7.6, 3.35, 0.14), creamWallMat, {
    position: [2.3, 1.875, -4.33],
    crease: true,
    outlineThickness: 0.014,
  });

  // West alley wall (x = -1.43, z in [-4.4, 1.6])
  addOutlinedMesh(group, new THREE.BoxGeometry(0.14, 3.35, 6.0), creamWallMat, {
    position: [-1.43, 1.875, -1.4],
    crease: true,
    outlineThickness: 0.014,
  });

  // East back-half solid wall (x = 6.03, z in [-4.4, -2.55]) leaving z in [-2.55, 1.6] open glass!
  addOutlinedMesh(group, new THREE.BoxGeometry(0.14, 3.35, 1.85), creamWallMat, {
    position: [6.03, 1.875, -3.475],
    crease: true,
    outlineThickness: 0.014,
  });

  // Low knee-walls below glass windows (y = 0.20..0.66)
  // South-left knee wall (x in [-1.5, 1.5], z = 1.54)
  addOutlinedMesh(group, new THREE.BoxGeometry(3.0, 0.46, 0.12), creamWallMat, {
    position: [0.0, 0.43, 1.54],
    crease: true,
  });
  // South-right knee wall (x in [3.3, 6.1], z = 1.54)
  addOutlinedMesh(group, new THREE.BoxGeometry(2.8, 0.46, 0.12), creamWallMat, {
    position: [4.7, 0.43, 1.54],
    crease: true,
  });
  // East window knee wall (x = 6.04, z in [-2.55, 1.6])
  addOutlinedMesh(group, new THREE.BoxGeometry(0.12, 0.46, 4.15), creamWallMat, {
    position: [6.04, 0.43, -0.475],
    crease: true,
  });

  // Structural corner columns & slim mullions
  const colPositions = [
    [-1.44, 1.54],
    [1.46, 1.54],
    [3.34, 1.54],
    [6.04, 1.54],
    [6.04, -0.50],
    [6.04, -2.55],
  ];
  for (const [cx, cz] of colPositions) {
    addOutlinedMesh(group, new THREE.BoxGeometry(0.16, 3.35, 0.16), creamWallMat, {
      position: [cx, 1.875, cz],
      outlineThickness: 0.010,
      crease: true,
    });
  }
  // Upper transom bar above doors & windows (y = 3.25..3.55)
  addOutlinedMesh(group, new THREE.BoxGeometry(7.6, 0.30, 0.16), creamWallMat, {
    position: [2.3, 3.40, 1.54],
    outline: false,
    crease: true,
  });
  addOutlinedMesh(group, new THREE.BoxGeometry(0.16, 0.30, 4.15), creamWallMat, {
    position: [6.04, 3.40, -0.475],
    outline: false,
    crease: true,
  });

  // Thin vertical window mullions
  for (const mx of [-0.05, 4.7]) {
    addOutlinedMesh(group, new THREE.BoxGeometry(0.05, 2.60, 0.06), metalMat, {
      position: [mx, 1.96, 1.55],
      outline: false,
    });
  }

  // 2. Large Clear Storefront Windows (no outlines on glass)
  const southLeftGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.85, 2.58), glassMat);
  southLeftGlass.position.set(0.0, 1.95, 1.55);
  southLeftGlass.renderOrder = 3;
  group.add(southLeftGlass);

  const southRightGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 2.58), glassMat);
  southRightGlass.position.set(4.68, 1.95, 1.55);
  southRightGlass.renderOrder = 3;
  group.add(southRightGlass);

  const eastGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.02, 2.58), glassMat);
  eastGlass.rotation.y = Math.PI / 2;
  eastGlass.position.set(6.04, 1.95, -0.50);
  eastGlass.renderOrder = 3;
  group.add(eastGlass);

  // 3. Animated Automatic Sliding Glass Doors (x in [1.54, 3.26], z = 1.55)
  function buildDoorLeaf(w) {
    const leaf = new THREE.Group();
    const frameH = 2.58;
    const frameT = 0.055;
    // Top, bottom, left, right aluminum bars
    addOutlinedMesh(leaf, new THREE.BoxGeometry(w, frameT, 0.05), metalMat, {
      position: [0, frameH - frameT / 2, 0],
      outline: false,
    });
    addOutlinedMesh(leaf, new THREE.BoxGeometry(w, frameT * 1.4, 0.05), metalMat, {
      position: [0, frameT * 0.7, 0],
      outline: false,
    });
    addOutlinedMesh(leaf, new THREE.BoxGeometry(frameT, frameH, 0.05), metalMat, {
      position: [-w / 2 + frameT / 2, frameH / 2, 0],
      outline: false,
    });
    addOutlinedMesh(leaf, new THREE.BoxGeometry(frameT, frameH, 0.05), metalMat, {
      position: [w / 2 - frameT / 2, frameH / 2, 0],
      outline: false,
    });
    // Safety decal stripe across center of sliding glass
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(w - 0.08, 0.06, 0.015),
      trimBlueMat
    );
    stripe.position.set(0, 1.15, 0.02);
    leaf.add(stripe);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, frameH - 0.12), glassMat);
    pane.position.set(0, frameH / 2, 0);
    pane.renderOrder = 3;
    leaf.add(pane);
    return leaf;
  }

  const leftDoorLeaf = buildDoorLeaf(0.88);
  leftDoorLeaf.position.set(1.96, 0.20, 1.56);
  group.add(leftDoorLeaf);

  const rightDoorLeaf = buildDoorLeaf(0.88);
  rightDoorLeaf.position.set(2.84, 0.20, 1.56);
  group.add(rightDoorLeaf);

  // Door motion sensor bar above opening
  addOutlinedMesh(group, new THREE.BoxGeometry(0.45, 0.08, 0.12), darkMetalMat, {
    position: [2.4, 2.92, 1.65],
    outline: false,
  });

  // Synchronized warm interior light spill onto welcome mat when doors slide open
  const doorSpillMat = new THREE.MeshBasicMaterial({
    color: 0xffdf9e,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const doorSpillMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.9), doorSpillMat);
  doorSpillMesh.rotation.x = -Math.PI / 2;
  doorSpillMesh.position.set(2.4, 0.167, 2.55);
  doorSpillMesh.renderOrder = 2;
  group.add(doorSpillMesh);

  const doorSpillLight = new THREE.PointLight(0xffd794, 0.45, 4.8, 1.6);
  doorSpillLight.position.set(2.4, 1.45, 2.05);
  group.add(doorSpillLight);

  // 4. Roof Deck, Parapet & Glowing Fascia Signboard ("しおかぜマート")
  // Ceiling / roof base slab
  addOutlinedMesh(group, new THREE.BoxGeometry(7.76, 0.22, 6.16), creamWallMat, {
    position: [2.3, 3.60, -1.4],
    outlineThickness: 0.012,
    crease: true,
  });

  // Illuminated Fascia Box (y = 3.70..4.42)
  const fasciaTex = createFasciaTexture(1024, 192);
  const fasciaSideTex = createFasciaTexture(768, 192);
  const fasciaEmissiveMat = createEmissiveMaterial(0xffffff, 1.06, fasciaTex);
  const fasciaSideEmissiveMat = createEmissiveMaterial(0xffffff, 1.06, fasciaSideTex);
  const fasciaBackMat = createToonMaterial({ color: 0xfff5e6, rimStrength: 0.18 });

  const fasciaMaterials = [
    fasciaSideEmissiveMat, // +X (East)
    fasciaSideEmissiveMat, // -X (West alley)
    roofDeckMat,           // +Y (top)
    creamWallMat,          // -Y
    fasciaEmissiveMat,     // +Z (South main)
    fasciaBackMat,         // -Z (North rear)
  ];

  const fasciaBox = new THREE.Mesh(new THREE.BoxGeometry(7.84, 0.76, 6.24), fasciaMaterials);
  fasciaBox.position.set(2.3, 4.08, -1.4);
  fasciaBox.castShadow = true;
  fasciaBox.receiveShadow = true;
  group.add(fasciaBox);

  // Roof parapet trim & miniature rooftop HVAC / vent details
  addOutlinedMesh(group, new THREE.BoxGeometry(7.92, 0.12, 6.32), roofDeckMat, {
    position: [2.3, 4.50, -1.4],
    outlineThickness: 0.011,
    crease: true,
  });
  addOutlinedMesh(group, new THREE.BoxGeometry(7.44, 0.08, 5.84), roofDeckMat, {
    position: [2.3, 4.58, -1.4],
    outline: false,
  });

  // Rooftop condenser box & vent pipes
  addOutlinedMesh(group, new THREE.BoxGeometry(1.35, 0.65, 0.95), metalMat, {
    position: [0.6, 4.92, -2.8],
    crease: true,
  });
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.14, 0.14, 0.52, 12), metalMat, {
    position: [2.2, 4.86, -3.1],
  });
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.10, 0.10, 0.42, 12), metalMat, {
    position: [2.65, 4.81, -3.1],
  });

  // 5. Overhang Storefront Awning Canopy (屋檐雨棚) with subtle breeze sway
  const awningPivot = new THREE.Group();
  awningPivot.position.set(2.3, 3.45, 1.62);
  const awningCanvasMat = createToonMaterial({ color: 0x62add9, rimStrength: 0.22 });
  const awningStripeMat = createToonMaterial({ color: 0xfff5e6, rimStrength: 0.22 });

  addOutlinedMesh(awningPivot, new THREE.BoxGeometry(7.52, 0.09, 0.88), awningCanvasMat, {
    position: [0, 0, 0.42],
    rotation: [0.22, 0, 0],
    outlineThickness: 0.011,
    crease: true,
  });
  // Striped scalloped valance along front edge
  for (let i = 0; i < 12; i++) {
    const sx = -3.4 + i * 0.62;
    addOutlinedMesh(
      awningPivot,
      new THREE.BoxGeometry(0.58, 0.18, 0.04),
      i % 2 === 0 ? awningStripeMat : awningCanvasMat,
      {
        position: [sx, -0.16, 0.86],
        outline: false,
      }
    );
  }
  group.add(awningPivot);

  // Back Service Door on North rear wall
  addOutlinedMesh(group, new THREE.BoxGeometry(0.95, 2.15, 0.10), metalMat, {
    position: [4.6, 1.28, -4.40],
    crease: true,
    outlineThickness: 0.009,
  });
  const backLampMat = createEmissiveMaterial(0xffe19e, 1.25);
  addOutlinedMesh(group, new THREE.BoxGeometry(0.32, 0.12, 0.18), backLampMat, {
    position: [4.6, 2.52, -4.46],
    outline: false,
  });

  // 6. Freestanding Illuminated Pole Sign at Corner Parking Edge (x = 6.65, z = 4.65)
  const poleGroup = new THREE.Group();
  poleGroup.position.set(6.65, 0.16, 4.65);
  addOutlinedMesh(poleGroup, new THREE.CylinderGeometry(0.11, 0.14, 4.95, 12), creamWallMat, {
    position: [0, 2.48, 0],
    outlineThickness: 0.011,
  });
  addOutlinedMesh(poleGroup, new THREE.CylinderGeometry(0.28, 0.32, 0.22, 12), metalMat, {
    position: [0, 0.11, 0],
    outlineThickness: 0.010,
  });
  const poleSignTex = createPoleSignTexture();
  const poleSignMat = createEmissiveMaterial(0xffffff, 1.02, poleSignTex);
  const poleSignBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.90, 1.95, 0.24),
    [metalMat, metalMat, metalMat, metalMat, poleSignMat, poleSignMat]
  );
  poleSignBox.position.set(0, 4.35, 0);
  poleSignBox.castShadow = true;
  poleGroup.add(poleSignBox);
  group.add(poleGroup);

  // 7. Storefront Lived-In Props (No People — Freshly Left Traces!)
  // Welcome Mat ("いらっしゃいませ")
  const matTex = createWelcomeMatTexture();
  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.025, 0.82),
    createToonMaterial({ map: matTex, rimStrength: 0.10 })
  );
  welcomeMat.position.set(2.4, 0.172, 2.08);
  welcomeMat.receiveShadow = true;
  group.add(welcomeMat);

  // Pair of Beach Flip-Flops beside the welcome mat (casually kicked slightly askew)
  function buildFlipFlop(strapMat, x, z, rotY) {
    const ff = new THREE.Group();
    ff.position.set(x, 0.17, z);
    ff.rotation.y = rotY;
    addOutlinedMesh(ff, new THREE.BoxGeometry(0.13, 0.03, 0.29), creamWallMat, {
      position: [0, 0.015, 0],
      outlineThickness: 0.005,
    });
    addOutlinedMesh(ff, new THREE.TorusGeometry(0.055, 0.013, 6, 12, Math.PI), strapMat, {
      position: [0, 0.03, -0.02],
      rotation: [0.35, 0, 0],
      outline: false,
    });
    group.add(ff);
  }
  buildFlipFlop(peachMat, 1.38, 2.18, 0.22);
  buildFlipFlop(mintMat, 1.56, 2.26, -0.14);

  // Wet Glossy Surfboard leaning near entrance column (x = 1.15, z = 1.82)
  const surfGroup = new THREE.Group();
  surfGroup.position.set(1.12, 0.16, 1.82);
  surfGroup.rotation.set(-0.20, 0.26, 0.10);
  const surfGeo = new THREE.BoxGeometry(0.46, 1.72, 0.065);
  // Taper surfboard tips slightly via scale on a capsule-like hull
  const boardBody = addOutlinedMesh(
    surfGroup,
    new THREE.CylinderGeometry(0.21, 0.17, 1.74, 14),
    peachMat,
    {
      position: [0, 0.88, 0],
      scale: [1.0, 1.0, 0.18],
      outlineThickness: 0.009,
    }
  );
  // Cream center racing stripe on surfboard
  const stripeGeo = new THREE.BoxGeometry(0.11, 1.62, 0.08);
  addOutlinedMesh(surfGroup, stripeGeo, creamWallMat, {
    position: [0, 0.88, 0],
    outline: false,
  });
  group.add(surfGroup);

  // 2 Pastel Glowing Drink Vending Machines (left front apron, x = -1.15 and -0.30, z = 2.02)
  for (let v = 0; v < 2; v++) {
    const vmGroup = new THREE.Group();
    vmGroup.position.set(-1.12 + v * 0.88, 0.16, 2.02);
    const vmBodyMat = createToonMaterial({
      color: v === 0 ? 0xd8effa : 0xe0f5ea,
      rimStrength: 0.22,
      glossy: 0.35,
    });
    const vmFrontTex = createVendingFrontTexture(v);
    const vmFrontMat = createEmissiveMaterial(0xffffff, 1.08, vmFrontTex);
    const vmMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.78, 0.62),
      [vmBodyMat, vmBodyMat, vmBodyMat, vmBodyMat, vmFrontMat, vmBodyMat]
    );
    vmMesh.position.set(0, 0.89, 0);
    vmMesh.castShadow = true;
    vmMesh.receiveShadow = true;
    vmGroup.add(vmMesh);
    group.add(vmGroup);
  }
  const vmGlow = new THREE.PointLight(0xbbeeff, 0.65, 4.5, 1.6);
  vmGlow.position.set(-0.68, 1.35, 2.65);
  group.add(vmGlow);

  // 3 Classification Trash Bins (x = 0.45..0.95, z = 1.98)
  const binSpecs = [
    { label: 'もえるゴミ', color: '#ff9d76', x: 0.44 },
    { label: 'ペット', color: '#5ea8d6', x: 0.72 },
    { label: 'かん・びん', color: '#7cd3b5', x: 1.00 },
  ];
  for (const bs of binSpecs) {
    const bTex = createTrashBinTexture(bs.label, bs.color);
    const bMat = createToonMaterial({ map: bTex, rimStrength: 0.16 });
    const lidMat = createToonMaterial({ color: bs.color, rimStrength: 0.2 });
    addOutlinedMesh(group, new THREE.BoxGeometry(0.24, 0.68, 0.34), bMat, {
      position: [bs.x, 0.50, 1.98],
      outlineThickness: 0.008,
      crease: true,
    });
    addOutlinedMesh(group, new THREE.BoxGeometry(0.26, 0.07, 0.36), lidMat, {
      position: [bs.x, 0.86, 1.98],
      outlineThickness: 0.007,
    });
  }

  // Surfboard Rack & Closed Patio Beach Umbrella on right apron (x = 5.35, z = 2.15)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(5.35, 0.16, 2.22);
  addOutlinedMesh(rackGroup, new THREE.BoxGeometry(0.08, 1.15, 0.08), woodMat, {
    position: [-0.34, 0.57, 0],
    outlineThickness: 0.007,
  });
  addOutlinedMesh(rackGroup, new THREE.BoxGeometry(0.08, 1.15, 0.08), woodMat, {
    position: [0.34, 0.57, 0],
    outlineThickness: 0.007,
  });
  addOutlinedMesh(rackGroup, new THREE.BoxGeometry(0.84, 0.07, 0.52), woodMat, {
    position: [0, 0.10, 0],
    outlineThickness: 0.007,
  });
  addOutlinedMesh(rackGroup, new THREE.BoxGeometry(0.84, 0.06, 0.07), woodMat, {
    position: [0, 0.82, 0.14],
    outlineThickness: 0.006,
  });
  // Two stored surfboards in rack
  addOutlinedMesh(rackGroup, new THREE.CylinderGeometry(0.17, 0.15, 1.48, 12), trimBlueMat, {
    position: [-0.14, 0.78, 0],
    rotation: [-0.16, 0, 0.04],
    scale: [1, 1, 0.18],
    outlineThickness: 0.008,
  });
  addOutlinedMesh(rackGroup, new THREE.CylinderGeometry(0.17, 0.15, 1.54, 12), mintMat, {
    position: [0.16, 0.81, -0.02],
    rotation: [-0.14, 0, -0.05],
    scale: [1, 1, 0.18],
    outlineThickness: 0.008,
  });
  group.add(rackGroup);

  // Folded patio beach umbrella beside rack (x = 6.28, z = 2.25)
  const patioUmbrella = new THREE.Group();
  patioUmbrella.position.set(6.28, 0.16, 2.25);
  addOutlinedMesh(patioUmbrella, new THREE.CylinderGeometry(0.24, 0.24, 0.10, 12), darkMetalMat, {
    position: [0, 0.05, 0],
    outlineThickness: 0.008,
  });
  addOutlinedMesh(patioUmbrella, new THREE.CylinderGeometry(0.035, 0.035, 2.05, 8), woodMat, {
    position: [0, 1.05, 0],
    outlineThickness: 0.006,
  });
  addOutlinedMesh(patioUmbrella, new THREE.ConeGeometry(0.24, 1.05, 10), mintMat, {
    position: [0, 1.56, 0],
    rotation: [Math.PI, 0, 0],
    outlineThickness: 0.009,
  });
  group.add(patioUmbrella);

  // 8. Bicycle with Rattan Basket (parked left-front of storefront, x = -1.30, z = 3.25)
  const bike = new THREE.Group();
  bike.position.set(-1.32, 0.16, 3.25);
  bike.rotation.y = 0.52;
  const bikeMat = createToonMaterial({ color: 0x76cbb0, rimStrength: 0.24, glossy: 0.45 });
  const tireMat = createToonMaterial({ color: 0x2b3248, rimStrength: 0.12 });
  const rattanMat = createToonMaterial({ color: 0xd6ad79, rimStrength: 0.18 });

  // Wheels
  for (const wx of [-0.46, 0.46]) {
    addOutlinedMesh(bike, new THREE.TorusGeometry(0.28, 0.035, 8, 20), tireMat, {
      position: [wx, 0.30, 0],
      outlineThickness: 0.006,
    });
    // Spokes cross
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.52, 6), metalMat);
      sp.position.set(wx, 0.30, 0);
      sp.rotation.z = (s * Math.PI) / 4;
      bike.add(sp);
    }
  }
  // Frame tubes
  addOutlinedMesh(bike, new THREE.CylinderGeometry(0.025, 0.025, 0.62, 8), bikeMat, {
    position: [-0.05, 0.50, 0],
    rotation: [0, 0, 1.25],
    outline: false,
  });
  addOutlinedMesh(bike, new THREE.CylinderGeometry(0.025, 0.025, 0.60, 8), bikeMat, {
    position: [-0.14, 0.54, 0],
    rotation: [0, 0, -0.3],
    outline: false,
  });
  addOutlinedMesh(bike, new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), bikeMat, {
    position: [0.34, 0.62, 0],
    rotation: [0, 0, 0.28],
    outline: false,
  });
  // Handlebar
  addOutlinedMesh(bike, new THREE.CylinderGeometry(0.018, 0.018, 0.44, 8), metalMat, {
    position: [0.24, 0.94, 0],
    rotation: [Math.PI / 2, 0, 0],
    outline: false,
  });
  // Cream saddle
  addOutlinedMesh(bike, new THREE.BoxGeometry(0.22, 0.06, 0.15), creamWallMat, {
    position: [-0.22, 0.84, 0],
    outlineThickness: 0.006,
  });
  // Front rattan basket
  addOutlinedMesh(bike, new THREE.BoxGeometry(0.24, 0.22, 0.30), rattanMat, {
    position: [0.46, 0.75, 0],
    outlineThickness: 0.007,
    crease: true,
  });
  group.add(bike);

  // 9. Alley-Side Exterior Props (West wall, x = -1.5)
  // 2 Stacked AC Outdoor Units with spinning fans & falling condensate droplet
  const acFans = [];
  for (let a = 0; a < 2; a++) {
    const ay = 0.66 + a * 0.85;
    const acUnit = new THREE.Group();
    acUnit.position.set(-1.74, ay, 0.2);

    // Wall bracket
    addOutlinedMesh(acUnit, new THREE.BoxGeometry(0.46, 0.05, 0.86), metalMat, {
      position: [0.02, -0.32, 0],
      outline: false,
    });
    // Casing
    addOutlinedMesh(acUnit, new THREE.BoxGeometry(0.36, 0.56, 0.82), creamWallMat, {
      position: [0, 0, 0],
      outlineThickness: 0.009,
      crease: true,
    });
    // Dark fan recess & spinning blades
    const grill = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.04, 16), darkMetalMat);
    grill.rotation.z = Math.PI / 2;
    grill.position.set(-0.18, 0, -0.14);
    acUnit.add(grill);

    const fanHub = new THREE.Group();
    fanHub.position.set(-0.20, 0, -0.14);
    for (let b = 0; b < 3; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.16, 0.05), metalMat);
      blade.rotation.x = (b * Math.PI * 2) / 3;
      fanHub.add(blade);
    }
    acUnit.add(fanHub);
    acFans.push(fanHub);

    group.add(acUnit);
  }
  // Insulated pipe conduit + drain hose
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.035, 0.035, 1.85, 8), creamWallMat, {
    position: [-1.56, 1.15, 0.68],
    outline: false,
  });
  const drainHose = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 6), metalMat);
  drainHose.position.set(-1.92, 0.58, 0.52);
  drainHose.rotation.z = 0.18;
  group.add(drainHose);

  // Falling glossy condensate droplet (drops from y = 0.34 down to puddle y = 0.15)
  const dropletMat = new THREE.MeshBasicMaterial({ color: 0xbef2ff, transparent: true, opacity: 0.9 });
  const droplet = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), dropletMat);
  droplet.position.set(-1.97, 0.34, 0.52);
  group.add(droplet);

  // Alley Bulletin Board covered with crisp Summer Festival & Fireworks posters (x = -1.53, z = -2.2)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(-1.53, 1.52, -2.2);
  addOutlinedMesh(boardGroup, new THREE.BoxGeometry(0.08, 1.18, 2.25), woodMat, {
    position: [0, 0, 0],
    outlineThickness: 0.008,
    crease: true,
  });
  // Mini pitched rain roof over bulletin board
  addOutlinedMesh(boardGroup, new THREE.BoxGeometry(0.24, 0.06, 2.38), trimBlueMat, {
    position: [-0.08, 0.63, 0],
    rotation: [0, 0, 0.25],
    outlineThickness: 0.007,
  });
  // Cork background
  const corkMat = createToonMaterial({ color: 0xd4b287, rimStrength: 0.08 });
  boardGroup.add(
    addOutlinedMesh(null, new THREE.BoxGeometry(0.03, 1.00, 2.08), corkMat, {
      position: [-0.04, 0, 0],
      outline: false,
    })
  );

  // 4 Distinct Posters + 2 fluttering corner flaps
  const posterFlaps = [];
  const posterOffsets = [-0.74, -0.25, 0.25, 0.74];
  for (let p = 0; p < 4; p++) {
    const pTex = createPosterTexture(p);
    const pMat = createToonMaterial({ map: pTex, rimStrength: 0.10, side: THREE.DoubleSide });
    const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.62), pMat);
    poster.rotation.y = -Math.PI / 2;
    poster.position.set(-0.06, (p % 2 === 0 ? 0.08 : -0.06), posterOffsets[p]);
    boardGroup.add(poster);

    if (p === 0 || p === 2) {
      const flap = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), pMat);
      flap.rotation.y = -Math.PI / 2;
      flap.position.set(-0.066, (p === 0 ? 0.08 : -0.06) - 0.24, posterOffsets[p] + 0.13);
      boardGroup.add(flap);
      posterFlaps.push(flap);
    }
  }
  group.add(boardGroup);

  scene.add(group);

  let dripPulse = 0;

  return {
    group,
    update(time, dt) {
      // 1. Awning gentle sea-breeze sway
      awningPivot.rotation.x = Math.sin(time * 1.6) * 0.014;

      // 2. AC fans spin continuously
      for (let i = 0; i < acFans.length; i++) {
        acFans[i].rotation.x += dt * (11.0 + i * 1.5);
      }

      // 3. AC condensate droplet fall cycle (~2.8s period)
      const cycle = (time * 0.36) % 1.0;
      if (cycle < 0.72) {
        // Slowly swelling on hose tip
        const swell = 0.55 + (cycle / 0.72) * 0.45;
        droplet.visible = true;
        droplet.position.y = 0.34;
        droplet.scale.setScalar(swell);
      } else if (cycle < 0.88) {
        // Falling into puddle
        const fallT = (cycle - 0.72) / 0.16;
        droplet.visible = true;
        droplet.position.y = 0.34 - fallT * fallT * 0.19;
        droplet.scale.set(0.85, 1.25, 0.85);
        if (fallT > 0.92) dripPulse = 1.0;
      } else {
        droplet.visible = false;
      }
      dripPulse = Math.max(0, dripPulse - dt * 1.1);

      // 4. Bulletin board poster corners flutter gently
      for (let i = 0; i < posterFlaps.length; i++) {
        posterFlaps[i].rotation.z = 0.12 + Math.sin(time * 3.1 + i * 1.7) * 0.09;
      }

      // 5. Automatic sliding doors occasional smooth open/close cycle (15s loop)
      const doorCycle = time % 15.0;
      let openAmt = 0;
      if (doorCycle > 4.0 && doorCycle < 5.3) {
        openAmt = (doorCycle - 4.0) / 1.3;
      } else if (doorCycle >= 5.3 && doorCycle < 8.6) {
        openAmt = 1.0;
      } else if (doorCycle >= 8.6 && doorCycle < 9.9) {
        openAmt = 1.0 - (doorCycle - 8.6) / 1.3;
      }
      // Ease in/out
      openAmt = openAmt * openAmt * (3 - 2 * openAmt);
      leftDoorLeaf.position.x = 1.96 - openAmt * 0.74;
      rightDoorLeaf.position.x = 2.84 + openAmt * 0.74;
      doorSpillMat.opacity = 0.10 + openAmt * 0.24;
      doorSpillLight.intensity = 0.32 + openAmt * 0.95;

      // 6. Subtle warm sign luminance micro-hum (restrained, never harsh)
      const hum = 1.04 + 0.03 * Math.sin(time * 2.3) + (Math.sin(time * 19.0) > 0.985 ? -0.05 : 0);
      fasciaEmissiveMat.color.setRGB(hum, hum, hum);
      fasciaSideEmissiveMat.color.setRGB(hum, hum, hum);

      return { dripPulse };
    },
  };
}
