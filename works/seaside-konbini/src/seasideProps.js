import * as THREE from 'three';
import {
  createToonMaterial,
  addOutlinedMesh,
  createEmissiveMaterial,
} from './materials.js';
import { getTerrainInfo } from './terrainAndSea.js';

/**
 * Build a true 4-legged concrete coastal tetrapod (消波块).
 */
function buildTetrapod(mat, scale = 1.0) {
  const pod = new THREE.Group();
  const dirs = [
    new THREE.Vector3(0, 1, 0),
    new THREE.Vector3(0.9428, -0.3333, 0),
    new THREE.Vector3(-0.4714, -0.3333, 0.8165),
    new THREE.Vector3(-0.4714, -0.3333, -0.8165),
  ];
  const legGeo = new THREE.CylinderGeometry(0.16 * scale, 0.27 * scale, 0.72 * scale, 10);
  const capGeo = new THREE.SphereGeometry(0.16 * scale, 8, 8);
  const up = new THREE.Vector3(0, 1, 0);

  for (const d of dirs) {
    const leg = addOutlinedMesh(null, legGeo, mat, {
      outlineThickness: 0.011,
      castShadow: true,
    });
    const q = new THREE.Quaternion().setFromUnitVectors(up, d);
    leg.quaternion.copy(q);
    leg.position.copy(d).multiplyScalar(0.32 * scale);
    pod.add(leg);

    const cap = addOutlinedMesh(null, capGeo, mat, {
      outlineThickness: 0.010,
      castShadow: false,
    });
    cap.position.copy(d).multiplyScalar(0.68 * scale);
    pod.add(cap);
  }
  return pod;
}

export function createSeasideProps(scene) {
  const group = new THREE.Group();
  group.name = 'seaside-props';

  const seawallMat = createToonMaterial({ color: 0xc2c6ce, rimStrength: 0.16, shadowTint: 0.24 });
  const tetrapodMat = createToonMaterial({ color: 0xb1b8c4, rimStrength: 0.18, shadowTint: 0.25 });
  const woodMat = createToonMaterial({ color: 0xb8865b, rimStrength: 0.18 });
  const creamMat = createToonMaterial({ color: 0xf7efe0, rimStrength: 0.22 });
  const coralMat = createToonMaterial({ color: 0xf27d6b, rimStrength: 0.24, glossy: 0.4 });
  const peachMat = createToonMaterial({ color: 0xff9d76, rimStrength: 0.22 });
  const whiteMat = createToonMaterial({ color: 0xf5f5f2, rimStrength: 0.20 });
  const darkMetalMat = createToonMaterial({ color: 0x353f59, rimStrength: 0.18 });

  // 1. Low Coastal Seawall along North Edge (x in [0.15, 12.85], z = -5.78)
  addOutlinedMesh(group, new THREE.BoxGeometry(12.7, 2.05, 0.56), seawallMat, {
    position: [6.5, -0.46, -5.78],
    outlineThickness: 0.012,
    crease: true,
  });
  // Top coping ledge on seawall
  addOutlinedMesh(group, new THREE.BoxGeometry(12.8, 0.14, 0.68), creamMat, {
    position: [6.5, 0.60, -5.78],
    outlineThickness: 0.010,
    crease: true,
  });
  // Small mooring bollards along seawall
  for (const bx of [2.2, 6.8, 10.8]) {
    addOutlinedMesh(group, new THREE.CylinderGeometry(0.11, 0.13, 0.28, 10), darkMetalMat, {
      position: [bx, 0.80, -5.78],
      outlineThickness: 0.007,
    });
  }

  // 2. NW Breakwater Jetty Platform (strictly inside [-11.8, -7.8])
  addOutlinedMesh(group, new THREE.CylinderGeometry(2.15, 2.55, 2.35, 10), seawallMat, {
    position: [-9.7, -0.72, -9.7],
    outlineThickness: 0.013,
    crease: true,
  });
  addOutlinedMesh(group, new THREE.CylinderGeometry(2.25, 2.25, 0.14, 10), creamMat, {
    position: [-9.7, 0.48, -9.7],
    outlineThickness: 0.010,
    crease: true,
  });
  // Breakwater stone arm connecting toward NW corner
  addOutlinedMesh(group, new THREE.BoxGeometry(3.2, 2.1, 1.35), seawallMat, {
    position: [-11.0, -0.78, -11.0],
    rotation: [0, Math.PI / 4, 0],
    outlineThickness: 0.012,
    crease: true,
  });

  // 3. Sculpted 4-Legged Concrete Tetrapods (消波块) along seawall & jetty
  const tetrapodSpots = [
    [1.1, -6.45, 0.72, 0.2],
    [2.3, -6.55, 0.78, 1.4],
    [3.5, -6.42, 0.70, 2.5],
    [4.7, -6.60, 0.82, 0.8],
    [6.0, -6.45, 0.74, 2.1],
    [7.4, -6.52, 0.80, 0.4],
    [8.8, -6.48, 0.72, 1.9],
    [10.2, -6.58, 0.80, 2.8],
    [11.6, -6.45, 0.74, 1.1],
    [-7.3, -8.7, 0.78, 0.6],
    [-8.0, -7.7, 0.74, 2.2],
    [-11.3, -8.3, 0.78, 1.5],
  ];
  for (const [tx, tz, sc, rot] of tetrapodSpots) {
    const info = getTerrainInfo(tx, tz);
    const pod = buildTetrapod(tetrapodMat, sc);
    pod.position.set(tx, Math.max(info.seabedY + 0.34 * sc, -1.05), tz);
    pod.rotation.set((rot % 0.6) - 0.3, rot, ((rot * 1.7) % 0.5) - 0.25);
    group.add(pod);
  }

  // 4. Wooden Beach Stairs (通往沙滩的小木阶梯) leading down from West alley opening
  // Gap in alley wall at x = -4.38, z in [-2.6, -0.7]
  const stairs = new THREE.Group();
  stairs.position.set(-4.42, 0.14, -1.65);
  const stepCount = 5;
  for (let s = 0; s < stepCount; s++) {
    const sx = -0.22 - s * 0.28;
    const sy = -0.04 - s * 0.085;
    addOutlinedMesh(stairs, new THREE.BoxGeometry(0.28, 0.06, 1.52), woodMat, {
      position: [sx, sy, 0],
      outlineThickness: 0.008,
      crease: true,
    });
  }
  // Timber side handrail posts & rope rails
  for (const sz of [-0.72, 0.72]) {
    addOutlinedMesh(stairs, new THREE.BoxGeometry(0.08, 0.72, 0.08), woodMat, {
      position: [-0.15, 0.28, sz],
      outlineThickness: 0.006,
    });
    addOutlinedMesh(stairs, new THREE.BoxGeometry(0.08, 0.72, 0.08), woodMat, {
      position: [-1.42, -0.06, sz],
      outlineThickness: 0.006,
    });
    addOutlinedMesh(stairs, new THREE.BoxGeometry(1.42, 0.06, 0.06), woodMat, {
      position: [-0.78, 0.44, sz],
      rotation: [0, 0, 0.26],
      outlineThickness: 0.006,
    });
  }
  group.add(stairs);

  // 5. Beach Props seated precisely on sand via getTerrainInfo
  // Red-and-white Lifebuoy leaning against stair post (-4.78, z = -0.45)
  const buoyInfo = getTerrainInfo(-4.78, -0.45);
  const buoy = new THREE.Group();
  buoy.position.set(-4.78, buoyInfo.seabedY + 0.30, -0.45);
  buoy.rotation.set(0.25, 0.65, 0.15);
  addOutlinedMesh(buoy, new THREE.TorusGeometry(0.28, 0.085, 10, 20), whiteMat, {
    outlineThickness: 0.008,
  });
  for (let b = 0; b < 4; b++) {
    const ang = (b * Math.PI) / 2;
    const stripe = new THREE.Mesh(
      new THREE.TorusGeometry(0.282, 0.088, 8, 8, 0.42),
      coralMat
    );
    stripe.rotation.z = ang - 0.21;
    buoy.add(stripe);
  }
  group.add(buoy);

  // Folded Striped Beach Umbrella resting beside a rolled beach mat on dry sand (-6.15, z = 1.65)
  const umbInfo = getTerrainInfo(-6.15, 1.65);
  const foldedUmb = new THREE.Group();
  foldedUmb.position.set(-6.15, umbInfo.seabedY + 0.14, 1.65);
  foldedUmb.rotation.set(0.20, 0.55, 1.24);
  addOutlinedMesh(foldedUmb, new THREE.CylinderGeometry(0.032, 0.032, 2.05, 8), woodMat, {
    position: [0, 0.88, 0],
    outlineThickness: 0.006,
  });
  // Striped closed canopy petals (peach + cream alternating)
  for (let seg = 0; seg < 6; seg++) {
    const a = (seg / 6) * Math.PI * 2;
    const petal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.18, 1.12, 5, 1, false, a, Math.PI / 3),
      seg % 2 === 0 ? peachMat : creamMat
    );
    petal.position.set(0, 1.22, 0);
    foldedUmb.add(petal);
  }
  // Tie strap around middle
  addOutlinedMesh(foldedUmb, new THREE.CylinderGeometry(0.145, 0.145, 0.06, 12), coralMat, {
    position: [0, 1.05, 0],
    outline: false,
  });
  group.add(foldedUmb);

  // Small rolled mint beach mat beside the folded umbrella
  const matInfo = getTerrainInfo(-5.85, 2.35);
  addOutlinedMesh(
    group,
    new THREE.CylinderGeometry(0.11, 0.11, 0.72, 12),
    createToonMaterial({ color: 0x7cd3b5, rimStrength: 0.2 }),
    {
      position: [-5.85, matInfo.seabedY + 0.10, 2.35],
      rotation: [Math.PI / 2, 0.3, 0],
      outlineThickness: 0.007,
    }
  );

  // Shells & Translucent Sea Glass nestled along damp shoreline
  const shellGeo = new THREE.ConeGeometry(0.075, 0.04, 6);
  const seaGlassMats = [
    new THREE.MeshBasicMaterial({ color: 0x8be6d5, transparent: true, opacity: 0.82 }),
    new THREE.MeshBasicMaterial({ color: 0x9ad4f5, transparent: true, opacity: 0.82 }),
    new THREE.MeshBasicMaterial({ color: 0xffcda3, transparent: true, opacity: 0.82 }),
  ];

  for (let i = 0; i < 28; i++) {
    const sz = -4.2 + (i * 0.56) % 14.5;
    const sx = -6.7 + Math.sin(i * 2.3) * 0.65;
    const info = getTerrainInfo(sx, sz);
    if (info.isUrban || info.seabedY < -0.58) continue;

    if (i % 2 === 0) {
      const sh = new THREE.Mesh(shellGeo, creamMat);
      sh.position.set(sx, info.seabedY + 0.02, sz);
      sh.rotation.set(0.2, i * 1.1, 0.1);
      group.add(sh);
    } else {
      const sg = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.045, 0),
        seaGlassMats[i % seaGlassMats.length]
      );
      sg.position.set(sx, info.seabedY + 0.025, sz);
      sg.scale.set(1.2, 0.55, 0.9);
      sg.rotation.y = i * 0.8;
      group.add(sg);
    }
  }

  // 6. Mini Lighthouse on NW Breakwater Platform (x = -9.7, z = -9.7, top of jetty y = 0.55)
  const lhGroup = new THREE.Group();
  lhGroup.position.set(-9.7, 0.55, -9.7);

  // Octagonal plinth
  addOutlinedMesh(lhGroup, new THREE.CylinderGeometry(0.86, 0.95, 0.34, 8), creamMat, {
    position: [0, 0.17, 0],
    outlineThickness: 0.011,
    crease: true,
  });
  // Tapered cream tower body
  addOutlinedMesh(lhGroup, new THREE.CylinderGeometry(0.50, 0.76, 2.55, 16), whiteMat, {
    position: [0, 1.60, 0],
    outlineThickness: 0.013,
  });
  // Coral-peach signature horizontal stripe
  addOutlinedMesh(lhGroup, new THREE.CylinderGeometry(0.58, 0.63, 0.42, 16), coralMat, {
    position: [0, 2.05, 0],
    outline: false,
  });
  // Tiny door & porthole window
  addOutlinedMesh(lhGroup, new THREE.BoxGeometry(0.28, 0.48, 0.10), darkMetalMat, {
    position: [0, 0.58, 0.72],
    outlineThickness: 0.006,
  });
  // Gallery deck + railing
  addOutlinedMesh(lhGroup, new THREE.CylinderGeometry(0.68, 0.56, 0.12, 16), creamMat, {
    position: [0, 2.92, 0],
    outlineThickness: 0.010,
  });
  addOutlinedMesh(lhGroup, new THREE.TorusGeometry(0.64, 0.025, 6, 18), darkMetalMat, {
    position: [0, 3.16, 0],
    rotation: [Math.PI / 2, 0, 0],
    outline: false,
  });
  // Lantern room & glowing Fresnel core
  const lanternGlowMat = createEmissiveMaterial(0xffe9a6, 1.38);
  const lanternCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 0.48, 12),
    lanternGlowMat
  );
  lanternCore.position.set(0, 3.22, 0);
  lhGroup.add(lanternCore);

  // Red cupola dome + spire
  addOutlinedMesh(lhGroup, new THREE.SphereGeometry(0.42, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), coralMat, {
    position: [0, 3.45, 0],
    outlineThickness: 0.010,
  });
  addOutlinedMesh(lhGroup, new THREE.CylinderGeometry(0.02, 0.04, 0.42, 8), darkMetalMat, {
    position: [0, 3.98, 0],
    outline: false,
  });

  // Sweeping Twin Volumetric Light Beams
  const beamPivot = new THREE.Group();
  beamPivot.position.set(0, 3.22, 0);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 N = normalize(vNormalV);
        vec3 V = normalize(vViewPos);
        float edgeFade = pow(abs(dot(N, V)), 1.6);
        float lenFade = smoothstep(0.0, 0.92, vUv.y);
        float alpha = edgeFade * lenFade * 0.24;
        gl_FragColor = vec4(1.0, 0.91, 0.66, alpha);
      }
    `,
  });

  const coneGeo = new THREE.ConeGeometry(1.15, 7.2, 20, 1, true);
  // Point cone horizontally (+X and -X)
  const beamA = new THREE.Mesh(coneGeo, beamMat);
  beamA.rotation.z = Math.PI / 2;
  beamA.position.set(3.8, -0.18, 0);
  beamPivot.add(beamA);

  const beamB = new THREE.Mesh(coneGeo, beamMat);
  beamB.rotation.z = -Math.PI / 2;
  beamB.position.set(-3.8, -0.18, 0);
  beamPivot.add(beamB);

  lhGroup.add(beamPivot);
  group.add(lhGroup);

  scene.add(group);

  return {
    group,
    update(time) {
      const angle = time * 0.36;
      beamPivot.rotation.y = angle;
      return { lighthouseAngle: -angle };
    },
  };
}
