// 3.0 工作室级原生 WebGPU 多通道实时渲染引擎
// 升级：Mipmap 各向异性 Phillips 海浪纹理、黄金时刻零过曝柔暖光影、振翅海鸥与鹈鹕、完整灯塔英雄构图

import { clamp, lerp, Mat4 } from './math-utils.js';
import {
  buildFluidObstacleMask,
  getSeabedHeight,
  HarborWorldSim,
  SIM_GRID_SIZE,
  SIM_WORLD_SIZE,
  WORLD_LANDMARKS,
} from './fluid-physics.js';
import {
  buildBuoyMesh,
  buildCargoRaftMesh,
  buildContainerShipMesh,
  buildFishMesh,
  buildFlagOnlyMesh,
  buildJellyfishMesh,
  buildLightConeMesh,
  buildPelicanMesh,
  buildSeagullMesh,
  buildSmallBuoyMesh,
  buildStaticWorldMesh,
  buildTugboatMesh,
  buildUnitCylinderMesh,
  buildUnitSphereMesh,
  buildWaterGridMesh,
  generateOceanTextures,
} from './mesh-builder.js';
import {
  FLUID_COMPUTE_WGSL,
  FX_CONE_WGSL,
  FX_PARTICLE_WGSL,
  POST_WGSL,
  SCENE_WGSL,
  SHADOW_WGSL,
  SKY_WGSL,
  WATER_WGSL,
} from './shaders.js';
import { HarborAudio } from './audio.js';

const SCENE_UNIFORM_FLOATS = 208; // 832 bytes
const MODEL_STRIDE = 256;
const MAX_MODELS = 128;
const MAX_PARTICLES = 128;

// 严格校准曝光与色温的四套氛围光影（消除过曝发白，精准还原图 1/2/4 的温润质感！）
const MOOD_PRESETS = {
  warm_day: {
    label: '暖阳港湾', // 侧东蜜金低斜暖阳（彻底避开拖船正下方水面的大块刺眼高光，让波光呈碎钻闪烁！）
    nightFactor: 0.0,
    sunDir: [0.78, 0.42, 0.46],
    sunColor: [1.30, 1.02, 0.70],
    skyZenith: [0.12, 0.35, 0.52],
    skyHorizon: [0.46, 0.55, 0.50],
    waterShallow: [0.12, 0.45, 0.42],
    waterDeep: [0.010, 0.082, 0.128],
    fogDensity: 0.09,
    exposure: 0.94,
    lampIntensity: 1.35,
    spotlightAuto: 0.0,
  },
  twilight: {
    label: '灯火微醺', // 蓝本图 1：冷蓝暮色 + 温暖琥珀灯池轻柔铺洒木栈桥与沙滩
    nightFactor: 0.72,
    sunDir: [-0.58, 0.28, -0.76],
    sunColor: [0.34, 0.42, 0.58],
    skyZenith: [0.042, 0.095, 0.19],
    skyHorizon: [0.15, 0.21, 0.31],
    waterShallow: [0.045, 0.24, 0.28],
    waterDeep: [0.008, 0.045, 0.078],
    fogDensity: 0.16,
    exposure: 0.98,
    lampIntensity: 1.45,
    spotlightAuto: 0.30,
  },
  dusk: {
    label: '薄暮探照',
    nightFactor: 0.68,
    sunDir: [-0.66, 0.22, -0.71],
    sunColor: [0.95, 0.62, 0.42],
    skyZenith: [0.050, 0.12, 0.22],
    skyHorizon: [0.24, 0.26, 0.32],
    waterShallow: [0.045, 0.24, 0.28],
    waterDeep: [0.008, 0.048, 0.082],
    fogDensity: 0.20,
    exposure: 1.02,
    lampIntensity: 2.0,
    spotlightAuto: 1.0,
  },
  night: {
    label: '星夜灯塔',
    nightFactor: 0.96,
    sunDir: [-0.45, 0.52, -0.72],
    sunColor: [0.24, 0.38, 0.60],
    skyZenith: [0.010, 0.028, 0.065],
    skyHorizon: [0.032, 0.074, 0.12],
    waterShallow: [0.025, 0.14, 0.19],
    waterDeep: [0.004, 0.020, 0.042],
    fogDensity: 0.22,
    exposure: 1.15,
    lampIntensity: 3.1,
    spotlightAuto: 1.0,
  },
};

export class HarborEngine {
  constructor(canvas, uiCallbacks = {}) {
    this.canvas = canvas;
    this.ui = uiCallbacks;
    this.audio = new HarborAudio();
    this.sim = new HarborWorldSim();
    this.sim.onReward = (ev) => {
      this.audio.playHorn();
      this.ui.onReward?.(ev);
    };

    this.device = null;
    this.context = null;
    this.canvasFormat = null;
    this.width = 0;
    this.height = 0;

    this.time = 0;
    this.lastFrameTs = 0;
    this.fluidAccum = 0;
    this.waveScale = 1.0;
    this.dofStrength = 0.78;
    this.spotlightOverride = null;
    this.currentMoodKey = 'warm_day';
    this.moodState = cloneMood(MOOD_PRESETS.warm_day);

    // 默认黄金微缩视角：拉远留足灯塔顶部 15%+ 天空呼吸空间，同时让前景/远景呈现丝滑移轴虚化！
    this.cameraMode = 'diorama';
    this.camYaw = 0.16;
    this.camPitch = 0.50;
    this.camDist = 30.8;
    this.camTarget = [1.0, 1.85, -0.4];
    this.camPos = [5.2, 16.5, 26.5];

    this.pointer = {
      down: false, button: 0, dragged: false,
      startX: 0, startY: 0, lastX: 0, lastY: 0,
      rippleX: 0, rippleZ: 0, rippleStr: 0, rippleRad: 1.1,
    };

    this.viewMat = Mat4.create();
    this.projMat = Mat4.create();
    this.viewProjMat = Mat4.create();
    this.invViewProjMat = Mat4.create();
    this.reflViewMat = Mat4.create();
    this.reflViewProjMat = Mat4.create();
    this.lightViewMat = Mat4.create();
    this.lightProjMat = Mat4.create();
    this.lightViewProjMat = Mat4.create();

    // 20 条绚丽热带鱼（精准聚焦在浅水六边形珊瑚礁正上方，彻底告别深水杂乱黑影！）
    this.fishes = Array.from({ length: 20 }, (_, i) => {
      const reef = WORLD_LANDMARKS.coralReefs[i % WORLD_LANDMARKS.coralReefs.length];
      return {
        cx: reef.x + Math.sin(i * 2.5) * 1.4,
        cz: reef.z + Math.cos(i * 2.1) * 1.4,
        radius: 0.9 + (i % 3) * 0.55,
        speed: (0.45 + (i % 4) * 0.12) * (i % 2 === 0 ? 1 : -1),
        phase: i * 1.13,
        depth: -0.34 - (i % 2) * 0.12,
      };
    });

    this.jellyfishes = Array.from({ length: 6 }, (_, i) => {
      const reef = WORLD_LANDMARKS.coralReefs[i % WORLD_LANDMARKS.coralReefs.length];
      return {
        x: reef.x + Math.cos(i * 1.7) * 2.2,
        z: reef.z + Math.sin(i * 2.1) * 2.2,
        phase: i * 1.3,
        depth: -0.44 - (i % 2) * 0.12,
      };
    });

    // 4 只编队滑翔的大嘴棕白鹈鹕（在西北开阔海面优美展翅，远离右上角 UI 按钮！）
    this.pelicans = Array.from({ length: 4 }, (_, i) => ({
      offsetAngle: i * 0.18,
      offsetRadius: 10.5 + i * 1.5,
      height: 5.2 + (i % 2) * 0.65,
      phase: i * 0.95,
    }));

    // 3 只洁白振翅海鸥（在灯塔左上方开阔天空优雅盘旋，清晰可见！）
    this.seagulls = Array.from({ length: 3 }, (_, i) => ({
      cx: -4.5 + i * 3.8,
      cz: -4.0 - i * 1.6,
      radius: 5.5 + i * 1.8,
      height: 6.4 + i * 0.75,
      speed: 0.26 + i * 0.04,
      phase: i * 2.1,
    }));

    this.mainSceneCPU = new Float32Array(SCENE_UNIFORM_FLOATS);
    this.reflSceneCPU = new Float32Array(SCENE_UNIFORM_FLOATS);
    this.simParamsCPU = new Float32Array(32);
    this.modelCPU = new Float32Array((MAX_MODELS * MODEL_STRIDE) / 4);
    this.particleCPU = new Float32Array(MAX_PARTICLES * 8);
  }

  async init() {
    if (!navigator.gpu) {
      throw new Error('当前浏览器未启用 WebGPU，请使用最新版 Chrome 或 Edge 浏览器打开。');
    }
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) throw new Error('无法获取 WebGPU 显卡适配器，请开启浏览器硬件加速。');
    this.device = await adapter.requestDevice();
    this.device.addEventListener('uncapturederror', (ev) => {
      console.error('[WebGPU 验证错误]', ev.error?.message || ev.error);
    });

    this.context = this.canvas.getContext('webgpu');
    this.canvasFormat = navigator.gpu.getPreferredCanvasFormat();

    this.createGeometryBuffers();
    this.createOceanWaveGPUTexture();
    this.createUniformAndFluidBuffers();
    this.createSamplersAndPipelines();
    this.resize();
    this.bindInputEvents();
    this.prewarmSimulation();

    this.lastFrameTs = performance.now();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  // 创建含完整 Mipmap 链的双 512×512 无缝海洋纹理（摆线风浪+Voronoi焦散 + 三层细胞海沫，16× 各向异性过滤！）
  uploadMipmappedTexture(data, size) {
    const mipLevels = Math.floor(Math.log2(size)) + 1;
    const tex = this.device.createTexture({
      size: [size, size],
      mipLevelCount: mipLevels,
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    let curData = data, curSize = size;
    for (let level = 0; level < mipLevels; level++) {
      this.device.queue.writeTexture(
        { texture: tex, mipLevel: level },
        curData,
        { bytesPerRow: curSize * 4 },
        [curSize, curSize]
      );
      if (curSize > 1) {
        const nextSize = curSize >> 1;
        const nextData = new Uint8Array(nextSize * nextSize * 4);
        for (let y = 0; y < nextSize; y++) {
          for (let x = 0; x < nextSize; x++) {
            const i00 = ((y * 2) * curSize + (x * 2)) * 4;
            const i10 = ((y * 2) * curSize + (x * 2 + 1)) * 4;
            const i01 = ((y * 2 + 1) * curSize + (x * 2)) * 4;
            const i11 = ((y * 2 + 1) * curSize + (x * 2 + 1)) * 4;
            const dst = (y * nextSize + x) * 4;
            for (let c = 0; c < 4; c++) {
              nextData[dst + c] = (curData[i00 + c] + curData[i10 + c] + curData[i01 + c] + curData[i11 + c]) >> 2;
            }
          }
        }
        curData = nextData;
        curSize = nextSize;
      }
    }
    return tex;
  }

  createOceanWaveGPUTexture() {
    const { waveData, foamData, size } = generateOceanTextures(512);
    this.oceanWaveTex = this.uploadMipmappedTexture(waveData, size);
    this.oceanFoamTex = this.uploadMipmappedTexture(foamData, size);
    this.oceanWaveView = this.oceanWaveTex.createView();
    this.oceanFoamView = this.oceanFoamTex.createView();
  }

  createMeshGPUBuffers(meshData) {
    const vb = this.device.createBuffer({ size: meshData.vertices.byteLength, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST, mappedAtCreation: true });
    new Float32Array(vb.getMappedRange()).set(meshData.vertices);
    vb.unmap();
    const ib = this.device.createBuffer({ size: meshData.indices.byteLength, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST, mappedAtCreation: true });
    new Uint32Array(ib.getMappedRange()).set(meshData.indices);
    ib.unmap();
    return { vb, ib, indexCount: meshData.indexCount };
  }

  createGeometryBuffers() {
    this.meshes = {
      world:     this.createMeshGPUBuffers(buildStaticWorldMesh()),
      boat:      this.createMeshGPUBuffers(buildTugboatMesh()),
      ship:      this.createMeshGPUBuffers(buildContainerShipMesh()),
      raft:      this.createMeshGPUBuffers(buildCargoRaftMesh()),
      raftFlag:  this.createMeshGPUBuffers(buildFlagOnlyMesh()),
      buoy:      this.createMeshGPUBuffers(buildBuoyMesh()),
      smallBuoy: this.createMeshGPUBuffers(buildSmallBuoyMesh()),
      fish:      this.createMeshGPUBuffers(buildFishMesh()),
      jelly:     this.createMeshGPUBuffers(buildJellyfishMesh()),
      pelican:   this.createMeshGPUBuffers(buildPelicanMesh()),
      seagull:   this.createMeshGPUBuffers(buildSeagullMesh()),
      ropeCyl:   this.createMeshGPUBuffers(buildUnitCylinderMesh()),
      sphere:    this.createMeshGPUBuffers(buildUnitSphereMesh(10, 7)),
      cone:      this.createMeshGPUBuffers(buildLightConeMesh(24)),
      water:     this.createMeshGPUBuffers(buildWaterGridMesh(220, SIM_WORLD_SIZE)),
    };
  }

  createUniformAndFluidBuffers() {
    const d = this.device;
    const sceneBytes = SCENE_UNIFORM_FLOATS * 4;
    this.mainSceneUniformBuf = d.createBuffer({ size: sceneBytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.reflSceneUniformBuf = d.createBuffer({ size: sceneBytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.modelUniformBuf     = d.createBuffer({ size: MAX_MODELS * MODEL_STRIDE, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.simParamsBuf        = d.createBuffer({ size: 128, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.particleInstBuf     = d.createBuffer({ size: MAX_PARTICLES * 32, usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST });

    const initialFluid = buildFluidObstacleMask();
    this.fluidBufA = d.createBuffer({ size: initialFluid.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST, mappedAtCreation: true });
    new Float32Array(this.fluidBufA.getMappedRange()).set(initialFluid);
    this.fluidBufA.unmap();

    this.fluidBufB = d.createBuffer({ size: initialFluid.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST, mappedAtCreation: true });
    new Float32Array(this.fluidBufB.getMappedRange()).set(initialFluid);
    this.fluidBufB.unmap();

    this.shadowDepthTex = d.createTexture({ size: [2048, 2048], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.shadowDepthView = this.shadowDepthTex.createView();
  }

  createSamplersAndPipelines() {
    const d = this.device;
    this.linearSampler = d.createSampler({ magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
    this.repeatSampler = d.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: 'repeat', addressModeV: 'repeat', maxAnisotropy: 16 });
    this.shadowSampler = d.createSampler({ compare: 'less', magFilter: 'linear', minFilter: 'linear' });

    this.modelBGL = d.createBindGroupLayout({
      entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 80 } }],
    });
    this.modelBG = d.createBindGroup({
      layout: this.modelBGL,
      entries: [{ binding: 0, resource: { buffer: this.modelUniformBuf, size: 80 } }],
    });

    const fluidMod = d.createShaderModule({ code: FLUID_COMPUTE_WGSL });
    this.fluidBGL = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
      ],
    });
    this.fluidPipeline = d.createComputePipeline({ layout: d.createPipelineLayout({ bindGroupLayouts: [this.fluidBGL] }), compute: { module: fluidMod, entryPoint: 'cs_fluid' } });
    this.fluidBG_AtoB = d.createBindGroup({ layout: this.fluidBGL, entries: [{ binding: 0, resource: { buffer: this.simParamsBuf } }, { binding: 1, resource: { buffer: this.fluidBufA } }, { binding: 2, resource: { buffer: this.fluidBufB } }] });
    this.fluidBG_BtoA = d.createBindGroup({ layout: this.fluidBGL, entries: [{ binding: 0, resource: { buffer: this.simParamsBuf } }, { binding: 1, resource: { buffer: this.fluidBufB } }, { binding: 2, resource: { buffer: this.fluidBufA } }] });

    const solidVertexLayout = {
      arrayStride: 48,
      attributes: [
        { shaderLocation: 0, offset: 0,  format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x3' },
        { shaderLocation: 3, offset: 36, format: 'float32x3' },
      ],
    };

    const shadowMod = d.createShaderModule({ code: SHADOW_WGSL });
    this.shadowSceneBGL = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } }] });
    this.shadowSceneBG = d.createBindGroup({ layout: this.shadowSceneBGL, entries: [{ binding: 0, resource: { buffer: this.mainSceneUniformBuf } }] });
    this.shadowPipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.shadowSceneBGL, this.modelBGL] }),
      vertex: { module: shadowMod, entryPoint: 'vs_shadow', buffers: [{ arrayStride: 48, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] }] },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less', depthBias: 2, depthBiasSlopeScale: 1.5 },
    });

    const skyMod = d.createShaderModule({ code: SKY_WGSL });
    this.skyBGL = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }] });
    this.skyMainBG = d.createBindGroup({ layout: this.skyBGL, entries: [{ binding: 0, resource: { buffer: this.mainSceneUniformBuf } }] });
    this.skyPipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.skyBGL] }),
      vertex: { module: skyMod, entryPoint: 'vs_sky' },
      fragment: { module: skyMod, entryPoint: 'fs_sky', targets: [{ format: 'rgba16float' }] },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'less-equal' },
    });

    const sceneMod = d.createShaderModule({ code: SCENE_WGSL });
    this.sceneBGL = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      ],
    });
    this.sceneMainBG = d.createBindGroup({
      layout: this.sceneBGL,
      entries: [
        { binding: 0, resource: { buffer: this.mainSceneUniformBuf } },
        { binding: 1, resource: this.shadowDepthView },
        { binding: 2, resource: this.shadowSampler },
        { binding: 3, resource: this.oceanWaveView },
        { binding: 4, resource: this.repeatSampler },
      ],
    });
    this.sceneReflBG = d.createBindGroup({
      layout: this.sceneBGL,
      entries: [
        { binding: 0, resource: { buffer: this.reflSceneUniformBuf } },
        { binding: 1, resource: this.shadowDepthView },
        { binding: 2, resource: this.shadowSampler },
        { binding: 3, resource: this.oceanWaveView },
        { binding: 4, resource: this.repeatSampler },
      ],
    });
    this.scenePipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.sceneBGL, this.modelBGL] }),
      vertex: { module: sceneMod, entryPoint: 'vs_scene', buffers: [solidVertexLayout] },
      fragment: { module: sceneMod, entryPoint: 'fs_scene', targets: [{ format: 'rgba16float' }] },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
    });

    const waterMod = d.createShaderModule({ code: WATER_WGSL });
    this.waterBGL = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'comparison' } },
        { binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 9, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 10, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
      ],
    });
    this.waterPipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.waterBGL] }),
      vertex: { module: waterMod, entryPoint: 'vs_water', buffers: [{ arrayStride: 16, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }] }] },
      fragment: {
        module: waterMod, entryPoint: 'fs_water',
        targets: [{
          format: 'rgba16float',
          blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } },
        }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'less' },
    });

    const partMod = d.createShaderModule({ code: FX_PARTICLE_WGSL });
    this.particlePipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.skyBGL] }),
      vertex: {
        module: partMod, entryPoint: 'vs_particle',
        buffers: [
          { arrayStride: 48, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x3' }] },
          { arrayStride: 32, stepMode: 'instance', attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x4' }, { shaderLocation: 3, offset: 16, format: 'float32x4' }] },
        ],
      },
      fragment: {
        module: partMod, entryPoint: 'fs_particle',
        targets: [{
          format: 'rgba16float',
          blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one-minus-src-alpha', operation: 'add' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' } },
        }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'back' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'less' },
    });

    const coneMod = d.createShaderModule({ code: FX_CONE_WGSL });
    this.conePipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.skyBGL, this.modelBGL] }),
      vertex: {
        module: coneMod, entryPoint: 'vs_cone',
        buffers: [{ arrayStride: 24, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }, { shaderLocation: 1, offset: 12, format: 'float32x2' }, { shaderLocation: 2, offset: 20, format: 'float32' }] }],
      },
      fragment: {
        module: coneMod, entryPoint: 'fs_cone',
        targets: [{ format: 'rgba16float', blend: { color: { srcFactor: 'src-alpha', dstFactor: 'one', operation: 'add' }, alpha: { srcFactor: 'zero', dstFactor: 'one', operation: 'add' } } }],
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'less' },
    });

    const postMod = d.createShaderModule({ code: POST_WGSL });
    this.postBGL = d.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'depth' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
      ],
    });
    this.postPipeline = d.createRenderPipeline({
      layout: d.createPipelineLayout({ bindGroupLayouts: [this.postBGL] }),
      vertex: { module: postMod, entryPoint: 'vs_post' },
      fragment: { module: postMod, entryPoint: 'fs_post', targets: [{ format: this.canvasFormat }] },
      primitive: { topology: 'triangle-list' },
    });
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.floor(this.canvas.clientWidth * dpr));
    const h = Math.max(2, Math.floor(this.canvas.clientHeight * dpr));
    if (w === this.width && h === this.height) return;

    this.width = w; this.height = h;
    this.canvas.width = w; this.canvas.height = h;
    this.context.configure({ device: this.device, format: this.canvasFormat, alphaMode: 'opaque' });

    for (const k of ['sceneColorTex', 'sceneColorCopyTex', 'sceneDepthTex', 'sceneDepthCopyTex', 'reflColorTex', 'reflDepthTex']) {
      if (this[k]) this[k].destroy();
    }

    const d = this.device;
    this.sceneColorTex     = d.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
    this.sceneColorCopyTex = d.createTexture({ size: [w, h], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.sceneDepthTex     = d.createTexture({ size: [w, h], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC });
    this.sceneDepthCopyTex = d.createTexture({ size: [w, h], format: 'depth32float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });

    const rw = Math.max(256, Math.floor(w * 0.5));
    const rh = Math.max(256, Math.floor(h * 0.5));
    this.reflWidth = rw; this.reflHeight = rh;
    this.reflColorTex = d.createTexture({ size: [rw, rh], format: 'rgba16float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    this.reflDepthTex = d.createTexture({ size: [rw, rh], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT });

    this.sceneColorView     = this.sceneColorTex.createView();
    this.sceneColorCopyView = this.sceneColorCopyTex.createView();
    this.sceneDepthView     = this.sceneDepthTex.createView();
    this.sceneDepthCopyView = this.sceneDepthCopyTex.createView();
    this.reflColorView      = this.reflColorTex.createView();
    this.reflDepthView      = this.reflDepthTex.createView();

    this.waterBG = d.createBindGroup({
      layout: this.waterBGL,
      entries: [
        { binding: 0, resource: { buffer: this.mainSceneUniformBuf } },
        { binding: 1, resource: { buffer: this.fluidBufA } },
        { binding: 2, resource: this.sceneColorCopyView },
        { binding: 3, resource: this.sceneDepthCopyView },
        { binding: 4, resource: this.reflColorView },
        { binding: 5, resource: this.linearSampler },
        { binding: 6, resource: this.shadowDepthView },
        { binding: 7, resource: this.shadowSampler },
        { binding: 8, resource: this.oceanWaveView },
        { binding: 9, resource: this.repeatSampler },
        { binding: 10, resource: this.oceanFoamView },
      ],
    });
    this.postBG = d.createBindGroup({
      layout: this.postBGL,
      entries: [
        { binding: 0, resource: { buffer: this.mainSceneUniformBuf } },
        { binding: 1, resource: this.sceneColorView },
        { binding: 2, resource: this.sceneDepthView },
        { binding: 3, resource: this.linearSampler },
      ],
    });
  }

  prewarmSimulation() {
    // 预演 36 帧让 512×512 高清流体在首帧即展现出清晰的船体 V 形开尔文尾迹与波纹！
    for (let i = 0; i < 36; i++) {
      this.time += 0.032;
      this.sim.update(0.032, this.time, this.waveScale);
      this.writeSimParams(0.032);
      const enc = this.device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(this.fluidPipeline);
      const wg = Math.ceil(SIM_GRID_SIZE / 8);
      pass.setBindGroup(0, this.fluidBG_AtoB); pass.dispatchWorkgroups(wg, wg);
      pass.setBindGroup(0, this.fluidBG_BtoA); pass.dispatchWorkgroups(wg, wg);
      pass.end();
      this.device.queue.submit([enc.finish()]);
    }
  }

  setMood(key) { if (MOOD_PRESETS[key]) { this.currentMoodKey = key; this.spotlightOverride = null; } }
  setThrottle(v) { this.sim.boat.targetThrottle = clamp(v, 0, 1); }
  setWaveScale(v) { this.waveScale = clamp(v, 0.25, 1.85); }
  setDofStrength(v) { this.dofStrength = clamp(v, 0.0, 1.3); }

  cycleCameraMode() {
    if (this.cameraMode === 'diorama') {
      this.cameraMode = 'harbor';
      this.camYaw = 0.08; this.camPitch = 0.70; this.camDist = 34.0;
    } else if (this.cameraMode === 'harbor') {
      this.cameraMode = 'village';
      this.camYaw = -0.35; this.camPitch = 0.44; this.camDist = 17.5;
    } else {
      this.cameraMode = 'diorama';
      this.camYaw = 0.16; this.camPitch = 0.50; this.camDist = 30.8;
    }
    return this.cameraMode;
  }

  focusMission(mode) {
    this.sim.focusMission(mode);
    this.cameraMode = 'diorama';
    if (mode === 'berthing') {
      this.camYaw = 0.25; this.camPitch = 0.62; this.camDist = 19.5;
    } else if (mode === 'towing') {
      this.camYaw = 0.18; this.camPitch = 0.60; this.camDist = 18.5;
    } else {
      this.camYaw = 0.10; this.camPitch = 0.66; this.camDist = 18.0;
    }
  }

  triggerContextualAction() { return this.sim.triggerContextualAction(); }
  toggleAutoCruise() {
    this.sim.boat.autoCruise = !this.sim.boat.autoCruise;
    if (this.sim.boat.autoCruise) this.sim.boat.waypoint = null;
    return this.sim.boat.autoCruise;
  }
  toggleSpotlight() { this.spotlightOverride = !this.isSpotlightActive(); return this.spotlightOverride; }
  isSpotlightActive() { return this.spotlightOverride !== null ? this.spotlightOverride : MOOD_PRESETS[this.currentMoodKey].spotlightAuto > 0.35; }
  honkHorn() {
    this.sim.triggerHorn();
    this.audio.playHorn();
    this.pointer.rippleX = this.sim.boat.x; this.pointer.rippleZ = this.sim.boat.z;
    this.pointer.rippleStr = 0.28; this.pointer.rippleRad = 1.9;
  }
  toggleAudio() { return this.audio.toggle(); }

  screenToWaterPoint(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = 1 - ((clientY - rect.top) / rect.height) * 2;
    const nearP = Mat4.transformPoint(this.invViewProjMat, [ndcX, ndcY, 0]);
    const farP  = Mat4.transformPoint(this.invViewProjMat, [ndcX, ndcY, 1]);
    const dirY = farP[1] - nearP[1];
    if (Math.abs(dirY) < 1e-4) return null;
    const t = -nearP[1] / dirY;
    if (t <= 0 || t > 180) return null;
    return [nearP[0] + (farP[0] - nearP[0]) * t, nearP[2] + (farP[2] - nearP[2]) * t];
  }

  bindInputEvents() {
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp')    this.sim.keys.forward = true;
      if (k === 's' || e.key === 'ArrowDown')  this.sim.keys.backward = true;
      if (k === 'a' || e.key === 'ArrowLeft')  this.sim.keys.left = true;
      if (k === 'd' || e.key === 'ArrowRight') this.sim.keys.right = true;
      if (k === 'h' || k === ' ') { e.preventDefault(); this.honkHorn(); }
      if (k === 'e' || k === 'f') { this.triggerContextualAction(); }
      if (k === 'l') { this.ui.onSpotlightChange?.(this.toggleSpotlight()); }
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp')    this.sim.keys.forward = false;
      if (k === 's' || e.key === 'ArrowDown')  this.sim.keys.backward = false;
      if (k === 'a' || e.key === 'ArrowLeft')  this.sim.keys.left = false;
      if (k === 'd' || e.key === 'ArrowRight') this.sim.keys.right = false;
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointer.down = true; this.pointer.button = e.button; this.pointer.dragged = false;
      this.pointer.startX = this.pointer.lastX = e.clientX;
      this.pointer.startY = this.pointer.lastY = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
      if (e.button === 2 || e.shiftKey) {
        const hit = this.screenToWaterPoint(e.clientX, e.clientY);
        if (hit) { this.pointer.rippleX = hit[0]; this.pointer.rippleZ = hit[1]; this.pointer.rippleStr = 0.24; this.pointer.rippleRad = 1.15; }
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.pointer.down) return;
      const dx = e.clientX - this.pointer.lastX, dy = e.clientY - this.pointer.lastY;
      this.pointer.lastX = e.clientX; this.pointer.lastY = e.clientY;
      if (Math.hypot(e.clientX - this.pointer.startX, e.clientY - this.pointer.startY) > 5) this.pointer.dragged = true;
      if (this.pointer.button === 2 || e.shiftKey) {
        const hit = this.screenToWaterPoint(e.clientX, e.clientY);
        if (hit) { this.pointer.rippleX = hit[0]; this.pointer.rippleZ = hit[1]; this.pointer.rippleStr = 0.20; this.pointer.rippleRad = 1.05; }
      } else {
        this.camYaw -= dx * 0.0058;
        this.camPitch = clamp(this.camPitch + dy * 0.0046, 0.16, 1.18);
      }
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!this.pointer.down) return;
      this.pointer.down = false;
      if (!this.pointer.dragged && this.pointer.button === 0 && !e.shiftKey) {
        const hit = this.screenToWaterPoint(e.clientX, e.clientY);
        if (hit) {
          this.pointer.rippleX = hit[0]; this.pointer.rippleZ = hit[1];
          this.pointer.rippleStr = 0.34; this.pointer.rippleRad = 1.3;
          if (this.sim.setWaypoint(hit[0], hit[1])) { this.cameraMode = 'diorama'; this.ui.onAutoCruiseChange?.(false); }
        }
      }
    });
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.camDist = clamp(this.camDist * (1 + e.deltaY * 0.00085), 8.0, 44.0);
    }, { passive: false });
  }

  updateMoodTransition(dt) {
    const target = MOOD_PRESETS[this.currentMoodKey];
    const k = 1 - Math.exp(-dt * 2.6);
    const s = this.moodState;
    s.nightFactor = lerp(s.nightFactor, target.nightFactor, k);
    s.fogDensity  = lerp(s.fogDensity, target.fogDensity, k);
    s.exposure    = lerp(s.exposure, target.exposure, k);
    s.lampIntensity = lerp(s.lampIntensity, target.lampIntensity, k);
    s.spotlightAuto = lerp(s.spotlightAuto, target.spotlightAuto, k);
    for (let i = 0; i < 3; i++) {
      s.sunDir[i]       = lerp(s.sunDir[i], target.sunDir[i], k);
      s.sunColor[i]     = lerp(s.sunColor[i], target.sunColor[i], k);
      s.skyZenith[i]    = lerp(s.skyZenith[i], target.skyZenith[i], k);
      s.skyHorizon[i]   = lerp(s.skyHorizon[i], target.skyHorizon[i], k);
      s.waterShallow[i] = lerp(s.waterShallow[i], target.waterShallow[i], k);
      s.waterDeep[i]    = lerp(s.waterDeep[i], target.waterDeep[i], k);
    }
    const dl = Math.hypot(s.sunDir[0], s.sunDir[1], s.sunDir[2]) || 1;
    s.sunDir[0] /= dl; s.sunDir[1] /= dl; s.sunDir[2] /= dl;
  }

  writeSimParams(dt) {
    const b = this.sim.boat, s = this.sim.containerShip, p = this.simParamsCPU;
    p[0] = SIM_GRID_SIZE; p[1] = SIM_WORLD_SIZE; p[2] = dt; p[3] = this.time;
    p[4] = b.x; p[5] = b.z; p[6] = Math.sin(b.yaw); p[7] = Math.cos(b.yaw);
    p[8] = b.vx; p[9] = b.vz; p[10] = b.speed; p[11] = b.angularVel;
    p[12] = this.pointer.rippleX; p[13] = this.pointer.rippleZ; p[14] = this.pointer.rippleStr; p[15] = this.pointer.rippleRad;
    p[16] = s.x; p[17] = s.z; p[18] = Math.sin(s.yaw); p[19] = Math.cos(s.yaw);
    p[20] = s.vx; p[21] = s.vz; p[22] = Math.hypot(s.vx, s.vz); p[23] = 1.0;
    p[24] = this.sim.buoyStates[0].x; p[25] = this.sim.buoyStates[0].z; p[26] = 0.6; p[27] = this.sim.buoyStates[0].phase;
    p[28] = this.sim.trailingBuoy.x; p[29] = this.sim.trailingBuoy.z; p[30] = Math.abs(b.speed); p[31] = 1.0;
    this.device.queue.writeBuffer(this.simParamsBuf, 0, p);
    this.pointer.rippleStr *= 0.45;
    if (Math.abs(this.pointer.rippleStr) < 0.002) this.pointer.rippleStr = 0;
  }

  updateCameraAndUniforms(dt) {
    const b = this.sim.boat;
    const followK = 1 - Math.exp(-dt * 4.5);

    let tx, ty, tz;
    if (this.cameraMode === 'village') {
      const vi = WORLD_LANDMARKS.villageIsland;
      tx = vi.x - 1.0; ty = 1.2; tz = vi.z + 4.0;
    } else if (this.cameraMode === 'harbor') {
      tx = b.x * 0.60; ty = 1.1; tz = b.z * 0.60 - 1.5;
    } else if (this.sim.towedTarget?.kind === 'ship') {
      const s = this.sim.containerShip;
      tx = lerp(b.x, s.x, 0.36); ty = 0.95; tz = lerp(b.z, s.z, 0.36);
    } else {
      tx = b.x * 0.44 + WORLD_LANDMARKS.homeIsland.x * 0.56 + 0.4;
      ty = 1.85 + b.y * 0.18;
      tz = b.z * 0.44 + WORLD_LANDMARKS.homeIsland.z * 0.56 - 0.6;
    }

    this.camTarget[0] = lerp(this.camTarget[0], tx, followK);
    this.camTarget[1] = lerp(this.camTarget[1], ty, followK);
    this.camTarget[2] = lerp(this.camTarget[2], tz, followK);

    const cp = Math.cos(this.camPitch), sp = Math.sin(this.camPitch);
    this.camPos[0] = this.camTarget[0] + Math.sin(this.camYaw) * cp * this.camDist;
    this.camPos[1] = Math.max(1.2, this.camTarget[1] + sp * this.camDist);
    this.camPos[2] = this.camTarget[2] + Math.cos(this.camYaw) * cp * this.camDist;

    const aspect = this.width / Math.max(this.height, 1);
    const fov = (34.5 * Math.PI) / 180;
    const nearP = 0.45, farP = 190.0;

    Mat4.perspective(this.projMat, fov, aspect, nearP, farP);
    Mat4.lookAt(this.viewMat, this.camPos, this.camTarget, [0, 1, 0]);
    Mat4.multiply(this.viewProjMat, this.projMat, this.viewMat);
    Mat4.invert(this.invViewProjMat, this.viewProjMat);

    const reflEye = [this.camPos[0], -this.camPos[1], this.camPos[2]];
    const reflTgt = [this.camTarget[0], -this.camTarget[1], this.camTarget[2]];
    Mat4.lookAt(this.reflViewMat, reflEye, reflTgt, [0, 1, 0]);
    Mat4.multiply(this.reflViewProjMat, this.projMat, this.reflViewMat);

    const sunDir = this.moodState.sunDir;
    const shadowCenter = [this.camTarget[0] * 0.55, 0, this.camTarget[2] * 0.55];
    const lightEye = [shadowCenter[0] + sunDir[0] * 60, Math.max(sunDir[1], 0.22) * 60, shadowCenter[2] + sunDir[2] * 60];
    Mat4.lookAt(this.lightViewMat, lightEye, shadowCenter, [0, 1, 0]);
    Mat4.ortho(this.lightProjMat, -42, 42, -42, 42, 6, 140);
    Mat4.multiply(this.lightViewProjMat, this.lightProjMat, this.lightViewMat);

    const sinY = Math.sin(b.yaw), cosY = Math.cos(b.yaw);
    const spotPos = [b.x + sinY * 1.15, b.y + 1.86, b.z + cosY * 1.15];
    const spotFwd = [sinY * 0.96, -0.26 - b.pitch * 0.5, cosY * 0.96];
    const spotActive = this.spotlightOverride !== null ? (this.spotlightOverride ? 1.0 : 0.0) : this.moodState.spotlightAuto;

    const vi = WORLD_LANDMARKS.villageIsland;
    const hi = WORLD_LANDMARKS.homeIsland;
    const sw = WORLD_LANDMARKS.stoneWharf;
    const L = this.moodState.lampIntensity;
    const twinkle = 0.92 + 0.08 * Math.sin(this.time * 4.2);

    const lights = [
      { p: [vi.x - 5.2, 2.75, vi.z + 10.6, 13.5], c: [1.0, 0.76, 0.36, L * 1.25] },
      { p: [vi.x - 3.0, 2.75, vi.z +  7.5, 13.5], c: [1.0, 0.74, 0.34, L * 1.25] },
      { p: [vi.x + 1.4, 2.85, vi.z +  3.2, 15.5], c: [1.0, 0.75, 0.40, L * 1.35 * twinkle] },
      { p: [vi.x - 2.4, 2.70, vi.z +  1.8, 12.5], c: [1.0, 0.72, 0.36, L * 1.15] },
      { p: [vi.x + 5.6, 2.70, vi.z +  2.4, 12.5], c: [1.0, 0.74, 0.38, L * 1.15] },
      { p: [vi.x - 4.4, 2.50, vi.z +  0.5, 13.0], c: [1.0, 0.76, 0.42, L * 1.05] },
      { p: [hi.lighthouse.x, 8.6, hi.lighthouse.z, 25.0], c: [1.0, 0.82, 0.44, L * 1.65] },
      { p: [hi.pier.x + 1.8, 2.75, hi.pier.z + 0.5, 12.5], c: [1.0, 0.76, 0.38, L * 1.10] },
      { p: [hi.x - 1.5, 2.4, hi.z + 0.8, 13.0],            c: [1.0, 0.78, 0.42, L * 1.00] },
      { p: [sw.x - 5.2, 4.4, sw.z + 0.5, 17.0], c: [1.0, 0.78, 0.40, L * 1.15] },
      { p: [sw.x + 3.8, 4.4, sw.z - 1.4, 17.0], c: [1.0, 0.78, 0.40, L * 1.15] },
      { p: [b.x, b.y + 1.5, b.z, 9.5],          c: [1.0, 0.74, 0.36, L * 0.65] },
    ];

    const focusDist = Math.hypot(this.camTarget[0] - this.camPos[0], this.camTarget[1] - this.camPos[1], this.camTarget[2] - this.camPos[2]);

    const fillScene = (arr, isRefl) => {
      arr.set(isRefl ? this.reflViewProjMat : this.viewProjMat, 0);
      arr.set(this.reflViewProjMat, 16);
      arr.set(this.lightViewProjMat, 32);
      arr.set(this.invViewProjMat, 48);

      const eye = isRefl ? reflEye : this.camPos;
      arr[64] = eye[0]; arr[65] = eye[1]; arr[66] = eye[2]; arr[67] = this.time;
      arr[68] = sunDir[0]; arr[69] = sunDir[1]; arr[70] = sunDir[2]; arr[71] = this.moodState.nightFactor;
      arr[72] = this.moodState.sunColor[0]; arr[73] = this.moodState.sunColor[1]; arr[74] = this.moodState.sunColor[2]; arr[75] = this.waveScale;
      arr[76] = this.moodState.skyZenith[0]; arr[77] = this.moodState.skyZenith[1]; arr[78] = this.moodState.skyZenith[2]; arr[79] = this.moodState.fogDensity;
      arr[80] = this.moodState.skyHorizon[0]; arr[81] = this.moodState.skyHorizon[1]; arr[82] = this.moodState.skyHorizon[2]; arr[83] = this.moodState.exposure;
      arr[84] = this.moodState.waterShallow[0]; arr[85] = this.moodState.waterShallow[1]; arr[86] = this.moodState.waterShallow[2]; arr[87] = SIM_WORLD_SIZE;
      arr[88] = this.moodState.waterDeep[0]; arr[89] = this.moodState.waterDeep[1]; arr[90] = this.moodState.waterDeep[2]; arr[91] = SIM_GRID_SIZE;
      arr[92] = isRefl ? 1.0 : 0.0; arr[93] = -0.10;
      arr[94] = isRefl ? this.reflWidth : this.width;
      arr[95] = isRefl ? this.reflHeight : this.height;
      arr[96] = focusDist; arr[97] = this.dofStrength; arr[98] = nearP; arr[99] = farP;
      arr[100] = spotPos[0]; arr[101] = spotPos[1]; arr[102] = spotPos[2]; arr[103] = spotActive;
      arr[104] = spotFwd[0]; arr[105] = spotFwd[1]; arr[106] = spotFwd[2]; arr[107] = this.time * 0.7;

      let wpX = 0, wpZ = 0, wpOn = 0;
      if (b.waypoint) { wpX = b.waypoint.x; wpZ = b.waypoint.z; wpOn = 1; }
      else if (this.sim.towedTarget?.kind === 'ship') { wpX = sw.berthTarget.x; wpZ = sw.berthTarget.z; wpOn = 1; }
      else if (this.sim.towedTarget?.kind === 'raft') { wpX = this.sim.towedTarget.ref.targetX; wpZ = this.sim.towedTarget.ref.targetZ; wpOn = 1; }
      arr[108] = wpX; arr[109] = wpZ; arr[110] = wpOn; arr[111] = this.time;

      for (let i = 0; i < 12; i++) {
        arr.set(lights[i].p, 112 + i * 4);
        arr.set(lights[i].c, 160 + i * 4);
      }
    };

    fillScene(this.mainSceneCPU, false);
    fillScene(this.reflSceneCPU, true);
    this.device.queue.writeBuffer(this.mainSceneUniformBuf, 0, this.mainSceneCPU);
    this.device.queue.writeBuffer(this.reflSceneUniformBuf, 0, this.reflSceneCPU);
  }

  prepareDrawList() {
    const drawList = [], coneList = [];
    let slot = 0;
    const tmpM = Mat4.create();

    const push = (mesh, mat, tint = [1, 1, 1], emScale = 1.0, castShadow = true, reflect = true) => {
      if (slot >= MAX_MODELS) return null;
      const base = (slot * MODEL_STRIDE) / 4;
      this.modelCPU.set(mat, base);
      this.modelCPU[base + 16] = tint[0]; this.modelCPU[base + 17] = tint[1];
      this.modelCPU[base + 18] = tint[2]; this.modelCPU[base + 19] = emScale;
      const item = { mesh, offset: slot * MODEL_STRIDE, castShadow, reflect };
      slot++;
      return item;
    };

    Mat4.identity(tmpM);
    drawList.push(push(this.meshes.world, tmpM, [1, 1, 1], 1.0, true, true));

    const b = this.sim.boat;
    Mat4.fromTRS(tmpM, [b.x, b.y, b.z], b.yaw, b.pitch, b.roll);
    drawList.push(push(this.meshes.boat, tmpM, [1, 1, 1], 1.0, true, true));

    const s = this.sim.containerShip;
    Mat4.fromTRS(tmpM, [s.x, s.y, s.z], s.yaw, s.pitch, s.roll);
    drawList.push(push(this.meshes.ship, tmpM, [1, 1, 1], 1.0, true, true));

    for (const r of this.sim.cargoRafts) {
      Mat4.fromTRS(tmpM, [r.x, r.y, r.z], r.yaw, r.pitch, r.roll);
      drawList.push(push(this.meshes.raft, tmpM, [1, 1, 1], 1.0, true, true));
      const fCol = r.flagColor === 'blue' ? [0.16, 0.36, 0.88] : [0.92, 0.40, 0.14];
      drawList.push(push(this.meshes.raftFlag, tmpM, fCol, 1.0, false, true));
    }

    const ropePts = this.sim.towRopePoints;
    for (let i = 0; i < ropePts.length - 1; i++) {
      const p0 = ropePts[i], p1 = ropePts[i + 1];
      const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.01) continue;
      Mat4.fromTRS(tmpM, p0, Math.atan2(dx, dz), -Math.atan2(dy, Math.hypot(dx, dz)), 0, [0.055, 0.055, len + 0.02]);
      drawList.push(push(this.meshes.ropeCyl, tmpM, [0.88, 0.68, 0.28], 1.1, false, true));
    }

    for (const bu of this.sim.buoyStates) {
      Mat4.fromTRS(tmpM, [bu.x, bu.y, bu.z], 0, bu.pitch, bu.roll);
      drawList.push(push(this.meshes.buoy, tmpM, [1, 1, 1], 1.0, true, true));
    }
    Mat4.fromTRS(tmpM, [this.sim.trailingBuoy.x, this.sim.trailingBuoy.y, this.sim.trailingBuoy.z], b.yaw, b.pitch * 0.5, b.roll * 0.5);
    drawList.push(push(this.meshes.smallBuoy, tmpM, [1, 1, 1], 1.0, false, true));

    // 浅水珊瑚礁上明快鲜艳的小鱼与荧光水母
    const fishPalette = [[1.0, 0.68, 0.22], [1.0, 0.45, 0.62], [0.35, 0.90, 1.0], [1.0, 0.86, 0.32]];
    for (let i = 0; i < this.fishes.length; i++) {
      const f = this.fishes[i];
      const ang = this.time * f.speed + f.phase;
      const fx = f.cx + Math.cos(ang) * f.radius;
      const fz = f.cz + Math.sin(ang) * f.radius;
      const bed = getSeabedHeight(fx, fz);
      const fy = Math.max(bed + 0.20, Math.min(-0.28, f.depth + Math.sin(this.time * 2.4 + i) * 0.06));
      Mat4.fromTRS(tmpM, [fx, fy, fz], Math.atan2(-Math.sin(ang) * f.speed, Math.cos(ang) * f.speed), 0, Math.sin(this.time * 9 + i) * 0.14, [0.85, 0.85, 0.85]);
      drawList.push(push(this.meshes.fish, tmpM, fishPalette[i % fishPalette.length], 1.2, false, false));
    }
    for (let i = 0; i < this.jellyfishes.length; i++) {
      const j = this.jellyfishes[i];
      const pulse = 1.0 + Math.sin(this.time * 3.8 + j.phase) * 0.12;
      Mat4.fromTRS(tmpM, [j.x, j.depth + Math.sin(this.time * 1.9 + j.phase) * 0.10, j.z], this.time * 0.2 + j.phase, 0, 0, [pulse, 1.0 / pulse, pulse]);
      drawList.push(push(this.meshes.jelly, tmpM, [1.0, 0.78, 1.0], 1.3, false, false));
    }

    // 4 只雕塑振翅大嘴鹈鹕（在西北开阔海域编队巡航，emScale = -10 - phase 驱动平滑羽翼振翅！）
    for (let i = 0; i < this.pelicans.length; i++) {
      const pl = this.pelicans[i];
      const ang = this.time * 0.20 - pl.offsetAngle + 2.4;
      const px = -14.5 + Math.cos(ang) * pl.offsetRadius;
      const pz = -9.5 + Math.sin(ang) * pl.offsetRadius;
      const py = pl.height + Math.sin(this.time * 2.2 + pl.phase) * 0.30;
      Mat4.fromTRS(tmpM, [px, py, pz], Math.atan2(-Math.sin(ang), Math.cos(ang)), 0, -0.14, [1.15, 1.15, 1.15]);
      drawList.push(push(this.meshes.pelican, tmpM, [1, 1, 1], -10.0 - pl.phase, true, true));
    }

    // 3 只洁白振翅雕塑海鸥（在灯塔上方晴空优美翱翔）
    for (let i = 0; i < this.seagulls.length; i++) {
      const sg = this.seagulls[i];
      const ang = this.time * sg.speed + sg.phase;
      const px = sg.cx + Math.cos(ang) * sg.radius;
      const pz = sg.cz + Math.sin(ang) * sg.radius;
      const py = sg.height + Math.sin(this.time * 1.8 + sg.phase) * 0.32;
      Mat4.fromTRS(tmpM, [px, py, pz], Math.atan2(-Math.sin(ang), Math.cos(ang)), 0, -0.18, [0.92, 0.92, 0.92]);
      drawList.push(push(this.meshes.seagull, tmpM, [1, 1, 1], -10.0 - sg.phase * 1.5, true, true));
    }

    // 体积光锥
    const spotActive = this.spotlightOverride !== null ? (this.spotlightOverride ? 1.0 : 0.0) : this.moodState.spotlightAuto;
    if (spotActive > 0.04) {
      const sinY = Math.sin(b.yaw), cosY = Math.cos(b.yaw);
      Mat4.fromTRS(tmpM, [b.x + sinY * 1.12, b.y + 1.86, b.z + cosY * 1.12], b.yaw, b.pitch + 0.24, b.roll, [2.5, 2.1, 14.5]);
      coneList.push(push(this.meshes.cone, tmpM, [1.0, 0.88, 0.62], 0.32 * spotActive, false, false));
    }
    const lh = WORLD_LANDMARKS.homeIsland.lighthouse;
    const lhAlpha = 0.06 + this.moodState.nightFactor * 0.42;
    Mat4.fromTRS(tmpM, [lh.x, 8.6, lh.z], this.time * 0.65, 0.22, 0, [4.6, 3.8, 30.0]);
    coneList.push(push(this.meshes.cone, tmpM, [1.0, 0.86, 0.54], lhAlpha, false, false));

    this.device.queue.writeBuffer(this.modelUniformBuf, 0, this.modelCPU, 0, (slot * MODEL_STRIDE) / 4);

    let pCount = 0;
    for (const p of this.sim.smokePuffs) {
      if (pCount >= MAX_PARTICLES) break;
      const t = p.age / p.maxAge;
      const alpha = Math.sin(Math.min(t * 4.5, 1.0) * Math.PI * 0.5) * (1.0 - t) * 0.84;
      const off = pCount * 8;
      this.particleCPU[off] = p.x; this.particleCPU[off + 1] = p.y; this.particleCPU[off + 2] = p.z; this.particleCPU[off + 3] = p.radius;
      this.particleCPU[off + 4] = 0.85; this.particleCPU[off + 5] = 0.86; this.particleCPU[off + 6] = 0.84; this.particleCPU[off + 7] = alpha;
      pCount++;
    }
    for (const d of this.sim.sprayDrops) {
      if (pCount >= MAX_PARTICLES) break;
      const off = pCount * 8;
      this.particleCPU[off] = d.x; this.particleCPU[off + 1] = d.y; this.particleCPU[off + 2] = d.z; this.particleCPU[off + 3] = d.radius;
      this.particleCPU[off + 4] = 0.90; this.particleCPU[off + 5] = 0.96; this.particleCPU[off + 6] = 0.95; this.particleCPU[off + 7] = (1 - d.age / d.maxAge) * 0.78;
      pCount++;
    }
    if (pCount > 0) this.device.queue.writeBuffer(this.particleInstBuf, 0, this.particleCPU, 0, pCount * 8);

    return { drawList: drawList.filter(Boolean), coneList: coneList.filter(Boolean), particleCount: pCount };
  }

  loop(ts) {
    const dt = Math.min((ts - this.lastFrameTs) / 1000, 0.05);
    this.lastFrameTs = ts;
    this.time += dt;

    if (Math.floor(this.time * 5) !== Math.floor((this.time - dt) * 5)) {
      this.ui.onStateUpdate?.({
        coins: this.sim.coins,
        mission: this.sim.getMissionHUDState(),
        action: this.sim.getContextualAction(),
      });
    }

    this.updateMoodTransition(dt);
    this.sim.update(dt, this.time, this.waveScale);
    this.audio.update(Math.abs(this.sim.boat.speed), this.time);

    this.writeSimParams(dt);
    this.updateCameraAndUniforms(dt);
    const { drawList, coneList, particleCount } = this.prepareDrawList();

    const enc = this.device.createCommandEncoder();

    // 固定 60Hz 流体步进累加器（确保 60Hz/120Hz/144Hz/240Hz 显示器波速与波幅完全一致，杜绝高刷屏巨浪翻涌！）
    this.fluidAccum = Math.min(this.fluidAccum + dt, 0.05);
    const fixedStep = 1 / 60;
    let simPairs = 0;
    while (this.fluidAccum >= fixedStep && simPairs < 2) {
      this.fluidAccum -= fixedStep;
      simPairs++;
    }
    if (simPairs > 0) {
      const cPass = enc.beginComputePass();
      cPass.setPipeline(this.fluidPipeline);
      const wg = Math.ceil(SIM_GRID_SIZE / 8);
      for (let sp = 0; sp < simPairs; sp++) {
        cPass.setBindGroup(0, this.fluidBG_AtoB); cPass.dispatchWorkgroups(wg, wg);
        cPass.setBindGroup(0, this.fluidBG_BtoA); cPass.dispatchWorkgroups(wg, wg);
      }
      cPass.end();
    }

    {
      const sPass = enc.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: { view: this.shadowDepthView, depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
      sPass.setPipeline(this.shadowPipeline);
      sPass.setBindGroup(0, this.shadowSceneBG);
      for (const item of drawList) {
        if (!item.castShadow) continue;
        sPass.setBindGroup(1, this.modelBG, [item.offset]);
        sPass.setVertexBuffer(0, item.mesh.vb);
        sPass.setIndexBuffer(item.mesh.ib, 'uint32');
        sPass.drawIndexed(item.mesh.indexCount);
      }
      sPass.end();
    }

    {
      const rPass = enc.beginRenderPass({
        colorAttachments: [{ view: this.reflColorView, clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'store' }],
        depthStencilAttachment: { view: this.reflDepthView, depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
      rPass.setPipeline(this.scenePipeline);
      rPass.setBindGroup(0, this.sceneReflBG);
      for (const item of drawList) {
        if (!item.reflect) continue;
        rPass.setBindGroup(1, this.modelBG, [item.offset]);
        rPass.setVertexBuffer(0, item.mesh.vb);
        rPass.setIndexBuffer(item.mesh.ib, 'uint32');
        rPass.drawIndexed(item.mesh.indexCount);
      }
      rPass.end();
    }

    {
      const mPass = enc.beginRenderPass({
        colorAttachments: [{ view: this.sceneColorView, clearValue: { r: 0.1, g: 0.25, b: 0.35, a: 1 }, loadOp: 'clear', storeOp: 'store' }],
        depthStencilAttachment: { view: this.sceneDepthView, depthClearValue: 1.0, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
      mPass.setPipeline(this.skyPipeline);
      mPass.setBindGroup(0, this.skyMainBG);
      mPass.draw(3);

      mPass.setPipeline(this.scenePipeline);
      mPass.setBindGroup(0, this.sceneMainBG);
      for (const item of drawList) {
        mPass.setBindGroup(1, this.modelBG, [item.offset]);
        mPass.setVertexBuffer(0, item.mesh.vb);
        mPass.setIndexBuffer(item.mesh.ib, 'uint32');
        mPass.drawIndexed(item.mesh.indexCount);
      }
      mPass.end();
    }

    enc.copyTextureToTexture({ texture: this.sceneColorTex }, { texture: this.sceneColorCopyTex }, [this.width, this.height]);
    enc.copyTextureToTexture({ texture: this.sceneDepthTex }, { texture: this.sceneDepthCopyTex }, [this.width, this.height]);

    {
      const wPass = enc.beginRenderPass({
        colorAttachments: [{ view: this.sceneColorView, loadOp: 'load', storeOp: 'store' }],
        depthStencilAttachment: { view: this.sceneDepthView, depthLoadOp: 'load', depthStoreOp: 'store' },
      });
      wPass.setPipeline(this.waterPipeline);
      wPass.setBindGroup(0, this.waterBG);
      wPass.setVertexBuffer(0, this.meshes.water.vb);
      wPass.setIndexBuffer(this.meshes.water.ib, 'uint32');
      wPass.drawIndexed(this.meshes.water.indexCount);

      if (particleCount > 0) {
        wPass.setPipeline(this.particlePipeline);
        wPass.setBindGroup(0, this.skyMainBG);
        wPass.setVertexBuffer(0, this.meshes.sphere.vb);
        wPass.setVertexBuffer(1, this.particleInstBuf);
        wPass.setIndexBuffer(this.meshes.sphere.ib, 'uint32');
        wPass.drawIndexed(this.meshes.sphere.indexCount, particleCount);
      }
      if (coneList.length > 0) {
        wPass.setPipeline(this.conePipeline);
        wPass.setBindGroup(0, this.skyMainBG);
        for (const c of coneList) {
          wPass.setBindGroup(1, this.modelBG, [c.offset]);
          wPass.setVertexBuffer(0, c.mesh.vb);
          wPass.setIndexBuffer(c.mesh.ib, 'uint32');
          wPass.drawIndexed(c.mesh.indexCount);
        }
      }
      wPass.end();
    }

    {
      const pPass = enc.beginRenderPass({
        colorAttachments: [{ view: this.context.getCurrentTexture().createView(), clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: 'clear', storeOp: 'store' }],
      });
      pPass.setPipeline(this.postPipeline);
      pPass.setBindGroup(0, this.postBG);
      pPass.draw(3);
      pPass.end();
    }

    this.device.queue.submit([enc.finish()]);
    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }
}

function cloneMood(m) {
  return {
    ...m,
    sunDir: [...m.sunDir], sunColor: [...m.sunColor],
    skyZenith: [...m.skyZenith], skyHorizon: [...m.skyHorizon],
    waterShallow: [...m.waterShallow], waterDeep: [...m.waterDeep],
  };
}
