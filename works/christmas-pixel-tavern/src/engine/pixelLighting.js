import * as THREE from 'three';
import {
  LAYER_STEP_Y,
  TREE_CENTER,
  gridToWorldX,
  gridToWorldZ,
} from '../config/layout.js';

/**
 * 工作室级「世界空间像素阶梯光影着色器」（完整 Linear -> sRGB 正确伽马工作流！）
 * - 修复了 Linear 空间输出漏编 sRGB 导致的暗部伽马压黑问题（引入 #include <colorspace_fragment>）
 * - 真正实现丝绒暖紫暗部 + 蜂蜜琥珀暖光池 + 窗外清冷冰蓝月光的高级电影级明暗对比
 */
export function createSharedLightUniforms() {
  const mkPos = (gx, layer, gz) =>
    new THREE.Vector3(gridToWorldX(gx), layer * LAYER_STEP_Y, gridToWorldZ(gz));

  return {
    uTime: { value: 0 },
    uWarmPos: {
      value: [
        mkPos(212, 44, 158),                     // 0: 东墙大壁炉（炽热橙金火光）
        mkPos(TREE_CENTER.x, 62, TREE_CENTER.z), // 1: 中央圣诞树金辉
        mkPos(68, 52, 82),                       // 2: 1F 吧台与发光三层酒墙
        mkPos(186, 54, 86),                      // 3: 1F 乐队演出舞台聚光灯
        mkPos(208, 118, 66),                     // 4: 2F 台球三盏绿罩吊灯
        mkPos(106, 114, 62),                     // 5: 2F 书架/麻将/钢琴暖灯
        mkPos(128, 114, 154),                    // 6: 中庭挑空锻铁烛火吊灯环
      ],
    },
    uWarmCol: {
      value: [
        new THREE.Color('#FF923C'), // 壁炉暖橙
        new THREE.Color('#FFD275'), // 圣诞树暖金
        new THREE.Color('#FFC062'), // 吧台琥珀
        new THREE.Color('#FFD98A'), // 舞台聚光
        new THREE.Color('#FFD478'), // 台球暖光
        new THREE.Color('#FFC66E'), // 二楼暖灯
        new THREE.Color('#FFCB70'), // 中庭吊灯暖光
      ],
    },
    uWarmRange: {
      value: [8.4, 7.2, 6.8, 6.8, 5.8, 6.4, 7.5],
    },
    uWarmBasePos: [
      mkPos(212, 44, 158),
      mkPos(TREE_CENTER.x, 62, TREE_CENTER.z),
      mkPos(68, 52, 82),
      mkPos(186, 54, 86),
      mkPos(208, 118, 66),
      mkPos(106, 114, 62),
      mkPos(128, 114, 154),
    ],
    uWarmSegIds: ['1F', '1F', '1F', '1F', '2F', '2F', '2F'],

    uCoolPos: {
      value: [
        mkPos(58, 116, 28),   // 2F 西北雪窗月光
        mkPos(178, 116, 28),  // 2F 东北雪窗月光
        mkPos(222, 56, 198),  // 1F 东墙南雪窗月光
        mkPos(190, 10, 108),  // B1 魔法冰泉冷蓝辉光
      ],
    },
    uCoolBasePos: [
      mkPos(58, 116, 28),
      mkPos(178, 116, 28),
      mkPos(222, 56, 198),
      mkPos(190, 10, 108),
    ],
    uCoolSegIds: ['2F', '2F', '1F', 'B1'],
  };
}

export function updateSharedLightUniforms(uniforms, elapsed, spriteStack) {
  uniforms.uTime.value = elapsed;
  for (let i = 0; i < uniforms.uWarmBasePos.length; i++) {
    const base = uniforms.uWarmBasePos[i];
    const offY = spriteStack.getSegmentExplodeOffset(uniforms.uWarmSegIds[i]);
    uniforms.uWarmPos.value[i].set(base.x, base.y + offY, base.z);
  }
  for (let i = 0; i < uniforms.uCoolBasePos.length; i++) {
    const base = uniforms.uCoolBasePos[i];
    const offY = spriteStack.getSegmentExplodeOffset(uniforms.uCoolSegIds[i]);
    uniforms.uCoolPos.value[i].set(base.x, base.y + offY, base.z);
  }
}

export function createPixelLitMaterial(texture, sharedUniforms, options = {}) {
  const isCharacter = !!options.isCharacter;

  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: texture },
      uUvOffset: { value: new THREE.Vector2(0, 0) },
      uUvRepeat: { value: new THREE.Vector2(texture.repeat.x || 1, texture.repeat.y || 1) },
      uTime: sharedUniforms.uTime,
      uWarmPos: sharedUniforms.uWarmPos,
      uWarmCol: sharedUniforms.uWarmCol,
      uWarmRange: sharedUniforms.uWarmRange,
      uCoolPos: sharedUniforms.uCoolPos,
      uIsChar: { value: isCharacter ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform vec2 uUvOffset;
      uniform vec2 uUvRepeat;
      void main() {
        vUv = uv * uUvRepeat + uUvOffset;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform vec3 uWarmPos[7];
      uniform vec3 uWarmCol[7];
      uniform float uWarmRange[7];
      uniform vec3 uCoolPos[4];
      uniform float uIsChar;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.5) discard;

        // 线性空间下识别自发光像素（烛芯、火焰、星芒、透亮冬窗）
        float luma = dot(tex.rgb, vec3(0.2126, 0.7152, 0.0722));
        float isEmissive = smoothstep(0.68, 0.88, luma);
        float isCoolWindow = smoothstep(0.28, 0.55, tex.b - tex.r * 0.65) * smoothstep(0.18, 0.45, tex.g);

        // 电影级明暗对比基底（压低全局底光至丝绒深紫夜色，让每个暖光源真正雕刻出光影层次！）
        vec3 lightAccum = vec3(0.27, 0.20, 0.34);
        float heightLift = clamp((vWorldPos.y + 0.5) * 0.018, 0.0, 0.11);
        lightAccum += vec3(heightLift * 0.85, heightLift * 0.72, heightLift * 0.65);

        // 7 组剧情暖光源（壁炉炽热橙火 + 吧台金灯 + 舞台聚光 + 台球绿罩灯 + 圣诞树暖辉）
        for (int i = 0; i < 7; i++) {
          vec3 d = vWorldPos - uWarmPos[i];
          d.y *= 1.18;
          float dist = length(d);
          float r = uWarmRange[i];
          if (dist < r) {
            float atten = 1.0 - (dist / r);
            atten = atten * atten;
            float qAtten = mix(atten, floor(atten * 8.0 + 0.4) / 8.0, 0.45);
            float flicker = (i == 0)
              ? (1.0 + 0.11 * sin(uTime * 7.2) + 0.05 * sin(uTime * 14.5))
              : (1.0 + 0.025 * sin(uTime * 3.5 + float(i) * 1.6));
            float strength = (i == 0) ? 1.15 : ((i == 1) ? 0.68 : 0.72);
            lightAccum += uWarmCol[i] * qAtten * strength * flicker;
          }
        }

        // 4 组雪窗冷蓝月光斜射与 B1 魔法冰泉（打造极致暖炉 vs 冷夜反差！）
        for (int j = 0; j < 4; j++) {
          vec3 d = vWorldPos - uCoolPos[j];
          d.y *= 1.05;
          float dist = length(d);
          float r = (j == 3) ? 6.2 : 5.4;
          if (dist < r) {
            float atten = 1.0 - (dist / r);
            atten = atten * atten;
            lightAccum += vec3(0.24, 0.56, 1.02) * atten * ((j == 3) ? 0.78 : 0.54);
          }
        }

        // 严格防过曝高光封顶，保留丰富暖色饱和度
        lightAccum = min(lightAccum, vec3(1.24, 1.08, 0.94));

        // 角色微微承接局部暖光与柔和轮廓提亮，立体融入氛围
        if (uIsChar > 0.5) {
          lightAccum = mix(lightAccum, vec3(1.06, 0.96, 0.88), 0.30);
        }

        vec3 litColor = tex.rgb * lightAccum;
        litColor += vec3(0.014, 0.006, 0.014);

        float keepBright = clamp(max(isEmissive * 0.86, isCoolWindow * 0.82), 0.0, 0.90);
        vec3 finalRgb = mix(litColor, tex.rgb * vec3(1.06, 1.02, 0.98), keepBright);

        gl_FragColor = vec4(finalRgb, 1.0);
        #include <colorspace_fragment>
      }
    `,
    side: THREE.DoubleSide,
    depthWrite: true,
    depthTest: true,
    transparent: false,
  });
}
