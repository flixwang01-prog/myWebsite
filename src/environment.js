import * as THREE from 'three';
import { SUN_DIR } from './config.js';
import { sharedUniforms } from './materials.js';

export function createEnvironment(scene) {
  const group = new THREE.Group();
  group.name = 'environment';

  // 1. Anime Afternoon Sky Dome
  const skyGeo = new THREE.SphereGeometry(135, 36, 24);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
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
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.04;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

        vec3 colBottom = vec3(0.54, 0.78, 0.87);
        vec3 colHorizon = vec3(0.79, 0.92, 0.92);
        vec3 colMid = vec3(0.48, 0.78, 0.93);
        vec3 colZenith = vec3(0.26, 0.56, 0.86);

        vec3 sky = mix(colBottom, colHorizon, smoothstep(0.32, 0.51, h));
        sky = mix(sky, colMid, smoothstep(0.51, 0.67, h));
        sky = mix(sky, colZenith, smoothstep(0.67, 0.96, h));

        // Soft warm afternoon solar halo
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        sky += vec3(1.0, 0.92, 0.68) * pow(sunDot, 6.0) * 0.28;
        sky += vec3(1.0, 0.98, 0.88) * smoothstep(0.996, 0.9995, sunDot) * 0.65;

        // Subtle anime painterly clouds
        if (dir.y > 0.05) {
          vec2 uv = dir.xz / (dir.y + 0.25) * 1.45;
          uv += vec2(uTime * 0.008, uTime * 0.004);
          float c = fbm(uv);
          float cloudMask = smoothstep(0.56, 0.70, c) * smoothstep(0.05, 0.28, dir.y);
          vec3 cloudCol = mix(vec3(0.98, 0.98, 0.95), vec3(1.0, 0.94, 0.82), pow(sunDot, 2.0) * 0.5);
          sky = mix(sky, cloudCol, cloudMask * 0.68);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // 2. Lighting Rig
  const sunLight = new THREE.DirectionalLight(0xffebba, 1.95);
  sunLight.position.copy(SUN_DIR).multiplyScalar(46);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.left = -14.5;
  sunLight.shadow.camera.right = 14.5;
  sunLight.shadow.camera.top = 14.5;
  sunLight.shadow.camera.bottom = -14.5;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 95;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  group.add(sunLight);

  const hemiLight = new THREE.HemisphereLight(0x8ad4ee, 0x4d8c5b, 0.72);
  group.add(hemiLight);

  const coolFill = new THREE.DirectionalLight(0xa6e0dc, 0.22);
  coolFill.position.set(-18, 14, 22);
  group.add(coolFill);

  // Healing warm sunlit interior bounce lights
  const indoorBounce1 = new THREE.PointLight(0xffe99a, 1.85, 12.0, 1.4);
  indoorBounce1.position.set(-2.0, 2.1, -1.0);
  group.add(indoorBounce1);

  const indoorBounce2 = new THREE.PointLight(0xffe8b0, 1.10, 10.0, 1.4);
  indoorBounce2.position.set(-2.3, 5.2, -1.7);
  group.add(indoorBounce2);

  // 3. Volumetric Tyndall Sunbeams along -SUN_DIR
  const beamConfigs = [
    // Main roof-crater beam onto piano & indoor pond
    { target: [-2.6, 0.34, -1.6], len: 14.5, rTop: 0.65, rBot: 1.55, opacity: 0.16, phase: 0.0 },
    // Secondary roof-gap beam onto dusty sofa
    { target: [-4.9, 0.34, -0.3], len: 13.8, rTop: 0.48, rBot: 1.18, opacity: 0.13, phase: 1.4 },
    // Leaf-gap beam shimmering onto center indoor water pond
    { target: [-1.1, 0.34, -0.5], len: 13.5, rTop: 0.42, rBot: 1.05, opacity: 0.14, phase: 2.7 },
    // Upper Floor 2 skylight shaft
    { target: [-3.2, 3.65, -2.1], len: 9.8, rTop: 0.45, rBot: 0.98, opacity: 0.12, phase: 3.9 },
    // Broken right-facade window shaft hitting indoor front-right table
    { target: [-0.8, 0.34, 0.4], len: 10.6, rTop: 0.36, rBot: 0.86, opacity: 0.12, phase: 5.1 },
    // Outdoor leaf-gap beam grazing front-right street pond edge
    { target: [3.2, 0.10, 3.8], len: 15.0, rTop: 0.50, rBot: 1.35, opacity: 0.09, phase: 4.3 },
  ];

  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uColor: { value: new THREE.Color(0xffef9e) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      void main() {
        vec3 vDir = normalize(vViewPos);
        float edgeFade = pow(abs(dot(normalize(vNormalView), vDir)), 1.75);
        float vertFade = smoothstep(0.0, 0.24, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        float streak = 0.72 + 0.28 * sin(vUv.x * 18.8495 + uTime * 0.75);
        float pulse = 0.85 + 0.15 * sin(uTime * 1.15 + vUv.y * 4.0);
        float alpha = edgeFade * vertFade * streak * pulse * 0.28;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const upVec = new THREE.Vector3(0, 1, 0);
  const beamQuat = new THREE.Quaternion().setFromUnitVectors(upVec, SUN_DIR);

  beamConfigs.forEach((cfg) => {
    const geo = new THREE.CylinderGeometry(cfg.rTop, cfg.rBot, cfg.len, 24, 1, true);
    const mat = beamMat.clone();
    mat.uniforms.uTime = sharedUniforms.uTime;
    const mesh = new THREE.Mesh(geo, mat);
    // Position cylinder center half-way back up along SUN_DIR from target
    const center = new THREE.Vector3(...cfg.target).addScaledVector(SUN_DIR, cfg.len * 0.5);
    mesh.position.copy(center);
    mesh.quaternion.copy(beamQuat);
    mesh.renderOrder = 4;
    group.add(mesh);
  });

  // 4. Floating Golden Dust Motes inside sunbeams & bright interior
  const moteCount = 210;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    const inside = i < 155;
    if (inside) {
      motePositions[i * 3 + 0] = -6.2 + Math.random() * 7.6;
      motePositions[i * 3 + 1] = 0.6 + Math.random() * 8.6;
      motePositions[i * 3 + 2] = -6.2 + Math.random() * 7.6;
    } else {
      motePositions[i * 3 + 0] = -7.5 + Math.random() * 15.0;
      motePositions[i * 3 + 1] = 0.5 + Math.random() * 9.5;
      motePositions[i * 3 + 2] = -7.5 + Math.random() * 15.0;
    }
    moteSeeds[i * 3 + 0] = Math.random() * Math.PI * 2;
    moteSeeds[i * 3 + 1] = 0.6 + Math.random() * 1.1;
    moteSeeds[i * 3 + 2] = 0.7 + Math.random() * 1.2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeeds, 3));

  const moteMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute vec3 aSeed;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 * aSeed.y + aSeed.x) * 0.42;
        p.y += mod(uTime * 0.16 * aSeed.z + aSeed.x, 3.0) - 1.5;
        p.z += cos(uTime * 0.38 * aSeed.y + aSeed.x * 1.3) * 0.42;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((16.0 * aSeed.z * uPixelRatio) / max(-mvPos.z, 1.0), 1.5, 6.5);
        vAlpha = 0.45 + 0.45 * sin(uTime * 1.8 + aSeed.x * 3.0);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 1.8);
        gl_FragColor = vec4(1.0, 0.96, 0.74, glow * vAlpha * 0.85);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustMotes = new THREE.Points(moteGeo, moteMat);
  dustMotes.renderOrder = 5;
  group.add(dustMotes);

  // 5. Floating Dandelion Fluff Seeds
  const fluffCount = 36;
  const fluffPos = new Float32Array(fluffCount * 3);
  const fluffSeed = new Float32Array(fluffCount * 3);
  for (let i = 0; i < fluffCount; i++) {
    fluffPos[i * 3 + 0] = -6.5 + Math.random() * 14.0;
    fluffPos[i * 3 + 1] = 1.0 + Math.random() * 9.5;
    fluffPos[i * 3 + 2] = -6.0 + Math.random() * 13.5;
    fluffSeed[i * 3 + 0] = Math.random() * Math.PI * 2;
    fluffSeed[i * 3 + 1] = 0.5 + Math.random() * 0.8;
    fluffSeed[i * 3 + 2] = 0.85 + Math.random() * 0.75;
  }
  const fluffGeo = new THREE.BufferGeometry();
  fluffGeo.setAttribute('position', new THREE.BufferAttribute(fluffPos, 3));
  fluffGeo.setAttribute('aSeed', new THREE.BufferAttribute(fluffSeed, 3));

  const fluffMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute vec3 aSeed;
      varying float vRot;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.28 + aSeed.x) * 1.1 + uTime * 0.08 * aSeed.y;
        p.x = mod(p.x + 8.5, 17.0) - 8.5;
        p.y += sin(uTime * 0.55 * aSeed.y + aSeed.x * 2.0) * 0.55;
        p.z += cos(uTime * 0.34 + aSeed.x * 1.7) * 0.9;
        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPos;
        gl_PointSize = clamp((42.0 * aSeed.z * uPixelRatio) / max(-mvPos.z, 1.0), 4.0, 14.0);
        vRot = uTime * 0.5 + aSeed.x;
      }
    `,
    fragmentShader: `
      varying float vRot;
      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float c = cos(vRot);
        float s = sin(vRot);
        uv = mat2(c, -s, s, c) * uv;
        float r = length(uv);
        if (r > 0.5) discard;
        float angle = atan(uv.y, uv.x);
        float rays = pow(abs(cos(angle * 5.0)), 6.0) * smoothstep(0.48, 0.08, r);
        float core = smoothstep(0.14, 0.02, r);
        float alpha = clamp(core + rays * 0.9, 0.0, 1.0);
        gl_FragColor = vec4(1.0, 0.99, 0.92, alpha * 0.9);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
  const dandelionFluff = new THREE.Points(fluffGeo, fluffMat);
  dandelionFluff.renderOrder = 6;
  group.add(dandelionFluff);

  // 6. Distant Faint Drifting Mist Ribbons
  const mistRibbons = [];
  const mistMatBase = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uPhase: { value: 0 },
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
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        float xFade = sin(vUv.x * 3.14159265);
        float yFade = sin(vUv.y * 3.14159265);
        float wisp = 0.5 + 0.5 * sin(vUv.x * 12.0 + uTime * 0.25 + uPhase) * cos(vUv.y * 6.0 - uTime * 0.18);
        float alpha = xFade * yFade * wisp * 0.085;
        gl_FragColor = vec4(0.91, 0.97, 0.94, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const radius = 24 + (i % 3) * 4.5;
    const ribbonGeo = new THREE.CylinderGeometry(radius, radius, 4.2, 24, 1, true, 0, 1.35);
    const mat = mistMatBase.clone();
    mat.uniforms.uTime = sharedUniforms.uTime;
    mat.uniforms.uPhase = { value: i * 1.3 };
    const ribbon = new THREE.Mesh(ribbonGeo, mat);
    ribbon.position.y = 0.2 + (i % 3) * 2.1;
    ribbon.rotation.y = angle;
    ribbon.userData = { baseAngle: angle, speed: 0.018 + (i % 2) * 0.008 };
    ribbon.renderOrder = 2;
    group.add(ribbon);
    mistRibbons.push(ribbon);
  }

  scene.add(group);

  return {
    group,
    update(t) {
      for (const r of mistRibbons) {
        r.rotation.y = r.userData.baseAngle + t * r.userData.speed;
      }
    },
  };
}
