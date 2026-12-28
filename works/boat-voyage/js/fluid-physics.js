// 2.0 耦合流体物理、六岛群岛海床地形与三大拖船玩法（巨轮靠泊 / 彩旗货筏拖运 / 珊瑚礁捕鱼）
import { clamp, fbm2D, lerp, smoothstep } from './math-utils.js';

export const SIM_GRID_SIZE = 512;
export const SIM_WORLD_SIZE = 128.0; // [-64, +64]，单格精度 0.25m，船体水波纹清晰锐利！

// 6 组多方向 Gerstner 涌浪（与水体 WGSL 严格同步）
export const GERSTNER_WAVES = [
  [ 0.84,  0.54, 0.25, 11.5, 1.12, 0.145],
  [-0.48,  0.88, 0.23,  7.2, 1.24, 0.105],
  [ 0.25, -0.97, 0.21,  4.6, 1.38, 0.072],
  [-0.91, -0.41, 0.19,  3.0, 1.52, 0.050],
  [ 0.62, -0.78, 0.17,  2.0, 1.68, 0.034],
  [-0.22,  0.97, 0.15,  1.4, 1.86, 0.022],
];

// 参照图 1~4 布局的丰富微缩群岛与水下珊瑚生态礁
export const WORLD_LANDMARKS = {
  // 1. 中央 · 灯塔家园岛（蓝本图 2 & 图 4 中央岛：橘旗木码头 + 瓦顶小屋 + 红白伞/冲浪板 + 红白橘栏灯塔）
  homeIsland: {
    x: 0.0, z: -2.0, rx: 8.4, rz: 5.8,
    lighthouse: { x: 4.9, z: -4.2 },
    pier: { x: 2.2, z: 2.1, angle: 0.18, length: 7.4, width: 2.6, flagColor: 'orange' },
  },

  // 2. 东北 · 海滨渔村集市岛（蓝本图 1：三座瓦顶小屋 + 双条纹摊棚 + 石井 + 彩灯串 + 蓝旗木码头）
  villageIsland: {
    x: 22.0, z: -18.5, rx: 11.2, rz: 7.8,
    pier: { x: 18.0, z: -10.2, angle: -0.78, length: 9.2, width: 3.1, flagColor: 'blue' },
    sidePier: { x: 11.8, z: -15.4, angle: 0.15, length: 5.2, width: 2.3 },
  },

  // 3. 西北 · 石砌深水货运码头（蓝本图 3 背景 & 图 4 左上：石砌堤岸 + 一排黑轮胎 + 黄旗 + 货轮泊位）
  stoneWharf: {
    x: -23.5, z: -12.0, angle: -0.24, length: 17.5, width: 4.8,
    berthTarget: { x: -20.5, z: -4.2, yaw: -0.24 }, // 集装箱巨轮靠泊目标区
  },

  // 4. 迷你沙洲与棕榈小岛（蓝本图 4 左侧礁石沙洲与下方独树小沙岛）
  miniRockIslet: { x: -13.5, z: 3.0, radius: 2.6 },
  miniPalmIslet: { x: -7.5, z: 16.5, radius: 3.2 },

  // 5. 六座水下六边形珊瑚生态礁群（略抬浅水高程，使清澈水下珊瑚盘鲜活可读！）
  coralReefs: [
    { x:  11.5, z:  4.5, radius: 5.0, seed: 11 }, // 东侧主珊瑚台（家园岛右下方）
    { x: -13.5, z: 10.5, radius: 4.8, seed: 29 }, // 西南珊瑚台
    { x:   7.5, z: 14.5, radius: 4.6, seed: 47 }, // 东南珊瑚台
    { x: -13.5, z: -5.5, radius: 4.6, seed: 63 }, // 中央航道珊瑚台（货轮拖拽途经！）
    { x:  24.5, z:  2.0, radius: 4.5, seed: 81 }, // 东外海珊瑚台
    { x: -24.0, z:  5.5, radius: 4.5, seed: 97 }, // 西侧珊瑚台
  ],

  // 6. 航道红白浮标（蓝本图 2/3/4 的圆润红白锥形浮标）
  buoys: [
    { x: -7.8,  z:  5.8, phase: 0.2 },
    { x:  9.2,  z:  6.6, phase: 1.5 },
    { x: 14.5,  z: -3.2, phase: 2.8 },
    { x: 24.8,  z: -6.0, phase: 4.1 },
    { x: -12.0, z: -2.0, phase: 5.0 },
  ],
};

// 精确计算任意世界坐标 (x, z) 的海底/岛屿高程（y = 0 为静水面）
export function getSeabedHeight(x, z) {
  const n1 = fbm2D(x * 0.048 + 7.2, z * 0.048 - 4.1, 4);
  const n2 = fbm2D(x * 0.13 - 2.3, z * 0.13 + 6.4, 3);
  let h = -4.6 + (n1 - 0.5) * 1.9 + (n2 - 0.5) * 0.45;

  // 1. 中央灯塔家园岛（卵形金沙滩 + 东侧礁岩基座）
  {
    const hi = WORLD_LANDMARKS.homeIsland;
    const dx = (x - hi.x) / hi.rx;
    const dz = (z - hi.z) / hi.rz;
    const d = Math.hypot(dx, dz) + (n2 - 0.5) * 0.16;
    const t = smoothstep(1.38, 0.48, d);
    h = Math.max(h, lerp(-4.2, 1.05, t));

    // 灯塔礁石隆起
    const lh = hi.lighthouse;
    const dl = Math.hypot(x - lh.x, z - lh.z);
    const tl = smoothstep(4.6, 1.2, dl + (n2 - 0.5) * 0.8);
    h = Math.max(h, lerp(-3.6, 2.05, tl));
  }

  // 2. 东北渔村集市岛（宽阔柔和暖沙滩，适合摆放三座小屋与集市摊棚）
  {
    const vi = WORLD_LANDMARKS.villageIsland;
    const dx = (x - vi.x) / vi.rx;
    const dz = (z - vi.z) / vi.rz;
    const d = Math.hypot(dx, dz) + (n1 - 0.5) * 0.15;
    const t = smoothstep(1.36, 0.52, d);
    h = Math.max(h, lerp(-4.2, 1.25, t));
  }

  // 3. 西北石砌码头后方陆基
  {
    const sw = WORLD_LANDMARKS.stoneWharf;
    const cosA = Math.cos(-sw.angle), sinA = Math.sin(-sw.angle);
    const lx = (x - sw.x) * cosA - (z - sw.z) * sinA;
    const lz = (x - sw.x) * sinA + (z - sw.z) * cosA;
    const distBox = Math.hypot(Math.max(0, Math.abs(lx) - sw.length * 0.46), Math.max(0, Math.abs(lz + 2.8) - 3.6));
    const t = smoothstep(6.0, 0.5, distBox);
    h = Math.max(h, lerp(-4.2, 0.9, t));
  }

  // 4. 两个可爱迷你沙洲小岛
  {
    const m1 = WORLD_LANDMARKS.miniRockIslet;
    const t1 = smoothstep(m1.radius + 2.5, 0.4, Math.hypot(x - m1.x, z - m1.z) + (n2 - 0.5) * 0.5);
    h = Math.max(h, lerp(-4.0, 0.72, t1));

    const m2 = WORLD_LANDMARKS.miniPalmIslet;
    const t2 = smoothstep(m2.radius + 2.8, 0.5, Math.hypot(x - m2.x, z - m2.z) + (n2 - 0.5) * 0.5);
    h = Math.max(h, lerp(-4.0, 0.85, t2));
  }

  // 5. 六座清晰可见的水下珊瑚礁浅台（保持在 -0.78 ~ -1.25m，折射效果清澈明快！）
  for (const r of WORLD_LANDMARKS.coralReefs) {
    const d = Math.hypot(x - r.x, z - r.z);
    const t = smoothstep(r.radius + 2.4, 0.5, d + (n2 - 0.5) * 0.85);
    h = Math.max(h, lerp(-4.3, -0.92 + (n2 - 0.5) * 0.16, t));
  }

  return h;
}

// 解析 Gerstner 波浪高度与法线
export function sampleOceanWave(x, z, time, waveScale = 1.0) {
  const bed = getSeabedHeight(x, z);
  const depth = Math.max(0.0, -bed);
  const shoal = smoothstep(0.15, 2.6, depth);
  const ampScale = waveScale * (0.32 + 0.68 * shoal);

  let height = 0, dHx = 0, dHz = 0;
  for (let i = 0; i < GERSTNER_WAVES.length; i++) {
    const [dx, dz, steep, wl, spd, amp] = GERSTNER_WAVES[i];
    const k = (Math.PI * 2.0) / wl;
    const phase = k * (dx * x + dz * z) - time * spd * Math.sqrt(k * 1.4);
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const a = amp * ampScale;
    height += a * s;
    dHx += a * k * dx * c;
    dHz += a * k * dz * c;
  }

  const len = Math.hypot(-dHx, 1.0, -dHz) || 1;
  return { height, nx: -dHx / len, ny: 1.0 / len, nz: -dHz / len };
}

// 生成 GPU 流体模拟静态障碍掩码（所有海岛 + 石砌码头 + 桥墩）
export function buildFluidObstacleMask() {
  const data = new Float32Array(SIM_GRID_SIZE * SIM_GRID_SIZE * 4);
  const sw = WORLD_LANDMARKS.stoneWharf;
  const cosW = Math.cos(-sw.angle), sinW = Math.sin(-sw.angle);

  for (let iy = 0; iy < SIM_GRID_SIZE; iy++) {
    const wz = ((iy + 0.5) / SIM_GRID_SIZE - 0.5) * SIM_WORLD_SIZE;
    for (let ix = 0; ix < SIM_GRID_SIZE; ix++) {
      const wx = ((ix + 0.5) / SIM_GRID_SIZE - 0.5) * SIM_WORLD_SIZE;
      const bed = getSeabedHeight(wx, wz);
      let solid = bed > -0.06 ? 1.0 : 0.0;

      // 石砌深水码头固体墙面反射水波
      const lx = (wx - sw.x) * cosW - (wz - sw.z) * sinW;
      const lz = (wx - sw.x) * sinW + (wz - sw.z) * cosW;
      if (Math.abs(lx) < sw.length * 0.5 && Math.abs(lz) < sw.width * 0.5) {
        solid = 1.0;
      }

      const idx = (iy * SIM_GRID_SIZE + ix) * 4;
      data[idx + 3] = solid;
    }
  }
  return data;
}

// =========================================================================
// 小船物理 + 拖缆物理 + 集装箱巨轮 + 彩旗货筏 + 珊瑚捕鱼玩法管理器
// =========================================================================
export class HarborWorldSim {
  constructor() {
    // 主角小拖船（初始沿优雅港湾慢速巡航，让开场即可直接观赏清晰流动的 V 形尾迹与水波纹！）
    this.boat = {
      x: 1.8, y: 0.16, z: 6.4,
      yaw: 1.15, pitch: 0, roll: 0,
      vx: 0, vz: 0, speed: 2.8,
      targetThrottle: 0.58,
      angularVel: 0,
      autoCruise: false,
      autoPhase: 0.4,
      waypoint: null,
      hornTimer: 0,
      smokeAccum: 0,
    };

    this.keys = { forward: false, backward: false, left: false, right: false };
    this.buoyancyOffsets = [[0, 1.55], [0, -1.50], [-0.82, 0], [0.82, 0]];

    // 经济与玩法系统（对应图 3 左上角可爱金币胶囊与任务卡片！）
    this.coins = 180;
    this.activeMission = 'berthing'; // 'berthing' | 'towing' | 'fishing'
    this.completedCount = 0;

    // 玩法 1：集装箱巨轮靠泊（停在开阔西侧航道，距泊位约 10.5 米，既不被 UI 遮挡又等待玩家协助靠泊！）
    this.containerShip = {
      x: -14.2, y: 0.0, z: 3.8,
      yaw: -0.62, pitch: 0, roll: 0,
      vx: 0, vz: 0, angVel: 0,
      towed: false,
      delivered: false,
      respawnTimer: 0,
    };

    // 玩法 2：彩旗木货筏拖运（蓝旗 -> 渔村蓝旗码头；橘旗 -> 灯塔橘旗码头）
    this.cargoRafts = [
      {
        id: 0, flagColor: 'blue', flagLabel: '蓝旗渔村码头',
        x: 6.8, y: 0, z: -13.5, yaw: 0.4, pitch: 0, roll: 0, vx: 0, vz: 0,
        targetX: 15.8, targetZ: -7.5, towed: false, delivered: false,
      },
      {
        id: 1, flagColor: 'orange', flagLabel: '橘旗灯塔码头',
        x: -11.5, y: 0, z: 10.5, yaw: -0.3, pitch: 0, roll: 0, vx: 0, vz: 0,
        targetX: 2.5, targetZ: 6.0, towed: false, delivered: false,
      },
    ];
    this.towedTarget = null; // { kind: 'ship' | 'raft', ref: obj }

    // 玩法 3：珊瑚礁拖网捕鱼
    this.fishing = {
      inNet: 0,
      maxNet: 12,
      soldTotal: 0,
      catchAccum: 0,
      netDeployed: true,
    };

    // 船尾小浮标、航道浮标、烟球与水花
    this.trailingBuoy = { x: this.boat.x - 1.9, y: 0, z: this.boat.z - 1.2 };
    this.buoyStates = WORLD_LANDMARKS.buoys.map((b) => ({ ...b, y: 0, pitch: 0, roll: 0 }));
    this.smokePuffs = [];
    this.sprayDrops = [];

    // 拖缆实时样条点（10 段自然悬链线，供渲染引擎生成 3D 金色绳索！）
    this.towRopePoints = [];

    // 回调事件（金币入账、提示广播）
    this.onReward = null;
  }

  setMission(mode) {
    this.activeMission = mode;
    if (mode === 'berthing' && this.containerShip.delivered) {
      this.resetContainerShip();
    }
    if (mode === 'towing' && this.cargoRafts.every((r) => r.delivered)) {
      this.resetCargoRafts();
    }
  }

  resetContainerShip() {
    const s = this.containerShip;
    s.x = -14.2; s.z = 3.8; s.yaw = -0.62;
    s.vx = 0; s.vz = 0; s.angVel = 0;
    s.towed = false; s.delivered = false; s.respawnTimer = 0;
    if (this.towedTarget?.kind === 'ship') this.towedTarget = null;
  }

  resetCargoRafts() {
    this.cargoRafts[0].x = 6.8;  this.cargoRafts[0].z = -13.5; this.cargoRafts[0].delivered = false; this.cargoRafts[0].towed = false;
    this.cargoRafts[1].x = -11.5; this.cargoRafts[1].z = 10.5; this.cargoRafts[1].delivered = false; this.cargoRafts[1].towed = false;
    if (this.towedTarget?.kind === 'raft') this.towedTarget = null;
  }

  // 一键前往当前任务目标附近（方便玩家快速体验三种玩法！）
  focusMission(mode) {
    this.setMission(mode);
    const b = this.boat;
    b.waypoint = null;
    b.autoCruise = false;
    if (mode === 'berthing') {
      const s = this.containerShip;
      if (s.delivered) this.resetContainerShip();
      b.x = s.x - 4.2; b.z = s.z + 2.5; b.yaw = -0.75;
      b.speed = 2.4;
      this.attachTowTarget({ kind: 'ship', ref: s });
    } else if (mode === 'towing') {
      const raft = this.cargoRafts.find((r) => !r.delivered) || this.cargoRafts[0];
      b.x = raft.x + 3.2; b.z = raft.z + 2.2; b.yaw = Math.atan2(raft.targetX - raft.x, raft.targetZ - raft.z);
      b.speed = 2.2;
      this.attachTowTarget({ kind: 'raft', ref: raft });
    } else if (mode === 'fishing') {
      if (this.towedTarget) this.detachTow();
      const reef = WORLD_LANDMARKS.coralReefs[0];
      b.x = reef.x - 3.5; b.z = reef.z + 2.0; b.yaw = 0.85;
      b.speed = 1.6;
    }
  }

  attachTowTarget(item) {
    if (this.towedTarget) this.detachTow();
    this.towedTarget = item;
    item.ref.towed = true;
  }

  detachTow() {
    if (!this.towedTarget) return;
    this.towedTarget.ref.towed = false;
    this.towedTarget = null;
  }

  // 查询当前可执行的上下文动作（系缆 / 解缆 / 收网卖鱼）
  getContextualAction() {
    const b = this.boat;
    if (this.towedTarget) {
      return { id: 'detach', label: '解开拖缆 [E]', accent: 'teal' };
    }
    // 检查集装箱巨轮距离
    const s = this.containerShip;
    if (!s.delivered && Math.hypot(b.x - s.x, b.z - s.z) < 8.5) {
      return { id: 'tow_ship', label: '系缆拖带货轮 [E]', accent: 'orange' };
    }
    // 检查货筏距离
    for (const r of this.cargoRafts) {
      if (!r.delivered && Math.hypot(b.x - r.x, b.z - r.z) < 6.8) {
        return { id: 'tow_raft', raftId: r.id, label: `拖曳${r.flagLabel.slice(0, 2)}货筏 [E]`, accent: 'orange' };
      }
    }
    // 捕鱼收网 / 售鱼
    if (this.fishing.inNet > 0) {
      const nearVillage = Math.hypot(b.x - 16.0, b.z - (-8.5)) < 8.0;
      const nearHome = Math.hypot(b.x - 2.2, b.z - 5.5) < 7.5;
      if (nearVillage || nearHome) {
        return { id: 'sell_fish', label: `码头售鱼 +${this.fishing.inNet * 5}🪙 [F]`, accent: 'gold' };
      }
      return { id: 'haul_net', label: `收网入箱 (${this.fishing.inNet}) [F]`, accent: 'orange' };
    }
    return null;
  }

  triggerContextualAction() {
    const act = this.getContextualAction();
    if (!act) return false;
    if (act.id === 'detach') {
      this.detachTow();
      return true;
    }
    if (act.id === 'tow_ship') {
      this.activeMission = 'berthing';
      this.attachTowTarget({ kind: 'ship', ref: this.containerShip });
      return true;
    }
    if (act.id === 'tow_raft') {
      this.activeMission = 'towing';
      const raft = this.cargoRafts.find((r) => r.id === act.raftId);
      if (raft) this.attachTowTarget({ kind: 'raft', ref: raft });
      return true;
    }
    if (act.id === 'sell_fish' || act.id === 'haul_net') {
      const earned = this.fishing.inNet * 5;
      if (earned > 0) {
        this.coins += earned;
        this.fishing.soldTotal += this.fishing.inNet;
        const count = this.fishing.inNet;
        this.fishing.inNet = 0;
        this.onReward?.({ coins: earned, text: `收获 ${count} 条珊瑚鲜鱼，入账 +${earned} 金币！` });
        return true;
      }
    }
    return false;
  }

  getMissionHUDState() {
    if (this.activeMission === 'berthing') {
      const s = this.containerShip;
      const tgt = WORLD_LANDMARKS.stoneWharf.berthTarget;
      const dist = Math.hypot(s.x - tgt.x, s.z - tgt.z);
      const progress = clamp(1.0 - dist / 18.0, 0, 1);
      return {
        icon: 'ship',
        tag: '靠泊引航',
        num: s.delivered ? '完成' : dist.toFixed(1),
        unit: s.delivered ? '已稳妥入泊' : '米至石砌泊位',
        progress,
        status: s.towed ? '缆绳已系紧 · 轻柔牵引' : '靠近货轮按 E 系缆',
        hint: s.towed ? '轻柔牵引货轮驶向深水石砌码头 · 缓慢转弯' : '轻柔巡航港湾 · 驶近彩色集装箱货轮协助靠泊',
      };
    }
    if (this.activeMission === 'towing') {
      const done = this.cargoRafts.filter((r) => r.delivered).length;
      const total = this.cargoRafts.length;
      const curRaft = this.towedTarget?.kind === 'raft' ? this.towedTarget.ref : this.cargoRafts.find((r) => !r.delivered);
      return {
        icon: 'raft',
        tag: '货筏拖运',
        num: `${done}/${total}`,
        unit: '已送达',
        progress: done / total,
        status: this.towedTarget?.kind === 'raft' ? `牵引中 · ${curRaft.flagLabel}` : '寻找海面彩旗货筏',
        hint: curRaft ? `将货筏拖往同色${curRaft.flagLabel} · 轻柔转弯` : '全部货筏已安全送达港湾码头',
      };
    }
    const f = this.fishing;
    return {
      icon: 'fish',
      tag: '浅海捕鱼',
      num: `${f.inNet}/${f.maxNet}`,
      unit: '网中鲜鱼',
      progress: f.inNet / f.maxNet,
      status: `已售 ${f.soldTotal} 尾 · 市价 5 金币`,
      hint: f.inNet > 0 ? '慢速穿行珊瑚浅滩捕鱼 · 按 F 收网入箱' : '慢速驶过浅水彩色珊瑚礁群捕鱼',
    };
  }

  setWaypoint(wx, wz) {
    if (getSeabedHeight(wx, wz) > -0.45) return false;
    this.boat.waypoint = { x: wx, z: wz };
    this.boat.autoCruise = false;
    return true;
  }

  triggerHorn() {
    this.boat.hornTimer = 1.25;
  }

  // 检查是否碰到任意静态岛屿或码头，给出平滑推力
  resolveLandCollision(x, z, clearance = 0.65) {
    let nx = x, nz = z;
    const bed = getSeabedHeight(nx, nz);
    if (bed > -clearance) {
      const gx = getSeabedHeight(nx + 0.6, nz) - getSeabedHeight(nx - 0.6, nz);
      const gz = getSeabedHeight(nx, nz + 0.6) - getSeabedHeight(nx, nz - 0.6);
      const gl = Math.hypot(gx, gz) || 1;
      nx -= (gx / gl) * 0.24;
      nz -= (gz / gl) * 0.24;
    }
    // 石砌码头矩形防撞
    const sw = WORLD_LANDMARKS.stoneWharf;
    const cW = Math.cos(-sw.angle), sW = Math.sin(-sw.angle);
    const lx = (nx - sw.x) * cW - (nz - sw.z) * sW;
    const lz = (nx - sw.x) * sW + (nz - sw.z) * cW;
    if (Math.abs(lx) < sw.length * 0.5 + 1.5 && Math.abs(lz) < sw.width * 0.5 + 1.5) {
      const pushZ = lz >= 0 ? 1 : -1;
      nx += -pushZ * sW * 0.22;
      nz += pushZ * cW * 0.22;
    }
    const r = Math.hypot(nx, nz);
    if (r > 43.0) {
      nx *= 43.0 / r;
      nz *= 43.0 / r;
    }
    return [nx, nz];
  }

  update(dt, time, waveScale = 1.0) {
    const cdt = Math.min(dt, 0.04);
    const b = this.boat;
    if (b.hornTimer > 0) b.hornTimer = Math.max(0, b.hornTimer - cdt);

    const manualSteer = this.keys.left || this.keys.right;
    const manualDrive = this.keys.forward || this.keys.backward;
    if (manualSteer || manualDrive) {
      b.autoCruise = false;
      b.waypoint = null;
    }

    let throttleCmd = manualDrive ? 0 : (b.autoCruise ? b.targetThrottle : b.targetThrottle * 0.35);
    let steerCmd = 0;

    if (manualDrive) {
      throttleCmd = this.keys.forward ? Math.max(0.75, b.targetThrottle) : -0.48;
    } else if (b.waypoint) {
      const dx = b.waypoint.x - b.x;
      const dz = b.waypoint.z - b.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1.5) {
        b.waypoint = null;
        throttleCmd = 0.05;
      } else {
        const desiredYaw = Math.atan2(dx, dz);
        let diff = wrapAngle(desiredYaw - b.yaw);
        steerCmd = clamp(diff * 1.45, -1, 1);
        throttleCmd = clamp(dist / 7.5, 0.25, Math.max(0.6, b.targetThrottle));
      }
    } else if (b.autoCruise) {
      // 沿群岛环形风光航道优美巡航：掠过家园岛、珊瑚台、渔村蓝旗码头与石砌深水码头
      b.autoPhase += cdt * 0.095;
      const tx = Math.sin(b.autoPhase) * 16.5 + Math.cos(b.autoPhase * 2.0) * 3.0;
      const tz = Math.cos(b.autoPhase) * 13.5 + 1.5;
      const diff = wrapAngle(Math.atan2(tx - b.x, tz - b.z) - b.yaw);
      steerCmd = clamp(diff * 1.3, -0.8, 0.8);
      throttleCmd = b.targetThrottle;
    } else {
      // 自由航行默认保持轻盈巡航速度，让小船平稳驶过水面并拖出清晰的 V 形开尔文波纹！
      throttleCmd = b.targetThrottle * 0.55;
    }

    if (this.keys.left) steerCmd += 1.0;
    if (this.keys.right) steerCmd -= 1.0;

    // 拖带巨轮时阻力增加、舵效更稳重，真实手感！
    const towDrag = this.towedTarget?.kind === 'ship' ? 0.56 : (this.towedTarget?.kind === 'raft' ? 0.80 : 1.0);
    const maxSpeed = 6.5 * towDrag;
    const desiredSpeed = throttleCmd * maxSpeed;
    b.speed = lerp(b.speed, desiredSpeed, 1 - Math.exp(-cdt * 2.3));

    const turnEff = 0.48 + 0.52 * clamp(Math.abs(b.speed) / 2.6, 0, 1);
    b.angularVel = lerp(b.angularVel, steerCmd * 1.28 * turnEff, 1 - Math.exp(-cdt * 4.8));
    b.yaw += b.angularVel * cdt;

    const sinY = Math.sin(b.yaw), cosY = Math.cos(b.yaw);
    b.vx = lerp(b.vx, sinY * b.speed, 1 - Math.exp(-cdt * 3.2));
    b.vz = lerp(b.vz, cosY * b.speed, 1 - Math.exp(-cdt * 3.2));

    const [nx, nz] = this.resolveLandCollision(b.x + b.vx * cdt, b.z + b.vz * cdt, 0.62);
    b.x = nx; b.z = nz;

    // 四点采样波浪高度 -> 升沉、俯仰、横摇
    const samples = this.buoyancyOffsets.map(([ox, oz]) => {
      const wx = b.x + ox * cosY + oz * sinY;
      const wz = b.z - ox * sinY + oz * cosY;
      return sampleOceanWave(wx, wz, time, waveScale).height;
    });
    const avgH = (samples[0] + samples[1] + samples[2] + samples[3]) * 0.25;
    const planingPitch = -clamp(b.speed / 6.5, 0, 1) * 0.08;
    const hornBob = b.hornTimer > 0 ? Math.sin(b.hornTimer * 26.0) * 0.028 : 0.0;
    b.y = lerp(b.y, avgH + 0.18 + Math.abs(b.speed) * 0.008, 1 - Math.exp(-cdt * 8.0));
    b.pitch = lerp(b.pitch, Math.atan2(-(samples[0] - samples[1]), 3.0) * 0.82 + planingPitch + hornBob, 1 - Math.exp(-cdt * 6.5));
    b.roll = lerp(b.roll, Math.atan2(samples[3] - samples[2], 1.65) * 0.85 - b.angularVel * 0.14, 1 - Math.exp(-cdt * 6.5));

    // --- 更新集装箱巨轮物理与靠泊判定 ---
    this.updateContainerShip(cdt, time, waveScale);

    // --- 更新彩旗货筏物理与送达判定 ---
    this.updateCargoRafts(cdt, time, waveScale);

    // --- 更新珊瑚礁捕鱼判定 ---
    this.updateFishing(cdt);

    // --- 更新悬链线拖缆 3D 顶点 ---
    this.updateTowRope(time);

    // --- 更新船尾浮标与航道浮标 ---
    const sternX = b.x - sinY * 1.85;
    const sternZ = b.z - cosY * 1.85;
    const tdx = this.trailingBuoy.x - sternX;
    const tdz = this.trailingBuoy.z - sternZ;
    const tdist = Math.hypot(tdx, tdz) || 0.001;
    if (tdist > 1.38) {
      this.trailingBuoy.x = sternX + (tdx / tdist) * 1.38;
      this.trailingBuoy.z = sternZ + (tdz / tdist) * 1.38;
    }
    this.trailingBuoy.y = lerp(this.trailingBuoy.y, sampleOceanWave(this.trailingBuoy.x, this.trailingBuoy.z, time, waveScale).height + 0.02, 0.2);

    for (const bu of this.buoyStates) {
      const w = sampleOceanWave(bu.x, bu.z, time, waveScale);
      bu.y = w.height + 0.03;
      bu.pitch = -w.nz * 0.72 + Math.sin(time * 1.8 + bu.phase) * 0.06;
      bu.roll = w.nx * 0.72 + Math.cos(time * 1.5 + bu.phase) * 0.06;
    }

    // --- 烟囱蓬松棉花烟球与船尾水花 ---
    const smokeRate = 0.30 / (0.65 + Math.abs(b.speed) * 0.22);
    b.smokeAccum += cdt;
    if (b.smokeAccum >= smokeRate) {
      b.smokeAccum = 0;
      const sx = b.x - 0.35 * sinY;
      const sz = b.z - 0.35 * cosY;
      this.smokePuffs.push({
        x: sx + (Math.random() - 0.5) * 0.06,
        y: b.y + 2.66,
        z: sz + (Math.random() - 0.5) * 0.06,
        vx: -sinY * (0.55 + Math.abs(b.speed) * 0.20) - 0.28 + (Math.random() - 0.5) * 0.12,
        vy: 0.78 + Math.random() * 0.18,
        vz: -cosY * (0.55 + Math.abs(b.speed) * 0.20) + 0.16 + (Math.random() - 0.5) * 0.12,
        radius: 0.14 + Math.random() * 0.04,
        age: 0,
        maxAge: 2.5 + Math.random() * 0.5,
      });
      if (this.smokePuffs.length > 18) this.smokePuffs.shift();
    }
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.age += cdt;
      if (p.age >= p.maxAge) { this.smokePuffs.splice(i, 1); continue; }
      p.x += p.vx * cdt; p.y += p.vy * cdt; p.z += p.vz * cdt;
      p.vy *= (1 - cdt * 0.22);
      p.radius += cdt * 0.14;
    }

    if (Math.abs(b.speed) > 0.7 && Math.random() < clamp(Math.abs(b.speed) * 0.2, 0.2, 0.85)) {
      this.sprayDrops.push({
        x: b.x - sinY * 1.65 + (Math.random() - 0.5) * 0.65,
        y: b.y + 0.08,
        z: b.z - cosY * 1.65 + (Math.random() - 0.5) * 0.65,
        vx: -sinY * 0.75 + (Math.random() - 0.5) * 1.0,
        vy: 0.8 + Math.random() * 0.7,
        vz: -cosY * 0.75 + (Math.random() - 0.5) * 1.0,
        radius: 0.05 + Math.random() * 0.045,
        age: 0,
        maxAge: 0.6 + Math.random() * 0.3,
      });
      if (this.sprayDrops.length > 42) this.sprayDrops.shift();
    }
    for (let i = this.sprayDrops.length - 1; i >= 0; i--) {
      const d = this.sprayDrops[i];
      d.age += cdt;
      if (d.age >= d.maxAge) { this.sprayDrops.splice(i, 1); continue; }
      d.vy -= 4.2 * cdt;
      d.x += d.vx * cdt; d.y += d.vy * cdt; d.z += d.vz * cdt;
    }
  }

  updateContainerShip(cdt, time, waveScale) {
    const s = this.containerShip;
    const b = this.boat;
    if (s.delivered) {
      s.respawnTimer += cdt;
      // 靠泊后静静停在石砌码头旁轻柔摇曳
      const w = sampleOceanWave(s.x, s.z, time, waveScale);
      s.y = lerp(s.y, w.height * 0.45 + 0.14, 0.12);
      s.pitch = lerp(s.pitch, -w.nz * 0.22, 0.1);
      s.roll = lerp(s.roll, w.nx * 0.28, 0.1);
      return;
    }

    if (s.towed) {
      const bSin = Math.sin(b.yaw), bCos = Math.cos(b.yaw);
      const hookX = b.x - bSin * 1.75;
      const hookZ = b.z - bCos * 1.75;

      const sSin = Math.sin(s.yaw), sCos = Math.cos(s.yaw);
      const bowX = s.x + sSin * 4.4;
      const bowZ = s.z + sCos * 4.4;

      const dx = hookX - bowX;
      const dz = hookZ - bowZ;
      const dist = Math.hypot(dx, dz) || 0.001;
      const restLen = 4.2;

      if (dist > restLen) {
        const stretch = dist - restLen;
        const fx = (dx / dist) * stretch * 1.9;
        const fz = (dz / dist) * stretch * 1.9;
        s.vx += fx * cdt;
        s.vz += fz * cdt;

        // 船头受拉力产生真实转向力矩！
        const targetYaw = Math.atan2(dx, dz);
        const yawDiff = wrapAngle(targetYaw - s.yaw);
        s.angVel += clamp(yawDiff, -1.2, 1.2) * 0.85 * cdt;
      }
    }

    // 货轮水阻尼与厚重惯性
    s.vx *= Math.exp(-cdt * 1.15);
    s.vz *= Math.exp(-cdt * 1.15);
    s.angVel *= Math.exp(-cdt * 1.9);
    s.yaw += s.angVel * cdt;

    const [snx, snz] = this.resolveLandCollision(s.x + s.vx * cdt, s.z + s.vz * cdt, 0.85);
    s.x = snx; s.z = snz;

    const w = sampleOceanWave(s.x, s.z, time, waveScale);
    s.y = lerp(s.y, w.height * 0.55 + 0.16, 1 - Math.exp(-cdt * 5.0));
    s.pitch = lerp(s.pitch, -w.nz * 0.25, 1 - Math.exp(-cdt * 4.0));
    s.roll = lerp(s.roll, w.nx * 0.35 - s.angVel * 0.18, 1 - Math.exp(-cdt * 4.0));

    // 靠泊成功检测
    const tgt = WORLD_LANDMARKS.stoneWharf.berthTarget;
    if (Math.hypot(s.x - tgt.x, s.z - tgt.z) < 4.4) {
      s.delivered = true;
      s.towed = false;
      if (this.towedTarget?.kind === 'ship') this.towedTarget = null;
      this.coins += 80;
      this.completedCount++;
      this.onReward?.({ coins: 80, text: '巨轮稳稳靠泊石砌深水码头！获得 +80 金币' });
    }
  }

  updateCargoRafts(cdt, time, waveScale) {
    const b = this.boat;
    for (const r of this.cargoRafts) {
      if (r.towed && !r.delivered) {
        const bSin = Math.sin(b.yaw), bCos = Math.cos(b.yaw);
        const hookX = b.x - bSin * 1.75;
        const hookZ = b.z - bCos * 1.75;
        const dx = hookX - r.x;
        const dz = hookZ - r.z;
        const dist = Math.hypot(dx, dz) || 0.001;
        const restLen = 3.2;
        if (dist > restLen) {
          const pull = (dist - restLen) * 3.8;
          r.vx += (dx / dist) * pull * cdt;
          r.vz += (dz / dist) * pull * cdt;
          r.yaw = lerpAngle(r.yaw, Math.atan2(dx, dz), 1 - Math.exp(-cdt * 3.0));
        }
      }
      r.vx *= Math.exp(-cdt * 2.2);
      r.vz *= Math.exp(-cdt * 2.2);
      if (!r.delivered) {
        const [rx, rz] = this.resolveLandCollision(r.x + r.vx * cdt, r.z + r.vz * cdt, 0.45);
        r.x = rx; r.z = rz;
        if (Math.hypot(r.x - r.targetX, r.z - r.targetZ) < 4.0) {
          r.delivered = true;
          r.towed = false;
          if (this.towedTarget?.ref === r) this.towedTarget = null;
          this.coins += 40;
          this.completedCount++;
          this.onReward?.({ coins: 40, text: `${r.flagLabel}货筏送达！获得 +40 金币` });
        }
      }
      const w = sampleOceanWave(r.x, r.z, time, waveScale);
      r.y = lerp(r.y, w.height + 0.05, 0.25);
      r.pitch = lerp(r.pitch, -w.nz * 0.65, 0.2);
      r.roll = lerp(r.roll, w.nx * 0.65, 0.2);
    }
  }

  updateFishing(cdt) {
    const b = this.boat;
    const f = this.fishing;
    if (f.inNet >= f.maxNet) return;

    // 慢速经过任意珊瑚礁浅滩即可自动捞起珊瑚小鱼！
    const spd = Math.abs(b.speed);
    if (spd < 0.35 || spd > 4.6) return;
    let overReef = false;
    for (const r of WORLD_LANDMARKS.coralReefs) {
      if (Math.hypot(b.x - r.x, b.z - r.z) < r.radius + 1.8) {
        overReef = true;
        break;
      }
    }
    if (overReef) {
      f.catchAccum += cdt * (0.45 + spd * 0.16);
      if (f.catchAccum >= 1.35) {
        f.catchAccum = 0;
        f.inNet = Math.min(f.maxNet, f.inNet + 1);
      }
    }
  }

  updateTowRope(time) {
    this.towRopePoints.length = 0;
    if (!this.towedTarget) return;
    const b = this.boat;
    const bSin = Math.sin(b.yaw), bCos = Math.cos(b.yaw);
    const p0 = [b.x - bSin * 1.65, b.y + 0.62, b.z - bCos * 1.65];

    let p1;
    if (this.towedTarget.kind === 'ship') {
      const s = this.towedTarget.ref;
      const sSin = Math.sin(s.yaw), sCos = Math.cos(s.yaw);
      p1 = [s.x + sSin * 4.45, s.y + 1.15, s.z + sCos * 4.45];
    } else {
      const r = this.towedTarget.ref;
      p1 = [r.x, r.y + 0.26, r.z];
    }

    const dist = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]);
    // 绳索越紧越绷直，越松下垂越明显（真实悬链张力感！）
    const slack = clamp(1.0 - (dist - 3.2) / 3.8, 0.12, 0.85);
    const segs = 10;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const sag = Math.sin(t * Math.PI) * slack * 0.85 + Math.sin(time * 5.0 + t * 4.0) * 0.02;
      this.towRopePoints.push([
        lerp(p0[0], p1[0], t),
        Math.max(0.06, lerp(p0[1], p1[1], t) - sag),
        lerp(p0[2], p1[2], t),
      ]);
    }
  }
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * t;
}
