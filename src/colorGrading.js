import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { sharedUniforms } from './materials.js';

/**
 * Custom Japanese anime film color-grading post-processing pass:
 * split-toning (warm sunlit cream highlights / cool emerald-teal shadows),
 * filmic S-curve, vibrance, golden halation light leak, fine grain, vignette,
 * widescreen letterbox, and pine-black fade.
 */
export function createAnimeGradePass() {
  const shader = {
    uniforms: {
      tDiffuse: { value: null },
      uTime: sharedUniforms.uTime,
      uWarmth: { value: 0.0 },
      uSaturation: { value: 1.12 },
      uContrast: { value: 1.06 },
      uVignette: { value: 0.09 },
      uLetterbox: { value: 0.0 },
      uFade: { value: 0.0 },
      uLightLeak: { value: 0.0 },
      uGrain: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uWarmth;
      uniform float uSaturation;
      uniform float uContrast;
      uniform float uVignette;
      uniform float uLetterbox;
      uniform float uFade;
      uniform float uLightLeak;
      uniform float uGrain;
      varying vec2 vUv;

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
        vec4 texel = texture2D(tDiffuse, vUv);
        vec3 col = texel.rgb;

        // 1. Anime split-toning: cool jade-teal shadows, warm cream-gold highlights
        float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        float shadowW = 1.0 - smoothstep(0.08, 0.52, luma);
        float highW = smoothstep(0.42, 0.92, luma);

        vec3 coolShadow = vec3(0.84, 0.98, 1.04);
        vec3 warmHigh = vec3(1.06, 1.01, 0.90) + vec3(0.10, 0.04, -0.08) * uWarmth;
        col *= mix(vec3(1.0), coolShadow, shadowW * (0.24 - uWarmth * 0.35));
        col *= mix(vec3(1.0), warmHigh, highW * (0.32 + uWarmth * 0.65));

        // Subtle global warmth tint for golden-hour interior/outro shots
        col += vec3(0.06, 0.03, -0.04) * uWarmth * (0.35 + 0.65 * luma);

        // 2. Filmic S-curve contrast & perceptual saturation boost
        col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.4);
        float newLuma = dot(col, vec3(0.2126, 0.7152, 0.0722));
        col = mix(vec3(newLuma), col, uSaturation);

        // 3. Directional warm golden sunlight halation / light-leak veil from upper-right
        if (uLightLeak > 0.001) {
          vec2 leakOrigin = vec2(0.86, 0.84);
          float dLeak = length((vUv - leakOrigin) * vec2(1.0, 0.75));
          float leakGlow = exp(-dLeak * 2.15) * (0.75 + 0.25 * sin(uTime * 1.4));
          col += vec3(1.0, 0.84, 0.52) * leakGlow * uLightLeak;
        }

        // 4. Delicate animated fine film grain
        if (uGrain > 0.0001) {
          float g = hash12(vUv * 1920.0 + fract(uTime * 23.17) * 100.0) - 0.5;
          col += g * uGrain;
        }

        // 5. Smooth optical elliptical vignette
        vec2 distUv = (vUv - 0.5) * vec2(1.18, 1.0);
        float vig = smoothstep(0.32, 0.86, length(distUv));
        col *= 1.0 - vig * uVignette;

        // 6. Pine-charcoal fade for intro / dissolves / outro
        col = mix(col, vec3(0.03, 0.05, 0.045), clamp(uFade, 0.0, 1.0));

        // 7. Crisp 2.35:1 widescreen anime letterbox bars
        if (uLetterbox > 0.001) {
          if (vUv.y < uLetterbox || vUv.y > 1.0 - uLetterbox) {
            col = vec3(0.02, 0.032, 0.028);
          }
        }

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), texel.a);
      }
    `,
  };

  return new ShaderPass(shader);
}
