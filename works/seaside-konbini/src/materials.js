import * as THREE from 'three';

const gradientCache = new Map();

/**
 * Create stepped toon DataTexture with NearestFilter so cel bands stay crisp.
 */
export function getToonGradient(steps = 3) {
  if (gradientCache.has(steps)) return gradientCache.get(steps);

  const values =
    steps === 4
      ? [105, 165, 220, 255]
      : steps === 2
      ? [135, 255]
      : [122, 206, 255];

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

const SHARED_RIM_SUN_DIR = new THREE.Vector3(-0.74, 0.22, -0.64).normalize();

/**
 * Anime cel-shaded MeshToonMaterial with cool twilight shadow tint,
 * directional warm/cool rim light, and optional crisp cel specular dot.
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
    shadowTint = 0.20,
    vertexColors = false,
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
  });

  mat.userData.rimStrength = rimStrength;
  mat.userData.glossy = glossy;
  mat.userData.shadowTint = shadowTint;

  mat.customProgramCacheKey = () => 'anime-toon-v1';

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimStrength = { value: rimStrength };
    shader.uniforms.uGlossy = { value: glossy };
    shader.uniforms.uShadowTint = { value: shadowTint };
    shader.uniforms.uSunDir = { value: SHARED_RIM_SUN_DIR };

    shader.fragmentShader =
      `uniform float uRimStrength;
uniform float uGlossy;
uniform float uShadowTint;
uniform vec3 uSunDir;
` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      // Cool twilight blue-indigo shadow shift where direct illumination is low
      float directLum = dot(reflectedLight.directDiffuse, vec3(0.299, 0.587, 0.114));
      float shadowMask = 1.0 - smoothstep(0.05, 0.42, directLum);
      outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.76, 0.82, 1.08), shadowMask * uShadowTint);

      // Anime rim lighting (peach-warm toward sunset, sea-salt cool away)
      vec3 viewDir = normalize(vViewPosition);
      vec3 nrm = normalize(normal);
      float fres = pow(1.0 - clamp(dot(nrm, viewDir), 0.0, 1.0), 3.0);
      float rimBand = smoothstep(0.28, 0.62, fres);
      vec3 worldSunView = normalize((viewMatrix * vec4(uSunDir, 0.0)).xyz);
      float sunFacing = clamp(dot(nrm, worldSunView) * 0.5 + 0.5, 0.0, 1.0);
      vec3 rimCol = mix(vec3(0.55, 0.77, 0.96), vec3(1.0, 0.72, 0.55), sunFacing);
      outgoingLight += rimCol * rimBand * uRimStrength;

      // Crisp cel-specular highlight dot for glossy resin / wet / painted surfaces
      if (uGlossy > 0.01) {
        vec3 halfVec = normalize(worldSunView + viewDir);
        float spec = pow(max(dot(nrm, halfVec), 0.0), 42.0);
        float celSpec = smoothstep(0.45, 0.52, spec);
        outgoingLight += vec3(1.0, 0.92, 0.85) * celSpec * uGlossy * 0.42;
      }

      #include <opaque_fragment>
      `
    );
  };

  return mat;
}

/**
 * Compute welded smooth normals keyed by vertex position so inverted-hull
 * outlines stay completely watertight on hard-edged boxes and cylinders.
 */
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

function getOutlineMaterial(colorHex = 0x262d49, thickness = 0.016) {
  const key = `${colorHex}_${thickness.toFixed(4)}`;
  if (outlineMaterialCache.has(key)) return outlineMaterialCache.get(key);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uThickness: { value: thickness },
    },
    vertexShader: `
      attribute vec3 aOutlineNormal;
      uniform float uThickness;
      void main() {
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec3 viewNrm = normalize(normalMatrix * aOutlineNormal);
        vec2 clipNrm = normalize((projectionMatrix * vec4(viewNrm, 0.0)).xy + vec2(1e-6));
        float distScale = clamp(clipPos.w * uThickness, 0.004, 0.045);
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
 * Attach a watertight dark-indigo inverted-hull outline as a child mesh.
 */
export function addOutline(mesh, opts = {}) {
  const { thickness = 0.015, color = 0x262d49 } = opts;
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
 * Attach crisp anime architectural crease lines using EdgesGeometry.
 */
export function addCreaseLines(mesh, thresholdDeg = 34, opacity = 0.44, color = 0x2a3150) {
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
 * Convenience builder: create a mesh, apply shadow settings, outline, and creases.
 */
export function addOutlinedMesh(parent, geometry, material, opts = {}) {
  const {
    position = null,
    rotation = null,
    scale = null,
    castShadow = true,
    receiveShadow = true,
    outline = true,
    outlineThickness = 0.014,
    outlineColor = 0x262d49,
    crease = false,
    creaseDeg = 35,
    creaseOpacity = 0.42,
  } = opts;

  const mesh = new THREE.Mesh(geometry, material);
  if (position) mesh.position.set(position[0], position[1], position[2]);
  if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2]);
  if (scale) mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;

  if (outline) {
    addOutline(mesh, { thickness: outlineThickness, color: outlineColor });
  }
  if (crease) {
    addCreaseLines(mesh, creaseDeg, creaseOpacity, outlineColor);
  }
  if (parent) parent.add(mesh);
  return mesh;
}

/**
 * Clear storefront glass with subtle grazing twilight reflection and full interior visibility.
 */
export function createStoreGlassMaterial(opts = {}) {
  const { opacity = 0.14, tint = 0xdff4ff } = opts;
  return new THREE.ShaderMaterial({
    uniforms: {
      uTint: { value: new THREE.Color(tint) },
      uDuskRim: { value: new THREE.Color(0xffb594) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalV = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uTint;
      uniform vec3 uDuskRim;
      uniform float uOpacity;
      varying vec3 vNormalV;
      varying vec3 vViewPos;
      void main() {
        vec3 V = normalize(vViewPos);
        vec3 N = normalize(vNormalV);
        float fres = pow(1.0 - abs(dot(N, V)), 3.2);
        vec3 col = mix(uTint, uDuskRim, fres * 0.55);
        float alpha = clamp(uOpacity + fres * 0.26, 0.08, 0.48);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Calibrated emissive material for bloom without overexposure.
 */
export function createEmissiveMaterial(colorHex, intensity = 1.15, map = null) {
  const c = new THREE.Color(colorHex).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({
    color: c,
    map,
  });
}
