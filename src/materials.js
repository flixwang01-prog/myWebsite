import * as THREE from 'three';
import { PALETTE, SUN_DIR } from './config.js';

export const sharedUniforms = {
  uTime: { value: 0 },
  uSunDir: { value: SUN_DIR.clone() },
  uAspect: { value: window.innerWidth / window.innerHeight },
};

const gradientCache = new Map();

/**
 * Stepped toon DataTexture with NearestFilter for crisp anime cel shading.
 */
export function getToonGradient(steps = 3) {
  if (gradientCache.has(steps)) return gradientCache.get(steps);

  const values =
    steps === 4
      ? [98, 158, 212, 255]
      : steps === 2
      ? [140, 255]
      : [106, 188, 255];

  const data = new Uint8Array(values.length * 4);
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }

  const tex = new THREE.DataTexture(data, values.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  gradientCache.set(steps, tex);
  return tex;
}

/**
 * Anime cel-shaded MeshToonMaterial with warm/cool tonal shift,
 * optional crisp animated komorebi dappled sunlight, interior healing bounce,
 * directional rim light, and optional cel specular highlight.
 */
export function createToonMaterial(opts = {}) {
  const {
    color = 0xffffff,
    map = null,
    emissive = 0x000000,
    emissiveMap = null,
    emissiveIntensity = 1.0,
    steps = 3,
    rimStrength = 0.22,
    glossy = 0.0,
    side = THREE.FrontSide,
    transparent = false,
    opacity = 1.0,
    shadowTint = 0.36,
    vertexColors = false,
    dappled = false,
    interior = false,
    depthWrite = true,
    alphaTest = 0.0,
  } = opts;

  const mat = new THREE.MeshToonMaterial({
    color,
    map,
    emissive,
    emissiveMap,
    emissiveIntensity,
    gradientMap: getToonGradient(steps),
    side,
    transparent,
    opacity,
    vertexColors,
    depthWrite,
    alphaTest,
  });

  const variantKey = `anime-toon-${dappled ? 'd1' : 'd0'}-${interior ? 'i1' : 'i0'}`;
  mat.customProgramCacheKey = () => variantKey;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uGlossy = { value: glossy };
    shader.uniforms.uShadowTint = { value: shadowTint };
    shader.uniforms.uDappled = { value: dappled ? 1.0 : 0.0 };
    shader.uniforms.uInterior = { value: interior ? 1.0 : 0.0 };

    shader.vertexShader =
      `varying vec3 vAnimeWorldPos;
varying vec3 vAnimeWorldNormal;
` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vec4 animeWp = vec4(transformed, 1.0);
vec3 animeWn = objectNormal;
#ifdef USE_INSTANCING
  animeWp = instanceMatrix * animeWp;
  animeWn = mat3(instanceMatrix) * animeWn;
#endif
vAnimeWorldPos = (modelMatrix * animeWp).xyz;
vAnimeWorldNormal = normalize(mat3(modelMatrix) * animeWn);
`
    );

    shader.fragmentShader =
      `uniform float uTime;
uniform vec3 uSunDir;
uniform float uRimStrength;
uniform float uGlossy;
uniform float uShadowTint;
uniform float uDappled;
uniform float uInterior;
varying vec3 vAnimeWorldPos;
varying vec3 vAnimeWorldNormal;

float animeHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float animeNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(animeHash(i + vec2(0.0, 0.0)), animeHash(i + vec2(1.0, 0.0)), u.x),
    mix(animeHash(i + vec2(0.0, 1.0)), animeHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float directLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
      float shadowMask = 1.0 - smoothstep(0.04, 0.44, directLum);

      // Luminous cool emerald-teal shadows & warm cream-gold sunlit highlights
      outgoingLight = mix(
        outgoingLight * vec3(1.05, 1.01, 0.92),
        outgoingLight * vec3(0.64, 0.84, 0.94),
        shadowMask * uShadowTint
      );

      // Interior healing ambient bounce so the ruined interior reads airy and sunlit
      if (uInterior > 0.5) {
        float upMask = clamp(vAnimeWorldNormal.y * 0.5 + 0.5, 0.0, 1.0);
        outgoingLight += diffuseColor.rgb * mix(vec3(0.11, 0.16, 0.15), vec3(0.18, 0.16, 0.10), upMask);
      }

      // Crisp animated komorebi dappled sunlight flecks under the banyan canopy
      if (uDappled > 0.5) {
        vec3 sunProj = vAnimeWorldPos - uSunDir * (vAnimeWorldPos.y / max(uSunDir.y, 0.25));
        vec2 canopyOffset = sunProj.xz - vec2(-1.6, -1.8);
        float canopyMask = 1.0 - smoothstep(4.2, 8.8, length(canopyOffset));
        float facing = smoothstep(-0.1, 0.35, dot(normalize(vAnimeWorldNormal), uSunDir));
        vec2 drift1 = vec2(sin(uTime * 0.85) * 0.14, cos(uTime * 0.68) * 0.11);
        vec2 drift2 = vec2(cos(uTime * 0.55) * 0.10, sin(uTime * 0.92) * 0.12);
        float n1 = animeNoise(sunProj.xz * 1.15 + drift1);
        float n2 = animeNoise(sunProj.xz * 2.45 - drift2);
        float leafFlecks = smoothstep(0.56, 0.61, n1 * 0.62 + n2 * 0.38);
        float sunMask = canopyMask * facing * smoothstep(0.08, 0.35, directLum + 0.18);
        outgoingLight += vec3(0.36, 0.30, 0.12) * leafFlecks * sunMask;
      }

      // Soft anime rim light
      vec3 viewDir = normalize(vViewPosition);
      vec3 nrm = normalize(normal);
      float fres = pow(1.0 - clamp(dot(nrm, viewDir), 0.0, 1.0), 3.0);
      float rimBand = smoothstep(0.28, 0.65, fres);
      vec3 worldSunView = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
      float sunFacing = clamp(dot(nrm, worldSunView) * 0.5 + 0.5, 0.0, 1.0);
      vec3 rimCol = mix(vec3(0.58, 0.86, 0.84), vec3(1.0, 0.90, 0.64), sunFacing);
      outgoingLight += rimCol * rimBand * uRimStrength;

      // Crisp cel-specular dot
      if (uGlossy > 0.01) {
        vec3 halfVec = normalize(worldSunView + viewDir);
        float spec = pow(max(dot(nrm, halfVec), 0.0), 38.0);
        float celSpec = smoothstep(0.45, 0.53, spec);
        outgoingLight += vec3(1.0, 0.96, 0.86) * celSpec * uGlossy * 0.44;
      }

      #include <opaque_fragment>
      `
    );
  };

  return mat;
}

/**
 * Anime foliage cel material with gentle wind sway and backlit chartreuse translucency.
 */
export function createFoliageMaterial(opts = {}) {
  const {
    color = PALETTE.emeraldBright,
    steps = 3,
    windAmp = 0.08,
    windFreq = 1.45,
    translucency = 0.55,
    side = THREE.FrontSide,
    vertexColors = false,
  } = opts;

  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(steps),
    side,
    vertexColors,
  });

  mat.customProgramCacheKey = () => `anime-foliage-${windAmp.toFixed(3)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uSunDir = sharedUniforms.uSunDir;
    shader.uniforms.uWindAmp = { value: windAmp };
    shader.uniforms.uWindFreq = { value: windFreq };
    shader.uniforms.uTranslucency = { value: translucency };

    shader.vertexShader =
      `uniform float uTime;
uniform float uWindAmp;
uniform float uWindFreq;
varying vec3 vLeafWorldPos;
` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vec4 wp0 = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wp0 = instanceMatrix * wp0;
#endif
vec3 worldApprox = (modelMatrix * wp0).xyz;
float windWeight = clamp((position.y + 0.55) * 0.85, 0.15, 1.25);
float phase = worldApprox.x * 0.55 + worldApprox.z * 0.42 + worldApprox.y * 0.28;
float gust = sin(uTime * uWindFreq + phase) + 0.42 * cos(uTime * (uWindFreq * 1.65) + phase * 1.4);
transformed.x += gust * uWindAmp * windWeight;
transformed.z += cos(uTime * (uWindFreq * 0.88) + phase * 0.9) * uWindAmp * 0.65 * windWeight;
transformed.y += sin(uTime * (uWindFreq * 1.3) + phase) * uWindAmp * 0.22 * windWeight;
`
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
vec4 wp1 = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wp1 = instanceMatrix * wp1;
#endif
vLeafWorldPos = (modelMatrix * wp1).xyz;
`
    );

    shader.fragmentShader =
      `uniform vec3 uSunDir;
uniform float uTranslucency;
varying vec3 vLeafWorldPos;
` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float directLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
      float shadowMask = 1.0 - smoothstep(0.05, 0.45, directLum);

      // Keep leaf shadows crisp emerald-teal rather than dark gray
      outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.68, 0.96, 0.88), shadowMask * 0.42);

      // Backlit translucent young leaf subsurface glow
      vec3 viewDir = normalize(vViewPosition);
      vec3 nrm = normalize(normal);
      vec3 worldSunView = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
      float backLight = pow(clamp(dot(viewDir, -worldSunView), 0.0, 1.0), 2.2);
      float wrapSun = clamp(dot(nrm, worldSunView) * 0.45 + 0.55, 0.0, 1.0);
      float fres = pow(1.0 - clamp(abs(dot(nrm, viewDir)), 0.0, 1.0), 2.1);

      outgoingLight += vec3(0.82, 0.98, 0.34) * backLight * wrapSun * uTranslucency;
      outgoingLight += vec3(0.95, 0.96, 0.56) * fres * wrapSun * 0.24;

      #include <opaque_fragment>
      `
    );
  };

  return mat;
}

/**
 * Double-sided wind-rippling cloth / torn curtain material (top edge pinned).
 */
export function createClothMaterial(opts = {}) {
  const {
    color = 0xf4f0e4,
    opacity = 0.92,
    transparent = true,
    windAmp = 0.16,
  } = opts;

  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradient(3),
    side: THREE.DoubleSide,
    transparent,
    opacity,
  });

  mat.customProgramCacheKey = () => `anime-cloth-${windAmp.toFixed(2)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedUniforms.uTime;
    shader.uniforms.uWindAmp = { value: windAmp };

    shader.vertexShader =
      `uniform float uTime;
uniform float uWindAmp;
` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
float hangWeight = clamp(1.0 - uv.y, 0.0, 1.0);
float pinMask = smoothstep(0.02, 0.18, hangWeight);
float wave1 = sin(uTime * 2.2 + uv.y * 5.0 + uv.x * 3.5);
float wave2 = cos(uTime * 3.4 + uv.y * 7.2 - uv.x * 2.1);
transformed.z += (wave1 * 0.72 + wave2 * 0.35) * uWindAmp * pinMask * hangWeight;
transformed.x += sin(uTime * 1.6 + uv.y * 3.2) * uWindAmp * 0.42 * pinMask * hangWeight;
`
    );
  };

  return mat;
}

/**
 * Blend vertex normals radially outward so sculpted anime foliage clusters shade in smooth painterly cel bands.
 */
export function spherizeNormals(geometry, center = new THREE.Vector3(0, 0, 0), blend = 0.78) {
  if (!geometry.attributes.normal) geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  const dir = new THREE.Vector3();
  const orig = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    dir.set(
      pos.getX(i) - center.x,
      pos.getY(i) - center.y,
      pos.getZ(i) - center.z
    );
    if (dir.lengthSq() > 1e-6) {
      dir.normalize();
    } else {
      dir.set(0, 1, 0);
    }
    orig.set(nrm.getX(i), nrm.getY(i), nrm.getZ(i)).normalize();
    orig.lerp(dir, blend).normalize();
    nrm.setXYZ(i, orig.x, orig.y, orig.z);
  }
  nrm.needsUpdate = true;
  return geometry;
}

/**
 * Build a sculpted multi-lobe organic foliage cluster geometry (merged irregular lobes, spherized normals).
 */
export function createSculptedFoliageClusterGeo(baseRadius = 0.22, scaleVec = [1.25, 1.0, 0.42]) {
  const lobes = [
    { pos: [0, 0, 0], scale: [1.1, 0.88, 1.0] },
    { pos: [baseRadius * 0.65, baseRadius * 0.22, baseRadius * 0.2], scale: [0.76, 0.68, 0.72] },
    { pos: [-baseRadius * 0.58, baseRadius * 0.14, -baseRadius * 0.22], scale: [0.80, 0.66, 0.74] },
    { pos: [baseRadius * 0.08, -baseRadius * 0.35, baseRadius * 0.16], scale: [0.72, 0.62, 0.68] },
  ];

  const geos = lobes.map((l) => {
    const raw = new THREE.IcosahedronGeometry(baseRadius, 1);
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
    positions.set(g.attributes.position.array, offset * 3);
    normals.set(g.attributes.normal.array, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  });

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.scale(scaleVec[0], scaleVec[1], scaleVec[2]);
  spherizeNormals(merged, new THREE.Vector3(0, 0, 0), 0.78);
  return merged;
}

function buildWeldedOutlineGeometry(srcGeo) {
  const geo = srcGeo.clone();
  if (!geo.attributes.normal) geo.computeVertexNormals();

  const posAttr = geo.attributes.position;
  const nrmAttr = geo.attributes.normal;
  const count = posAttr.count;

  const accum = new Map();
  const keys = new Array(count);

  for (let i = 0; i < count; i++) {
    const x = Math.round(posAttr.getX(i) * 2000);
    const y = Math.round(posAttr.getY(i) * 2000);
    const z = Math.round(posAttr.getZ(i) * 2000);
    const key = `${x},${y},${z}`;
    keys[i] = key;

    let entry = accum.get(key);
    if (!entry) {
      entry = [0, 0, 0];
      accum.set(key, entry);
    }
    entry[0] += nrmAttr.getX(i);
    entry[1] += nrmAttr.getY(i);
    entry[2] += nrmAttr.getZ(i);
  }

  const outNormals = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const entry = accum.get(keys[i]);
    const len = Math.hypot(entry[0], entry[1], entry[2]) || 1.0;
    outNormals[i * 3 + 0] = entry[0] / len;
    outNormals[i * 3 + 1] = entry[1] / len;
    outNormals[i * 3 + 2] = entry[2] / len;
  }

  geo.setAttribute('aOutlineNormal', new THREE.BufferAttribute(outNormals, 3));
  return geo;
}

const outlineMaterialCache = new Map();

const OUTLINE_DEFAULT_COLOR = 0x1e2e26;

function getOutlineMaterial(colorHex = OUTLINE_DEFAULT_COLOR, thickness = 0.0115) {
  const key = `${colorHex}_${thickness.toFixed(4)}`;
  if (outlineMaterialCache.has(key)) return outlineMaterialCache.get(key);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uThickness: { value: thickness },
      uAspect: sharedUniforms.uAspect,
    },
    vertexShader: `
      attribute vec3 aOutlineNormal;
      uniform float uThickness;
      uniform float uAspect;
      void main() {
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 viewNrm = normalize(normalMatrix * aOutlineNormal);
        vec2 clipNrm = (projectionMatrix * vec4(viewNrm, 0.0)).xy;
        clipNrm.x *= uAspect;
        clipNrm = normalize(clipNrm + vec2(1e-6));
        clipNrm.x /= max(uAspect, 0.1);
        float distScale = clamp(clipPos.w * uThickness, 0.004, 0.030);
        clipPos.xy += clipNrm * distScale;
        gl_Position = clipPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      void main() {
        gl_FragColor = vec4(uColor, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: true,
  });

  outlineMaterialCache.set(key, mat);
  return mat;
}

/**
 * Watertight warm pine-charcoal inverted-hull outline child mesh.
 */
export function addOutline(mesh, opts = {}) {
  const { thickness = 0.0115, color = OUTLINE_DEFAULT_COLOR } = opts;
  const geo = buildWeldedOutlineGeometry(mesh.geometry);
  const mat = getOutlineMaterial(color, thickness);
  const outline = new THREE.Mesh(geo, mat);
  outline.name = 'outline';
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return outline;
}

/**
 * Crisp anime architectural & prop crease lines.
 */
export function addCreaseLines(mesh, thresholdDeg = 35, opacity = 0.40, color = OUTLINE_DEFAULT_COLOR) {
  const edges = new THREE.EdgesGeometry(mesh.geometry, thresholdDeg);
  const lineMat = new THREE.LineBasicMaterial({
    color,
    transparent: opacity < 1.0,
    opacity,
  });
  const lines = new THREE.LineSegments(edges, lineMat);
  lines.name = 'crease';
  mesh.add(lines);
  return lines;
}

/**
 * Convenience builder for outlined + creased anime meshes.
 */
export function addOutlinedMesh(parent, geometry, material, opts = {}) {
  const {
    position = null,
    rotation = null,
    scale = null,
    castShadow = true,
    receiveShadow = true,
    outline = true,
    outlineThickness = 0.0115,
    outlineColor = OUTLINE_DEFAULT_COLOR,
    crease = false,
    creaseAngle = 35,
    creaseOpacity = 0.40,
  } = opts;

  const mesh = new THREE.Mesh(geometry, material);
  if (position) mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  if (scale) {
    if (Array.isArray(scale)) mesh.scale.set(scale[0], scale[1], scale[2]);
    else mesh.scale.setScalar(scale);
  }
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  if (outline) {
    addOutline(mesh, { thickness: outlineThickness, color: outlineColor });
  }
  if (crease) {
    addCreaseLines(mesh, creaseAngle, creaseOpacity, outlineColor);
  }

  parent.add(mesh);
  return mesh;
}
