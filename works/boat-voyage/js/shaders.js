// 3.5 工作室级原生 WebGPU WGSL 着色器
// 专项升级：512×512 高清船体开尔文波与尾流、海底水生植物暗流摇曳动画、双层 Voronoi 锐利焦散、双 512px 海洋摆线纹理 + GGX 微表面高光

// =========================================================================
// 1. GPU Compute Shader：512×512 高清 2D 浅水波方程（清晰开尔文 V 形尾迹 + 船尾曝气泡沫带）
// =========================================================================
export const FLUID_COMPUTE_WGSL = /* wgsl */ `
struct SimParams {
  gridAndWorld: vec4<f32>,
  boatPosYaw:   vec4<f32>,
  boatVelSpeed: vec4<f32>,
  pointerImp:   vec4<f32>,
  shipPosYaw:   vec4<f32>,
  shipVelInfo:  vec4<f32>,
  buoy0:        vec4<f32>,
  trailBuoy:    vec4<f32>,
};

@group(0) @binding(0) var<uniform> params: SimParams;
@group(0) @binding(1) var<storage, read> stateIn: array<vec4<f32>>;
@group(0) @binding(2) var<storage, read_write> stateOut: array<vec4<f32>>;

fn idxAt(x: i32, y: i32, n: i32) -> i32 {
  return clamp(y, 0, n - 1) * n + clamp(x, 0, n - 1);
}

@compute @workgroup_size(8, 8, 1)
fn cs_fluid(@builtin(global_invocation_id) gid: vec3<u32>) {
  let n = i32(params.gridAndWorld.x);
  let ix = i32(gid.x);
  let iy = i32(gid.y);
  if (ix >= n || iy >= n) { return; }

  let idx = iy * n + ix;
  let cur = stateIn[idx];
  if (cur.w > 0.5) {
    stateOut[idx] = vec4<f32>(0.0, 0.0, 0.0, 1.0);
    return;
  }

  let hC = cur.x;
  let vC = cur.y;
  let foamC = cur.z;

  let sL  = stateIn[idxAt(ix - 1, iy, n)];
  let sR  = stateIn[idxAt(ix + 1, iy, n)];
  let sD  = stateIn[idxAt(ix, iy - 1, n)];
  let sU  = stateIn[idxAt(ix, iy + 1, n)];
  let sLD = stateIn[idxAt(ix - 1, iy - 1, n)];
  let sRD = stateIn[idxAt(ix + 1, iy - 1, n)];
  let sLU = stateIn[idxAt(ix - 1, iy + 1, n)];
  let sRU = stateIn[idxAt(ix + 1, iy + 1, n)];

  let hL  = select(sL.x,  hC, sL.w  > 0.5);
  let hR  = select(sR.x,  hC, sR.w  > 0.5);
  let hD  = select(sD.x,  hC, sD.w  > 0.5);
  let hU  = select(sU.x,  hC, sU.w  > 0.5);
  let hLD = select(sLD.x, hC, sLD.w > 0.5);
  let hRD = select(sRD.x, hC, sRD.w > 0.5);
  let hLU = select(sLU.x, hC, sLU.w > 0.5);
  let hRU = select(sRU.x, hC, sRU.w > 0.5);

  let lap = 0.20 * (hL + hR + hD + hU) + 0.05 * (hLD + hRD + hLU + hRU) - hC;

  // 物理校准的 512×512 浅水波方程：优雅细腻的 V 形开尔文涟漪，杜绝船侧巨浪翻涌与岸边回波叠加！
  let nearSolid = max(max(sL.w, sR.w), max(sD.w, sU.w));
  let shoreAbsorb = mix(1.0, 0.94, nearSolid);
  var vNew = vC + lap * 0.42;

  let fx = f32(ix) / f32(n - 1);
  let fy = f32(iy) / f32(n - 1);
  let sponge = smoothstep(0.0, 0.075, min(min(fx, 1.0 - fx), min(fy, 1.0 - fy)));
  vNew *= mix(0.84, 0.984, sponge) * shoreAbsorb;

  let avgH = 0.25 * (hL + hR + hD + hU);
  var hNew = (mix(hC, avgH, 0.018) + vNew * 0.40) * mix(0.88, 0.987, sponge) * shoreAbsorb;

  let avgFoam = 0.25 * (sL.z + sR.z + sD.z + sU.z);
  var foamNew = mix(foamC, avgFoam, 0.06) * 0.952;

  let worldSize = params.gridAndWorld.y;
  let wx = ((f32(ix) + 0.5) / f32(n) - 0.5) * worldSize;
  let wz = ((f32(iy) + 0.5) / f32(n) - 0.5) * worldSize;
  let t = params.gridAndWorld.w;

  // --- 1. 主角小拖船物理比例偶极子排波（严格随航速缩放，柔顺逼真、绝不淹没船舷！） ---
  {
    let dxB = wx - params.boatPosYaw.x;
    let dzB = wz - params.boatPosYaw.y;
    let sinY = params.boatPosYaw.z;
    let cosY = params.boatPosYaw.w;
    let localZ = dxB * sinY + dzB * cosY;
    let localX = dxB * cosY - dzB * sinY;
    let absSpd = abs(params.boatVelSpeed.z);
    // 静止时近乎平静，航行时按真实航速柔顺激发 V 形开尔文波纹
    let spdFactor = clamp(absSpd / 4.2, 0.04, 1.15);

    // 1a. 船头尖端柔和正压破浪峰（激发优雅外扩的 V 形开尔文首波）
    let bowDist = length(vec2<f32>(localX * 1.42, (localZ - 1.58) * 1.18));
    if (bowDist < 1.30) {
      let w = exp(-bowDist * bowDist * 3.5);
      vNew += w * 0.032 * spdFactor;
      foamNew = max(foamNew, w * 0.34 * spdFactor);
    }

    // 1b. 左右船肩细微发散波纹激励
    let shoulderR = length(vec2<f32>((localX - 0.88) * 1.50, (localZ - 0.55) * 1.15));
    let shoulderL = length(vec2<f32>((localX + 0.88) * 1.50, (localZ - 0.55) * 1.15));
    if (shoulderR < 1.05) {
      vNew += exp(-shoulderR * shoulderR * 3.8) * 0.014 * spdFactor;
    }
    if (shoulderL < 1.05) {
      vNew += exp(-shoulderL * shoulderL * 3.8) * 0.014 * spdFactor;
    }

    // 1c. 船体中后腹平衡负压微谷（与船头正压体积精确抵消，保持水平面零漂移）
    let hullDist = length(vec2<f32>(localX * 1.02, (localZ + 0.35) * 0.68));
    if (hullDist < 1.65) {
      vNew -= exp(-hullDist * hullDist * 2.2) * 0.025 * spdFactor;
    }

    // 1d. 船尾螺旋桨柔和尾迹涟漪 + 丝缕气泡尾流带
    let sternDist = length(vec2<f32>(localX * 1.55, (localZ + 1.90) * 0.96));
    if (sternDist < 1.50) {
      let w = exp(-sternDist * sternDist * 2.8);
      let osc = sin(t * 9.5 + localZ * 3.6);
      vNew += w * osc * 0.011 * spdFactor;
      let pulse = osc * 0.5 + 0.5;
      foamNew = clamp(foamNew + w * (0.24 + 0.20 * pulse) * clamp(spdFactor, 0.12, 1.15), 0.0, 1.05);
    }
  }

  // --- 2. 集装箱货轮稳重排波与尾迹 ---
  if (params.shipVelInfo.w > 0.5) {
    let dxS = wx - params.shipPosYaw.x;
    let dzS = wz - params.shipPosYaw.y;
    let sSin = params.shipPosYaw.z;
    let sCos = params.shipPosYaw.w;
    let slZ = dxS * sSin + dzS * sCos;
    let slX = dxS * sCos - dzS * sSin;
    let sSpd = clamp(params.shipVelInfo.z / 3.2, 0.03, 1.05);

    let sBow = length(vec2<f32>(slX * 0.78, (slZ - 4.15) * 0.76));
    if (sBow < 2.1) {
      let w = exp(-sBow * sBow * 1.75);
      vNew += w * 0.024 * sSpd;
      foamNew = max(foamNew, w * 0.35 * sSpd);
    }
    let sStern = length(vec2<f32>(slX * 0.76, (slZ + 3.60) * 0.68));
    if (sStern < 2.2) {
      let w = exp(-sStern * sStern * 1.65);
      vNew -= w * 0.020 * sSpd;
      foamNew = max(foamNew, w * 0.32 * sSpd);
    }
  }

  // --- 3. 船尾小浮标与航道浮标微涟漪 ---
  let tbDist = length(vec2<f32>(wx - params.trailBuoy.x, wz - params.trailBuoy.y));
  if (tbDist < 0.72) {
    let w = exp(-tbDist * tbDist * 6.5);
    vNew += w * 0.010 * clamp(params.trailBuoy.z / 4.0, 0.05, 0.9);
    foamNew = max(foamNew, w * 0.22);
  }
  let b0d = length(vec2<f32>(wx - params.buoy0.x, wz - params.buoy0.y));
  if (b0d < 0.90) {
    vNew += exp(-b0d * b0d * 5.2) * sin(t * 2.6 + params.buoy0.w) * 0.006;
  }

  // --- 4. 鼠标交互点击/划水造浪 ---
  let ptrStr = params.pointerImp.z;
  if (abs(ptrStr) > 0.001) {
    let pd = length(vec2<f32>(wx - params.pointerImp.x, wz - params.pointerImp.y));
    let rad = max(params.pointerImp.w, 0.65);
    if (pd < rad * 2.5) {
      let w = exp(-(pd * pd) / (rad * rad * 0.50));
      vNew += w * ptrStr * 0.24;
      foamNew = max(foamNew, w * min(abs(ptrStr) * 0.6, 0.38));
    }
  }

  stateOut[idx] = vec4<f32>(clamp(hNew, -0.22, 0.22), clamp(vNew, -0.32, 0.32), foamNew, 0.0);
}
`;

// =========================================================================
// 2. 公共场景 Uniform 定义（208 float = 832 字节）
// =========================================================================
const COMMON_SCENE_UNIFORM_WGSL = /* wgsl */ `
struct SceneUniforms {
  viewProj:      mat4x4<f32>,
  reflViewProj:  mat4x4<f32>,
  lightViewProj: mat4x4<f32>,
  invViewProj:   mat4x4<f32>,

  cameraPos:     vec4<f32>,
  sunDir:        vec4<f32>,
  sunColor:      vec4<f32>,
  skyZenith:     vec4<f32>,
  skyHorizon:    vec4<f32>,
  waterShallow:  vec4<f32>,
  waterDeep:     vec4<f32>,
  clipParams:    vec4<f32>,
  dofParams:     vec4<f32>,
  spotPosDir:    vec4<f32>,
  spotForward:   vec4<f32>,
  waypointInfo:  vec4<f32>,

  pointPos:      array<vec4<f32>, 12>,
  pointCol:      array<vec4<f32>, 12>,
};

struct ModelUniforms {
  model:     mat4x4<f32>,
  tintAndFx: vec4<f32>,
};

fn evaluateSky(dir: vec3<f32>, sunDir: vec3<f32>, zenith: vec3<f32>, horizon: vec3<f32>, sunCol: vec3<f32>, nightFactor: f32) -> vec3<f32> {
  let d = normalize(dir);
  let upT = pow(clamp(d.y * 0.9 + 0.1, 0.0, 1.0), 0.65);
  var sky = mix(horizon, zenith, upT);
  sky += horizon * exp(-abs(d.y) * 5.2) * 0.22;
  let sunDot = max(dot(d, sunDir), 0.0);
  sky += sunCol * (pow(sunDot, 12.0) * mix(0.32, 0.12, nightFactor) + pow(sunDot, 180.0) * mix(1.4, 0.6, nightFactor));
  return sky;
}
`;

// =========================================================================
// 3. 阴影深度着色器
// =========================================================================
export const SHADOW_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(1) @binding(0) var<uniform> obj: ModelUniforms;

struct VsIn { @location(0) pos: vec3<f32>, };

@vertex
fn vs_shadow(in: VsIn) -> @builtin(position) vec4<f32> {
  var lp = in.pos;
  if (obj.tintAndFx.w < -5.0) {
    let phase = -(obj.tintAndFx.w + 10.0);
    let wing = max(abs(lp.x) - 0.16, 0.0);
    lp.y += pow(wing, 1.32) * sin(scene.cameraPos.w * 6.2 + phase) * 0.34;
  }
  return scene.lightViewProj * (obj.model * vec4<f32>(lp, 1.0));
}
`;

// =========================================================================
// 4. 黄金时刻 PBR 场景着色器（含海底水生植物暗流摇曳动画 + 双层 Voronoi 真实水底焦散！）
// =========================================================================
export const SCENE_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(0) @binding(1) var shadowMap: texture_depth_2d;
@group(0) @binding(2) var shadowSampler: sampler_comparison;
@group(0) @binding(3) var oceanWaveTex: texture_2d<f32>;
@group(0) @binding(4) var repeatSampler: sampler;
@group(1) @binding(0) var<uniform> obj: ModelUniforms;

struct VsIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) mat: vec3<f32>,
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) worldNormal: vec3<f32>,
  @location(2) color: vec3<f32>,
  @location(3) mat: vec3<f32>,
};

@vertex
fn vs_scene(in: VsIn) -> VsOut {
  var out: VsOut;
  var lp = in.pos;
  var ln = in.normal;
  let time = scene.cameraPos.w;

  // 1. 海鸥与鹈鹕优雅曲面振翅动画
  if (obj.tintAndFx.w < -5.0) {
    let phase = -(obj.tintAndFx.w + 10.0);
    let wing = max(abs(lp.x) - 0.16, 0.0);
    let flap = sin(time * 6.2 + phase);
    lp.y += pow(wing, 1.32) * flap * 0.34;
    ln = normalize(ln + vec3<f32>(-sign(lp.x) * flap * 0.25 * clamp(wing, 0.0, 1.0), 0.0, 0.0));
  }

  var wp = (obj.model * vec4<f32>(lp, 1.0)).xyz;

  // 2. 水下海带、海草、海葵触手与柳珊瑚随海底暗流轻盈摇曳！（mat.y ∈ [20..29]）
  if (in.mat.y >= 19.5) {
    let sway = clamp((in.mat.y - 20.0) * 0.048, 0.0, 0.32);
    let currentX = sin(time * 2.1 + wp.z * 0.85 + wp.y * 2.4) * 0.72 + sin(time * 3.7 - wp.x * 1.2) * 0.28;
    let currentZ = cos(time * 1.7 + wp.x * 0.90 + wp.y * 2.0) * 0.72 + cos(time * 3.1 + wp.z * 1.1) * 0.28;
    wp.x += currentX * sway;
    wp.z += currentZ * sway * 0.85;
    wp.y -= abs(currentX) * sway * 0.18; // 弯曲时自然略微低头，保持叶长守恒！
  }

  out.worldPos = wp;
  out.clipPos = scene.viewProj * vec4<f32>(wp, 1.0);
  let nMat = mat3x3<f32>(obj.model[0].xyz, obj.model[1].xyz, obj.model[2].xyz);
  out.worldNormal = normalize(nMat * ln);
  out.color = in.color * obj.tintAndFx.rgb;
  out.mat = in.mat;
  return out;
}

@fragment
fn fs_scene(in: VsOut) -> @location(0) vec4<f32> {
  if (scene.clipParams.x > 0.5 && in.worldPos.y < scene.clipParams.y) { discard; }

  let N = normalize(in.worldNormal);
  let V = normalize(scene.cameraPos.xyz - in.worldPos);
  let L = normalize(scene.sunDir.xyz);
  let time = scene.cameraPos.w;
  let nightFactor = scene.sunDir.w;

  // --- 3x3 PCF 柔和暖影 ---
  let lightClip = scene.lightViewProj * vec4<f32>(in.worldPos + N * 0.055, 1.0);
  let lightNdc = lightClip.xyz / lightClip.w;
  let shadowUV = vec2<f32>(lightNdc.x * 0.5 + 0.5, 0.5 - lightNdc.y * 0.5);
  let inShadowBounds = shadowUV.x >= 0.01 && shadowUV.x <= 0.99 && shadowUV.y >= 0.01 && shadowUV.y <= 0.99 && lightNdc.z >= 0.0 && lightNdc.z <= 1.0;
  let cmpZ = clamp(lightNdc.z - 0.0014, 0.0, 1.0);
  let texel = 1.0 / 2048.0;

  var shadowSum = 0.0;
  for (var dy = -1; dy <= 1; dy++) {
    for (var dx = -1; dx <= 1; dx++) {
      let uv = clamp(shadowUV + vec2<f32>(f32(dx), f32(dy)) * texel * 1.45, vec2<f32>(0.0), vec2<f32>(1.0));
      shadowSum += textureSampleCompare(shadowMap, shadowSampler, uv, cmpZ);
    }
  }
  let shadow = select(1.0, shadowSum / 9.0, inShadowBounds);

  var albedo = in.color;
  let rough = clamp(in.mat.x, 0.10, 0.98);
  let emissiveVal = in.mat.y;
  let ao = pow(clamp(in.mat.z, 0.40, 1.0), 1.40);

  let microSeed = fract(sin(dot(floor(in.worldPos.xz * 26.0), vec2<f32>(127.1, 311.7))) * 43758.5453);
  let microGrain = (microSeed - 0.5) * 0.055 * smoothstep(0.55, 0.92, rough);
  albedo = clamp(albedo * (1.0 + microGrain), vec3<f32>(0.01), vec3<f32>(1.0));

  var emissiveColor = vec3<f32>(0.0);
  if (emissiveVal >= 19.5) {
    // 水下有机水草/海带/海葵：带微妙植物透光次表面感，非自发光霓虹
    let sssPlant = max(dot(V, -L), 0.0) * 0.25 + 0.08;
    emissiveColor = albedo * sssPlant * mix(0.45, 0.12, nightFactor);
  } else if (emissiveVal >= 10.0) {
    let dayGlass = vec3<f32>(0.07, 0.44, 0.42);
    let warmGlass = vec3<f32>(1.0, 0.68, 0.26);
    let blend = smoothstep(0.18, 0.62, nightFactor);
    albedo = mix(dayGlass, warmGlass, blend);
    emissiveColor = mix(vec3<f32>(0.04, 0.24, 0.23), vec3<f32>(2.2, 1.38, 0.48), blend);
  } else if (emissiveVal > 0.01) {
    let emScale = select(max(obj.tintAndFx.w, 1.0), 1.0, obj.tintAndFx.w < -5.0);
    let boost = mix(0.58, 1.65, nightFactor) * emScale;
    emissiveColor = albedo * emissiveVal * boost;
  }

  let rawNdl = dot(N, L);
  let ndl = max(rawNdl, 0.0);
  let wrapNdl = max((rawNdl + 0.16) / 1.16, 0.0);
  let H = normalize(L + V);
  let specPow = mix(56.0, 10.0, rough);
  let spec = pow(max(dot(N, H), 0.0), specPow) * mix(0.26, 0.025, rough) * ndl;

  let shadowFactor = mix(0.28, 1.0, shadow);
  let direct = scene.sunColor.rgb * (albedo * wrapNdl * 0.88 + vec3<f32>(spec)) * shadowFactor;

  let upMix = N.y * 0.5 + 0.5;
  let waterBounce = mix(scene.waterShallow.rgb, scene.waterDeep.rgb, 0.42) * mix(0.52, 0.24, nightFactor);
  let skyAmbient = mix(scene.skyHorizon.rgb, scene.skyZenith.rgb, 0.55) * mix(0.42, 0.28, nightFactor);
  let hemi = mix(waterBounce, skyAmbient, upMix) * albedo * ao;

  let rim = pow(1.0 - max(dot(N, V), 0.0), 3.6) * (0.12 + 0.10 * upMix) * shadowFactor;
  let rimCol = scene.sunColor.rgb * rim * albedo * 0.62;

  var color = direct + hemi + rimCol + emissiveColor;

  for (var i = 0; i < 12; i++) {
    let pCol = scene.pointCol[i];
    if (pCol.w <= 0.001) { continue; }
    let pPos = scene.pointPos[i];
    let Lvec = pPos.xyz - in.worldPos;
    let dist = length(Lvec);
    let radius = max(pPos.w, 0.5);
    if (dist >= radius) { continue; }
    let atten = 1.0 - dist / radius;
    let falloff = (atten * atten) / (1.0 + dist * dist * 0.11);
    let pL = Lvec / max(dist, 0.001);
    let pWrap = max((dot(N, pL) + 0.24) / 1.24, 0.0);
    let pH = normalize(pL + V);
    let pSpec = pow(max(dot(N, pH), 0.0), mix(36.0, 8.0, rough)) * (1.0 - rough * 0.7) * 0.24;
    color += pCol.rgb * pCol.w * falloff * (albedo * pWrap * 0.96 + vec3<f32>(pSpec));
  }

  if (scene.spotPosDir.w > 0.01) {
    let sVec = in.worldPos - scene.spotPosDir.xyz;
    let sDist = length(sVec);
    if (sDist > 0.2 && sDist < 26.0) {
      let sDir = sVec / sDist;
      let cone = smoothstep(0.84, 0.97, dot(sDir, normalize(scene.spotForward.xyz)));
      let sAtten = (1.0 - sDist / 26.0) * (1.0 - sDist / 26.0);
      color += vec3<f32>(1.0, 0.86, 0.60) * albedo * cone * sAtten * max(dot(N, -sDir), 0.14) * 2.2 * scene.spotPosDir.w;
    }
  }

  // 柔和自然的水底折射焦散（大尺度相乘干涉，只在浅水阳光下泛出温柔流动光斑，彻底告别细密蜂窝网！）
  let warp = vec2<f32>(sin(in.worldPos.z * 0.55 + time * 1.1), cos(in.worldPos.x * 0.55 - time * 0.9)) * 0.035;
  let cUv1 = in.worldPos.xz * 0.055 + warp + vec2<f32>(time * 0.018, -time * 0.014);
  let cUv2 = in.worldPos.xz * 0.078 - warp + vec2<f32>(-time * 0.015, time * 0.020);
  let caustA = textureSampleLevel(oceanWaveTex, repeatSampler, cUv1, 1.5).a;
  let caustB = textureSampleLevel(oceanWaveTex, repeatSampler, cUv2, 1.5).a;
  let caustNet = pow(clamp(caustA * caustB * 2.4, 0.0, 1.0), 1.35);

  if (in.worldPos.y < 0.24) {
    let subDepth = max(-in.worldPos.y, 0.0);
    let wetMask = smoothstep(0.24, -0.04, in.worldPos.y);
    color *= mix(1.0, 0.78, wetMask * smoothstep(1.2, 0.0, subDepth));

    let caustFade = exp(-subDepth * 0.55) * smoothstep(0.04, -0.14, in.worldPos.y) * max(N.y, 0.25);
    let caustCol = mix(vec3<f32>(0.42, 0.94, 0.86), vec3<f32>(1.0, 0.92, 0.72), 0.50);
    color += caustCol * caustNet * caustFade * mix(0.36, 0.08, nightFactor) * mix(0.45, 1.0, shadow);
  }

  let distCam = length(in.worldPos - scene.cameraPos.xyz);
  let fogAmt = 1.0 - exp(-distCam * distCam * scene.skyZenith.w * 0.00014);
  let skyBg = evaluateSky(in.worldPos - scene.cameraPos.xyz, L, scene.skyZenith.rgb, scene.skyHorizon.rgb, scene.sunColor.rgb, nightFactor);
  color = mix(color, skyBg, clamp(fogAmt, 0.0, 0.72));

  return vec4<f32>(color, 1.0);
}
`;

// =========================================================================
// 5. 逼真双 512px 海洋纹理着色器（4 尺度摆线波纹 + 明显开尔文船波 + GGX 微表面高光 + 多层细胞海沫）
// =========================================================================
export const WATER_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(0) @binding(1) var<storage, read> fluidBuf: array<vec4<f32>>;
@group(0) @binding(2) var sceneColorCopy: texture_2d<f32>;
@group(0) @binding(3) var sceneDepthCopy: texture_depth_2d;
@group(0) @binding(4) var reflectionTex: texture_2d<f32>;
@group(0) @binding(5) var linearSampler: sampler;
@group(0) @binding(6) var shadowMap: texture_depth_2d;
@group(0) @binding(7) var shadowSampler: sampler_comparison;
@group(0) @binding(8) var oceanWaveTex: texture_2d<f32>;
@group(0) @binding(9) var repeatSampler: sampler;
@group(0) @binding(10) var oceanFoamTex: texture_2d<f32>;

struct WaterVsIn { @location(0) posBed: vec4<f32>, };

struct WaterVsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) baseXZ: vec2<f32>,
  @location(2) gerstnerNormal: vec3<f32>,
  @location(3) bedAndCrest: vec2<f32>,
};

fn sampleFluid(wx: f32, wz: f32) -> vec4<f32> {
  let worldSize = scene.waterShallow.w;
  let n = i32(scene.waterDeep.w);
  let nf = f32(n);
  let u = clamp((wx / worldSize + 0.5) * nf - 0.5, 0.0, nf - 1.001);
  let v = clamp((wz / worldSize + 0.5) * nf - 0.5, 0.0, nf - 1.001);
  let ix = i32(floor(u));
  let iy = i32(floor(v));
  let fx = fract(u);
  let fy = fract(v);
  let ix1 = min(ix + 1, n - 1);
  let iy1 = min(iy + 1, n - 1);
  return mix(
    mix(fluidBuf[iy * n + ix], fluidBuf[iy * n + ix1], fx),
    mix(fluidBuf[iy1 * n + ix], fluidBuf[iy1 * n + ix1], fx),
    fy
  );
}

struct WaveEval { disp: vec3<f32>, normal: vec3<f32>, crest: f32, };

fn evalGerstner(xz: vec2<f32>, bedHeight: f32, time: f32, waveScale: f32) -> WaveEval {
  let depth = max(0.0, -bedHeight);
  let shoal = smoothstep(0.15, 2.6, depth);
  let ampScale = waveScale * (0.30 + 0.70 * shoal);

  var dirs = array<vec2<f32>, 6>(
    vec2<f32>( 0.84,  0.54),
    vec2<f32>(-0.48,  0.88),
    vec2<f32>( 0.25, -0.97),
    vec2<f32>(-0.91, -0.41),
    vec2<f32>( 0.62, -0.78),
    vec2<f32>(-0.22,  0.97)
  );
  var wls = array<f32, 6>(11.5, 7.2, 4.6, 3.0, 2.0, 1.4);
  var spds = array<f32, 6>(1.12, 1.24, 1.38, 1.52, 1.68, 1.86);
  var amps = array<f32, 6>(0.145, 0.105, 0.072, 0.050, 0.034, 0.022);
  var steeps = array<f32, 6>(0.25, 0.23, 0.21, 0.19, 0.17, 0.15);

  var disp = vec3<f32>(0.0);
  var dHx = 0.0;
  var dHz = 0.0;
  var crest = 0.0;

  for (var i = 0; i < 6; i++) {
    let d = dirs[i];
    let k = 6.2831853 / wls[i];
    let phase = k * dot(d, xz) - time * spds[i] * sqrt(k * 1.4);
    let s = sin(phase);
    let c = cos(phase);
    let a = amps[i] * ampScale;
    disp.x += d.x * (a * steeps[i] * 1.4) * c;
    disp.z += d.y * (a * steeps[i] * 1.4) * c;
    disp.y += a * s;
    dHx += a * k * d.x * c;
    dHz += a * k * d.y * c;
    crest += max(s, 0.0) * a;
  }

  var out: WaveEval;
  out.disp = disp;
  out.normal = normalize(vec3<f32>(-dHx, 1.0, -dHz));
  out.crest = crest;
  return out;
}

@vertex
fn vs_water(in: WaterVsIn) -> WaterVsOut {
  var out: WaterVsOut;
  let xz = in.posBed.xy;
  let bed = in.posBed.z;
  let w = evalGerstner(xz, bed, scene.cameraPos.w, scene.sunColor.w);
  let sim = sampleFluid(xz.x, xz.y);
  // 物理比例的温和三维水面起伏（波高控制在数厘米级，既细腻立体又绝不会涌起巨浪吞没船身！）
  let wp = vec3<f32>(xz.x + w.disp.x, w.disp.y + sim.x * 0.38, xz.y + w.disp.z);
  out.worldPos = wp;
  out.baseXZ = xz;
  out.gerstnerNormal = w.normal;
  out.bedAndCrest = vec2<f32>(bed, w.crest + max(sim.x, 0.0) * 0.42);
  out.clipPos = scene.viewProj * vec4<f32>(wp, 1.0);
  return out;
}

fn linearizeDepth(d: f32, nearP: f32, farP: f32) -> f32 {
  return (nearP * farP) / max(farP - d * (farP - nearP), 0.0001);
}

fn rot2(p: vec2<f32>, c: f32, s: f32) -> vec2<f32> {
  return vec2<f32>(p.x * c - p.y * s, p.x * s + p.y * c);
}

// 物理能量守恒 GGX 法线分布函数（造就如真实大海碎钻般的锐利波光，杜绝死白光斑！）
fn ggxD(ndh: f32, rough: f32) -> f32 {
  let a = rough * rough;
  let a2 = a * a;
  let denom = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / max(3.14159265 * denom * denom, 0.0001);
}

@fragment
fn fs_water(in: WaterVsOut) -> @location(0) vec4<f32> {
  let time = scene.cameraPos.w;
  let nightFactor = scene.sunDir.w;
  let screenSize = scene.clipParams.zw;
  let screenUV = in.clipPos.xy / screenSize;
  let nearP = scene.dofParams.z;
  let farP = scene.dofParams.w;
  let distCam = length(in.worldPos - scene.cameraPos.xyz);

  // --- 1. 四尺度无缝 512px JONSWAP 摆线风浪法线 + 毛细微浪（零重复、极富真实海洋层次！） ---
  let uv1 = in.worldPos.xz * 0.095 + vec2<f32>(time * 0.022, time * 0.015);
  let uv2 = rot2(in.worldPos.xz, 0.80, 0.60) * 0.225 + vec2<f32>(-time * 0.032, time * 0.024);
  let uv3 = rot2(in.worldPos.xz, 0.62, -0.78) * 0.510 + vec2<f32>(time * 0.044, -time * 0.034);
  let uvCap = rot2(in.worldPos.xz, 0.34, 0.94) * 1.15 + vec2<f32>(-time * 0.06, -time * 0.05);

  let s1 = textureSample(oceanWaveTex, repeatSampler, uv1);
  let s2 = textureSample(oceanWaveTex, repeatSampler, uv2);
  let s3 = textureSample(oceanWaveTex, repeatSampler, uv3);
  let capGrad = (textureSample(oceanFoamTex, repeatSampler, uvCap).a * 2.0 - 1.0) * 0.068 * (1.0 - smoothstep(10.0, 34.0, distCam));

  let g1 = (s1.rg * 2.0 - 1.0) * 0.27;
  let g2 = rot2((s2.rg * 2.0 - 1.0) * 0.22, 0.80, -0.60);
  let detailFade = 1.0 - smoothstep(18.0, 58.0, distCam);
  let g3 = rot2((s3.rg * 2.0 - 1.0) * 0.145 * detailFade, 0.62, 0.78);

  // 512×512 GPU 流体法线梯度（柔和限幅：清晰勾勒 V 形开尔文涟漪光影，绝不产生剧烈畸变巨浪！）
  let eps = scene.waterShallow.w / scene.waterDeep.w;
  let simC = sampleFluid(in.baseXZ.x, in.baseXZ.y);
  let simL = sampleFluid(in.baseXZ.x - eps, in.baseXZ.y).x;
  let simR = sampleFluid(in.baseXZ.x + eps, in.baseXZ.y).x;
  let simD = sampleFluid(in.baseXZ.x, in.baseXZ.y - eps).x;
  let simU = sampleFluid(in.baseXZ.x, in.baseXZ.y + eps).x;
  let rawGrad = vec2<f32>((simL - simR) / (2.0 * eps), (simD - simU) / (2.0 * eps)) * 2.15;
  let rawLen = length(rawGrad);
  let fluidGrad = rawGrad / (1.0 + rawLen * 0.55);
  let wakeSlope = length(fluidGrad);

  let N = normalize(vec3<f32>(
    in.gerstnerNormal.x * 0.68 + g1.x + g2.x + g3.x + capGrad + fluidGrad.x,
    in.gerstnerNormal.y,
    in.gerstnerNormal.z * 0.68 + g1.y + g2.y + g3.y - capGrad + fluidGrad.y
  ));

  let V = normalize(scene.cameraPos.xyz - in.worldPos);
  let L = normalize(scene.sunDir.xyz);
  let ndv = clamp(dot(N, V), 0.001, 1.0);

  // --- 2. 精确真实水深与清透海底水草/珊瑚折射 ---
  let pixCoord = vec2<i32>(clamp(in.clipPos.xy, vec2<f32>(0.0), screenSize - vec2<f32>(1.0)));
  let rawBgDepth = textureLoad(sceneDepthCopy, pixCoord, 0);
  let linearBgDepth = linearizeDepth(rawBgDepth, nearP, farP);
  let linearWaterDepth = linearizeDepth(in.clipPos.z, nearP, farP);
  let rawWaterThick = max(linearBgDepth - linearWaterDepth, 0.0);

  let refrScale = clamp(rawWaterThick * 0.030, 0.003, 0.030);
  let refrOffset = N.xz * refrScale;
  let uvR = clamp(screenUV + refrOffset * 1.08, vec2<f32>(0.002), vec2<f32>(0.998));
  let uvG = clamp(screenUV + refrOffset * 1.00, vec2<f32>(0.002), vec2<f32>(0.998));
  let uvB = clamp(screenUV + refrOffset * 0.92, vec2<f32>(0.002), vec2<f32>(0.998));

  let refrPix = vec2<i32>(clamp(uvG * screenSize, vec2<f32>(0.0), screenSize - vec2<f32>(1.0)));
  let refrBgDepth = linearizeDepth(textureLoad(sceneDepthCopy, refrPix, 0), nearP, farP);
  let validRefr = refrBgDepth > linearWaterDepth - 0.05;

  let refrScene = vec3<f32>(
    textureSampleLevel(sceneColorCopy, linearSampler, select(screenUV, uvR, validRefr), 0.0).r,
    textureSampleLevel(sceneColorCopy, linearSampler, select(screenUV, uvG, validRefr), 0.0).g,
    textureSampleLevel(sceneColorCopy, linearSampler, select(screenUV, uvB, validRefr), 0.0).b
  );
  let waterThick = select(rawWaterThick, max(refrBgDepth - linearWaterDepth, 0.0), validRefr);

  // Beer-Lambert 真实光谱吸收 + 船尾螺旋桨曝气青翠水带（复刻蓝本图 3 尾流色彩！）
  let extinction = exp(-waterThick * vec3<f32>(0.64, 0.24, 0.20));
  let depthT = 1.0 - exp(-waterThick * 0.36);
  var bodyColor = mix(scene.waterShallow.rgb, scene.waterDeep.rgb, depthT);

  // 尾流气泡曝气仅严格聚焦在船尾螺旋桨搅动带内，外围开尔文波保持清澈通透海色！
  let aeratedWake = smoothstep(0.18, 0.88, simC.z);
  bodyColor = mix(bodyColor, vec3<f32>(0.18, 0.68, 0.64), aeratedWake * 0.50);

  let waveH = (s1.b * 0.55 + s2.b * 0.30 + s3.b * 0.15) * 2.0 - 1.0;
  let slopeLight = mix(0.54, 1.30, clamp(dot(N, normalize(L + vec3<f32>(0.0, 0.55, 0.0))) * 0.72 + 0.32, 0.0, 1.0));
  // 柔顺自然的开尔文波纹波峰/波谷明暗对比（清透流畅，告别生硬剧烈起伏）
  let troughShade = mix(0.72, 1.18, smoothstep(-0.28, 0.28, waveH * 0.48 + simC.x * 2.4));

  let lightClip = scene.lightViewProj * vec4<f32>(in.worldPos, 1.0);
  let lightNdc = lightClip.xyz / lightClip.w;
  let sUV = vec2<f32>(lightNdc.x * 0.5 + 0.5, 0.5 - lightNdc.y * 0.5);
  let inSB = sUV.x >= 0.01 && sUV.x <= 0.99 && sUV.y >= 0.01 && sUV.y <= 0.99;
  let shadowSample = textureSampleCompare(shadowMap, shadowSampler, clamp(sUV, vec2<f32>(0.0), vec2<f32>(1.0)), clamp(lightNdc.z - 0.002, 0.0, 1.0));
  let shadow = select(1.0, mix(0.50, 1.0, shadowSample), inSB);

  let refracted = (refrScene * extinction + bodyColor * (1.0 - extinction) * mix(0.92, 0.42, nightFactor) * slopeLight * troughShade) * mix(0.68, 1.0, shadow);

  // 波峰与开尔文浪脊次表面散射 (SSS)
  let crestVal = clamp(in.bedAndCrest.y * 1.9 + max(waveH, 0.0) * 0.32 + max(simC.x, 0.0) * 2.4, 0.0, 1.0);
  let backLight = pow(clamp(dot(V, -L + N * 0.52), 0.0, 1.0), 3.2);
  let sssColor = vec3<f32>(0.06, 0.60, 0.50) * scene.sunColor.rgb * ((crestVal * 0.46 + backLight * 0.68) * shadow * mix(1.0, 0.12, nightFactor)) * 0.46;

  // 柔和平面镜像反射（无硬边灰斑）
  let reflClip = scene.reflViewProj * vec4<f32>(in.worldPos.x, 0.0, in.worldPos.z, 1.0);
  let reflNdc = reflClip.xy / max(reflClip.w, 0.0001);
  let baseReflUV = vec2<f32>(reflNdc.x * 0.5 + 0.5, 0.5 - reflNdc.y * 0.5);
  let reflUV = clamp(baseReflUV + N.xz * vec2<f32>(0.042, 0.060), vec2<f32>(0.004), vec2<f32>(0.996));
  let rOff = vec2<f32>(0.004, 0.006);
  let pC = textureSampleLevel(reflectionTex, linearSampler, reflUV, 0.0);
  let p1 = textureSampleLevel(reflectionTex, linearSampler, clamp(reflUV + vec2<f32>( rOff.x, 0.0), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0);
  let p2 = textureSampleLevel(reflectionTex, linearSampler, clamp(reflUV + vec2<f32>(-rOff.x, 0.0), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0);
  let p3 = textureSampleLevel(reflectionTex, linearSampler, clamp(reflUV + vec2<f32>(0.0,  rOff.y), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0);
  let p4 = textureSampleLevel(reflectionTex, linearSampler, clamp(reflUV + vec2<f32>(0.0, -rOff.y), vec2<f32>(0.002), vec2<f32>(0.998)), 0.0);
  let planarSample = pC * 0.40 + (p1 + p2 + p3 + p4) * 0.15;

  let reflDir = reflect(-V, N);
  let skyRefl = evaluateSky(vec3<f32>(reflDir.x, max(reflDir.y, 0.06), reflDir.z), L, scene.skyZenith.rgb * 0.72, scene.skyHorizon.rgb * 0.66, scene.sunColor.rgb, nightFactor);
  let reflWeight = clamp(planarSample.a * 0.78, 0.0, 0.82);
  let reflection = mix(skyRefl, planarSample.rgb * 0.88, reflWeight);

  let f0 = 0.032;
  let fresnel = clamp(f0 + (1.0 - f0) * pow(1.0 - ndv, 4.4), 0.03, 0.68);
  var waterCol = mix(refracted + sssColor, reflection, fresnel);

  // --- 3. 物理 GGX 微表面太阳碎钻高光（无死白大斑，仅在真实波脊与船波涟漪处熠熠生辉！） ---
  let H = normalize(L + V);
  let ndh = max(dot(N, H), 0.0);
  let ggxSparkle = ggxD(ndh, 0.055) * 0.032;
  let ggxSatin   = ggxD(ndh, 0.22)  * 0.018;
  waterCol += scene.sunColor.rgb * (ggxSparkle + ggxSatin) * shadow;

  // 12 盏港口暖灯碎金波光
  for (var i = 0; i < 12; i++) {
    let pCol = scene.pointCol[i];
    if (pCol.w <= 0.001) { continue; }
    let pPos = scene.pointPos[i];
    let Lvec = pPos.xyz - in.worldPos;
    let dist = length(Lvec);
    let rad = max(pPos.w * 1.45, 1.0);
    if (dist >= rad) { continue; }
    let atten = 1.0 - dist / rad;
    let pL = Lvec / max(dist, 0.001);
    let pH = normalize(pL + V);
    let pNdh = max(dot(N, pH), 0.0);
    waterCol += pCol.rgb * pCol.w * (atten * atten) * (pow(pNdh, 40.0) * 0.45 + pow(pNdh, 220.0) * 2.4);
  }

  if (scene.spotPosDir.w > 0.01) {
    let sVec = in.worldPos - scene.spotPosDir.xyz;
    let sDist = length(sVec);
    if (sDist > 0.3 && sDist < 24.0) {
      let sDir = sVec / sDist;
      let cone = smoothstep(0.84, 0.97, dot(sDir, normalize(scene.spotForward.xyz)));
      let sAtten = (1.0 - sDist / 24.0) * (1.0 - sDist / 24.0);
      let sH = normalize(-sDir + V);
      waterCol += vec3<f32>(1.0, 0.87, 0.62) * cone * sAtten * (pow(max(dot(N, sH), 0.0), 52.0) * 1.3 + 0.30) * scene.spotPosDir.w * 1.25;
    }
  }

  // --- 4. 自然有机云絮海沫（岸线细腻柔浪 + 船尾丝缕奶油尾流 + 船头陡峭破浪薄沫，彻底告别人工蜂窝网！） ---
  let fSampA = textureSample(oceanFoamTex, repeatSampler, in.worldPos.xz * 0.28 + vec2<f32>(time * 0.020, -time * 0.015));
  let fSampB = textureSample(oceanFoamTex, repeatSampler, rot2(in.worldPos.xz, 0.72, 0.69) * 0.62 + vec2<f32>(-time * 0.028, time * 0.022));
  let coarseLace = clamp(fSampA.r * 0.64 + fSampB.r * 0.46, 0.0, 1.0);
  let fineBubbles = clamp(fSampA.g * 0.58 + fSampB.g * 0.54, 0.0, 1.0);
  let wakeStreak = clamp(fSampA.b * 0.60 + fSampB.b * 0.48, 0.0, 1.0);

  // 4a. 紧贴湿沙与桥墩的细腻轻柔白浪岸线（仅限 0.28m 以内浅滩！）
  let lapWave = sin(waterThick * 20.0 - time * 2.7 + coarseLace * 3.0) * 0.5 + 0.5;
  let shoreThin = 1.0 - smoothstep(0.01, 0.28, waterThick);
  let shoreRim = 1.0 - smoothstep(0.004, 0.068, waterThick);
  let contactFoam = max(shoreRim * 0.62, shoreThin * smoothstep(0.42, 0.76, coarseLace * 0.68 + fineBubbles * 0.32 + lapWave * 0.22) * 0.76);

  // 4b. 船尾柔和奶油泡沫尾迹 + 船头破浪细微浪花点缀
  let wakeTrailFoam = smoothstep(0.18, 0.72, clamp(simC.z, 0.0, 1.1) * (0.50 + 0.62 * wakeStreak)) * 0.80;
  let kelvinCrestFoam = smoothstep(0.065, 0.15, max(simC.x, 0.0)) * smoothstep(0.32, 0.95, wakeSlope) * smoothstep(0.45, 0.82, wakeStreak) * 0.34;

  // 4c. 远海极少量风浪白帽
  let oceanWhitecap = smoothstep(0.68, 0.92, waveH * 0.5 + in.bedAndCrest.y * 1.0) * smoothstep(0.58, 0.88, fineBubbles) * 0.16;

  let totalFoam = clamp(max(contactFoam, max(max(wakeTrailFoam, kelvinCrestFoam), oceanWhitecap)), 0.0, 0.90);
  let foamCol = mix(vec3<f32>(0.88, 0.95, 0.94), vec3<f32>(0.96, 0.93, 0.86), 0.35) * mix(vec3<f32>(0.38, 0.50, 0.58), vec3<f32>(0.97), 1.0 - nightFactor * 0.62);
  waterCol = mix(waterCol, foamCol * mix(0.74, 1.0, shadow), totalFoam);

  // 目标水面优雅细白环
  if (scene.waypointInfo.z > 0.5) {
    let dWp = length(in.worldPos.xz - scene.waypointInfo.xy);
    let rTarget = 0.80 + sin(time * 4.2) * 0.06;
    let ring = smoothstep(0.10, 0.025, abs(dWp - rTarget));
    waterCol = mix(waterCol, vec3<f32>(0.98, 0.96, 0.90) * 1.22, clamp(ring, 0.0, 0.90));
  }

  let edgeAlpha = smoothstep(0.0, 0.045, waterThick);
  let fogAmt = 1.0 - exp(-distCam * distCam * scene.skyZenith.w * 0.00014);
  let skyBg = evaluateSky(in.worldPos - scene.cameraPos.xyz, L, scene.skyZenith.rgb, scene.skyHorizon.rgb, scene.sunColor.rgb, nightFactor);
  waterCol = mix(waterCol, skyBg, clamp(fogAmt, 0.0, 0.76));

  return vec4<f32>(waterCol, edgeAlpha);
}
`;

// =========================================================================
// 6. 粒子与体积光锥着色器
// =========================================================================
export const FX_PARTICLE_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;

struct VsIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) instPosRad: vec4<f32>,
  @location(3) instColAlpha: vec4<f32>,
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
  @location(1) colorAlpha: vec4<f32>,
};

@vertex
fn vs_particle(in: VsIn) -> VsOut {
  var out: VsOut;
  let wp = in.instPosRad.xyz + in.pos * in.instPosRad.w;
  out.worldNormal = normalize(in.normal);
  out.colorAlpha = in.instColAlpha;
  out.clipPos = scene.viewProj * vec4<f32>(wp, 1.0);
  return out;
}

@fragment
fn fs_particle(in: VsOut) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  let L = normalize(scene.sunDir.xyz);
  let wrap = max((dot(N, L) + 0.42) / 1.42, 0.20);
  let amb = mix(scene.skyHorizon.rgb * 0.36, scene.skyZenith.rgb * 0.45, N.y * 0.5 + 0.5);
  return vec4<f32>(in.colorAlpha.rgb * (scene.sunColor.rgb * wrap * 0.70 + amb * 0.78), in.colorAlpha.a);
}
`;

export const FX_CONE_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(1) @binding(0) var<uniform> obj: ModelUniforms;

struct VsIn {
  @location(0) pos: vec3<f32>,
  @location(1) uv: vec2<f32>,
  @location(2) falloff: f32,
};

struct VsOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldPos: vec3<f32>,
  @location(1) localPos: vec3<f32>,
  @location(2) uv: vec2<f32>,
};

@vertex
fn vs_cone(in: VsIn) -> VsOut {
  var out: VsOut;
  let wp = obj.model * vec4<f32>(in.pos, 1.0);
  out.worldPos = wp.xyz;
  out.localPos = in.pos;
  out.uv = in.uv;
  out.clipPos = scene.viewProj * wp;
  return out;
}

@fragment
fn fs_cone(in: VsOut) -> @location(0) vec4<f32> {
  let along = clamp(in.uv.y, 0.0, 1.0);
  let radialN = normalize(vec3<f32>(in.localPos.x, in.localPos.y, 0.0));
  let nMat = mat3x3<f32>(obj.model[0].xyz, obj.model[1].xyz, obj.model[2].xyz);
  let worldN = normalize(nMat * radialN);
  let V = normalize(scene.cameraPos.xyz - in.worldPos);
  let intensity = pow(abs(dot(worldN, V)), 1.65) * pow(1.0 - along, 1.75) * smoothstep(0.0, 0.08, along) * obj.tintAndFx.w;
  return vec4<f32>(obj.tintAndFx.rgb * intensity, intensity);
}
`;

// =========================================================================
// 7. 基于真实深度的平滑光学景深 + 暖辉光 + ACES 后处理
// =========================================================================
export const POST_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;
@group(0) @binding(1) var hdrColorTex: texture_2d<f32>;
@group(0) @binding(2) var sceneDepthTex: texture_depth_2d;
@group(0) @binding(3) var linearSampler: sampler;

struct PostOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_post(@builtin(vertex_index) vid: u32) -> PostOut {
  var positions = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  var out: PostOut;
  out.pos = vec4<f32>(positions[vid], 0.0, 1.0);
  out.uv = vec2<f32>(positions[vid].x * 0.5 + 0.5, 0.5 - positions[vid].y * 0.5);
  return out;
}

fn linearize(d: f32, nearP: f32, farP: f32) -> f32 {
  return (nearP * farP) / max(farP - d * (farP - nearP), 0.0001);
}

fn computeCoC(uv: vec2<f32>, depthLin: f32) -> f32 {
  let focusDist = scene.dofParams.x;
  let dofStrength = scene.dofParams.y;
  if (dofStrength <= 0.001) { return 0.0; }
  // 纯基于真实相机深度的自然光学景深（消除生硬的顶部 20% 线性模糊条！）
  let relDist = abs(depthLin - focusDist) / max(focusDist, 3.0);
  let depthCoC = smoothstep(0.18, 0.78, relDist);
  return clamp(depthCoC * dofStrength, 0.0, 1.0);
}

fn acesFilm(x: vec3<f32>) -> vec3<f32> {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), vec3<f32>(0.0), vec3<f32>(1.0));
}

@fragment
fn fs_post(in: PostOut) -> @location(0) vec4<f32> {
  let screenSize = scene.clipParams.zw;
  let invSize = 1.0 / screenSize;
  let nearP = scene.dofParams.z;
  let farP = scene.dofParams.w;

  let centerPix = vec2<i32>(clamp(in.uv * screenSize, vec2<f32>(0.0), screenSize - vec2<f32>(1.0)));
  let centerDepth = linearize(textureLoad(sceneDepthTex, centerPix, 0), nearP, farP);
  let centerCol = textureSampleLevel(hdrColorTex, linearSampler, in.uv, 0.0).rgb;
  let centerCoC = computeCoC(in.uv, centerDepth);

  var accColor = centerCol;
  var accWeight = 1.0;
  var bloomAcc = vec3<f32>(0.0);

  let maxRadiusPx = 10.5 * centerCoC;
  let goldenAngle = 2.39996323;

  for (var i = 1; i <= 16; i++) {
    let fi = f32(i);
    let rNorm = sqrt(fi / 16.0);
    let ang = fi * goldenAngle;
    let dir = vec2<f32>(cos(ang), sin(ang));

    let sUV = clamp(in.uv + dir * (rNorm * maxRadiusPx) * invSize, vec2<f32>(0.002), vec2<f32>(0.998));
    let sCol = textureSampleLevel(hdrColorTex, linearSampler, sUV, 0.0).rgb;
    let sPix = vec2<i32>(clamp(sUV * screenSize, vec2<f32>(0.0), screenSize - vec2<f32>(1.0)));
    let sDepth = linearize(textureLoad(sceneDepthTex, sPix, 0), nearP, farP);
    let sCoC = computeCoC(sUV, sDepth);

    let bgMask = select(clamp(sCoC * 1.4, 0.0, 1.0), 1.0, sDepth < centerDepth + 0.8);
    let lum = dot(sCol, vec3<f32>(0.2126, 0.7152, 0.0722));
    let w = bgMask * (1.0 + smoothstep(1.25, 2.8, lum) * 1.1) * select(0.0, 1.0, maxRadiusPx > 0.35);
    accColor += sCol * w;
    accWeight += w;

    let bloomUV = clamp(in.uv + dir * (rNorm * 14.0) * invSize, vec2<f32>(0.002), vec2<f32>(0.998));
    let bCol = textureSampleLevel(hdrColorTex, linearSampler, bloomUV, 0.0).rgb;
    let bLum = dot(bCol, vec3<f32>(0.2126, 0.7152, 0.0722));
    let bOver = max(bLum - 1.28, 0.0) / max(bLum, 0.001);
    bloomAcc += bCol * bOver * (1.0 - rNorm * 0.42);
  }

  var hdr = accColor / accWeight + (bloomAcc / 16.0) * mix(0.24, 0.56, scene.sunDir.w);
  hdr *= scene.skyHorizon.w;
  var mapped = acesFilm(hdr);

  let luma = dot(mapped, vec3<f32>(0.299, 0.587, 0.114));
  mapped *= mix(vec3<f32>(0.94, 1.00, 1.04), vec3<f32>(1.05, 1.00, 0.93), smoothstep(0.16, 0.86, luma));
  mapped = mix(vec3<f32>(luma), mapped, 1.08);

  let centered = (in.uv - vec2<f32>(0.5)) * vec2<f32>(1.10, 1.0);
  mapped *= clamp(1.0 - dot(centered, centered) * 0.28, 0.74, 1.0);

  return vec4<f32>(pow(clamp(mapped, vec3<f32>(0.0), vec3<f32>(1.0)), vec3<f32>(1.0 / 2.2)), 1.0);
}
`;

// =========================================================================
// 8. 渐变天空与繁星着色器
// =========================================================================
export const SKY_WGSL = /* wgsl */ `
${COMMON_SCENE_UNIFORM_WGSL}

@group(0) @binding(0) var<uniform> scene: SceneUniforms;

struct SkyOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) ndc: vec2<f32>,
};

@vertex
fn vs_sky(@builtin(vertex_index) vid: u32) -> SkyOut {
  var positions = array<vec2<f32>, 3>(vec2<f32>(-1.0, -1.0), vec2<f32>(3.0, -1.0), vec2<f32>(-1.0, 3.0));
  var out: SkyOut;
  out.pos = vec4<f32>(positions[vid], 0.99999, 1.0);
  out.ndc = positions[vid];
  return out;
}

@fragment
fn fs_sky(in: SkyOut) -> @location(0) vec4<f32> {
  let farClip = scene.invViewProj * vec4<f32>(in.ndc, 1.0, 1.0);
  let dir = normalize(farClip.xyz / max(farClip.w, 0.0001) - scene.cameraPos.xyz);
  var col = evaluateSky(dir, normalize(scene.sunDir.xyz), scene.skyZenith.rgb, scene.skyHorizon.rgb, scene.sunColor.rgb, scene.sunDir.w);

  if (scene.sunDir.w > 0.35 && dir.y > 0.08) {
    let grid = floor(dir.xz / max(dir.y, 0.15) * 48.0);
    let h = fract(sin(dot(grid, vec2<f32>(127.1, 311.7))) * 43758.5453);
    let star = smoothstep(0.985, 0.999, h) * smoothstep(0.35, 0.95, scene.sunDir.w) * smoothstep(0.08, 0.35, dir.y);
    col += vec3<f32>(0.95, 0.97, 1.0) * star * (0.65 + 0.35 * sin(scene.cameraPos.w * 2.5 + h * 90.0)) * 1.4;
  }
  return vec4<f32>(col, 1.0);
}
`;
