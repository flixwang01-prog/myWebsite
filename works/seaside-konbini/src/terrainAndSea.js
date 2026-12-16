import * as THREE from 'three';
import { createToonMaterial, addOutlinedMesh, addCreaseLines } from './materials.js';

export const BASE_HALF = 13.0;
export const PLINTH_TOP_Y = -2.12;
export const WATER_BASE_Y = -0.58;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

/**
 * Shared terrain & elevation oracle so all props, stairs, sea, and cutaway walls align.
 * Square footprint strictly inside x in [-13, 13], z in [-13, 13].
 */
export function getTerrainInfo(x, z) {
  const isUrban = x >= -4.5 && z >= -5.6;

  // Seabed / sand height computation for beach & sea area
  let seabedY = -0.58;

  if (isUrban) {
    seabedY = -0.58;
  } else {
    const dx = Math.max(0, -4.5 - x);
    const dz = Math.max(0, -5.6 - z);
    const radial = Math.hypot(dx, dz);

    // West beach shoreline curve
    const westShoreWave = 0.65 * Math.sin(z * 0.28 + 0.5) + 0.25 * Math.cos(z * 0.52);
    const westWaterDist = 3.2 + westShoreWave; // around x = -7.7
    const westSlopeT = smoothstep(0.0, 8.5, dx - westShoreWave * 0.45);
    const westY = -0.18 - westSlopeT * 1.48;

    // North cove & seawall seabed
    const coveOpen = 1.0 - smoothstep(-0.2, 2.0, x); // cove beach for x < 0.2, seawall drop for x > 0.2
    const northSlopeBeach = -0.22 - smoothstep(0.0, 7.4, dz) * 1.42;
    const northSeawallDrop = -0.96 - smoothstep(0.2, 7.4, dz) * 0.68;
    const northY = northSeawallDrop * (1.0 - coveOpen) + northSlopeBeach * coveOpen;

    // Blend smoothly into NW cove
    if (dx > 0 && dz > 0) {
      const radialT = smoothstep(0.0, 8.8, radial - westShoreWave * 0.35);
      const nwY = -0.20 - radialT * 1.48;
      const wWeight = dx / (dx + dz + 1e-5);
      const cornerBlend = smoothstep(0.0, 2.5, Math.min(dx, dz));
      const edgeMix = westY * wWeight + northY * (1.0 - wWeight);
      seabedY = edgeMix * (1.0 - cornerBlend) + nwY * cornerBlend;
    } else if (dx > 0) {
      seabedY = westY;
    } else {
      seabedY = northY;
    }

    // Keep right against urban alley openings smooth
    if (x < -4.4 && x > -5.1 && z > -5.2 && z < 7.6) {
      const t = smoothstep(-4.4, -5.2, x);
      seabedY = -0.04 * (1.0 - t) + seabedY * t;
    }
    if (z < -5.5 && z > -6.3 && x > -4.6 && x < 0.2) {
      const t = smoothstep(-5.5, -6.3, z);
      seabedY = -0.04 * (1.0 - t) + seabedY * t;
    }
  }

  // Urban surface elevation
  let surfaceY = seabedY;
  let zone = 'beach';

  if (isUrban) {
    if (z >= 7.6 || x >= 7.8) {
      surfaceY = 0.0;
      zone = 'road';
    } else if (x >= -1.6 && x <= 6.75 && z >= 3.9 && z < 7.6) {
      surfaceY = 0.12;
      zone = 'parking';
    } else if (x >= -4.5 && x < -1.6) {
      surfaceY = 0.14;
      zone = 'alley';
    } else {
      surfaceY = 0.16;
      zone = 'sidewalk';
    }
  } else if (seabedY < WATER_BASE_Y - 0.02) {
    zone = 'sea';
  }

  return {
    isUrban,
    zone,
    surfaceY,
    seabedY,
    waterDepth: WATER_BASE_Y - seabedY,
  };
}

/**
 * Shared wave equation matching both ocean top mesh and resin side walls.
 */
const WAVE_GLSL = `
  float getWaveY(vec2 xz, float t) {
    float swell1 = sin(xz.x * 0.72 + xz.y * 0.68 + t * 1.45) * 0.028;
    float swell2 = cos(xz.x * 1.25 - xz.y * 0.92 + t * 1.05) * 0.015;
    return swell1 + swell2;
  }
`;

export function createTerrainAndSea(scene) {
  const group = new THREE.Group();
  group.name = 'terrain-and-sea';

  // 1. Showcase Collector Plinth (dark slate pedestal)
  const plinthMat = createToonMaterial({ color: 0x20273b, rimStrength: 0.14, shadowTint: 0.15 });
  const plinthTrimMat = createToonMaterial({ color: 0x36415e, rimStrength: 0.18, shadowTint: 0.15 });

  const plinthGeo = new THREE.BoxGeometry(26.28, 0.56, 26.28);
  addOutlinedMesh(group, plinthGeo, plinthMat, {
    position: [0, PLINTH_TOP_Y - 0.28, 0],
    outline: true,
    outlineThickness: 0.012,
    crease: true,
    creaseOpacity: 0.5,
  });

  const plinthLipGeo = new THREE.BoxGeometry(26.12, 0.10, 26.12);
  addOutlinedMesh(group, plinthLipGeo, plinthTrimMat, {
    position: [0, PLINTH_TOP_Y + 0.02, 0],
    outline: false,
    crease: true,
    creaseOpacity: 0.45,
  });

  // 2. Urban Base Platform (L-shaped land strata from PLINTH_TOP_Y up to road level 0.0)
  // Built cleanly from 2 overlapping slabs covering x in [-4.5, 13], z in [-5.6, 13]
  const soilMat = createToonMaterial({ color: 0x9b8266, rimStrength: 0.08, shadowTint: 0.22 });
  const subRockMat = createToonMaterial({ color: 0x4b5670, rimStrength: 0.08, shadowTint: 0.20 });
  const asphaltMat = createToonMaterial({ color: 0x464f68, rimStrength: 0.10, shadowTint: 0.24 });

  // Lower slate bedrock slice under urban platform
  const urbanBaseGeo = new THREE.BoxGeometry(17.5, 1.32, 18.6);
  addOutlinedMesh(group, urbanBaseGeo, subRockMat, {
    position: [4.25, PLINTH_TOP_Y + 0.66, 3.7],
    outline: false,
    crease: true,
    creaseOpacity: 0.3,
  });

  // Earth / sand-loam middle strata under urban platform
  const urbanEarthGeo = new THREE.BoxGeometry(17.5, 0.72, 18.6);
  addOutlinedMesh(group, urbanEarthGeo, soilMat, {
    position: [4.25, -0.44, 3.7],
    outline: false,
    crease: true,
    creaseOpacity: 0.25,
  });

  // Top Asphalt Road Crust (z in [-5.6, 13], x in [-4.5, 13], top exactly at y = 0.0)
  const roadTopGeo = new THREE.BoxGeometry(17.5, 0.08, 18.6);
  addOutlinedMesh(group, roadTopGeo, asphaltMat, {
    position: [4.25, -0.04, 3.7],
    outline: false,
    crease: true,
    creaseOpacity: 0.35,
  });

  // 3. Elevated Sidewalk, Store Apron, Alley & Parking Lot
  const sidewalkMat = createToonMaterial({ color: 0xcbd2dc, rimStrength: 0.15, shadowTint: 0.22 });
  const parkingMat = createToonMaterial({ color: 0x5c6680, rimStrength: 0.12, shadowTint: 0.22 });
  const alleyMat = createToonMaterial({ color: 0xbcb7ae, rimStrength: 0.14, shadowTint: 0.22 });
  const curbMat = createToonMaterial({ color: 0xe3e7ee, rimStrength: 0.16, shadowTint: 0.2 });

  // Main store sidewalk & building slab: x in [-1.6, 7.8], z in [-5.6, 3.9] -> top at y = 0.16
  addOutlinedMesh(group, new THREE.BoxGeometry(9.4, 0.16, 9.5), sidewalkMat, {
    position: [3.1, 0.08, -0.85],
    outline: false,
    crease: true,
    creaseOpacity: 0.32,
  });

  // Corner sidewalk island: x in [6.75, 7.8], z in [3.9, 7.6] -> top at y = 0.16
  addOutlinedMesh(group, new THREE.BoxGeometry(1.05, 0.16, 3.7), sidewalkMat, {
    position: [7.275, 0.08, 5.75],
    outline: false,
    crease: true,
    creaseOpacity: 0.32,
  });

  // Parking lot slab: x in [-1.6, 6.75], z in [3.9, 7.55] -> top at y = 0.12
  addOutlinedMesh(group, new THREE.BoxGeometry(8.35, 0.12, 3.65), parkingMat, {
    position: [2.575, 0.06, 5.725],
    outline: false,
    crease: true,
    creaseOpacity: 0.28,
  });

  // Sloped driveway apron connecting South road (y=0) to parking (y=0.12)
  const apronGeo = new THREE.BoxGeometry(6.8, 0.08, 0.36);
  const apron = addOutlinedMesh(group, apronGeo, curbMat, {
    position: [2.5, 0.04, 7.62],
    rotation: [0.22, 0, 0],
    outline: false,
  });
  apron.receiveShadow = true;

  // Alley stone pavement: x in [-4.5, -1.6], z in [-5.6, 7.6] -> top at y = 0.14
  addOutlinedMesh(group, new THREE.BoxGeometry(2.9, 0.14, 13.2), alleyMat, {
    position: [-3.05, 0.07, 1.0],
    outline: false,
    crease: true,
    creaseOpacity: 0.32,
  });

  // Subtle tile grid lines on sidewalk & alley
  const tileLineMat = new THREE.MeshBasicMaterial({ color: 0x9aa3b4 });
  for (let gx = -1.6; gx <= 7.8; gx += 1.2) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.005, 9.48), tileLineMat);
    line.position.set(gx, 0.163, -0.85);
    group.add(line);
  }
  for (let gz = -5.4; gz <= 3.8; gz += 1.2) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(9.38, 0.005, 0.02), tileLineMat);
    line.position.set(3.1, 0.163, gz);
    group.add(line);
  }
  // Alley paving seams
  for (let az = -5.2; az <= 7.4; az += 0.9) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.005, 0.025), tileLineMat);
    seam.position.set(-3.05, 0.143, az);
    group.add(seam);
  }

  // White Road Markings (parking stalls, center dashes, stop bars)
  const paintMat = createToonMaterial({ color: 0xf4efe6, rimStrength: 0.08, shadowTint: 0.12 });

  // Parking bay lines (3 spaces)
  const stallXs = [-1.25, 1.35, 3.95, 6.55];
  for (const sx of stallXs) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.008, 3.0), paintMat);
    stripe.position.set(sx, 0.125, 5.7);
    stripe.receiveShadow = true;
    group.add(stripe);
  }
  // Wheel stopper blocks in parking stalls
  const stopperMat = createToonMaterial({ color: 0xd9dde5, rimStrength: 0.14 });
  for (const cx of [0.05, 2.65, 5.25]) {
    addOutlinedMesh(group, new THREE.BoxGeometry(1.4, 0.09, 0.14), stopperMat, {
      position: [cx, 0.165, 4.35],
      outline: true,
      outlineThickness: 0.008,
    });
  }

  // Road Center Dashed Lines
  // South road center at z = 10.3
  for (let rx = -3.8; rx <= 6.2; rx += 2.1) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.008, 0.12), paintMat);
    dash.position.set(rx, 0.005, 10.3);
    dash.receiveShadow = true;
    group.add(dash);
  }
  // East road center at x = 10.4
  for (let rz = -4.8; rz <= 6.2; rz += 2.1) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.008, 1.15), paintMat);
    dash.position.set(10.4, 0.005, rz);
    dash.receiveShadow = true;
    group.add(dash);
  }
  // Stop lines
  const stopS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.008, 2.4), paintMat);
  stopS.position.set(4.8, 0.005, 11.65);
  group.add(stopS);
  const stopE = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.008, 0.18), paintMat);
  stopE.position.set(11.7, 0.005, 4.8);
  group.add(stopE);

  // 4. Reflective Wet Zebra Crosswalks (custom animated dusk-reflection shader)
  const crosswalkUniforms = {
    uTime: { value: 0 },
  };
  const crosswalkMat = new THREE.ShaderMaterial({
    uniforms: crosswalkUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      void main() {
        float shimmer = sin(vWorldPos.x * 2.8 + vWorldPos.z * 3.1 + uTime * 1.4) * 0.5 + 0.5;
        vec3 basePaint = vec3(0.92, 0.90, 0.87);
        vec3 duskReflect = mix(vec3(0.98, 0.67, 0.52), vec3(0.55, 0.76, 0.96), shimmer);
        vec3 col = mix(basePaint, duskReflect, 0.22 + 0.10 * shimmer);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  // South crosswalk (x in [5.4, 7.4], z in [8.0, 12.6])
  for (let cz = 8.15; cz <= 12.45; cz += 0.72) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.01, 0.36), crosswalkMat);
    bar.position.set(6.4, 0.006, cz);
    bar.receiveShadow = true;
    group.add(bar);
  }
  // East crosswalk (z in [5.4, 7.4], x in [8.2, 12.6])
  for (let cx = 8.35; cx <= 12.45; cx += 0.72) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.01, 1.9), crosswalkMat);
    bar.position.set(cx, 0.006, 6.4);
    bar.receiveShadow = true;
    group.add(bar);
  }

  // 5. Shallow Reflective Puddles (animated wind shimmer + AC drip ripple!)
  const puddleUniforms = {
    uTime: { value: 0 },
    uDripPulse: { value: 0 },
  };

  function createPuddleMat(isAcPuddle = false) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTime: puddleUniforms.uTime,
        uDripPulse: puddleUniforms.uDripPulse,
        uHasDrip: { value: isAcPuddle ? 1.0 : 0.0 },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uDripPulse;
        uniform float uHasDrip;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float wobble = sin(p.x * 5.0 + 0.5) * 0.08 + cos(p.y * 4.0) * 0.08;
          float r = length(p) + wobble;
          if (r > 0.96) discard;

          float edge = 1.0 - smoothstep(0.72, 0.95, r);
          float wave = sin(vWorldPos.x * 5.2 + uTime * 1.7) * cos(vWorldPos.z * 4.8 - uTime * 1.3);

          vec3 skyIndigo = vec3(0.08, 0.12, 0.22);
          vec3 skyPeach = vec3(0.68, 0.42, 0.36);
          vec3 warmStore = vec3(0.72, 0.54, 0.34);

          float skyGrad = smoothstep(-0.35, 0.75, p.y + wave * 0.22);
          vec3 refl = mix(skyIndigo, skyPeach, skyGrad * 0.58);
          refl = mix(refl, warmStore, 0.22 * (0.5 + 0.5 * sin(uTime * 0.8 + p.x * 3.0)) * skyGrad);
          // Thin glossy water meniscus edge highlight
          float rim = smoothstep(0.78, 0.90, r) * (1.0 - smoothstep(0.91, 0.95, r));
          refl += vec3(0.42, 0.62, 0.86) * rim * 0.45;

          // Expanding concentric ripple ring when AC condensate droplet hits
          if (uHasDrip > 0.5 && uDripPulse > 0.001) {
            float ringR = (1.0 - uDripPulse) * 0.85;
            float ring = exp(-pow((length(p) - ringR) * 18.0, 2.0)) * uDripPulse;
            refl += vec3(0.75, 0.90, 1.0) * ring * 0.65;
          }

          float alpha = edge * (0.62 + 0.12 * abs(wave));
          gl_FragColor = vec4(refl, alpha);
        }
      `,
    });
  }

  const puddleSpecs = [
    { x: -1.98, y: 0.148, z: 0.2, sx: 0.72, sz: 0.95, ac: true },   // Below AC unit
    { x: 6.85, y: 0.010, z: 8.15, sx: 1.15, sz: 0.85, ac: false }, // Crosswalk gutter
    { x: 3.1, y: 0.128, z: 7.05, sx: 1.25, sz: 0.75, ac: false },  // Parking entrance
    { x: 8.35, y: 0.010, z: 1.9, sx: 0.85, sz: 1.35, ac: false },  // East road gutter
  ];

  for (const ps of puddleSpecs) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(ps.sx, ps.sz),
      createPuddleMat(ps.ac)
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(ps.x, ps.y, ps.z);
    mesh.renderOrder = 4;
    group.add(mesh);
  }

  // 6. Sculpted Beach Sand & Seabed Mesh + Animated Wet Sand Gloss
  const segs = 112;
  const sandGeo = new THREE.PlaneGeometry(26, 26, segs, segs);
  sandGeo.rotateX(-Math.PI / 2);

  const pos = sandGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const info = getTerrainInfo(x, z);
    // Tuck below urban slab so sand never peeks through road/sidewalk
    const y = info.isUrban ? -0.58 : info.seabedY;
    pos.setY(i, y);
  }
  sandGeo.computeVertexNormals();

  const sandUniforms = {
    uTime: { value: 0 },
    uWaterY: { value: WATER_BASE_Y },
    uSunDir: { value: new THREE.Vector3(-0.74, 0.22, -0.64).normalize() },
  };

  const sandMat = new THREE.ShaderMaterial({
    uniforms: sandUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec3 vNormalW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uWaterY;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying vec3 vNormalW;

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 L = normalize(uSunDir);
        float ndotl = dot(N, L) * 0.5 + 0.5;
        float cel = ndotl > 0.62 ? 1.0 : (ndotl > 0.34 ? 0.78 : 0.56);

        // Warm dry twilight sand vs cool damp wet sand
        vec3 drySand = vec3(0.86, 0.77, 0.63);
        vec3 wetSand = vec3(0.56, 0.45, 0.36);

        // Dynamic wet-sand swash zone following receding waves
        float swashMax = uWaterY + 0.08 + 0.025 * sin(uTime * 1.15 - vWorldPos.z * 0.45);
        float wetMask = 1.0 - smoothstep(uWaterY - 0.04, swashMax + 0.08, vWorldPos.y);

        vec3 baseCol = mix(drySand, wetSand, wetMask * 0.88);
        vec3 litCol = baseCol * mix(vec3(0.66, 0.72, 0.94), vec3(1.03, 0.95, 0.88), cel);

        // Wet sand dusk specular sheen
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 28.0);
        float waveShimmer = 0.7 + 0.3 * sin(vWorldPos.x * 3.0 + vWorldPos.z * 2.5 + uTime * 1.6);
        litCol += vec3(1.0, 0.68, 0.52) * wetMask * spec * 0.52 * waveShimmer;

        gl_FragColor = vec4(litCol, 1.0);
      }
    `,
  });

  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.name = 'beach-sand';
  sandMesh.receiveShadow = true;
  group.add(sandMesh);

  // 7. Outer Seabed Cross-Section Cutaway Walls (strictly along x = -13, z = -13, and coastal edges of x=13 / z=13)
  function buildSandCutawayWall(pointsXZ) {
    const n = pointsXZ.length;
    const positions = new Float32Array(n * 2 * 3);
    const indices = [];

    for (let i = 0; i < n; i++) {
      const [px, pz] = pointsXZ[i];
      const topY = getTerrainInfo(px, pz).seabedY;
      const botY = PLINTH_TOP_Y;

      positions[i * 6 + 0] = px;
      positions[i * 6 + 1] = topY;
      positions[i * 6 + 2] = pz;

      positions[i * 6 + 3] = px;
      positions[i * 6 + 4] = botY;
      positions[i * 6 + 5] = pz;

      if (i < n - 1) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, c, b, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, soilMat);
    m.receiveShadow = true;
    return m;
  }

  // West border (x = -13, z from -13 to +13)
  const westPts = [];
  for (let i = 0; i <= 80; i++) {
    const z = -13 + (26 * i) / 80;
    westPts.push([-13.0, z]);
  }
  group.add(buildSandCutawayWall(westPts));

  // North border (z = -13, x from +13 to -13)
  const northPts = [];
  for (let i = 0; i <= 80; i++) {
    const x = 13 - (26 * i) / 80;
    northPts.push([x, -13.0]);
  }
  group.add(buildSandCutawayWall(northPts));

  // South-West beach edge (z = +13, x from -4.5 to -13)
  const swPts = [];
  for (let i = 0; i <= 32; i++) {
    const x = -4.5 - (8.5 * i) / 32;
    swPts.push([x, 13.0]);
  }
  group.add(buildSandCutawayWall(swPts));

  // North-East sea edge (x = +13, z from -13 to -5.6)
  const nePts = [];
  for (let i = 0; i <= 32; i++) {
    const z = -13 + (7.4 * i) / 32;
    nePts.push([13.0, z]);
  }
  group.add(buildSandCutawayWall(nePts));

  // 8. Translucent Resin Sea Surface & Animated Swash Foam
  const seaUniforms = {
    uTime: { value: 0 },
    uWaterY: { value: WATER_BASE_Y },
    uSunDir: { value: new THREE.Vector3(-0.74, 0.14, -0.66).normalize() },
    uLighthousePos: { value: new THREE.Vector2(-9.7, -9.7) },
    uLighthouseAngle: { value: 0 },
  };

  const seaSegs = 128;
  const seaGeo = new THREE.PlaneGeometry(26, 26, seaSegs, seaSegs);
  seaGeo.rotateX(-Math.PI / 2);
  const seaPos = seaGeo.attributes.position;
  const seabedAttr = new Float32Array(seaPos.count);
  const isUrbanAttr = new Float32Array(seaPos.count);

  for (let i = 0; i < seaPos.count; i++) {
    const x = seaPos.getX(i);
    const z = seaPos.getZ(i);
    const info = getTerrainInfo(x, z);
    seabedAttr[i] = info.seabedY;
    isUrbanAttr[i] = info.isUrban ? 1.0 : 0.0;
    seaPos.setY(i, WATER_BASE_Y);
  }
  seaGeo.setAttribute('aSeabedY', new THREE.BufferAttribute(seabedAttr, 1));
  seaGeo.setAttribute('aIsUrban', new THREE.BufferAttribute(isUrbanAttr, 1));

  const seaMat = new THREE.ShaderMaterial({
    uniforms: seaUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aSeabedY;
      attribute float aIsUrban;
      uniform float uTime;
      uniform float uWaterY;
      varying float vSeabedY;
      varying float vIsUrban;
      varying float vWaveY;
      varying vec3 vWorldPos;

      ${WAVE_GLSL}

      void main() {
        vSeabedY = aSeabedY;
        vIsUrban = aIsUrban;
        float w = getWaveY(position.xz, uTime);
        // Gentle surge forward/upward near shallow shore
        float depth = uWaterY - aSeabedY;
        float surge = sin(uTime * 1.15 - depth * 4.5) * 0.018 * smoothstep(0.5, 0.0, depth);
        vWaveY = uWaterY + w + surge;

        vec3 p = vec3(position.x, vWaveY, position.z);
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec2 uLighthousePos;
      uniform float uLighthouseAngle;
      varying float vSeabedY;
      varying float vIsUrban;
      varying float vWaveY;
      varying vec3 vWorldPos;

      void main() {
        if (vIsUrban > 0.5) discard;
        float depth = vWaveY - vSeabedY;
        if (depth < 0.0) discard;

        // Depth-graded resin sea colors
        vec3 shallowCol = vec3(0.38, 0.79, 0.84);
        vec3 midCol = vec3(0.19, 0.49, 0.71);
        vec3 deepCol = vec3(0.10, 0.25, 0.45);

        vec3 col = mix(shallowCol, midCol, smoothstep(0.04, 0.45, depth));
        col = mix(col, deepCol, smoothstep(0.45, 1.08, depth));

        // Multi-directional subtle resin shimmer
        float r1 = sin(vWorldPos.x * 1.6 + vWorldPos.z * 0.8 + uTime * 1.2);
        float r2 = cos(vWorldPos.x * 0.85 - vWorldPos.z * 1.75 + uTime * 0.95);
        float r3 = sin((vWorldPos.x - vWorldPos.z) * 1.3 - uTime * 0.75);
        float ripple = (r1 + r2 + r3) / 3.0;
        float crest = smoothstep(0.18, 0.75, ripple) * smoothstep(0.15, 0.65, depth);
        col = mix(col, vec3(0.58, 0.84, 0.94), crest * 0.11);

        // Warm sunset reflection path toward NW
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 N = normalize(vec3(
          cos(vWorldPos.x * 0.9 + uTime * 1.4) * 0.06,
          1.0,
          sin(vWorldPos.z * 0.9 + uTime * 1.2) * 0.06
        ));
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float sunSpec = pow(max(dot(N, H), 0.0), 36.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.8);
        col += vec3(1.0, 0.67, 0.49) * (sunSpec * 0.65 + fresnel * 0.22);

        // Sweeping lighthouse beam reflection across water
        vec2 fromLH = vWorldPos.xz - uLighthousePos;
        float distLH = length(fromLH);
        if (distLH > 0.8) {
          vec2 dirLH = fromLH / distLH;
          vec2 beamDir = vec2(cos(uLighthouseAngle), sin(uLighthouseAngle));
          float align1 = max(dot(dirLH, beamDir), 0.0);
          float align2 = max(dot(dirLH, -beamDir), 0.0);
          float beamGlow = (pow(align1, 18.0) + pow(align2, 18.0)) * exp(-distLH * 0.08);
          col += vec3(1.0, 0.92, 0.68) * beamGlow * 0.36;
        }

        // Crisp painted-model anime foam bands along the shoreline
        float foamNoise = sin(vWorldPos.x * 3.1 + vWorldPos.z * 2.7 + uTime * 0.7) * 0.018
                        + cos(vWorldPos.x * 5.3 - vWorldPos.z * 4.2) * 0.012;
        float dFoam = depth + foamNoise;
        float mainFoam = 1.0 - smoothstep(0.015, 0.075, dFoam);
        float secondWave = sin(dFoam * 32.0 - uTime * 2.1);
        float trailFoam = smoothstep(0.68, 0.92, secondWave) * (1.0 - smoothstep(0.06, 0.28, dFoam));
        float foam = clamp(mainFoam + trailFoam * 0.72, 0.0, 1.0);
        col = mix(col, vec3(0.96, 0.98, 1.0), foam * 0.92);

        float alpha = clamp(0.46 + smoothstep(0.02, 0.65, depth) * 0.36 + foam * 0.45, 0.38, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.name = 'resin-sea-surface';
  seaMesh.renderOrder = 5;
  group.add(seaMesh);

  // 9. Translucent Resin Sea Cutaway Side Walls (exact animated boundary slices!)
  const resinSideMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: seaUniforms.uTime,
      uWaterY: { value: WATER_BASE_Y },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `
      attribute float aIsTop;
      uniform float uTime;
      uniform float uWaterY;
      varying float vIsTop;
      varying vec3 vWorldPos;
      varying float vDepthSpan;

      ${WAVE_GLSL}

      void main() {
        vIsTop = aIsTop;
        vec3 p = position;
        if (aIsTop > 0.5) {
          p.y = uWaterY + getWaveY(p.xz, uTime);
        }
        vDepthSpan = max(0.001, (uWaterY - position.y));
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying float vIsTop;
      varying vec3 vWorldPos;

      void main() {
        vec3 topCol = vec3(0.44, 0.85, 0.89);
        vec3 botCol = vec3(0.14, 0.34, 0.56);
        vec3 col = mix(botCol, topCol, vIsTop);

        // Subtle vertical resin sheen & meniscus rim at the water surface edge
        float meniscus = smoothstep(0.92, 1.0, vIsTop);
        col = mix(col, vec3(0.92, 0.99, 1.0), meniscus * 0.85);

        float alpha = mix(0.74, 0.62, vIsTop) + meniscus * 0.25;
        gl_FragColor = vec4(col, clamp(alpha, 0.55, 0.92));
      }
    `,
  });

  function buildResinCutawayEdge(coords) {
    // Filter contiguous segments where water depth > 0.02
    const runs = [];
    let current = [];
    for (const [px, pz] of coords) {
      const info = getTerrainInfo(px, pz);
      if (!info.isUrban && info.seabedY < WATER_BASE_Y - 0.015) {
        current.push([px, pz, info.seabedY]);
      } else if (current.length >= 2) {
        runs.push(current);
        current = [];
      } else {
        current = [];
      }
    }
    if (current.length >= 2) runs.push(current);

    for (const pts of runs) {
      const n = pts.length;
      const positions = new Float32Array(n * 2 * 3);
      const isTop = new Float32Array(n * 2);
      const indices = [];

      for (let i = 0; i < n; i++) {
        const [px, pz, botY] = pts[i];
        // Top vertex (animated in vertex shader)
        positions[i * 6 + 0] = px;
        positions[i * 6 + 1] = WATER_BASE_Y;
        positions[i * 6 + 2] = pz;
        isTop[i * 2 + 0] = 1.0;

        // Bottom vertex anchored right on seabed
        positions[i * 6 + 3] = px;
        positions[i * 6 + 4] = botY;
        positions[i * 6 + 5] = pz;
        isTop[i * 2 + 1] = 0.0;

        if (i < n - 1) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, c, b, d);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('aIsTop', new THREE.BufferAttribute(isTop, 1));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const wall = new THREE.Mesh(geo, resinSideMat);
      wall.renderOrder = 6;
      group.add(wall);
    }
  }

  // Build exact resin walls along all 4 square boundaries
  const westEdge = [];
  for (let i = 0; i <= 96; i++) westEdge.push([-13.0, -13.0 + (26.0 * i) / 96]);
  buildResinCutawayEdge(westEdge);

  const northEdge = [];
  for (let i = 0; i <= 96; i++) northEdge.push([13.0 - (26.0 * i) / 96, -13.0]);
  buildResinCutawayEdge(northEdge);

  const southWestEdge = [];
  for (let i = 0; i <= 40; i++) southWestEdge.push([-13.0 + (8.5 * i) / 40, 13.0]);
  buildResinCutawayEdge(southWestEdge);

  const northEastEdge = [];
  for (let i = 0; i <= 40; i++) northEastEdge.push([13.0, -13.0 + (7.4 * i) / 40]);
  buildResinCutawayEdge(northEastEdge);

  scene.add(group);

  return {
    group,
    update(time, { dripPulse = 0, lighthouseAngle = 0 } = {}) {
      crosswalkUniforms.uTime.value = time;
      puddleUniforms.uTime.value = time;
      puddleUniforms.uDripPulse.value = dripPulse;
      sandUniforms.uTime.value = time;
      seaUniforms.uTime.value = time;
      seaUniforms.uLighthouseAngle.value = lighthouseAngle;
    },
  };
}
