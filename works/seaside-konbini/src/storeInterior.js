import * as THREE from 'three';
import {
  createToonMaterial,
  addOutlinedMesh,
  createStoreGlassMaterial,
  createEmissiveMaterial,
} from './materials.js';
import {
  createInteriorSignTexture,
  createFloorDecalTexture,
  createMagazineRackTexture,
  createProductShelfTexture,
  createPosterTexture,
} from './textures.js';

export function createStoreInterior(scene) {
  const group = new THREE.Group();
  group.name = 'store-interior';

  const floorY = 0.22;

  // Materials
  const floorMat = createToonMaterial({ color: 0xf7efe3, rimStrength: 0.06, shadowTint: 0.12 });
  const tileAccentMat = createToonMaterial({ color: 0xebe0cf, rimStrength: 0.06, shadowTint: 0.12 });
  const woodMat = createToonMaterial({ color: 0xd09e6e, rimStrength: 0.18 });
  const whiteMetalMat = createToonMaterial({ color: 0xf3f5f8, rimStrength: 0.16 });
  const mintMat = createToonMaterial({ color: 0x7cd3b5, rimStrength: 0.20 });
  const peachMat = createToonMaterial({ color: 0xff9d76, rimStrength: 0.20 });
  const seaBlueMat = createToonMaterial({ color: 0x5ea8d6, rimStrength: 0.20 });
  const darkMat = createToonMaterial({ color: 0x2f3854, rimStrength: 0.15 });
  const glassMat = createStoreGlassMaterial({ opacity: 0.16 });

  // 1. Warm Checkered Interior Floor & Guidance Decals
  for (let ix = 0; ix < 7; ix++) {
    for (let iz = 0; iz < 5; iz++) {
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(1.04, 0.02, 1.12),
        (ix + iz) % 2 === 0 ? floorMat : tileAccentMat
      );
      tile.position.set(-0.92 + ix * 1.06, floorY, -3.72 + iz * 1.14);
      tile.receiveShadow = true;
      group.add(tile);
    }
  }

  // Floor guidance decals
  const decal1 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.95, 0.36),
    createToonMaterial({ map: createFloorDecalTexture('← レジ', '#53a2d4'), rimStrength: 0.05 })
  );
  decal1.rotation.x = -Math.PI / 2;
  decal1.position.set(1.25, floorY + 0.015, 0.78);
  group.add(decal1);

  const decal2 = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 0.36),
    createToonMaterial({ map: createFloorDecalTexture('ドリンク →', '#73cca8'), rimStrength: 0.05 })
  );
  decal2.rotation.x = -Math.PI / 2;
  decal2.position.set(2.9, floorY + 0.015, -2.05);
  group.add(decal2);

  // 2. Warm Interior Lighting (3 warm PointLights + accent lights + glowing ceiling LED strips)
  const warmPositions = [
    [0.1, 3.18, -0.4, 3.1],
    [2.6, 3.18, -2.6, 3.2],
    [4.6, 3.05, 0.2, 2.9],
  ];
  for (const [lx, ly, lz, intensity] of warmPositions) {
    const pt = new THREE.PointLight(0xffd68a, intensity, 12.0, 1.35);
    pt.position.set(lx, ly, lz);
    group.add(pt);
  }

  const ledMat = createEmissiveMaterial(0xfff4d6, 1.32);
  for (const lz of [-3.1, -1.2, 0.5]) {
    for (const lx of [0.5, 4.1]) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.07, 0.16), ledMat);
      tube.position.set(lx, 3.42, lz);
      group.add(tube);
    }
  }

  // Hanging Interior Department Lightboxes
  function addHangingSign(x, z, title, sub, bgHex, rotY = 0) {
    const tex = createInteriorSignTexture(title, sub, bgHex);
    const mat = createEmissiveMaterial(0xffffff, 1.12, tex);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.34, 0.06),
      [whiteMetalMat, whiteMetalMat, whiteMetalMat, whiteMetalMat, mat, mat]
    );
    sign.position.set(x, 2.92, z);
    sign.rotation.y = rotY;
    group.add(sign);
  }
  addHangingSign(1.85, -3.55, 'BENTO・おにぎり', 'できたてお弁当', '#ff9468');
  addHangingSign(4.55, -3.55, 'DRINKS・お飲み物', 'つめた〜いドリンク', '#4ea0d4');
  addHangingSign(4.55, 0.55, 'なつ限定・SUMMER', '花火・ビーチグッズ', '#66c4a4');

  // 3. Staff Lockers & Back-Room Door (NW interior corner, x in [-1.25, 0.45], z = -4.18)
  addOutlinedMesh(group, new THREE.BoxGeometry(0.95, 2.15, 0.10), whiteMetalMat, {
    position: [-0.72, floorY + 1.075, -4.20],
    outlineThickness: 0.008,
    crease: true,
  });
  addOutlinedMesh(group, new THREE.BoxGeometry(0.16, 0.08, 0.10), peachMat, {
    position: [-0.72, floorY + 1.92, -4.14],
    outline: false,
  });
  // Twin staff lockers
  for (let l = 0; l < 2; l++) {
    addOutlinedMesh(group, new THREE.BoxGeometry(0.42, 1.85, 0.44), seaBlueMat, {
      position: [0.02 + l * 0.44, floorY + 0.925, -4.02],
      outlineThickness: 0.008,
      crease: true,
    });
  }

  // 4. L-Shaped Checkout Counter, POS, Hot Snacks, Iced Coffee & Spinning Desk Fan
  // Positioned along West interior side (x in [-1.18, 0.28], z in [-1.65, 0.65])
  const counterGroup = new THREE.Group();
  counterGroup.position.set(-0.55, floorY, -0.55);
  // Main counter body
  addOutlinedMesh(counterGroup, new THREE.BoxGeometry(0.68, 0.92, 2.35), creamCounterMat(), {
    position: [0.35, 0.46, 0],
    outlineThickness: 0.009,
    crease: true,
  });
  // Warm wood counter top
  addOutlinedMesh(counterGroup, new THREE.BoxGeometry(0.76, 0.06, 2.42), woodMat, {
    position: [0.35, 0.94, 0],
    outlineThickness: 0.008,
  });

  function creamCounterMat() {
    return createToonMaterial({ color: 0xf7efe0, rimStrength: 0.16 });
  }

  // POS Cash Register & glowing screen
  addOutlinedMesh(counterGroup, new THREE.BoxGeometry(0.32, 0.14, 0.36), darkMat, {
    position: [0.35, 1.04, 0.42],
    outlineThickness: 0.006,
  });
  const posScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.24, 0.28),
    createEmissiveMaterial(0x9ee8ff, 1.18)
  );
  posScreen.position.set(0.35, 1.24, 0.42);
  counterGroup.add(posScreen);

  // Hot-Snack Illuminated Glass Warmer Case
  addOutlinedMesh(counterGroup, new THREE.BoxGeometry(0.42, 0.44, 0.48), peachMat, {
    position: [0.36, 1.19, -0.15],
    outlineThickness: 0.007,
  });
  const warmerCore = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.34, 0.42),
    createEmissiveMaterial(0xffd280, 1.22)
  );
  warmerCore.position.set(0.36, 1.19, -0.15);
  counterGroup.add(warmerCore);

  // Self-Serve Iced Coffee Machine
  addOutlinedMesh(counterGroup, new THREE.BoxGeometry(0.38, 0.58, 0.36), darkMat, {
    position: [0.34, 1.26, -0.78],
    outlineThickness: 0.007,
    crease: true,
  });
  addOutlinedMesh(counterGroup, new THREE.CylinderGeometry(0.11, 0.09, 0.18, 10), glassMat, {
    position: [0.34, 1.62, -0.78],
    outline: false,
  });
  // Cup stacks beside machine
  addOutlinedMesh(counterGroup, new THREE.CylinderGeometry(0.06, 0.05, 0.26, 10), whiteMetalMat, {
    position: [0.36, 1.10, -1.04],
    outlineThickness: 0.005,
  });

  // Mini Desk Fan beside checkout register (rotates + oscillates!)
  const fanGroup = new THREE.Group();
  fanGroup.position.set(0.28, 0.97, 0.92);
  addOutlinedMesh(fanGroup, new THREE.CylinderGeometry(0.11, 0.13, 0.05, 12), mintMat, {
    position: [0, 0.025, 0],
    outlineThickness: 0.005,
  });
  addOutlinedMesh(fanGroup, new THREE.CylinderGeometry(0.022, 0.022, 0.18, 8), whiteMetalMat, {
    position: [0, 0.12, 0],
    outline: false,
  });
  const fanHead = new THREE.Group();
  fanHead.position.set(0, 0.24, 0);
  addOutlinedMesh(fanHead, new THREE.TorusGeometry(0.14, 0.015, 6, 16), mintMat, {
    rotation: [0, Math.PI / 2, 0],
    outline: false,
  });
  const fanBlades = new THREE.Group();
  for (let b = 0; b < 3; b++) {
    const bl = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.11, 0.045),
      createToonMaterial({ color: 0xbef2e0, transparent: true, opacity: 0.85 })
    );
    bl.rotation.x = (b * Math.PI * 2) / 3;
    fanBlades.add(bl);
  }
  fanHead.add(fanBlades);
  fanGroup.add(fanHead);
  counterGroup.add(fanGroup);

  group.add(counterGroup);

  // 5. Window-Side Summer Limited Display Zone (SE window corner: x in [3.55, 5.55], z in [0.45, 1.32])
  const summerZone = new THREE.Group();
  summerZone.position.set(4.55, floorY, 0.88);
  // Tiered natural-wood & mint display table
  addOutlinedMesh(summerZone, new THREE.BoxGeometry(1.78, 0.44, 0.72), mintMat, {
    position: [0, 0.22, 0],
    outlineThickness: 0.008,
    crease: true,
  });
  addOutlinedMesh(summerZone, new THREE.BoxGeometry(1.84, 0.05, 0.76), woodMat, {
    position: [0, 0.45, 0],
    outlineThickness: 0.007,
  });
  addOutlinedMesh(summerZone, new THREE.BoxGeometry(1.15, 0.26, 0.34), woodMat, {
    position: [0, 0.60, -0.14],
    outlineThickness: 0.007,
  });

  // Handheld Fireworks Packs (colorful vertical pouches)
  const fwColors = [0xff8266, 0x5ea8d6, 0xf7cf72, 0xe87fa0];
  for (let f = 0; f < 4; f++) {
    addOutlinedMesh(summerZone, new THREE.BoxGeometry(0.18, 0.34, 0.06), createToonMaterial({ color: fwColors[f] }), {
      position: [-0.62 + f * 0.22, 0.64, 0.15],
      rotation: [-0.15, 0, 0],
      outlineThickness: 0.005,
    });
  }
  // Mosquito Coils (green spiral rings) + Ceramic Pig Holder
  const coilMat = createToonMaterial({ color: 0x3b8f5e });
  addOutlinedMesh(summerZone, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), coilMat, {
    position: [-0.28, 0.75, -0.14],
    outlineThickness: 0.005,
  });
  addOutlinedMesh(summerZone, new THREE.SphereGeometry(0.08, 10, 10), whiteMetalMat, {
    position: [-0.02, 0.79, -0.14],
    outlineThickness: 0.005,
  });
  // Sunscreen Bottles
  const sunMat = createToonMaterial({ color: 0xffd770, glossy: 0.45 });
  for (let s = 0; s < 3; s++) {
    addOutlinedMesh(summerZone, new THREE.CylinderGeometry(0.045, 0.05, 0.19, 10), sunMat, {
      position: [0.22 + s * 0.12, 0.82, -0.14],
      outlineThickness: 0.004,
    });
  }
  // Beach Bucket & Toy Spade
  addOutlinedMesh(summerZone, new THREE.CylinderGeometry(0.12, 0.09, 0.20, 12), peachMat, {
    position: [0.62, 0.58, 0.12],
    outlineThickness: 0.006,
  });
  // Colorful Swim Rings (うきわ) standing & hung on side rack!
  addOutlinedMesh(summerZone, new THREE.CylinderGeometry(0.025, 0.025, 1.15, 8), whiteMetalMat, {
    position: [0.92, 0.58, 0],
    outline: false,
  });
  addOutlinedMesh(summerZone, new THREE.TorusGeometry(0.20, 0.065, 10, 18), peachMat, {
    position: [0.92, 0.94, 0.06],
    rotation: [0.15, -0.4, 0],
    outlineThickness: 0.006,
  });
  addOutlinedMesh(summerZone, new THREE.TorusGeometry(0.19, 0.06, 10, 18), seaBlueMat, {
    position: [0.92, 0.62, 0.12],
    rotation: [0.15, -0.3, 0],
    outlineThickness: 0.006,
  });
  group.add(summerZone);

  // 6. Window-Side Slanted Magazine Rack (South-Left window, clearly visible above knee wall)
  const magTex = createMagazineRackTexture();
  const magMat = createToonMaterial({ map: magTex, rimStrength: 0.14 });
  addOutlinedMesh(group, new THREE.BoxGeometry(1.95, 0.78, 0.36), whiteMetalMat, {
    position: [0.05, floorY + 0.39, 1.24],
    outlineThickness: 0.008,
    crease: true,
  });
  const magFace = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.72), magMat);
  magFace.position.set(0.05, floorY + 0.86, 1.20);
  magFace.rotation.x = 0.42;
  group.add(magFace);

  // 7. Eat-In Cold-Drink Bar Counter along East Window (x = 5.62, z in [-2.3, -0.1])
  addOutlinedMesh(group, new THREE.BoxGeometry(0.46, 0.88, 2.25), woodMat, {
    position: [5.68, floorY + 0.44, -1.2],
    outlineThickness: 0.008,
    crease: true,
  });
  // 3 Stools
  for (let st = 0; st < 3; st++) {
    const sz = -1.9 + st * 0.72;
    addOutlinedMesh(group, new THREE.CylinderGeometry(0.15, 0.15, 0.05, 12), woodMat, {
      position: [5.18, floorY + 0.60, sz],
      outlineThickness: 0.006,
    });
    addOutlinedMesh(group, new THREE.CylinderGeometry(0.03, 0.05, 0.58, 8), darkMat, {
      position: [5.18, floorY + 0.29, sz],
      outline: false,
    });
  }
  // Left-behind iced drink cup with straw
  addOutlinedMesh(group, new THREE.CylinderGeometry(0.05, 0.04, 0.16, 10), glassMat, {
    position: [5.62, floorY + 0.96, -1.05],
    outline: false,
  });

  // 8. Center Merchandise Gondola Shelves (moderate height 1.42 so coolers behind stay visible!)
  const shelfTexA = createProductShelfTexture(0);
  const shelfTexB = createProductShelfTexture(1);
  const prodMats = [
    createToonMaterial({ color: 0xff9d76, rimStrength: 0.12 }),
    createToonMaterial({ color: 0x7cd3b5, rimStrength: 0.12 }),
    createToonMaterial({ color: 0x5ea8d6, rimStrength: 0.12 }),
    createToonMaterial({ color: 0xf7cf72, rimStrength: 0.12 }),
    createToonMaterial({ map: shelfTexA, rimStrength: 0.10 }),
    createToonMaterial({ map: shelfTexB, rimStrength: 0.10 }),
  ];

  function buildGondola(gx, gz) {
    const g = new THREE.Group();
    g.position.set(gx, floorY, gz);
    // Center divider spine
    addOutlinedMesh(g, new THREE.BoxGeometry(2.15, 1.38, 0.08), whiteMetalMat, {
      position: [0, 0.69, 0],
      outlineThickness: 0.008,
      crease: true,
    });
    // 4 tiers of shelves + colorful packaged snacks & boxes
    for (let t = 0; t < 4; t++) {
      const sy = 0.22 + t * 0.34;
      addOutlinedMesh(g, new THREE.BoxGeometry(2.16, 0.04, 0.66), whiteMetalMat, {
        position: [0, sy, 0],
        outline: false,
      });
      for (let side of [-0.18, 0.18]) {
        for (let c = 0; c < 7; c++) {
          const px = -0.9 + c * 0.30;
          const mat = prodMats[(t * 3 + c + (side > 0 ? 1 : 0)) % prodMats.length];
          const h = 0.18 + ((c + t) % 2) * 0.05;
          const item = new THREE.Mesh(new THREE.BoxGeometry(0.22, h, 0.18), mat);
          item.position.set(px, sy + 0.02 + h / 2, side);
          g.add(item);
        }
      }
    }
    // End-cap poster
    const capPoster = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.72),
      createToonMaterial({ map: createPosterTexture(3), rimStrength: 0.08 })
    );
    capPoster.rotation.y = Math.PI / 2;
    capPoster.position.set(1.09, 0.85, 0);
    g.add(capPoster);

    group.add(g);
  }
  buildGondola(2.8, -0.45);
  buildGondola(2.8, -1.65);

  // 9. Glass-Top Summer Ice Cream Chest Freezer (x = 2.15, z = -2.75)
  const iceFreezer = new THREE.Group();
  iceFreezer.position.set(2.15, floorY, -2.72);
  addOutlinedMesh(iceFreezer, new THREE.BoxGeometry(1.55, 0.72, 0.76), whiteMetalMat, {
    position: [0, 0.36, 0],
    outlineThickness: 0.009,
    crease: true,
  });
  addOutlinedMesh(iceFreezer, new THREE.BoxGeometry(1.58, 0.12, 0.78), seaBlueMat, {
    position: [0, 0.68, 0],
    outline: false,
  });
  // Visible pastel ice cream cups/boxes inside
  for (let ix = 0; ix < 5; ix++) {
    for (let iz = 0; iz < 2; iz++) {
      const cup = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.14, 0.24),
        prodMats[(ix + iz) % 4]
      );
      cup.position.set(-0.56 + ix * 0.28, 0.60, -0.14 + iz * 0.28);
      iceFreezer.add(cup);
    }
  }
  const iceLid = new THREE.Mesh(new THREE.PlaneGeometry(1.44, 0.64), glassMat);
  iceLid.rotation.x = -Math.PI / 2;
  iceLid.position.set(0, 0.745, 0);
  iceFreezer.add(iceLid);
  group.add(iceFreezer);

  // 10. Chilled Bento & Onigiri Open Case (x in [0.75, 2.95], z = -3.86)
  const bentoCase = new THREE.Group();
  bentoCase.position.set(1.85, floorY, -3.88);
  addOutlinedMesh(bentoCase, new THREE.BoxGeometry(2.15, 2.15, 0.76), whiteMetalMat, {
    position: [0, 1.075, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  const caseGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.96, 1.48),
    createEmissiveMaterial(0xfff5dc, 1.15)
  );
  caseGlow.position.set(0, 1.24, 0.37);
  bentoCase.add(caseGlow);

  const noriMat = createToonMaterial({ color: 0x24303c });
  const riceMat = createToonMaterial({ color: 0xfdfbf6 });
  // Bento & Onigiri shelves
  for (let row = 0; row < 3; row++) {
    const ry = 0.62 + row * 0.44;
    addOutlinedMesh(bentoCase, new THREE.BoxGeometry(1.95, 0.04, 0.42), whiteMetalMat, {
      position: [0, ry, 0.18],
      outline: false,
    });
    if (row === 0 || row === 1) {
      // Neat Bento boxes
      for (let b = 0; b < 5; b++) {
        const bx = -0.78 + b * 0.39;
        const tray = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.22), darkMat);
        tray.position.set(bx, ry + 0.05, 0.24);
        bentoCase.add(tray);
        const food = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.18), prodMats[(b + row) % 4]);
        food.position.set(bx, ry + 0.085, 0.24);
        bentoCase.add(food);
      }
    } else {
      // Triangular Onigiri rows!
      for (let o = 0; o < 8; o++) {
        const ox = -0.80 + o * 0.23;
        const tri = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.15, 3), riceMat);
        tri.position.set(ox, ry + 0.095, 0.24);
        bentoCase.add(tri);
        const seaweed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.11), noriMat);
        seaweed.position.set(ox, ry + 0.065, 0.24);
        bentoCase.add(seaweed);
      }
    }
  }
  group.add(bentoCase);

  // 11. Multi-Door Refrigerated Beverage Coolers (x in [3.2, 5.75], z = -3.92)
  const coolerGroup = new THREE.Group();
  coolerGroup.position.set(4.48, floorY, -3.92);
  addOutlinedMesh(coolerGroup, new THREE.BoxGeometry(2.48, 2.25, 0.78), whiteMetalMat, {
    position: [0, 1.125, 0],
    outlineThickness: 0.010,
    crease: true,
  });
  const coolerBackGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.30, 1.75),
    createEmissiveMaterial(0xdff5ff, 1.18)
  );
  coolerBackGlow.position.set(0, 1.25, 0.30);
  coolerGroup.add(coolerBackGlow);

  // Dense color-grouped InstancedMesh drink bottles/cans inside the cooler!
  const bottleGeo = new THREE.CylinderGeometry(0.042, 0.045, 0.18, 8);
  const bottleMat = createToonMaterial({ color: 0xffffff, glossy: 0.55 });
  const totalBottles = 4 * 12;
  const bottles = new THREE.InstancedMesh(bottleGeo, bottleMat, totalBottles);
  const dummy = new THREE.Object3D();
  const drinkColors = [
    new THREE.Color(0x5ea8d6),
    new THREE.Color(0x7cd3b5),
    new THREE.Color(0xff9d76),
    new THREE.Color(0xf7cf72),
    new THREE.Color(0xe67f98),
  ];
  let idx = 0;
  for (let shelf = 0; shelf < 4; shelf++) {
    const sy = 0.56 + shelf * 0.42;
    addOutlinedMesh(coolerGroup, new THREE.BoxGeometry(2.30, 0.03, 0.34), whiteMetalMat, {
      position: [0, sy - 0.10, 0.22],
      outline: false,
    });
    for (let col = 0; col < 12; col++) {
      dummy.position.set(-1.02 + col * 0.185, sy, 0.24);
      dummy.updateMatrix();
      bottles.setMatrixAt(idx, dummy.matrix);
      bottles.setColorAt(idx, drinkColors[(shelf + Math.floor(col / 2)) % drinkColors.length]);
      idx++;
    }
  }
  bottles.instanceMatrix.needsUpdate = true;
  if (bottles.instanceColor) bottles.instanceColor.needsUpdate = true;
  coolerGroup.add(bottles);

  // 4 Glass Cooler Doors with subtle frost tint frames
  for (let d = 0; d < 4; d++) {
    const dx = -0.87 + d * 0.58;
    const doorPane = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 1.72), glassMat);
    doorPane.position.set(dx, 1.24, 0.40);
    doorPane.renderOrder = 3;
    coolerGroup.add(doorPane);
    // Vertical door handle bar
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.55, 0.03), whiteMetalMat);
    handle.position.set(dx + 0.21, 1.15, 0.42);
    coolerGroup.add(handle);
  }
  group.add(coolerGroup);

  // 12. Slowly Sinking Cooler Cold Mist Particles (冷柜白色冷雾缓缓下沉)
  const mistParticles = [];
  const mistMatBase = new THREE.MeshBasicMaterial({
    color: 0xeef9ff,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  for (let m = 0; m < 16; m++) {
    const mMat = mistMatBase.clone();
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.18 + (m % 3) * 0.06, 8, 8), mMat);
    const startX = 1.0 + (m / 15) * 4.5;
    const phase = (m * 0.37) % 1.0;
    puff.position.set(startX, floorY + 0.9, -3.42);
    puff.userData = { startX, phase, mat: mMat };
    group.add(puff);
    mistParticles.push(puff);
  }

  scene.add(group);

  return {
    group,
    update(time, dt) {
      // 1. Checkout mini desk fan rotation + slow head oscillation
      fanBlades.rotation.x += dt * 13.5;
      fanHead.rotation.y = Math.sin(time * 0.75) * 0.52;

      // 2. Cold mist drifting gently downward along chilled cases
      for (const puff of mistParticles) {
        puff.userData.phase = (puff.userData.phase + dt * 0.22) % 1.0;
        const p = puff.userData.phase;
        puff.position.y = floorY + 1.15 - p * 0.98;
        puff.position.x = puff.userData.startX + Math.sin(time * 1.1 + p * 6.0) * 0.08;
        puff.position.z = -3.44 + p * 0.22;
        const s = 0.65 + p * 0.75;
        puff.scale.set(s * 1.25, s * 0.65, s);
        puff.userData.mat.opacity = Math.sin(p * Math.PI) * 0.24;
      }
    },
  };
}
