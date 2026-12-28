/**
 * 风吹花海设计（大师典藏版） - WebGL GLSL 着色器源码库
 * 升级亮点：
 * 1. 四时空动态氛围重着色（uAtmosphere: 0=晴日午后, 1=黄金日落, 2=星月萤火, 3=暴雨狂风）
 *    - 日落：橘粉晚霞 + 日照金山 + 炽烈琥珀金花浪高光；
 *    - 夜晚：午夜蓝星穹 + 银蓝月光花浪；
 *    - 暴雨：压顶乌云 + 闪电瞬时全谷照亮（uLightningFlash）；
 * 2. 鼠标“手绘一阵风”实时交互（uCursorPos / uCursorVel / uCursorActive）：
 *    - 指针滑过花海时，局部荡开方向性旋风弯曲与通透高亮光晕！
 */
(function (global) {
  'use strict';

  const QUAD_VERT = `
    attribute vec2 aPos;
    attribute vec2 aUv;
    varying vec2 vUv;
    void main() {
      vUv = aUv;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  // 背景 + 小河风吹波光 + 流云投影 + 四时空氛围与闪电
  const BG_RIVER_FRAG = `
    precision mediump float;
    varying vec2 vUv;
    uniform sampler2D uBgTex;
    uniform sampler2D uRiverMaskTex;
    uniform vec2 uTexSize;
    uniform float uTime;
    uniform float uWindStrength;
    uniform float uCloudPhase;
    uniform int uAtmosphere;      // 0=晴日, 1=日落, 2=星夜, 3=暴雨
    uniform float uLightningFlash;

    vec3 gradeAtmosphere(vec3 col, vec2 uv) {
      float isSky = 1.0 - smoothstep(0.11, 0.21, uv.y);
      if (uAtmosphere == 1) {
        // 黄金日落：天际渐变橘金晚霞，大地染暖琥珀光
        vec3 sunsetSky = mix(vec3(0.42, 0.24, 0.48), vec3(0.99, 0.56, 0.26), smoothstep(0.0, 0.19, uv.y));
        sunsetSky = mix(sunsetSky, vec3(1.0, 0.84, 0.44), smoothstep(0.11, 0.19, uv.y));
        vec3 warmLand = col * vec3(1.08, 0.87, 0.72) + vec3(0.05, 0.015, 0.0);
        return mix(warmLand, mix(col, sunsetSky, 0.78), isSky);
      } else if (uAtmosphere == 2) {
        // 星月萤火之夜：深邃午夜蓝星穹 + 静谧月色大地
        vec3 nightSky = mix(vec3(0.04, 0.07, 0.18), vec3(0.11, 0.18, 0.34), smoothstep(0.0, 0.20, uv.y));
        vec3 moonLand = col * vec3(0.36, 0.46, 0.70) + vec3(0.01, 0.02, 0.05);
        return mix(moonLand, mix(col * 0.22, nightSky, 0.86), isSky);
      } else if (uAtmosphere == 3) {
        // 暴雨狂风：阴沉铁青天幕 + 湿润深翠大地
        vec3 stormSky = mix(vec3(0.14, 0.19, 0.27), vec3(0.30, 0.37, 0.46), smoothstep(0.0, 0.20, uv.y));
        vec3 wetLand = col * vec3(0.68, 0.75, 0.84);
        return mix(wetLand, mix(col * 0.4, stormSky, 0.82), isSky);
      }
      return col;
    }

    void main() {
      vec4 base = texture2D(uBgTex, vUv);
      float isRiver = texture2D(uRiverMaskTex, vUv).r;

      // 河面像素级风吹水波与白沫反光
      if (isRiver > 0.5) {
        vec2 pxCoord = floor(vUv * uTexSize);
        float speed = 2.0 + uWindStrength * 5.0;
        float w1 = sin(pxCoord.x * 0.24 - uTime * speed + pxCoord.y * 0.72);
        float w2 = sin(pxCoord.x * 0.11 - uTime * speed * 0.65 - pxCoord.y * 0.5);
        float glint = step(0.80, w1) * step(0.25, w2);
        float foam = step(0.92, w1 * w2);
        vec3 glintCol = uAtmosphere == 1 ? vec3(1.0, 0.86, 0.54)
                      : uAtmosphere == 2 ? vec3(0.72, 0.88, 1.0)
                      : vec3(0.86, 0.97, 1.0);
        base.rgb = mix(base.rgb, glintCol, glint * (0.38 + 0.42 * uWindStrength));
        base.rgb = mix(base.rgb, vec3(1.0), foam * (0.28 + 0.55 * uWindStrength));
      }

      // 动态流云投影
      if (vUv.y > 0.16) {
        float c1 = sin(vUv.x * 4.2 + vUv.y * 1.6 - uCloudPhase);
        float c2 = sin(vUv.x * 7.5 - vUv.y * 2.1 - uCloudPhase * 1.35);
        float cloudShadow = smoothstep(0.45, 0.95, (c1 * 0.6 + c2 * 0.4));
        base.rgb *= mix(1.0, 0.88, cloudShadow * 0.78);
      }

      base.rgb = gradeAtmosphere(base.rgb, vUv);

      // 暴雨闪电瞬时照亮
      if (uLightningFlash > 0.01) {
        base.rgb += vec3(0.72, 0.82, 1.0) * uLightningFlash * 0.62;
      }

      gl_FragColor = base;
    }
  `;

  /**
   * 核心单图风吹弯曲、波峰高亮、四时空光影与鼠标手绘风场着色器
   */
  const WIND_SWAY_FRAG = `
    precision mediump float;
    varying vec2 vUv;

    uniform sampler2D uColorTex;
    uniform sampler2D uMaskTex;
    uniform vec2 uTexSize;

    uniform float uTime;
    uniform float uWindStrength;
    uniform float uGustPhase;
    uniform float uCloudPhase;
    uniform float uMaxAmpPx;
    uniform float uArcDroop;
    uniform float uHighlightIntensity;
    uniform float uRigidShiftTest;
    uniform float uEnableBlockJitter;
    uniform float uEnableWave;
    uniform float uPixelSnap;
    uniform vec2 uBlockGrid;
    uniform int uDebugView;
    uniform int uAtmosphere;
    uniform float uLightningFlash;

    // 鼠标手绘局部风场交互
    uniform vec2 uCursorUv;
    uniform vec2 uCursorVel;
    uniform float uCursorActive;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float smoothBlockOffset(vec2 uv) {
      vec2 gv = uv * uBlockGrid;
      vec2 id = floor(gv);
      vec2 f = smoothstep(0.15, 0.85, fract(gv));
      float a = hash21(id);
      float b = hash21(id + vec2(1.0, 0.0));
      float c = hash21(id + vec2(0.0, 1.0));
      float d = hash21(id + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    void main() {
      float mask = texture2D(uMaskTex, vUv).r;

      if (uDebugView == 1) {
        gl_FragColor = vec4(vec3(mask), 1.0);
        return;
      }

      if (uRigidShiftTest > 0.5) {
        float shiftPx = sin(uTime * 2.6) * (8.0 + uWindStrength * 14.0);
        if (uPixelSnap > 0.5) shiftPx = floor(shiftPx + 0.5);
        vec2 sampleUv = vUv - vec2(shiftPx / uTexSize.x, 0.0);
        if (sampleUv.x < 0.0 || sampleUv.x > 1.0 || sampleUv.y < 0.0 || sampleUv.y > 1.0) {
          gl_FragColor = vec4(0.0);
          return;
        }
        gl_FragColor = texture2D(uColorTex, sampleUv);
        return;
      }

      float blockDelay = smoothBlockOffset(vUv) * 4.2 * uEnableBlockJitter;
      float diagCoord = vUv.x * 8.4 + vUv.y * 2.6;
      float travelDelay = diagCoord * uEnableWave;

      float waveSpeed = 2.6 + uWindStrength * 3.5;
      float phase = uTime * waveSpeed - travelDelay + blockDelay;
      float primaryWave = sin(phase);
      float flutter = sin(phase * 2.35 + 1.4) * 0.22;

      float gustCoord = (vUv.x * 5.2 + vUv.y * 1.95) * uEnableWave;
      float gustRaw = 0.5 + 0.5 * sin(uGustPhase * 1.35 - gustCoord);
      float gustBand = pow(gustRaw, 2.2);
      float gustSub = pow(0.5 + 0.5 * sin(uGustPhase * 2.15 - gustCoord * 1.65 + 1.2), 3.0);
      float combinedGust = clamp(gustBand * 0.85 + gustSub * 0.45, 0.0, 1.0);

      float windLean = 0.40 * pow(uWindStrength, 1.1);
      float swayFactor = windLean
        + (0.44 * primaryWave + flutter + combinedGust * 0.62) * (0.32 + 0.68 * uWindStrength);
      float dxPx = mask * uWindStrength * swayFactor * uMaxAmpPx;
      float dyPx = (dxPx * dxPx) * uArcDroop / max(1.0, uMaxAmpPx);

      // 鼠标“手绘一阵风”局部旋风涟漪与推力
      float cursorHalo = 0.0;
      if (uCursorActive > 0.01) {
        vec2 diff = (vUv - uCursorUv) * vec2(uTexSize.x / uTexSize.y, 1.0);
        float dist = length(diff);
        float radius = 0.19;
        float influence = exp(-(dist * dist) / (radius * radius * 0.32)) * uCursorActive;
        float ripple = sin(dist * 34.0 - uTime * 13.0) * 0.45 + 0.55;
        vec2 pushDir = length(uCursorVel) > 0.05
          ? normalize(uCursorVel)
          : (dist > 0.001 ? normalize(diff) : vec2(1.0, 0.0));
        float burstPx = influence * mask * (4.5 + min(6.5, length(uCursorVel) * 0.45)) * ripple;
        dxPx += pushDir.x * burstPx;
        dyPx += abs(burstPx) * 0.16;
        cursorHalo = influence * smoothstep(0.25, 0.95, mask);
      }

      if (uPixelSnap > 0.5) {
        dxPx = floor(dxPx + 0.5);
        dyPx = floor(dyPx + 0.5);
      }

      vec2 sampleUv = vUv - vec2(dxPx / uTexSize.x, dyPx / uTexSize.y);
      vec4 col = vec4(0.0);
      if (sampleUv.x >= 0.0 && sampleUv.x <= 1.0 && sampleUv.y >= 0.0 && sampleUv.y <= 1.0) {
        col = texture2D(uColorTex, sampleUv);
      }

      if (col.a > 0.08) {
        // 先套用四时空基础色调
        if (uAtmosphere == 1) {
          col.rgb = col.rgb * vec3(1.08, 0.88, 0.72) + vec3(0.05, 0.015, 0.0);
        } else if (uAtmosphere == 2) {
          col.rgb = col.rgb * vec3(0.38, 0.48, 0.74) + vec3(0.01, 0.02, 0.05);
        } else if (uAtmosphere == 3) {
          col.rgb = col.rgb * vec3(0.70, 0.78, 0.88);
        }

        float headFactor = smoothstep(0.22, 0.96, mask);
        float waveCrest = smoothstep(-0.15, 0.95, primaryWave);
        float windEnergy = smoothstep(0.04, 0.95, uWindStrength);

        // 根据时空切换风浪波峰高光色（晴日暖金白 / 日落炽琥珀金 / 夜晚银月蓝 / 暴雨冷银白）
        vec3 crestTint = uAtmosphere == 1 ? vec3(0.36, 0.22, 0.06)
                       : uAtmosphere == 2 ? vec3(0.16, 0.26, 0.44)
                       : uAtmosphere == 3 ? vec3(0.22, 0.28, 0.36)
                       : vec3(0.25, 0.23, 0.13);

        if (uHighlightIntensity > 0.01 && uEnableWave > 0.5) {
          float crestGlow = (combinedGust * 0.84 + waveCrest * 0.38) * headFactor * windEnergy * uHighlightIntensity;
          float specularEdge = pow(gustBand, 3.5) * smoothstep(0.62, 1.0, mask) * windEnergy * uHighlightIntensity;
          float trough = (1.0 - combinedGust) * (1.0 - waveCrest) * headFactor * windEnergy * 0.15 * uHighlightIntensity;

          col.rgb *= (1.0 - trough);
          col.rgb = mix(col.rgb, col.rgb * 1.24 + crestTint, clamp(crestGlow * 0.80, 0.0, 0.85));
          col.rgb += (crestTint * 1.35) * specularEdge * 0.58;
        }

        // 鼠标手绘风场高亮光晕
        if (cursorHalo > 0.01) {
          col.rgb += (crestTint + vec3(0.18, 0.18, 0.12)) * cursorHalo * 0.85;
        }

        // 流云柔和投影
        float c1 = sin(vUv.x * 4.2 + vUv.y * 1.6 - uCloudPhase);
        float c2 = sin(vUv.x * 7.5 - vUv.y * 2.1 - uCloudPhase * 1.35);
        float cloudShadow = smoothstep(0.45, 0.95, (c1 * 0.6 + c2 * 0.4));
        col.rgb *= mix(1.0, 0.88, cloudShadow * 0.72);

        // 暴雨闪电瞬间照亮
        if (uLightningFlash > 0.01) {
          col.rgb += vec3(0.65, 0.78, 1.0) * uLightningFlash * 0.55;
        }
      }

      if (uDebugView == 2) {
        if (abs(vUv.x - 0.5) < 2.0 / uTexSize.x) {
          gl_FragColor = vec4(1.0, 0.85, 0.25, 1.0);
          return;
        }
        if (vUv.x > 0.5) {
          gl_FragColor = vec4(vec3(mask), 1.0);
          return;
        }
      }

      if (uDebugView == 3 && col.a > 0.05) {
        vec2 cellId = floor(vUv * uBlockGrid);
        float rawBlock = hash21(cellId);
        vec3 heat = mix(vec3(0.14, 0.55, 0.95), vec3(0.98, 0.68, 0.16), rawBlock);
        heat = mix(heat, vec3(1.0, 0.96, 0.58), combinedGust * 0.72);
        col.rgb = mix(col.rgb, heat, 0.62 * max(0.3, mask));
      }

      gl_FragColor = col;
    }
  `;

  global.FlowerSeaShaders = {
    QUAD_VERT,
    BG_RIVER_FRAG,
    WIND_SWAY_FRAG,
  };
})(window);
