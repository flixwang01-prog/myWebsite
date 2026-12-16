import * as THREE from 'three';

/**
 * Midsummer dusk sky dome + balanced warm-sunset / cool-twilight directional & ambient lighting.
 */
export function createEnvironment(scene) {
  const skyUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.74, 0.025, -0.67).normalize() },
  };

  const skyGeo = new THREE.SphereGeometry(165, 48, 32);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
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
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p *= 2.02;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float y = dir.y;
        float sunAlign = max(dot(dir, normalize(uSunDir)), 0.0);

        // Sky colors: peach orange -> coral pink -> sea-salt blue -> twilight indigo
        vec3 peach = vec3(1.0, 0.60, 0.41);
        vec3 coral = vec3(0.92, 0.49, 0.62);
        vec3 lavender = vec3(0.47, 0.54, 0.78);
        vec3 seaSalt = vec3(0.24, 0.46, 0.72);
        vec3 indigo = vec3(0.11, 0.17, 0.35);
        vec3 deepLower = vec3(0.09, 0.13, 0.25);

        vec3 col;
        if (y >= 0.0) {
          float t1 = smoothstep(0.0, 0.14, y);
          float t2 = smoothstep(0.09, 0.34, y);
          float t3 = smoothstep(0.28, 0.78, y);
          col = mix(coral, lavender, t1);
          col = mix(col, seaSalt, t2);
          col = mix(col, indigo, t3);
        } else {
          float tb = smoothstep(0.0, -0.35, y);
          col = mix(vec3(0.22, 0.29, 0.49), deepLower, tb);
        }

        // Warm sunset peach-orange glow concentrated toward the NW sunset horizon
        float horizonBand = exp(-abs(y - 0.015) * 9.0);
        float sunGlow = pow(sunAlign, 2.8) * horizonBand;
        float wideGlow = pow(sunAlign, 2.2) * smoothstep(0.26, -0.02, y);
        col = mix(col, peach, clamp(sunGlow * 0.95 + wideGlow * 0.42, 0.0, 1.0));

        // Crisp stylized anime dusk clouds across the mid-sky
        if (y > 0.015) {
          vec2 cloudUv = dir.xz / (y + 0.28) * 1.05 + vec2(uTime * 0.008, uTime * 0.004);
          float n = fbm(cloudUv);
          float n2 = fbm(cloudUv * 2.1 + vec2(4.2, 1.7));
          float shape = n * 0.72 + n2 * 0.28;
          float cloudMask = smoothstep(0.50, 0.56, shape) * smoothstep(0.02, 0.12, y) * smoothstep(0.82, 0.22, y);
          vec3 cloudShadow = vec3(0.39, 0.46, 0.71);
          vec3 cloudLit = mix(vec3(0.98, 0.65, 0.60), vec3(1.0, 0.80, 0.62), pow(sunAlign, 1.4));
          float litFactor = smoothstep(0.48, 0.64, shape + sunAlign * 0.25);
          vec3 cloudCol = mix(cloudShadow, cloudLit, litFactor);
          col = mix(col, cloudCol, cloudMask * 0.76);
        }

        // Subtle early-evening pinprick stars near zenith
        if (y > 0.32) {
          vec2 starCell = floor(dir.xz * 190.0 / (y + 0.5));
          float s = hash(starCell);
          if (s > 0.9945) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 1.7 + s * 100.0);
            col += vec3(0.92, 0.95, 1.0) * smoothstep(0.32, 0.65, y) * twinkle * 0.45;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.name = 'sky-dome';
  scene.add(skyMesh);

  // Subtle depth fog matching dusk horizon
  scene.fog = new THREE.FogExp2(0x3a4a75, 0.0042);

  // Ambient twilight hemisphere light
  const hemiLight = new THREE.HemisphereLight(0x7ca1db, 0x454d75, 1.02);
  scene.add(hemiLight);

  // Sunset Key DirectionalLight from NW horizon
  const sunKey = new THREE.DirectionalLight(0xffb180, 1.38);
  sunKey.position.set(-18, 10.5, -16);
  sunKey.castShadow = true;
  sunKey.shadow.mapSize.set(2048, 2048);
  sunKey.shadow.camera.left = -17;
  sunKey.shadow.camera.right = 17;
  sunKey.shadow.camera.top = 17;
  sunKey.shadow.camera.bottom = -17;
  sunKey.shadow.camera.near = 2;
  sunKey.shadow.camera.far = 56;
  sunKey.shadow.bias = -0.0004;
  sunKey.shadow.normalBias = 0.032;
  sunKey.shadow.radius = 2.4;
  scene.add(sunKey);

  // Cool Twilight Fill Light from SE front-right so the street corner reads cleanly
  const coolFill = new THREE.DirectionalLight(0x7fb5eb, 0.62);
  coolFill.position.set(17, 15, 18);
  scene.add(coolFill);

  // Gentle coral-peach bounce from SW
  const rimBounce = new THREE.DirectionalLight(0xf69a82, 0.34);
  rimBounce.position.set(-14, 5, 11);
  scene.add(rimBounce);

  return {
    update(time) {
      skyUniforms.uTime.value = time;
    },
  };
}
