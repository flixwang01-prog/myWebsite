// 3.0 工作室级有机雕塑程序化 3D 建模器 + 无缝 Phillips 海浪法线与蕾丝泡沫纹理合成器
// 彻底摒弃“基础几何体堆砌”：曲面羽状棕榈叶、气动展翅海鸥/鹈鹕、圆瓦木条小屋、切面湿润礁石、光滑放样船壳
// 顶点格式（12 float = 48 字节）：[px, py, pz, nx, ny, nz, r, g, b, roughness, emissive, ao]

import { clamp, fbm2D, hash2D, hexToRgb, lerp, smoothstep } from './math-utils.js';
import { getSeabedHeight, WORLD_LANDMARKS } from './fluid-physics.js';

// =========================================================================
// 0. 高速 512×512 双通道无缝海洋纹理合成器（查表加速，<60ms 生成两张 512px 真实纹理！）
//    Texture 1 (waveData): R/G = 56谐波非对称摆线 JONSWAP 风浪法线, B = 浪高曲率, A = 锐利网状焦散
//    Texture 2 (foamData): R = 粗细胞蕾丝海沫, G = 细微泡曝气沫, B = 尾流拉丝泡纹, A = 极细毛细微浪
// =========================================================================
export function generateOceanTextures(size = 512) {
  const waveData = new Uint8Array(size * size * 4);
  const foamData = new Uint8Array(size * size * 4);
  const twoPi = Math.PI * 2;

  // 56 组周期整数频率 JONSWAP 风浪谐波（主风向聚焦 + 交叉碎浪，查表实现零内循环三角函数！）
  const waves = [];
  for (let i = 0; i < 56; i++) {
    // 偏向主海风方向 (±75° 集中 + 30% 全向交叉波)，更接近真实大洋风浪走向
    const baseAng = hash2D(i * 13.7, 1.9);
    const a = (i < 38) ? (0.42 + (baseAng - 0.5) * 2.45) : (baseAng * twoPi);
    const freq = 1.0 + Math.pow(hash2D(i * 7.3, 4.1), 1.38) * 22.0;
    const kx = Math.round(Math.cos(a) * freq);
    const kz = Math.round(Math.sin(a) * freq);
    if (kx === 0 && kz === 0) continue;
    const kLen = Math.hypot(kx, kz);
    // JONSWAP 频谱斜率：保留丰富的中高频真实浪纹肌理
    const amp = (0.38 / Math.pow(kLen, 1.34)) * (0.68 + 0.64 * hash2D(i * 5.1, 8.2));
    const phase = hash2D(i * 19.1, 3.7) * twoPi;
    const sinX = new Float32Array(size), cosX = new Float32Array(size);
    const sinY = new Float32Array(size), cosY = new Float32Array(size);
    for (let j = 0; j < size; j++) {
      const angX = (kx * j / size) * twoPi + phase;
      const angY = (kz * j / size) * twoPi;
      sinX[j] = Math.sin(angX); cosX[j] = Math.cos(angX);
      sinY[j] = Math.sin(angY); cosY[j] = Math.cos(angY);
    }
    waves.push({ kx, kz, amp, sinX, cosX, sinY, cosY });
  }

  // 两套无缝周期 Worley 细胞点（10x10 粗蕾丝/焦散网 + 22x22 细密微气泡！）
  const makeCells = (n, seedOff) => {
    const arr = new Float32Array(n * n * 2);
    for (let cy = 0; cy < n; cy++) {
      for (let cx = 0; cx < n; cx++) {
        const idx = (cy * n + cx) * 2;
        arr[idx]     = (cx + 0.14 + 0.72 * hash2D(cx * 11.3 + cy + seedOff, cy * 5.7 + seedOff)) / n;
        arr[idx + 1] = (cy + 0.14 + 0.72 * hash2D(cy * 17.1 + cx + seedOff, cx * 8.3 - seedOff)) / n;
      }
    }
    return arr;
  };
  const cellN1 = 10, cells1 = makeCells(cellN1, 3.1);
  const cellN2 = 22, cells2 = makeCells(cellN2, 19.7);

  const sampleWorley = (u, v, n, cells) => {
    const gx = Math.floor(u * n);
    const gy = Math.floor(v * n);
    let d1 = 9.0, d2 = 9.0;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = (gy + dy + n) % n;
      for (let dx = -1; dx <= 1; dx++) {
        const nx = (gx + dx + n) % n;
        const idx = (ny * n + nx) * 2;
        let rx = cells[idx] - u;
        let ry = cells[idx + 1] - v;
        if (rx > 0.5) rx -= 1.0; else if (rx < -0.5) rx += 1.0;
        if (ry > 0.5) ry -= 1.0; else if (ry < -0.5) ry += 1.0;
        const d = Math.hypot(rx, ry) * n;
        if (d < d1) { d2 = d1; d1 = d; }
        else if (d < d2) { d2 = d; }
      }
    }
    return [d1, d2];
  };

  for (let iy = 0; iy < size; iy++) {
    const v = iy / size;
    for (let ix = 0; ix < size; ix++) {
      const u = ix / size;

      // 1. 高速查表合成 56 谐波非对称摆线风浪（波峰收尖、波谷圆润！）
      let h = 0, dhx = 0, dhz = 0, capH = 0;
      for (let w = 0; w < waves.length; w++) {
        const wv = waves[w];
        const sx = wv.sinX[ix], cx = wv.cosX[ix];
        const sy = wv.sinY[iy], cy = wv.cosY[iy];
        // sin(A+B) = sx*cy + cx*sy; cos(A+B) = cx*cy - sx*sy
        const s = sx * cy + cx * sy;
        const c = cx * cy - sx * sy;
        // 轻微摆线不对称锐化（s + 0.18*s*s 令波脊更逼真锐利！）
        const sharp = 1.0 + 0.24 * s;
        h += wv.amp * (s + 0.12 * s * s);
        dhx += wv.amp * wv.kx * c * sharp;
        dhz += wv.amp * wv.kz * c * sharp;
        if (w >= 34) capH += wv.amp * s * 3.5;
      }

      const nx = clamp(-dhx * 0.17, -0.96, 0.96);
      const nz = clamp(-dhz * 0.17, -0.96, 0.96);

      // 2. 无缝周期 Worley：粗细胞蕾丝 + 锐利水底焦散光丝 + 细密微泡
      const [d1a, d2a] = sampleWorley(u, v, cellN1, cells1);
      const [d1b, d2b] = sampleWorley(u, v, cellN2, cells2);

      // 焦散网络：极锐利的细胞交界亮丝（折射在水底珊瑚与沙地上无比真实！）
      const edgeA = 1.0 - smoothstep(0.0, 0.18, d2a - d1a);
      const edgeB = 1.0 - smoothstep(0.0, 0.22, d2b - d1b);
      const caustic = clamp(Math.pow(edgeA, 1.8) * 0.85 + Math.pow(edgeB, 2.2) * 0.35, 0.0, 1.0);

      // 有机破碎海沫云絮（用平滑周期波浪云雾打散 Worley 轮廓，呈现逼真绵密浪花泡沫而非几何蜂窝网！）
      const cloud1 = 0.5 + 0.5 * Math.sin((u * 4.0 + v * 3.0 + h * 0.9) * twoPi) * Math.cos((v * 5.0 - u * 2.0 + h * 0.6) * twoPi);
      const cloud2 = 0.5 + 0.5 * Math.sin((u * 11.0 - v * 7.0 + h * 1.3) * twoPi) * Math.cos((v * 9.0 + u * 6.0) * twoPi);
      const softWebA = (1.0 - smoothstep(0.05, 0.44, d2a - d1a)) * (0.45 + 0.55 * cloud1);
      const softBubB = (1.0 - smoothstep(0.0, 0.52, d1b)) * (0.40 + 0.60 * cloud2);
      const coarseLace = clamp(softWebA * 0.62 + cloud1 * 0.48, 0.0, 1.0);
      const fineBubbles = clamp(softBubB * 0.58 + cloud2 * 0.44 + smoothstep(0.62, 0.94, hash2D(ix * 1.73, iy * 2.19)) * 0.22, 0.0, 1.0);
      const streak = clamp(0.5 + 0.5 * Math.sin((u * 6.0 + v * 2.0 + h * 1.5) * twoPi) * Math.cos((v * 10.0 - u * 3.0) * twoPi), 0.0, 1.0);

      const idx = (iy * size + ix) * 4;
      waveData[idx + 0] = Math.round((nx * 0.5 + 0.5) * 255);
      waveData[idx + 1] = Math.round((nz * 0.5 + 0.5) * 255);
      waveData[idx + 2] = Math.round(clamp(h * 0.42 + 0.5, 0, 1) * 255);
      waveData[idx + 3] = Math.round(caustic * 255);

      foamData[idx + 0] = Math.round(coarseLace * 255);
      foamData[idx + 1] = Math.round(fineBubbles * 255);
      foamData[idx + 2] = Math.round(clamp(streak * 0.58 + cloud1 * 0.32 + fineBubbles * 0.25, 0, 1) * 255);
      foamData[idx + 3] = Math.round(clamp(capH * 0.5 + 0.5, 0, 1) * 255);
    }
  }
  return { waveData, foamData, size };
}

class MeshBuilder {
  constructor() {
    this.verts = [];
    this.indices = [];
  }

  addVertex(x, y, z, nx, ny, nz, col, rough = 0.68, emissive = 0.0, ao = 1.0) {
    const idx = this.verts.length / 12;
    this.verts.push(x, y, z, nx, ny, nz, col[0], col[1], col[2], rough, emissive, ao);
    return idx;
  }

  addTri(a, b, c) { this.indices.push(a, b, c); }
  addQuad(a, b, c, d) { this.indices.push(a, b, c, a, c, d); }

  addBox(cx, cy, cz, sx, sy, sz, col, rough = 0.68, emissive = 0.0, ao = 1.0, rotY = 0, rotX = 0, rotZ = 0, botAoMult = 0.80) {
    const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
    const b = botAoMult;
    const faces = [
      { n: [ 0,  0,  1], v: [[-hx,-hy, hz],[ hx,-hy, hz],[ hx, hy, hz],[-hx, hy, hz]], ao: [b,b,1.0,1.0] },
      { n: [ 0,  0, -1], v: [[ hx,-hy,-hz],[-hx,-hy,-hz],[-hx, hy,-hz],[ hx, hy,-hz]], ao: [b,b,1.0,1.0] },
      { n: [ 1,  0,  0], v: [[ hx,-hy, hz],[ hx,-hy,-hz],[ hx, hy,-hz],[ hx, hy, hz]], ao: [b,b,1.0,1.0] },
      { n: [-1,  0,  0], v: [[-hx,-hy,-hz],[-hx,-hy, hz],[-hx, hy, hz],[-hx, hy,-hz]], ao: [b,b,1.0,1.0] },
      { n: [ 0,  1,  0], v: [[-hx, hy, hz],[ hx, hy, hz],[ hx, hy,-hz],[-hx, hy,-hz]], ao: [1.0,1.0,1.0,1.0] },
      { n: [ 0, -1,  0], v: [[-hx,-hy,-hz],[ hx,-hy,-hz],[ hx,-hy, hz],[-hx,-hy, hz]], ao: [b*0.85,b*0.85,b*0.85,b*0.85] },
    ];
    for (const f of faces) {
      const n = rotateVec(f.n[0], f.n[1], f.n[2], rotY, rotX, rotZ);
      const ids = [];
      for (let i = 0; i < 4; i++) {
        const p = rotateVec(f.v[i][0], f.v[i][1], f.v[i][2], rotY, rotX, rotZ);
        ids.push(this.addVertex(cx + p[0], cy + p[1], cz + p[2], n[0], n[1], n[2], col, rough, emissive, ao * f.ao[i]));
      }
      this.addQuad(ids[0], ids[1], ids[2], ids[3]);
    }
  }

  addCylinder(cx, cy, cz, rBot, rTop, height, segs, col, rough = 0.68, emissive = 0.0, ao = 1.0, rotY = 0, rotX = 0, rotZ = 0, capTop = true, capBot = true, botAoMult = 0.84) {
    const hy = height * 0.5;
    const slope = (rBot - rTop) / Math.max(height, 0.001);
    const baseIdx = this.verts.length / 12;

    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const nlen = Math.hypot(ca, slope, sa) || 1;
      const n = rotateVec(ca / nlen, slope / nlen, sa / nlen, rotY, rotX, rotZ);
      const pb = rotateVec(ca * rBot, -hy, sa * rBot, rotY, rotX, rotZ);
      const pt = rotateVec(ca * rTop,  hy, sa * rTop, rotY, rotX, rotZ);
      this.addVertex(cx + pb[0], cy + pb[1], cz + pb[2], n[0], n[1], n[2], col, rough, emissive, ao * botAoMult);
      this.addVertex(cx + pt[0], cy + pt[1], cz + pt[2], n[0], n[1], n[2], col, rough, emissive, ao);
    }
    for (let i = 0; i < segs; i++) {
      const i0 = baseIdx + i * 2;
      this.addQuad(i0, i0 + 1, i0 + 3, i0 + 2);
    }
    if (capTop && rTop > 0.001) {
      const n = rotateVec(0, 1, 0, rotY, rotX, rotZ);
      const pc = rotateVec(0, hy, 0, rotY, rotX, rotZ);
      const cIdx = this.addVertex(cx + pc[0], cy + pc[1], cz + pc[2], n[0], n[1], n[2], col, rough, emissive, ao);
      const rs = this.verts.length / 12;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const p = rotateVec(Math.cos(a) * rTop, hy, Math.sin(a) * rTop, rotY, rotX, rotZ);
        this.addVertex(cx + p[0], cy + p[1], cz + p[2], n[0], n[1], n[2], col, rough, emissive, ao);
      }
      for (let i = 0; i < segs; i++) this.addTri(cIdx, rs + i + 1, rs + i);
    }
    if (capBot && rBot > 0.001) {
      const n = rotateVec(0, -1, 0, rotY, rotX, rotZ);
      const pc = rotateVec(0, -hy, 0, rotY, rotX, rotZ);
      const cIdx = this.addVertex(cx + pc[0], cy + pc[1], cz + pc[2], n[0], n[1], n[2], col, rough, emissive, ao * botAoMult);
      const rs = this.verts.length / 12;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const p = rotateVec(Math.cos(a) * rBot, -hy, Math.sin(a) * rBot, rotY, rotX, rotZ);
        this.addVertex(cx + p[0], cy + p[1], cz + p[2], n[0], n[1], n[2], col, rough, emissive, ao * botAoMult);
      }
      for (let i = 0; i < segs; i++) this.addTri(cIdx, rs + i, rs + i + 1);
    }
  }

  addSphere(cx, cy, cz, rx, ry, rz, segU, segV, col, rough = 0.68, emissive = 0.0, ao = 1.0, noiseAmp = 0.0, seed = 0) {
    const baseIdx = this.verts.length / 12;
    for (let iv = 0; iv <= segV; iv++) {
      const phi = (iv / segV) * Math.PI;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let iu = 0; iu <= segU; iu++) {
        const theta = (iu / segU) * Math.PI * 2;
        const ct = Math.cos(theta), st = Math.sin(theta);
        const nx = sp * ct, ny = cp, nz = sp * st;
        let deform = 1.0;
        if (noiseAmp > 0) {
          const n = fbm2D(nx * 2.2 + seed, nz * 2.2 + ny * 1.9 - seed, 3);
          deform = 1.0 + (n - 0.5) * noiseAmp;
        }
        const invLen = 1 / (Math.hypot(nx / rx, ny / ry, nz / rz) || 1);
        const vAo = ao * (0.72 + 0.28 * (ny * 0.5 + 0.5));
        this.addVertex(cx + nx * rx * deform, cy + ny * ry * deform, cz + nz * rz * deform, (nx / rx) * invLen, (ny / ry) * invLen, (nz / rz) * invLen, col, rough, emissive, vAo);
      }
    }
    const stride = segU + 1;
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseIdx + iv * stride + iu;
        this.addQuad(a, a + 1, a + stride + 1, a + stride);
      }
    }
  }

  // 雕塑切面海岸花岗岩（锐利清晰的雕凿面法线 + 暖灰岩顶 + 深灰湿润水线，彻底告别黑球肉丸石！）
  addSculptedRock(cx, cy, cz, rx, ry, rz, seed, colDry, colWet, colMoss = null) {
    const planes = [];
    for (let p = 0; p < 9; p++) {
      const a = hash2D(seed + p * 7.1, 1.3) * Math.PI * 2;
      const elev = (hash2D(seed + p * 3.7, 5.2) - 0.28) * Math.PI * 0.78;
      const ce = Math.cos(elev);
      planes.push([Math.cos(a) * ce, Math.sin(elev), Math.sin(a) * ce, 0.70 + 0.24 * hash2D(seed + p, 9.1)]);
    }

    const segU = 12, segV = 8;
    const pts = [];
    for (let iv = 0; iv <= segV; iv++) {
      const phi = (iv / segV) * Math.PI;
      const sp = Math.sin(phi), cp = Math.cos(phi);
      for (let iu = 0; iu <= segU; iu++) {
        const theta = (iu / segU) * Math.PI * 2;
        const dx = sp * Math.cos(theta), dy = cp, dz = sp * Math.sin(theta);

        let rad = 1.08;
        for (const pl of planes) {
          const proj = dx * pl[0] + dy * pl[1] + dz * pl[2];
          if (proj > 0.08) {
            const cut = pl[3] / proj;
            // 更紧致的切面过渡（0.07），雕出蓝本图 2 清晰的微缩花岗岩棱面！
            const h = clamp(0.5 + 0.5 * (rad - cut) / 0.07, 0.0, 1.0);
            rad = lerp(rad, cut, h) - 0.07 * h * (1.0 - h);
          }
        }
        rad = clamp(rad, 0.50, 1.10);
        pts.push([
          cx + dx * rx * rad,
          cy + dy * ry * rad * (dy < 0 ? 0.68 : 1.0),
          cz + dz * rz * rad,
          dy,
        ]);
      }
    }

    const stride = segU + 1;
    // 每个四边形独立计算雕塑平直切面法线，让岩面呈现鲜明手雕折面明暗！
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const p00 = pts[iv * stride + iu];
        const p10 = pts[iv * stride + iu + 1];
        const p11 = pts[(iv + 1) * stride + iu + 1];
        const p01 = pts[(iv + 1) * stride + iu];

        // 用四边形两条对角线叉积求法线（在南北极退化三角面也不会产生零法线黑斑！）
        const d1x = p11[0] - p00[0], d1y = p11[1] - p00[1], d1z = p11[2] - p00[2];
        const d2x = p01[0] - p10[0], d2y = p01[1] - p10[1], d2z = p01[2] - p10[2];
        let nx = d1y * d2z - d1z * d2y;
        let ny = d1z * d2x - d1x * d2z;
        let nz = d1x * d2y - d1y * d2x;
        // 确保法线朝向岩石外部
        const midX = (p00[0] + p10[0] + p11[0] + p01[0]) * 0.25 - cx;
        const midY = (p00[1] + p10[1] + p11[1] + p01[1]) * 0.25 - cy;
        const midZ = (p00[2] + p10[2] + p11[2] + p01[2]) * 0.25 - cz;
        if (nx * midX + ny * midY + nz * midZ < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const nl = Math.hypot(nx, ny, nz);
        if (nl > 1e-5) { nx /= nl; ny /= nl; nz /= nl; } else { nx = 0; ny = 1; nz = 0; }

        const quadPts = [p00, p10, p11, p01];
        const ids = [];
        for (const p of quadPts) {
          const wetT = smoothstep(0.50, 0.04, p[1]);
          let col = mixRgb(colDry, colWet, wetT);
          // 顶部受光面略偏暖浅灰，侧面略沉稳
          col = mixRgb(col, mixRgb(colDry, [0.85, 0.83, 0.78], 0.25), clamp(ny * 0.5, 0, 1));
          if (colMoss && ny > 0.62 && p[1] > 0.55) {
            const mt = smoothstep(0.55, 0.90, fbm2D(p[0] * 1.4 + seed, p[2] * 1.4, 2));
            col = mixRgb(col, colMoss, mt * 0.30);
          }
          const rough = lerp(0.88, 0.42, wetT);
          const ao = clamp(0.65 + 0.35 * smoothstep(-0.25, 0.85, p[3]), 0.60, 1.0);
          ids.push(this.addVertex(p[0], p[1], p[2], nx, ny, nz, col, rough, 0, ao));
        }
        this.addQuad(ids[0], ids[1], ids[2], ids[3]);
      }
    }
  }

  addTorus(cx, cy, cz, majorR, minorR, segMaj, segMin, col, rough = 0.72, emissive = 0.0, ao = 1.0, rotY = 0, rotX = 0, rotZ = 0, arc = Math.PI * 2) {
    const baseIdx = this.verts.length / 12;
    for (let i = 0; i <= segMaj; i++) {
      const u = (i / segMaj) * arc;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= segMin; j++) {
        const v = (j / segMin) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const p = rotateVec((majorR + minorR * cv) * cu, minorR * sv, (majorR + minorR * cv) * su, rotY, rotX, rotZ);
        const n = rotateVec(cv * cu, sv, cv * su, rotY, rotX, rotZ);
        this.addVertex(cx + p[0], cy + p[1], cz + p[2], n[0], n[1], n[2], col, rough, emissive, ao * (0.76 + 0.24 * (sv * 0.5 + 0.5)));
      }
    }
    const stride = segMin + 1;
    for (let i = 0; i < segMaj; i++) {
      for (let j = 0; j < segMin; j++) {
        const a = baseIdx + i * stride + j;
        this.addQuad(a, a + stride, a + stride + 1, a + 1);
      }
    }
  }

  addSegment(p0, p1, radius, col, rough = 0.75, emissive = 0.0, segs = 6) {
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], dz = p1[2] - p0[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.001) return;
    const mx = (p0[0] + p1[0]) * 0.5, my = (p0[1] + p1[1]) * 0.5, mz = (p0[2] + p1[2]) * 0.5;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(Math.hypot(dx, dz), dy);
    this.addCylinder(mx, my, mz, radius, radius, len, segs, col, rough, emissive, 0.95, yaw, pitch, 0, false, false);
  }

  addFlag(px, py, pz, dirX, dirZ, len, h, col) {
    const midX = px + dirX * len * 0.55, midZ = pz + dirZ * len * 0.55;
    const waveOff = 0.14;
    const perpX = -dirZ, perpZ = dirX;
    const top = this.addVertex(px, py + h * 0.5, pz, perpX, 0.2, perpZ, col, 0.62, 0, 1.0);
    const bot = this.addVertex(px, py - h * 0.5, pz, perpX, 0.2, perpZ, col, 0.62, 0, 0.92);
    const midT = this.addVertex(midX + perpX * waveOff, py + h * 0.24, midZ + perpZ * waveOff, perpX, 0.2, perpZ, col, 0.62, 0, 1.0);
    const midB = this.addVertex(midX + perpX * waveOff, py - h * 0.24, midZ + perpZ * waveOff, perpX, 0.2, perpZ, col, 0.62, 0, 0.92);
    const tip = this.addVertex(px + dirX * len, py + 0.02, pz + dirZ * len, perpX, 0.2, perpZ, col, 0.62, 0, 0.96);
    this.addQuad(top, midT, midB, bot);
    this.addQuad(top, bot, midB, midT);
    this.addTri(midT, tip, midB);
    this.addTri(midT, midB, tip);
  }

  build() {
    return {
      vertices: new Float32Array(this.verts),
      indices: new Uint32Array(this.indices),
      indexCount: this.indices.length,
    };
  }
}

function rotateVec(x, y, z, ry, rx, rz) {
  let tx = x, ty = y, tz = z;
  if (rz !== 0) { const c = Math.cos(rz), s = Math.sin(rz); const nx = tx * c - ty * s; ty = tx * s + ty * c; tx = nx; }
  if (rx !== 0) { const c = Math.cos(rx), s = Math.sin(rx); const ny = ty * c - tz * s; tz = ty * s + tz * c; ty = ny; }
  if (ry !== 0) { const c = Math.cos(ry), s = Math.sin(ry); const nx = tx * c + tz * s; tz = -tx * s + tz * c; tx = nx; }
  return [tx, ty, tz];
}

function mixRgb(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// =========================================================================
// 1. 精致微缩主角拖船（温润饱和彩绘木壳 + 麻绳护舷 + 三黑胎 + 铁锚 + 精致细节）
// =========================================================================
export function buildTugboatMesh() {
  const m = new MeshBuilder();
  const cRedHull   = hexToRgb('#a82e22');
  const cWhiteLine = hexToRgb('#e8dec8');
  const cTanHull   = hexToRgb('#cf9454');
  const cOrangeRim = hexToRgb('#df5f24');
  const cDeckWood  = hexToRgb('#7d502e');
  const cCabinWall = hexToRgb('#e0d1b3');
  const cRoofSlate = hexToRgb('#262e35');
  const cStackGray = hexToRgb('#383f46');
  const cTireBlack = hexToRgb('#1d2227');
  const cRopeGold  = hexToRgb('#bd914b');
  const cBrass     = hexToRgb('#dfa930');
  const cTealGlass = hexToRgb('#1da399');
  const cRedLight  = hexToRgb('#ff3b30');
  const cGreenLight= hexToRgb('#30e86b');
  const cWarmLight = hexToRgb('#ffd87a');

  const segU = 36;
  const rings = [
    { t: 0.00, y: -0.62, s: 0.16, zShift: 0.05, col: cRedHull,   r: 0.58, ao: 0.60 },
    { t: 0.18, y: -0.45, s: 0.68, zShift: 0.02, col: cRedHull,   r: 0.56, ao: 0.74 },
    { t: 0.34, y: -0.17, s: 0.92, zShift: 0.00, col: cRedHull,   r: 0.54, ao: 0.85 },
    { t: 0.42, y: -0.04, s: 0.96, zShift: 0.00, col: cWhiteLine, r: 0.52, ao: 0.92 },
    { t: 0.52, y:  0.09, s: 0.98, zShift: 0.00, col: cTanHull,   r: 0.64, ao: 0.96 },
    { t: 0.80, y:  0.48, s: 1.04, zShift: 0.02, col: cTanHull,   r: 0.66, ao: 1.00 },
    { t: 0.88, y:  0.60, s: 1.08, zShift: 0.03, col: cOrangeRim, r: 0.52, ao: 1.00 },
    { t: 0.96, y:  0.71, s: 1.05, zShift: 0.03, col: cOrangeRim, r: 0.50, ao: 1.00 },
    { t: 1.00, y:  0.68, s: 0.91, zShift: 0.02, col: cOrangeRim, r: 0.58, ao: 0.90 },
    { t: 1.05, y:  0.34, s: 0.88, zShift: 0.01, col: cDeckWood,  r: 0.80, ao: 0.80 },
  ];

  function hullOutline(u) {
    const ca = Math.cos(u), sa = Math.sin(u);
    const widthProfile = ca > 0
      ? Math.pow(Math.max(0.0001, 1 - Math.pow(ca, 2.35)), 0.56)
      : Math.pow(Math.max(0.0001, 1 - Math.pow(-ca, 3.2)), 0.44);
    const x = Math.sign(sa) * Math.pow(Math.abs(sa), 0.92) * 1.12 * (0.28 + 0.72 * widthProfile);
    const z = ca * 1.98;
    const bowLift = Math.max(0, ca) * Math.max(0, ca) * 0.32 + Math.max(0, -ca) * 0.08;
    return { x, z, bowLift };
  }

  const ringStarts = [];
  for (let ir = 0; ir < rings.length; ir++) {
    const ring = rings[ir];
    ringStarts.push(m.verts.length / 12);
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * Math.PI * 2;
      const o = hullOutline(u);
      const o1 = hullOutline(u - 0.05), o2 = hullOutline(u + 0.05);
      const tx = (o2.x - o1.x) * ring.s, tz = (o2.z - o1.z) * ring.s;
      let nx = tz, nz = -tx, ny = ring.t < 0.22 ? -0.7 : (ring.t > 0.92 && ring.t < 1.02 ? 0.85 : 0.15);
      if (ring.t >= 1.02) { nx = -nx; nz = -nz; ny = 0.1; }
      const nl = Math.hypot(nx, ny, nz) || 1;
      m.addVertex(o.x * ring.s, ring.y + o.bowLift * clamp((ring.t - 0.25) / 0.75, 0, 1), o.z * ring.s + ring.zShift, nx / nl, ny / nl, nz / nl, ring.col, ring.r, 0, ring.ao);
    }
  }
  for (let ir = 0; ir < rings.length - 1; ir++) {
    const r0 = ringStarts[ir], r1 = ringStarts[ir + 1];
    for (let iu = 0; iu < segU; iu++) m.addQuad(r0 + iu, r0 + iu + 1, r1 + iu + 1, r1 + iu);
  }
  const deckCenter = m.addVertex(0, 0.34, 0, 0, 1, 0, cDeckWood, 0.80, 0, 0.84);
  const deckRing = m.verts.length / 12;
  for (let iu = 0; iu <= segU; iu++) {
    const o = hullOutline((iu / segU) * Math.PI * 2);
    m.addVertex(o.x * 0.88, 0.34 + o.bowLift * 0.15, o.z * 0.88, 0, 1, 0, cDeckWood, 0.80, 0, 0.82);
  }
  for (let iu = 0; iu < segU; iu++) m.addTri(deckCenter, deckRing + iu, deckRing + iu + 1);

  // 连续放样粗麻绳船头护舷（告别一串小圆球，呈现饱满编织缆绳管！）
  {
    const ropePts = [];
    for (let i = -10; i <= 10; i++) {
      const o = hullOutline(i * 0.072);
      ropePts.push([o.x * 1.08, 0.64 + o.bowLift * 0.92, o.z * 1.08 + 0.05]);
    }
    for (let i = 0; i < ropePts.length - 1; i++) {
      const rCol = i % 2 === 0 ? cRopeGold : mixRgb(cRopeGold, hexToRgb('#8a622a'), 0.16);
      m.addSegment(ropePts[i], ropePts[i + 1], 0.125, rCol, 0.86, 0, 8);
    }
  }
  m.addCylinder(-0.82, 0.25, 1.38, 0.03, 0.03, 0.38, 6, cRoofSlate, 0.45, 0, 1.0, 0, 0, 0.18);
  m.addTorus(-0.82, 0.10, 1.38, 0.14, 0.028, 10, 6, cRoofSlate, 0.45, 0, 1.0, 0, 0, Math.PI, Math.PI);

  for (const side of [-1, 1]) {
    for (const tz of [-0.70, -0.06, 0.56]) {
      const o = hullOutline(Math.acos(clamp(tz / 1.98, -0.95, 0.95)) * (side > 0 ? 1 : -1));
      const tx = o.x * 1.07 + side * 0.09, ty = 0.35 + o.bowLift * 0.30;
      m.addTorus(tx, ty, tz, 0.19, 0.088, 16, 10, cTireBlack, 0.78, 0, 0.82, 0, 0, Math.PI * 0.5);
      m.addCylinder(tx - side * 0.03, ty + 0.24, tz, 0.022, 0.022, 0.24, 6, cRopeGold, 0.82, 0, 0.94);
    }
  }

  const cabZ = 0.22, cabY = 0.92;
  m.addBox(0, cabY, cabZ, 1.24, 1.02, 1.38, cCabinWall, 0.70, 0, 0.96, 0, 0, 0, 0.75);
  m.addBox(0, 0.44, cabZ, 1.30, 0.14, 1.44, cDeckWood, 0.76, 0, 0.82);
  for (const wx of [-0.30, 0.30]) {
    m.addBox(wx, cabY + 0.08, cabZ + 0.70, 0.48, 0.52, 0.07, cOrangeRim, 0.54, 0, 0.98);
    m.addBox(wx, cabY + 0.08, cabZ + 0.725, 0.36, 0.40, 0.04, cTealGlass, 0.12, 12.0, 1.0);
  }
  for (const side of [-1, 1]) {
    m.addBox(side * 0.63, cabY + 0.08, cabZ + 0.22, 0.07, 0.52, 0.56, cOrangeRim, 0.54, 0, 0.98);
    m.addBox(side * 0.655, cabY + 0.08, cabZ + 0.22, 0.04, 0.40, 0.44, cTealGlass, 0.12, 12.0, 1.0);
    m.addTorus(side * 0.635, cabY + 0.08, cabZ - 0.35, 0.17, 0.045, 16, 8, cOrangeRim, 0.54, 0, 0.98, 0, 0, Math.PI * 0.5);
    m.addCylinder(side * 0.64, cabY + 0.08, cabZ - 0.35, 0.14, 0.14, 0.04, 14, cTealGlass, 0.12, 12.0, 1.0, 0, 0, Math.PI * 0.5);
    m.addSphere(side * 0.66, cabY + 0.44, cabZ + 0.06, 0.055, 0.055, 0.055, 10, 8, side < 0 ? cRedLight : cGreenLight, 0.2, 3.0, 1.0);
  }
  m.addBox(0, cabY - 0.08, cabZ - 0.70, 0.48, 0.76, 0.06, cDeckWood, 0.76, 0, 0.88);
  m.addTorus(-0.42, cabY - 0.08, cabZ - 0.74, 0.18, 0.055, 16, 8, cWhiteLine, 0.60, 0, 0.98, 0, Math.PI * 0.5, 0);
  m.addBox(-0.42, cabY + 0.10, cabZ - 0.74, 0.08, 0.12, 0.12, cOrangeRim, 0.56, 0, 1.0);
  m.addBox(-0.42, cabY - 0.26, cabZ - 0.74, 0.08, 0.12, 0.12, cOrangeRim, 0.56, 0, 1.0);

  m.addBox(0, cabY + 0.60, cabZ + 0.04, 1.56, 0.16, 1.74, cRoofSlate, 0.64, 0, 0.94);
  m.addBox(0, cabY + 0.70, cabZ + 0.02, 1.42, 0.08, 1.58, cRoofSlate, 0.68, 0, 1.0);
  m.addCylinder(0.28, cabY + 0.78, cabZ + 0.46, 0.04, 0.09, 0.26, 10, cBrass, 0.35, 0, 1.0, 0, Math.PI * 0.5, 0);
  m.addCylinder(0.42, cabY + 0.78, cabZ + 0.42, 0.035, 0.08, 0.22, 10, cBrass, 0.35, 0, 1.0, 0, Math.PI * 0.5, 0);
  m.addCylinder(0.0, cabY + 0.84, cabZ + 0.76, 0.05, 0.05, 0.16, 8, cRoofSlate, 0.5, 0, 1.0);
  m.addCylinder(0.0, cabY + 0.94, cabZ + 0.80, 0.11, 0.14, 0.22, 12, cRoofSlate, 0.45, 0, 1.0, 0, Math.PI * 0.5, 0);
  m.addSphere(0.0, cabY + 0.94, cabZ + 0.91, 0.11, 0.11, 0.04, 12, 8, cWarmLight, 0.1, 4.2, 1.0);

  const stackY = cabY + 1.18, stackZ = cabZ - 0.52;
  m.addCylinder(0, stackY, stackZ, 0.23, 0.21, 0.95, 16, cStackGray, 0.68, 0, 0.94);
  m.addCylinder(0, stackY + 0.22, stackZ, 0.222, 0.218, 0.16, 16, cOrangeRim, 0.54, 0, 1.0);
  m.addTorus(0, stackY + 0.46, stackZ, 0.21, 0.05, 16, 8, cTireBlack, 0.68, 0, 0.88);

  const mastZ = cabZ + 0.10;
  m.addCylinder(0, cabY + 1.38, mastZ, 0.035, 0.025, 1.35, 8, cRoofSlate, 0.55, 0, 1.0);
  m.addCylinder(0, cabY + 1.68, mastZ, 0.022, 0.022, 0.72, 8, cRoofSlate, 0.55, 0, 1.0, 0, 0, Math.PI * 0.5);
  m.addSphere(0, cabY + 2.08, mastZ, 0.075, 0.075, 0.075, 10, 8, cWarmLight, 0.15, 4.5, 1.0);
  m.addBox(0, cabY + 1.50, mastZ + 0.07, 0.12, 0.18, 0.10, cOrangeRim, 0.55, 0, 1.0);
  m.addSegment([0, cabY + 1.92, mastZ], [0, cabY + 0.75, cabZ + 0.72], 0.013, cRoofSlate);
  m.addSegment([0, cabY + 1.92, mastZ], [0, cabY + 0.75, cabZ - 0.56], 0.013, cRoofSlate);

  m.addBox(0.32, 0.54, -0.92, 0.44, 0.34, 0.46, cOrangeRim, 0.68, 0, 0.90, 0.18);
  m.addBox(-0.28, 0.52, -1.06, 0.36, 0.28, 0.36, cRopeGold, 0.78, 0, 0.88, -0.15);
  m.addCylinder(0.0, 0.54, -1.52, 0.09, 0.11, 0.28, 10, cRoofSlate, 0.5, 0, 0.94);
  m.addCylinder(0.0, 0.95, -1.78, 0.022, 0.018, 0.92, 6, cRoofSlate, 0.6, 0, 1.0, 0, -0.22, 0);
  m.addFlag(0.0, 1.29, -1.85, 0, -1, 0.56, 0.24, cOrangeRim);

  return m.build();
}

// =========================================================================
// 2. 迷你集装箱货轮（蓝本图 3）
// =========================================================================
export function buildContainerShipMesh() {
  const m = new MeshBuilder();
  const cNavy   = hexToRgb('#1d2f44');
  const cRed    = hexToRgb('#ba3428');
  const cWhite  = hexToRgb('#e6dfd2');
  const cDeck   = hexToRgb('#495560');
  const cTeal   = hexToRgb('#1d968f');
  const cOrange = hexToRgb('#df6e28');
  const cYellow = hexToRgb('#e6b632');
  const cBlue   = hexToRgb('#306090');
  const cGreen  = hexToRgb('#2a805e');
  const cGlass  = hexToRgb('#22323e');
  const cDark   = hexToRgb('#22282e');

  const segU = 36;
  const rings = [
    { y: -0.95, s: 0.32, col: cRed,   r: 0.58, ao: 0.62 },
    { y: -0.45, s: 0.82, col: cRed,   r: 0.56, ao: 0.78 },
    { y:  0.02, s: 0.95, col: cRed,   r: 0.54, ao: 0.88 },
    { y:  0.14, s: 0.97, col: cWhite, r: 0.52, ao: 0.94 },
    { y:  0.26, s: 0.98, col: cNavy,  r: 0.54, ao: 0.96 },
    { y:  1.15, s: 1.03, col: cNavy,  r: 0.52, ao: 1.00 },
    { y:  1.26, s: 1.04, col: cWhite, r: 0.50, ao: 1.00 },
    { y:  1.24, s: 0.92, col: cDeck,  r: 0.76, ao: 0.90 },
  ];

  function shipOutline(u) {
    const ca = Math.cos(u), sa = Math.sin(u);
    const z = ca * 4.85;
    let wp = ca > 0.2
      ? Math.pow(Math.max(0.0001, 1 - Math.pow((ca - 0.2) / 0.8, 1.85)), 0.62)
      : (ca < -0.55 ? Math.pow(Math.max(0.0001, 1 - Math.pow((-ca - 0.55) / 0.45, 2.4)), 0.42) : 1.0);
    return { x: Math.sign(sa) * Math.pow(Math.abs(sa), 0.75) * 1.56 * wp, z, bowLift: Math.max(0, ca - 0.35) * 0.55 };
  }

  const starts = [];
  for (const ring of rings) {
    starts.push(m.verts.length / 12);
    for (let iu = 0; iu <= segU; iu++) {
      const u = (iu / segU) * Math.PI * 2;
      const o = shipOutline(u), o1 = shipOutline(u - 0.05), o2 = shipOutline(u + 0.05);
      let nx = (o2.z - o1.z), nz = -(o2.x - o1.x), ny = 0.12;
      const nl = Math.hypot(nx, ny, nz) || 1;
      m.addVertex(o.x * ring.s, ring.y + o.bowLift * (ring.y > 0.2 ? 1 : 0.3), o.z * ring.s, nx / nl, ny / nl, nz / nl, ring.col, ring.r, 0, ring.ao);
    }
  }
  for (let ir = 0; ir < rings.length - 1; ir++) {
    const r0 = starts[ir], r1 = starts[ir + 1];
    for (let iu = 0; iu < segU; iu++) m.addQuad(r0 + iu, r0 + iu + 1, r1 + iu + 1, r1 + iu);
  }
  const dc = m.addVertex(0, 1.18, 0, 0, 1, 0, cDeck, 0.78, 0, 0.88);
  const dr = m.verts.length / 12;
  for (let iu = 0; iu <= segU; iu++) {
    const o = shipOutline((iu / segU) * Math.PI * 2);
    m.addVertex(o.x * 0.93, 1.18 + o.bowLift * 0.65, o.z * 0.93, 0, 1, 0, cDeck, 0.78, 0, 0.88);
  }
  for (let iu = 0; iu < segU; iu++) m.addTri(dc, dr + iu, dr + iu + 1);

  m.addCylinder(0, 2.05, 4.35, 0.035, 0.022, 1.45, 8, cWhite, 0.55, 0, 1.0);
  m.addSphere(0, 2.82, 4.35, 0.06, 0.06, 0.06, 8, 6, cYellow, 0.2, 3.5, 1.0);

  const stacks = [
    { x: -0.58, z:  1.65, y: 1.66, col: cOrange }, { x: -0.58, z:  1.65, y: 2.54, col: cTeal },
    { x:  0.58, z:  1.65, y: 1.66, col: cBlue },   { x:  0.58, z:  1.65, y: 2.54, col: cGreen },
    { x: -0.58, z: -0.68, y: 1.66, col: cBlue },   { x: -0.58, z: -0.68, y: 2.54, col: cYellow },
    { x:  0.58, z: -0.68, y: 1.66, col: cTeal },   { x:  0.58, z: -0.68, y: 2.54, col: cWhite },
  ];
  for (const c of stacks) {
    m.addBox(c.x, c.y, c.z, 1.08, 0.84, 2.18, c.col, 0.60, 0, 0.96, 0, 0, 0, 0.78);
    m.addBox(c.x, c.y + 0.43, c.z, 1.02, 0.03, 2.12, mixRgb(c.col, cWhite, 0.18), 0.64, 0, 1.0);
  }
  m.addBox(0, 1.85, -3.15, 2.38, 1.35, 1.65, cWhite, 0.58, 0, 0.96, 0, 0, 0, 0.76);
  m.addBox(0, 2.75, -3.02, 2.18, 0.72, 1.35, cWhite, 0.56, 0, 0.98);
  m.addBox(0, 3.32, -2.92, 2.86, 0.56, 1.05, cWhite, 0.54, 0, 1.0);
  m.addBox(0, 3.34, -2.38, 2.10, 0.26, 0.06, cGlass, 0.14, 12.0, 1.0);
  for (const side of [-1, 1]) {
    for (const wz of [-2.75, -3.45]) m.addSphere(side * 1.19, 2.02, wz, 0.06, 0.12, 0.12, 8, 6, cGlass, 0.15, 12.0, 1.0);
  }
  m.addCylinder(0, 3.22, -3.88, 0.34, 0.30, 1.05, 14, cOrange, 0.54, 0, 0.96);
  m.addCylinder(0, 3.74, -3.88, 0.31, 0.29, 0.26, 14, cDark, 0.64, 0, 0.92);
  return m.build();
}

export function buildCargoRaftMesh() {
  const m = new MeshBuilder();
  const cLog = hexToRgb('#996234'), cRope = hexToRgb('#c9a464'), cCrate = hexToRgb('#cf5e30'), cCream = hexToRgb('#e6dac4'), cPole = hexToRgb('#e8e1d2');
  for (let i = -2; i <= 2; i++) m.addCylinder(i * 0.32, 0.02, 0, 0.15, 0.15, 2.15, 10, cLog, 0.82, 0, 0.92, 0, Math.PI * 0.5, 0);
  for (const rz of [-0.68, 0.68]) m.addBox(0, 0.16, rz, 1.62, 0.10, 0.16, cRope, 0.84, 0, 0.96);
  m.addBox(-0.24, 0.44,  0.12, 0.68, 0.50, 0.68, cCrate, 0.74, 0, 0.96, 0.12);
  m.addBox( 0.36, 0.38, -0.25, 0.54, 0.38, 0.54, cCream, 0.74, 0, 0.96, -0.18);
  m.addBox(-0.12, 0.82,  0.08, 0.44, 0.30, 0.44, cCream, 0.74, 0, 1.0, 0.26);
  m.addCylinder(0.58, 1.15, 0.68, 0.032, 0.026, 2.15, 8, cPole, 0.58, 0, 1.0);
  return m.build();
}

export function buildFlagOnlyMesh() {
  const m = new MeshBuilder();
  m.addFlag(0.58, 1.98, 0.68, 0, -1, 0.95, 0.48, [1, 1, 1]);
  return m.build();
}

// =========================================================================
// 3. 完整 3.0 静态六岛群岛世界（雕塑有机建模 + 温润饱和色彩）
// =========================================================================
export function buildStaticWorldMesh() {
  const m = new MeshBuilder();
  buildSeabedGeometry(m);
  buildHexCoralReefs(m);
  buildHomeLighthouseIsland(m);
  buildHarborVillageIsland(m);
  buildStoneCargoWharf(m);
  buildMiniSandbars(m);
  return m.build();
}

function buildSeabedGeometry(m) {
  const N = 152;
  const span = 132.0;
  const half = span * 0.5;
  const step = span / N;

  // 压实沙滩反照率（消除过曝发白，呈现蓝本图 2 温润蜜金暖沙与深棕湿润浪边！）
  const cDrySand  = hexToRgb('#d6aa6b');
  const cWarmSand = hexToRgb('#c79859');
  const cWetSand  = hexToRgb('#8a6842');
  const cReefSand = hexToRgb('#82a696');
  const cDeepBed  = hexToRgb('#1a3d46');
  const cGrass    = hexToRgb('#5f8a3c');
  const cDarkRock = hexToRgb('#485056');

  const baseIdx = m.verts.length / 12;
  for (let iz = 0; iz <= N; iz++) {
    const wz = -half + iz * step;
    for (let ix = 0; ix <= N; ix++) {
      const wx = -half + ix * step;
      const h = getSeabedHeight(wx, wz);

      // 细腻沙丘微起伏法线
      const ripple = Math.sin(wx * 1.4 + wz * 0.9) * 0.02;
      const hL = getSeabedHeight(wx - 0.42, wz), hR = getSeabedHeight(wx + 0.42, wz);
      const hD = getSeabedHeight(wx, wz - 0.42), hU = getSeabedHeight(wx, wz + 0.42);
      let nx = hL - hR + ripple, ny = 0.88, nz = hD - hU + ripple * 0.6;
      const nl = Math.hypot(nx, ny, nz) || 1;
      nx /= nl; ny /= nl; nz /= nl;

      let col, rough = 0.92;
      if (h < -2.0) {
        col = mixRgb(cDeepBed, cReefSand, smoothstep(-4.8, -2.0, h) * 0.70);
      } else if (h < -0.15) {
        col = mixRgb(cReefSand, cWetSand, smoothstep(-2.0, -0.15, h));
      } else if (h < 0.34) {
        // 潮湿暗金海岸湿沙带（让泡沫与海岛海岸线衔接极其自然！）
        const wt = smoothstep(-0.15, 0.34, h);
        col = mixRgb(cWetSand, cWarmSand, wt);
        rough = lerp(0.45, 0.88, wt);
      } else if (h < 0.88) {
        col = mixRgb(cWarmSand, cDrySand, smoothstep(0.34, 0.88, h));
      } else {
        const lh = WORLD_LANDMARKS.homeIsland.lighthouse;
        if (Math.hypot(wx - lh.x, wz - lh.z) < 4.3) {
          col = mixRgb(cWetSand, cDarkRock, smoothstep(0.65, 1.35, h));
        } else {
          col = mixRgb(cDrySand, cGrass, smoothstep(0.88, 1.45, h) * 0.58);
        }
      }

      // 细微砂粒质感噪点（消除“乳白面团”平顺感）
      const grain = (fbm2D(wx * 1.25, wz * 1.25, 3) - 0.5) * 0.085;
      col = [clamp(col[0] + grain, 0.02, 0.95), clamp(col[1] + grain * 0.9, 0.02, 0.95), clamp(col[2] + grain * 0.75, 0.02, 0.95)];
      m.addVertex(wx, h, wz, nx, ny, nz, col, rough, 0.0, 0.96);
    }
  }
  const stride = N + 1;
  for (let iz = 0; iz < N; iz++) {
    for (let ix = 0; ix < N; ix++) {
      const a = baseIdx + iz * stride + ix;
      m.addQuad(a, a + stride, a + stride + 1, a + 1);
    }
  }
}

// =========================================================================
// 六座宝石般清澈立体的水下六边形珊瑚礁盘（蓝本图 3 & 图 4！）
// =========================================================================
// =========================================================================
// 逼真且随海底暗流摇曳的水生植物群（巨藻海带丝带 + 弯弧海草床 + 多触手软海葵 + 柳珊瑚扇 + 珊瑚花园！）
// 约定：mat.y ∈ [20.0, 29.0] 编码顶点水流摇曳幅度 sway = (mat.y - 20.0) * 0.048（根部固定为 20.0，叶梢达 25.0）
// =========================================================================
function addRibbonKelpCluster(m, x, bedY, z, seed) {
  const cRoot = hexToRgb('#1f5e3b');
  const cMid  = hexToRgb('#3d944c');
  const cTip  = hexToRgb('#6bb84a');
  const fronds = 3 + (Math.floor(hash2D(seed, 1.1) * 3));

  for (let f = 0; f < fronds; f++) {
    const ang = hash2D(seed + f * 3.7, 2.3) * Math.PI * 2;
    const h = 0.62 + hash2D(seed + f * 5.1, 4.7) * 0.58;
    const ox = Math.cos(ang) * 0.10, oz = Math.sin(ang) * 0.10;
    const perpX = -Math.sin(ang), perpZ = Math.cos(ang);
    const dirX = Math.cos(ang), dirZ = Math.sin(ang);

    const segs = 7;
    const baseIdx = m.verts.length / 12;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs; // 0=根部, 1=飘逸叶尖
      // 自然 S 形波浪弯曲 + 边缘褶皱感 + 叶尖渐尖
      const wave = Math.sin(u * Math.PI * 1.85 + seed + f) * 0.16 * u;
      const lean = u * u * 0.22;
      const halfW = (0.045 + Math.sin(Math.pow(u, 0.7) * Math.PI) * 0.125) * (1.0 - 0.18 * (s % 2));
      const twist = Math.sin(u * Math.PI * 2.2 + f) * 0.45;
      const wxX = perpX * Math.cos(twist) + dirX * Math.sin(twist);
      const wxZ = perpZ * Math.cos(twist) + dirZ * Math.sin(twist);

      const cx = x + ox + dirX * (lean + wave);
      const cy = bedY + u * h;
      const cz = z + oz + dirZ * (lean + wave);

      const col = u < 0.5 ? mixRgb(cRoot, cMid, u * 2.0) : mixRgb(cMid, cTip, (u - 0.5) * 2.0);
      const swayCode = 20.0 + u * u * 4.8; // 根部不动，叶尖随暗流优雅摆动！
      const ao = 0.72 + u * 0.28;

      m.addVertex(cx - wxX * halfW, cy, cz - wxZ * halfW, dirX * 0.4, 0.88, dirZ * 0.4, col, 0.62, swayCode, ao);
      m.addVertex(cx + wxX * halfW, cy, cz + wxZ * halfW, dirX * 0.4, 0.88, dirZ * 0.4, col, 0.62, swayCode, ao);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = baseIdx + s * 2;
      m.addQuad(i0, i0 + 1, i0 + 3, i0 + 2);
      m.addQuad(i0, i0 + 2, i0 + 3, i0 + 1); // 双面海带叶
    }
  }
}

function addSeagrassTuft(m, x, bedY, z, seed) {
  const cBase = hexToRgb('#246342');
  const cTop  = hexToRgb('#59ad58');
  const blades = 8;
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * Math.PI * 2 + hash2D(seed + b, 3.1) * 0.45;
    const h = 0.34 + hash2D(seed + b, 6.2) * 0.34;
    const arch = 0.16 + hash2D(seed + b, 8.4) * 0.18;
    const dx = Math.cos(a), dz = Math.sin(a);
    const px = -dz, pz = dx;
    const r0 = 0.04 + hash2D(seed + b, 1.9) * 0.12;

    const segs = 4;
    const baseIdx = m.verts.length / 12;
    for (let s = 0; s <= segs; s++) {
      const u = s / segs;
      const hw = (1.0 - u * 0.88) * 0.036;
      const bx = x + dx * (r0 + u * u * arch);
      const by = bedY + Math.sin(u * Math.PI * 0.56) * h;
      const bz = z + dz * (r0 + u * u * arch);
      const col = mixRgb(cBase, cTop, u);
      const swayCode = 20.0 + u * u * 3.8;
      m.addVertex(bx - px * hw, by, bz - pz * hw, 0, 1, 0, col, 0.70, swayCode, 0.74 + u * 0.26);
      m.addVertex(bx + px * hw, by, bz + pz * hw, 0, 1, 0, col, 0.70, swayCode, 0.74 + u * 0.26);
    }
    for (let s = 0; s < segs; s++) {
      const i0 = baseIdx + s * 2;
      m.addQuad(i0, i0 + 1, i0 + 3, i0 + 2);
      m.addQuad(i0, i0 + 2, i0 + 3, i0 + 1);
    }
  }
}

function addSeaAnemone(m, x, bedY, z, seed, tipCol) {
  const cStem = mixRgb(tipCol, hexToRgb('#59384e'), 0.48);
  // 丰满肉质底座
  m.addCylinder(x, bedY + 0.08, z, 0.20, 0.25, 0.16, 10, cStem, 0.65, 20.0, 0.88);
  // 12 根微弯、末端发光柔摆的海葵触手
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + seed;
    const ring = (i % 2 === 0) ? 0.16 : 0.08;
    const lean = (i % 2 === 0) ? 0.18 : 0.07;
    const th = 0.26 + (i % 3) * 0.06;
    const dx = Math.cos(a), dz = Math.sin(a);
    const p0 = [x + dx * ring, bedY + 0.14, z + dz * ring];
    const p1 = [x + dx * (ring + lean * 0.55), bedY + 0.14 + th * 0.58, z + dz * (ring + lean * 0.55)];
    const p2 = [x + dx * (ring + lean), bedY + 0.14 + th, z + dz * (ring + lean)];
    m.addSegment(p0, p1, 0.032, cStem, 0.62, 21.4, 6);
    m.addSegment(p1, p2, 0.025, tipCol, 0.55, 23.2, 6);
    m.addSphere(p2[0], p2[1], p2[2], 0.038, 0.038, 0.038, 6, 5, tipCol, 0.45, 23.6, 1.0);
  }
}

function addGorgonianSeaFan(m, x, bedY, z, seed, col) {
  const ang = hash2D(seed, 4.4) * Math.PI * 2;
  const dx = Math.cos(ang), dz = Math.sin(ang);
  const root = [x, bedY, z];
  const trunkTop = [x, bedY + 0.20, z];
  m.addSegment(root, trunkTop, 0.042, col, 0.72, 20.4, 6);
  // 5 支放射状二次分叉珊瑚扇枝
  for (let b = -2; b <= 2; b++) {
    const spread = b * 0.22;
    const mid = [x + dx * spread * 0.65, bedY + 0.40 - Math.abs(b) * 0.03, z + dz * spread * 0.65];
    const tip = [x + dx * spread * 1.25, bedY + 0.62 - Math.abs(b) * 0.06, z + dz * spread * 1.25];
    m.addSegment(trunkTop, mid, 0.026, col, 0.70, 21.2, 5);
    m.addSegment(mid, tip, 0.017, col, 0.68, 22.4, 5);
    // 细小侧分枝
    const twig = [mid[0] + dx * (b >= 0 ? 0.14 : -0.14), mid[1] + 0.14, mid[2] + dz * (b >= 0 ? 0.14 : -0.14)];
    m.addSegment(mid, twig, 0.014, col, 0.68, 22.0, 5);
  }
}

function buildHexCoralReefs(m) {
  const cHexTop  = hexToRgb('#2a5c66');
  const cHexDeep = hexToRgb('#1d444e');
  const cShell   = hexToRgb('#ebd5a4');
  const cClamIn  = hexToRgb('#9466ff');
  const palette = [
    hexToRgb('#ff6384'), hexToRgb('#ff8f3a'), hexToRgb('#3ee3b0'), hexToRgb('#a474f7'),
    hexToRgb('#ffd23f'), hexToRgb('#3ab8f0'), hexToRgb('#eb4c84'), hexToRgb('#72e05c'),
  ];

  const hexOffsets = [
    [0, 0, 1.85, 0.42], [2.1, 0.4, 1.52, 0.34], [-2.0, 0.7, 1.55, 0.36],
    [0.8, 2.1, 1.48, 0.30], [-1.0, -2.0, 1.58, 0.36], [1.8, -1.6, 1.38, 0.28],
    [-2.3, -1.3, 1.30, 0.26], [0.1, -0.2, 1.20, 0.50],
  ];

  for (const reef of WORLD_LANDMARKS.coralReefs) {
    let seed = reef.seed * 37;
    for (let hi = 0; hi < hexOffsets.length; hi++) {
      const [ox, oz, rad, elev] = hexOffsets[hi];
      const hx = reef.x + ox * (reef.radius / 4.8);
      const hz = reef.z + oz * (reef.radius / 4.8);
      const bed = getSeabedHeight(hx, hz);
      if (bed > -0.45) continue;
      m.addCylinder(hx, bed + elev * 0.5 - 0.1, hz, rad * 1.06, rad * 0.96, elev + 0.5, 6, hi % 2 === 0 ? cHexTop : cHexDeep, 0.86, 0, 0.92, hi * 0.3);
    }

    // 每座礁盘部署 68 株丰富立体的摇曳水草、巨藻海带、海葵、柳珊瑚、管海绵、巨蛤与海星！
    for (let i = 0; i < 68; i++) {
      seed += 19;
      const ang = hash2D(seed, 1.7) * Math.PI * 2;
      const rad = Math.sqrt(hash2D(seed, 2.3)) * (reef.radius * 0.96);
      const cx = reef.x + Math.cos(ang) * rad;
      const cz = reef.z + Math.sin(ang) * rad;
      const bed = getSeabedHeight(cx, cz);
      if (bed > -0.45 || bed < -3.0) continue;
      const baseY = bed + 0.16;
      const col = palette[i % palette.length];
      const kind = i % 8;

      if (kind === 0 || kind === 7) {
        // 摇曳巨藻海带丛（S形曲面丝带 + 水流摆动！）
        addRibbonKelpCluster(m, cx, baseY - 0.04, cz, seed);
      } else if (kind === 1) {
        // 柔软弯曲海草簇（随水起伏）
        addSeagrassTuft(m, cx, baseY - 0.04, cz, seed);
      } else if (kind === 2) {
        // 12 触手软海葵
        addSeaAnemone(m, cx, baseY, cz, seed, col);
      } else if (kind === 3) {
        // 分叉柳珊瑚扇
        addGorgonianSeaFan(m, cx, baseY, cz, seed, col);
      } else if (kind === 4) {
        // 中空管状海绵簇
        const tubes = 3 + (i % 3);
        for (let t = 0; t < tubes; t++) {
          const ox = (hash2D(seed + t, 3.1) - 0.5) * 0.42;
          const oz = (hash2D(seed + t, 4.2) - 0.5) * 0.42;
          const h = 0.32 + hash2D(seed + t, 5.3) * 0.42;
          const r = 0.085 + hash2D(seed + t, 6.4) * 0.065;
          m.addCylinder(cx + ox, baseY + h * 0.46, cz + oz, r * 0.80, r * 1.18, h, 9, col, 0.68, 0.18, 0.98, 0, ox * 0.45, oz * 0.45);
          // 管口深色内腔模拟中空感
          m.addCylinder(cx + ox, baseY + h * 0.94, cz + oz, r * 0.62, r * 0.62, 0.03, 8, hexToRgb('#251a2e'), 0.8, 0, 0.7);
        }
      } else if (kind === 5) {
        // 层叠盘状珊瑚
        for (let l = 0; l < 3; l++) {
          const r = 0.40 - l * 0.08 + hash2D(seed + l, 7.1) * 0.12;
          m.addCylinder(cx + l * 0.10, baseY + 0.10 + l * 0.13, cz - l * 0.08, r * 0.42, r, 0.08, 10, col, 0.70, 0.18, 0.98);
        }
      } else {
        // 彩色巨蛤或五角海星
        if (i % 2 === 0) {
          const rot = hash2D(seed, 9.1) * Math.PI * 2;
          m.addBox(cx, baseY + 0.12, cz, 0.48, 0.08, 0.36, cShell, 0.66, 0.08, 0.96, rot, 0.38, 0);
          m.addBox(cx, baseY + 0.19, cz, 0.48, 0.08, 0.36, cShell, 0.66, 0.08, 0.98, rot, -0.42, 0);
          m.addSphere(cx, baseY + 0.16, cz, 0.19, 0.09, 0.16, 8, 6, cClamIn, 0.45, 0.28, 1.0);
        } else {
          for (let arm = 0; arm < 5; arm++) {
            const aa = (arm / 5) * Math.PI * 2 + seed;
            m.addBox(cx + Math.cos(aa) * 0.15, baseY + 0.05, cz + Math.sin(aa) * 0.15, 0.30, 0.06, 0.09, col, 0.72, 0.18, 0.98, -aa);
          }
        }
      }
    }
  }

  // 在中央家园岛浅滩边缘与前景清澈浅水航道周围部署 42 丛自然摇曳海带、海草、海葵与柳珊瑚，一眼尽览生机海底！
  const hi = WORLD_LANDMARKS.homeIsland;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + 0.15;
    const dist = 6.8 + hash2D(i * 9.3, 5.1) * 4.8;
    const sx = hi.x + Math.cos(a) * dist * 1.15;
    const sz = hi.z + Math.sin(a) * dist * 0.92;
    const bed = getSeabedHeight(sx, sz);
    if (bed < -0.38 && bed > -2.5) {
      if (i % 4 === 0) addRibbonKelpCluster(m, sx, bed, sz, 700 + i * 13);
      else if (i % 4 === 1) addSeaAnemone(m, sx, bed + 0.02, sz, 700 + i * 13, palette[i % palette.length]);
      else addSeagrassTuft(m, sx, bed, sz, 700 + i * 13);
    }
  }
  // 前景左侧与码头外缘精选摇曳海藻/海葵小礁群（清澈近景极具观赏性）
  const fgPatches = [
    [-5.2, 5.8], [-3.8, 6.4], [-2.1, 7.0], [0.4, 5.2], [4.2, 5.8],
    [6.5, 4.6], [7.8, 6.0], [-6.4, 4.2], [-1.2, 5.4], [5.8, 7.6],
  ];
  for (let i = 0; i < fgPatches.length; i++) {
    const [fx, fz] = fgPatches[i];
    const bed = getSeabedHeight(fx, fz);
    if (bed < -0.35 && bed > -3.2) {
      addRibbonKelpCluster(m, fx, bed, fz, 910 + i * 17);
      addSeagrassTuft(m, fx + 0.55, bed, fz - 0.35, 950 + i * 19);
      if (i % 2 === 0) addGorgonianSeaFan(m, fx - 0.48, bed + 0.02, fz + 0.32, 990 + i * 23, palette[(i * 2) % palette.length]);
    }
  }
}

// =========================================================================
// 雕塑级建筑与植被（圆瓦+木条墙板小屋、拱形羽状棕榈树、切面岩石、光滑小木船）
// =========================================================================
function addDetailedCottage(m, x, z, rotY, roofHex, wallHex = '#dec598', awningHex = '#e06b26') {
  const gy = Math.max(0.75, getSeabedHeight(x, z)) - 0.10;
  const cWall    = hexToRgb(wallHex);
  const cWallAlt = mixRgb(cWall, hexToRgb('#8a6238'), 0.12);
  const cTimber  = hexToRgb('#7d4e2a');
  const cRoofA   = hexToRgb(roofHex);
  const cRoofB   = mixRgb(cRoofA, hexToRgb('#240d0a'), 0.18);
  const cRoofC   = mixRgb(cRoofA, hexToRgb('#e67a3e'), 0.16);
  const cShutter = hexToRgb('#248780');
  const cWhite   = hexToRgb('#eae1ce');
  const cWinGlow = hexToRgb('#ffdf82');
  const cAwning  = hexToRgb(awningHex);
  const cFlower1 = hexToRgb('#f56c96');
  const cFlower2 = hexToRgb('#f5c946');
  const cLeaf    = hexToRgb('#469648');

  const cR = Math.cos(rotY), sR = Math.sin(rotY);
  const tw = (lx, ly, lz) => [x + lx * cR + lz * sR, gy + ly, z - lx * sR + lz * cR];

  const W = 3.15, H = 2.08, D = 2.68;

  // 压实地面接触阴影的石基 + 水平木条拼板墙体（告别平坦纸盒墙！）
  const baseP = tw(0, 0.18, 0);
  m.addBox(baseP[0], baseP[1], baseP[2], W + 0.22, 0.36, D + 0.22, hexToRgb('#5f676d'), 0.88, 0, 0.80, rotY, 0, 0, 0.62);
  const wallP = tw(0, 0.32 + H * 0.5, 0);
  m.addBox(wallP[0], wallP[1], wallP[2], W - 0.04, H, D - 0.04, cWall, 0.80, 0, 0.94, rotY, 0, 0, 0.68);

  // 7 层水平木条外墙板（产生细腻水平木纹受光与立体阴影！）
  for (let b = 0; b < 7; b++) {
    const by = 0.44 + b * (H / 7.2);
    const bp = tw(0, by, 0);
    const bCol = b % 2 === 0 ? cWall : cWallAlt;
    const bAo = 0.72 + (b / 6) * 0.28;
    m.addBox(bp[0], bp[1], bp[2], W + 0.04, 0.22, D + 0.04, bCol, 0.82, 0, bAo, rotY, 0, 0, 0.88);
  }
  for (const cx of [-W * 0.5, W * 0.5]) {
    for (const cz of [-D * 0.5, D * 0.5]) {
      const cp = tw(cx, 0.32 + H * 0.5, cz);
      m.addBox(cp[0], cp[1], cp[2], 0.20, H + 0.06, 0.20, cTimber, 0.82, 0, 0.88, rotY, 0, 0, 0.68);
    }
  }

  // 山墙三角形封堵
  for (let i = 0; i < 5; i++) {
    const gw = W * (1.0 - (i + 0.45) * 0.19);
    const gp = tw(0, 0.32 + H + 0.12 + i * 0.22, 0);
    m.addBox(gp[0], gp[1], gp[2], gw, 0.24, D - 0.04, i % 2 === 0 ? cWall : cWallAlt, 0.80, 0, 0.96, rotY);
  }

  // 雕塑感立体陶土圆瓦屋顶（每片独立半圆拱瓦 + 暖红/赭红错落色差 + 屋檐白木挡风板！）
  const rows = 5, cols = 7, slopeAngle = 0.62;
  for (const side of [-1, 1]) {
    // 屋顶底板防止缝隙透光
    const underP = tw(side * W * 0.28, 0.32 + H + 0.56, 0);
    m.addBox(underP[0], underP[1], underP[2], W * 0.68, 0.10, D + 0.32, cTimber, 0.82, 0, 0.82, rotY, 0, -side * slopeAngle);

    for (let r = 0; r < rows; r++) {
      const frac = (r + 0.5) / rows;
      const lx = side * (0.20 + frac * (W * 0.56));
      const ly = 0.32 + H + 1.24 - frac * 1.18;
      for (let c = 0; c < cols; c++) {
        const lz = -D * 0.56 + ((c + 0.5) / cols) * (D * 1.12);
        const tp = tw(lx, ly, lz);
        const hChoice = hash2D(r * 7 + c, x + z);
        const col = hChoice < 0.35 ? cRoofA : (hChoice < 0.72 ? cRoofB : cRoofC);
        // 立体圆筒瓦片（沿坡面倾斜铺排，饱满雕塑感！）
        m.addCylinder(tp[0], tp[1], tp[2], 0.18, 0.16, 0.44, 7, col, 0.68, 0, 0.92 + (1 - frac) * 0.08, rotY, 0, side * (Math.PI * 0.5 - slopeAngle));
      }
    }
  }
  // 粗圆屋脊瓦 + 石砌小烟囱
  const ridgeP = tw(0, 0.32 + H + 1.30, 0);
  m.addCylinder(ridgeP[0], ridgeP[1], ridgeP[2], 0.17, 0.17, D + 0.44, 10, cRoofB, 0.68, 0, 1.0, rotY, Math.PI * 0.5, 0);
  const chimP = tw(-0.76, 0.32 + H + 1.40, -0.55);
  m.addBox(chimP[0], chimP[1], chimP[2], 0.44, 0.96, 0.44, hexToRgb('#785038'), 0.84, 0, 0.92, rotY);
  const chimCap = tw(-0.76, 0.32 + H + 1.88, -0.55);
  m.addBox(chimCap[0], chimCap[1], chimCap[2], 0.56, 0.14, 0.56, cWhite, 0.76, 0, 0.98, rotY);

  // 正面：内凹深木门框 + 白色圆舷窗拱门 + 阶梯木廊 + 条纹雨棚
  const doorFrame = tw(-0.62, 0.32 + 0.68, D * 0.5 + 0.03);
  m.addBox(doorFrame[0], doorFrame[1], doorFrame[2], 0.94, 1.36, 0.10, cTimber, 0.80, 0, 0.86, rotY);
  const doorP = tw(-0.62, 0.32 + 0.66, D * 0.5 + 0.06);
  m.addBox(doorP[0], doorP[1], doorP[2], 0.76, 1.24, 0.07, cWhite, 0.70, 0, 0.96, rotY);
  const portP = tw(-0.62, 0.32 + 0.88, D * 0.5 + 0.10);
  m.addTorus(portP[0], portP[1], portP[2], 0.13, 0.036, 12, 6, cTimber, 0.62, 0, 1.0, rotY, Math.PI * 0.5, 0);
  const step1 = tw(-0.62, 0.14, D * 0.5 + 0.36);
  m.addBox(step1[0], step1[1], step1[2], 1.18, 0.24, 0.58, cTimber, 0.82, 0, 0.82, rotY, 0, 0, 0.65);

  for (let s = 0; s < 5; s++) {
    const ap = tw(-1.06 + (s + 0.5) * 0.22, 0.32 + 1.48, D * 0.5 + 0.36);
    m.addBox(ap[0], ap[1], ap[2], 0.22, 0.06, 0.76, s % 2 === 0 ? cAwning : cWhite, 0.70, 0, 0.98, rotY, 0.38, 0);
  }

  // 正面右侧温暖发光四格窗 + 立体百叶窗 + 盛开花箱
  const winX = 0.62, winY = 0.32 + 0.88, winZ = D * 0.5 + 0.05;
  const wFrame = tw(winX, winY, winZ - 0.01);
  m.addBox(wFrame[0], wFrame[1], wFrame[2], 1.00, 0.94, 0.09, cTimber, 0.80, 0, 0.90, rotY);
  const wp = tw(winX, winY, winZ + 0.02);
  m.addBox(wp[0], wp[1], wp[2], 0.84, 0.78, 0.05, cWinGlow, 0.16, 3.8, 1.0, rotY);
  const m1 = tw(winX, winY, winZ + 0.055);
  m.addBox(m1[0], m1[1], m1[2], 0.06, 0.80, 0.04, cWhite, 0.65, 0, 1.0, rotY);
  m.addBox(m1[0], m1[1], m1[2], 0.86, 0.06, 0.04, cWhite, 0.65, 0, 1.0, rotY);
  for (const side of [-1, 1]) {
    const sp = tw(winX + side * 0.64, winY, winZ + 0.03);
    m.addBox(sp[0], sp[1], sp[2], 0.34, 0.84, 0.07, cShutter, 0.68, 0, 0.94, rotY);
  }
  const fb = tw(winX, winY - 0.52, winZ + 0.16);
  m.addBox(fb[0], fb[1], fb[2], 0.98, 0.22, 0.28, cTimber, 0.80, 0, 0.88, rotY);
  for (let f = -2; f <= 2; f++) {
    const fp = tw(winX + f * 0.18, winY - 0.36, winZ + 0.16);
    m.addSphere(fp[0], fp[1], fp[2], 0.09, 0.09, 0.09, 7, 5, f % 2 === 0 ? cLeaf : (f > 0 ? cFlower1 : cFlower2), 0.72, 0.04, 1.0);
  }
  const swp = tw(W * 0.5 + 0.04, winY, 0);
  m.addBox(swp[0], swp[1], swp[2], 0.06, 0.72, 0.74, cWinGlow, 0.16, 3.4, 1.0, rotY);
  for (const sz of [-0.52, 0.52]) {
    const ssp = tw(W * 0.5 + 0.05, winY, sz);
    m.addBox(ssp[0], ssp[1], ssp[2], 0.07, 0.74, 0.28, cShutter, 0.68, 0, 0.94, rotY);
  }
}

function addMarketStall(m, x, z, rotY, stripeHex) {
  const gy = Math.max(0.7, getSeabedHeight(x, z)) - 0.05;
  const cWood = hexToRgb('#946236'), cCol = hexToRgb(stripeHex), cWhite = hexToRgb('#ebe4d4'), cLamp = hexToRgb('#ffda7a');
  const cItems = [hexToRgb('#f07e42'), hexToRgb('#4fbf7c'), hexToRgb('#f05e86'), hexToRgb('#f0c848')];
  const cR = Math.cos(rotY), sR = Math.sin(rotY);
  const tw = (lx, ly, lz) => [x + lx * cR + lz * sR, gy + ly, z - lx * sR + lz * cR];

  for (const px of [-1.05, 1.05]) {
    for (const pz of [-0.62, 0.62]) {
      const h = pz > 0 ? 1.85 : 2.18;
      const p = tw(px, h * 0.5, pz);
      m.addCylinder(p[0], p[1], p[2], 0.065, 0.058, h, 8, cWood, 0.82, 0, 0.90, 0, 0, 0, true, true, 0.65);
    }
  }
  const desk = tw(0, 0.86, 0.08);
  m.addBox(desk[0], desk[1], desk[2], 2.28, 0.12, 1.24, cWood, 0.80, 0, 0.94, rotY);
  for (let i = 0; i < 6; i++) {
    const ap = tw(-1.05 + (i + 0.5) * 0.42, 2.08, 0.04);
    m.addBox(ap[0], ap[1], ap[2], 0.42, 0.07, 1.78, i % 2 === 0 ? cCol : cWhite, 0.72, 0, 0.98, rotY, 0.24, 0);
  }
  for (let i = 0; i < 4; i++) {
    const bx = -0.78 + i * 0.52;
    const tray = tw(bx, 0.98, 0.12);
    m.addBox(tray[0], tray[1], tray[2], 0.44, 0.12, 0.54, hexToRgb('#ad7842'), 0.82, 0, 0.94, rotY);
    for (let k = 0; k < 3; k++) {
      const ip = tw(bx + (k - 1) * 0.11, 1.10, 0.12 + (k % 2) * 0.09);
      m.addSphere(ip[0], ip[1], ip[2], 0.095, 0.085, 0.095, 7, 5, cItems[(i + k) % cItems.length], 0.68, 0.03, 1.0);
    }
  }
  const lp = tw(1.22, 1.92, 0.72);
  m.addSphere(lp[0], lp[1], lp[2], 0.14, 0.16, 0.14, 9, 7, cLamp, 0.15, 4.6, 1.0);
}

// =========================================================================
// 雕塑级有机棕榈树（平滑弧形环纹树干 + 10 片真正弧形渐尖羽状棕榈大叶，彻底告别直板矩形！）
// =========================================================================
function addLushPalmTree(m, x, z, leanAngle, height = 4.6, scale = 1.0) {
  const gy = Math.max(0.55, getSeabedHeight(x, z)) - 0.18;
  const cTrunkA = hexToRgb('#9c693c');
  const cTrunkB = hexToRgb('#7f512c');
  const cLeafDark = hexToRgb('#3e7523');
  const cLeafMid  = hexToRgb('#5a942b');
  const cLeafTip  = hexToRgb('#6ea634');
  const cCoco     = hexToRgb('#613c1f');

  // 1. 弯曲分段、底部扩根的环纹棕榈干
  const segs = 10;
  let cx = x, cy = gy, cz = z;
  for (let s = 0; s < segs; s++) {
    const sh = (height / segs) * scale;
    const t = s / segs;
    const lean = (0.12 + t * 0.40) * scale;
    const dx = Math.sin(leanAngle) * lean * sh;
    const dz = Math.cos(leanAngle) * lean * sh;
    const rBot = (0.34 - t * 0.14 + (s === 0 ? 0.08 : 0)) * scale;
    const rTop = (0.28 - t * 0.11) * scale;
    const ao = 0.68 + t * 0.30;
    m.addCylinder(
      cx + dx * 0.5, cy + sh * 0.5, cz + dz * 0.5,
      rBot, rTop, sh * 1.15, 10,
      s % 2 === 0 ? cTrunkA : cTrunkB, 0.84, 0, ao,
      0, Math.cos(leanAngle) * lean * 0.55, -Math.sin(leanAngle) * lean * 0.55
    );
    cx += dx; cy += sh; cz += dz;
  }

  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2;
    m.addSphere(cx + Math.cos(ca) * 0.22 * scale, cy - 0.14 * scale, cz + Math.sin(ca) * 0.22 * scale, 0.13 * scale, 0.15 * scale, 0.13 * scale, 8, 6, cCoco, 0.80, 0, 0.84);
  }

  // 2. 14 片三层饱满错落的有机弧垂羽状棕榈叶（饱满垂坠树冠 + 清晰叶缘切口！）
  const layers = [
    { count: 6, yOff: -0.06, lenScale: 1.16, archLift: 0.46, droop: 1.62, phase: 0.0 },
    { count: 5, yOff:  0.10, lenScale: 0.96, archLift: 0.70, droop: 1.12, phase: 0.38 },
    { count: 3, yOff:  0.24, lenScale: 0.72, archLift: 0.84, droop: 0.62, phase: 0.85 },
  ];

  for (const layer of layers) {
    for (let f = 0; f < layer.count; f++) {
      const fa = (f / layer.count) * Math.PI * 2 + leanAngle * 0.5 + layer.phase + (hash2D(f, x) - 0.5) * 0.16;
      const dirX = Math.cos(fa), dirZ = Math.sin(fa);
      const sideX = -dirZ, sideZ = dirX;
      const fLen = 2.85 * scale * layer.lenScale;

      // 沿弧线生成 8 个曲面脊骨站位，左右张开 V 型下垂叶翼并自然收束为尖叶！
      const stations = 8;
      const baseIdx = m.verts.length / 12;
      for (let st = 0; st <= stations; st++) {
        const u = st / stations; // 0=叶柄根部, 1=叶尖
        const dist = u * fLen;
        // 优美抛物弧线：先微微上扬，再自然舒展下垂
        const yArc = (Math.sin(u * Math.PI * 0.76) * layer.archLift - u * u * layer.droop) * scale;
        // 羽状宽度包络：近根窄 -> 中段丰满 -> 叶尖锐利收束 + 轻微波浪切口质感
        const notch = 1.0 - (st % 2 === 1 && st > 1 && st < stations ? 0.22 : 0.0);
        const halfW = Math.sin(Math.pow(u, 0.72) * Math.PI) * 0.58 * scale * notch;
        const wingDrop = halfW * 0.38; // 叶片两侧微微向下反卷，产生真实立体受光！

        const colSpine = mixRgb(cLeafDark, cLeafMid, smoothstep(0.0, 0.55, u));
        const colEdge  = mixRgb(cLeafMid, cLeafTip, smoothstep(0.25, 0.95, u));
        const ao = 0.74 + 0.26 * smoothstep(0.0, 0.45, u);

        const sx = cx + dirX * dist;
        const sy = cy + layer.yOff * scale + yArc;
        const sz = cz + dirZ * dist;

        // 切线近似用于法线
        const du = 0.08;
        const dyDu = (Math.cos(u * Math.PI * 0.76) * Math.PI * 0.76 * layer.archLift - 2 * u * layer.droop) * scale / Math.max(fLen, 0.1);
        const nLen = Math.hypot(dirX * (-dyDu), 1.0, dirZ * (-dyDu)) || 1;
        const nxC = (-dirX * dyDu) / nLen, nyC = 1.0 / nLen, nzC = (-dirZ * dyDu) / nLen;

        // 左翼缘、中央叶脉、右翼缘（三点横截面形成有折角的立体叶面！）
        const nL = [nxC - sideX * 0.35, nyC, nzC - sideZ * 0.35];
        const nlL = Math.hypot(nL[0], nL[1], nL[2]) || 1;
        const nR = [nxC + sideX * 0.35, nyC, nzC + sideZ * 0.35];
        const nlR = Math.hypot(nR[0], nR[1], nR[2]) || 1;

        m.addVertex(sx - sideX * halfW, sy - wingDrop, sz - sideZ * halfW, nL[0]/nlL, nL[1]/nlL, nL[2]/nlL, colEdge, 0.70, 0, ao);
        m.addVertex(sx, sy + 0.03 * scale, sz, nxC, nyC, nzC, colSpine, 0.68, 0, ao);
        m.addVertex(sx + sideX * halfW, sy - wingDrop, sz + sideZ * halfW, nR[0]/nlR, nR[1]/nlR, nR[2]/nlR, colEdge, 0.70, 0, ao);
      }

      // 双面连结，仰视/俯视均呈现立体阴影面
      for (let st = 0; st < stations; st++) {
        const i0 = baseIdx + st * 3;
        const i1 = i0 + 3;
        // 左叶面（顶面 + 底面）
        m.addQuad(i0, i0 + 1, i1 + 1, i1);
        m.addQuad(i0, i1, i1 + 1, i0 + 1);
        // 右叶面（顶面 + 底面）
        m.addQuad(i0 + 1, i0 + 2, i1 + 2, i1 + 1);
        m.addQuad(i0 + 1, i1 + 1, i1 + 2, i0 + 2);
      }
    }
  }
}

function addBeachedRowboat(m, x, z, rotY, stripeHex = '#2a9592') {
  const gy = Math.max(0.42, getSeabedHeight(x, z)) + 0.08;
  const cHull = hexToRgb('#dfd5c0'), cStripe = hexToRgb(stripeHex), cWood = hexToRgb('#946238');
  const cR = Math.cos(rotY), sR = Math.sin(rotY);
  const tw = (lx, ly, lz) => [x + lx * cR + lz * sR, gy + ly, z - lx * sR + lz * cR];
  const tn = (nx, ny, nz) => [nx * cR + nz * sR, ny, -nx * sR + nz * cR];

  const segs = 24;
  const rings = [
    { y: 0.02, s: 0.52, col: cStripe }, { y: 0.16, s: 0.86, col: cStripe },
    { y: 0.34, s: 1.00, col: cHull },   { y: 0.36, s: 0.88, col: cWood }, { y: 0.10, s: 0.72, col: cWood },
  ];
  const starts = [];
  for (let ir = 0; ir < rings.length; ir++) {
    starts.push(m.verts.length / 12);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      const pinch = Math.pow(Math.max(0.02, 1.0 - Math.pow(Math.abs(ca), 2.6)), 0.55);
      const lx = Math.sign(sa) * Math.pow(Math.abs(sa), 0.9) * 0.68 * (0.18 + 0.82 * pinch) * rings[ir].s;
      const lz = ca * 1.32 * rings[ir].s;
      const p = tw(lx, rings[ir].y + Math.abs(ca) * 0.08, lz);
      const inward = ir >= 3 ? -1 : 1;
      const nl = Math.hypot(sa, 0.25, ca) || 1;
      const n = tn((sa / nl) * inward, 0.25 / nl, (ca / nl) * inward);
      m.addVertex(p[0], p[1], p[2], n[0], n[1], n[2], rings[ir].col, 0.70, 0, ir === 4 ? 0.78 : 0.94);
    }
  }
  for (let ir = 0; ir < rings.length - 1; ir++) {
    const r0 = starts[ir], r1 = starts[ir + 1];
    for (let i = 0; i < segs; i++) m.addQuad(r0 + i, r0 + i + 1, r1 + i + 1, r1 + i);
  }
  const floorP = tw(0, 0.10, 0);
  m.addBox(floorP[0], floorP[1], floorP[2], 0.86, 0.06, 1.65, cWood, 0.84, 0, 0.82, rotY);
  const seatP = tw(0, 0.28, 0.04);
  m.addBox(seatP[0], seatP[1], seatP[2], 1.12, 0.06, 0.26, cWood, 0.78, 0, 0.96, rotY);
  for (const ox of [-0.24, 0.24]) m.addSegment(tw(ox, 0.24, -0.78), tw(ox * 1.12, 0.30, 0.84), 0.032, cWood);
}

function addBeachCrab(m, x, z, rotY) {
  const gy = Math.max(0.18, getSeabedHeight(x, z)) + 0.07;
  const cCrab = hexToRgb('#d43428');
  m.addSphere(x, gy + 0.08, z, 0.20, 0.11, 0.16, 10, 7, cCrab, 0.56, 0, 0.94);
  const cR = Math.cos(rotY), sR = Math.sin(rotY);
  for (const side of [-1, 1]) {
    const px = x + (side * 0.22) * cR + 0.18 * sR, pz = z - (side * 0.22) * sR + 0.18 * cR;
    m.addSphere(px, gy + 0.13, pz, 0.09, 0.075, 0.11, 7, 5, cCrab, 0.54, 0, 0.98);
    for (let l = 0; l < 3; l++) {
      const lp = [x + (side * 0.28) * cR + (-0.09 + l * 0.09) * sR, gy + 0.04, z - (side * 0.28) * sR + (-0.09 + l * 0.09) * cR];
      m.addBox(lp[0], lp[1], lp[2], 0.18, 0.028, 0.028, cCrab, 0.62, 0, 0.88, rotY, 0, -side * 0.35);
    }
  }
}

// 精致木质栈桥码头（错落做旧橡木板 + 清晰鱼蟹木箱 + 绳环桩 + 铁水梯 + 吊灯）
function addDetailedWoodenPier(m, cx, cz, ang, len, wid, flagHex, withNoticeboard = false) {
  const cosA = Math.cos(ang), sinA = Math.sin(ang);
  const tw = (lx, ly, lz) => [cx + lx * cosA + lz * sinA, ly, cz - lx * sinA + lz * cosA];

  const cWoodA   = hexToRgb('#c68c52');
  const cWoodB   = hexToRgb('#a8703b');
  const cWoodC   = hexToRgb('#b87f47');
  const cPiling  = hexToRgb('#664428');
  const cRope    = hexToRgb('#cca970');
  const cTire    = hexToRgb('#1b1f25');
  const cIron    = hexToRgb('#2d333a');
  const cWhite   = hexToRgb('#e8e0ce');
  const cRed     = hexToRgb('#c93d2e');
  const cLamp    = hexToRgb('#ffda7a');
  const cFish    = hexToRgb('#f08232');
  const cFlag    = hexToRgb(flagHex);

  const deckY = 0.88;
  const planks = Math.round(len * 2.15);
  const pStep = len / planks;
  for (let i = 0; i < planks; i++) {
    const lx = -len * 0.5 + (i + 0.5) * pStep;
    const hVar = (hash2D(i, cx * 3.1) - 0.5) * 0.032;
    const lenVar = (hash2D(i, cz * 5.7) - 0.5) * 0.18;
    const p = tw(lx, deckY + hVar, lenVar * 0.25);
    const rv = hash2D(i, cx + cz);
    const col = rv < 0.35 ? cWoodA : (rv < 0.70 ? cWoodB : cWoodC);
    m.addBox(p[0], p[1], p[2], pStep * 0.84, 0.14, wid + lenVar, col, 0.82, 0, 0.94, ang, 0, 0, 0.72);
  }
  for (const sz of [-wid * 0.42, wid * 0.42]) {
    const p = tw(0, deckY - 0.13, sz);
    m.addBox(p[0], p[1], p[2], len * 0.98, 0.20, 0.22, cPiling, 0.86, 0, 0.78, ang);
  }

  const pileCount = Math.max(3, Math.round(len / 2.6) + 1);
  for (let i = 0; i < pileCount; i++) {
    const lx = -len * 0.46 + (i / (pileCount - 1)) * (len * 0.92);
    for (const sz of [-wid * 0.46, wid * 0.46]) {
      const p = tw(lx, -0.75, sz);
      m.addCylinder(p[0], p[1], p[2], 0.20, 0.18, 4.1, 10, cPiling, 0.86, 0, 0.84);
      const rp = tw(lx, deckY + 0.26, sz);
      m.addTorus(rp[0], rp[1], rp[2], 0.19, 0.036, 12, 6, cRope, 0.84, 0, 0.94);
    }
    if (i > 0 && i < pileCount - 1) {
      const tp = tw(lx + 0.65, deckY - 0.34, wid * 0.52);
      m.addTorus(tp[0], tp[1], tp[2], 0.23, 0.095, 14, 8, cTire, 0.78, 0, 0.84, ang, Math.PI * 0.5, 0);
    }
  }

  for (const railOff of [-0.26, 0.26]) {
    const p = tw(len * 0.26 + railOff, deckY - 0.35, -wid * 0.53);
    m.addCylinder(p[0], p[1], p[2], 0.028, 0.028, 1.75, 6, cIron, 0.55, 0, 0.94);
  }
  for (let step = 0; step < 4; step++) {
    const p = tw(len * 0.26, deckY - 0.12 - step * 0.34, -wid * 0.53);
    m.addBox(p[0], p[1], p[2], 0.54, 0.045, 0.045, cIron, 0.55, 0, 0.96, ang);
  }

  const bolP = tw(len * 0.38, deckY + 0.26, 0.0);
  m.addCylinder(bolP[0], bolP[1], bolP[2], 0.24, 0.22, 0.42, 12, cTire, 0.72, 0, 0.88);
  const bolTop = tw(len * 0.38, deckY + 0.48, 0.0);
  m.addCylinder(bolTop[0], bolTop[1], bolTop[2], 0.25, 0.25, 0.10, 12, cWhite, 0.64, 0, 0.98);
  const coilP = tw(len * 0.38, deckY + 0.14, -0.35);
  m.addTorus(coilP[0], coilP[1], coilP[2], 0.20, 0.055, 12, 6, cTire, 0.84, 0, 0.86);

  const fp = tw(len * 0.46, deckY + 1.48, -wid * 0.42);
  m.addCylinder(fp[0], fp[1], fp[2], 0.04, 0.032, 2.85, 8, cWhite, 0.60, 0, 0.98);
  const fTipBase = tw(len * 0.46, deckY + 2.55, -wid * 0.42);
  m.addFlag(fTipBase[0], fTipBase[1], fTipBase[2], cosA, -sinA, 1.35, 0.66, cFlag);

  for (const lx of [len * 0.30, -len * 0.08]) {
    const lz = lx > 0 ? -wid * 0.36 : wid * 0.36;
    const post = tw(lx, deckY + 1.05, lz);
    m.addCylinder(post[0], post[1], post[2], 0.042, 0.036, 2.05, 8, cIron, 0.52, 0, 0.96);
    const arm = tw(lx, deckY + 2.04, lz * 0.65);
    m.addBox(arm[0], arm[1], arm[2], 0.06, 0.06, 0.46, cIron, 0.52, 0, 0.98, ang);
    const shade = tw(lx, deckY + 1.92, lz * 0.48);
    m.addCylinder(shade[0], shade[1], shade[2], 0.18, 0.06, 0.12, 10, cIron, 0.5, 0, 0.98);
    const bulb = tw(lx, deckY + 1.78, lz * 0.48);
    m.addSphere(bulb[0], bulb[1], bulb[2], 0.13, 0.15, 0.13, 10, 8, cLamp, 0.14, 4.6, 1.0);
  }

  // 清晰可读的敞口条板鱼箱（内盛胖嘟嘟橘色海鱼与深色箱腔，不再糊成一团红白色块！）
  const crates = [
    { lx: -len * 0.22, lz: -0.45, y: 0.0, s: 0.78, yaw: 0.12 },
    { lx: -len * 0.22, lz:  0.42, y: 0.0, s: 0.72, yaw: -0.14 },
    { lx: -len * 0.22, lz:  0.42, y: 0.50, s: 0.64, yaw: 0.22 },
  ];
  for (const cr of crates) {
    const p = tw(cr.lx, deckY + cr.y + 0.24, cr.lz);
    // 深色内膛 + 上下红条板 + 中间奶油木板 + 露出的橙色鲜鱼
    m.addBox(p[0], p[1], p[2], cr.s * 0.88, 0.40, cr.s * 0.70, cPiling, 0.86, 0, 0.72, ang + cr.yaw);
    m.addBox(p[0], p[1] - 0.14, p[2], cr.s, 0.13, cr.s * 0.82, cRed, 0.74, 0, 0.88, ang + cr.yaw);
    m.addBox(p[0], p[1],        p[2], cr.s + 0.02, 0.12, cr.s * 0.84, cWhite, 0.74, 0, 0.94, ang + cr.yaw);
    m.addBox(p[0], p[1] + 0.14, p[2], cr.s, 0.13, cr.s * 0.82, cRed, 0.74, 0, 0.98, ang + cr.yaw);
    if (cr.y > 0.1 || cr.lz < 0) {
      const fp1 = tw(cr.lx + 0.06, deckY + cr.y + 0.46, cr.lz);
      m.addSphere(fp1[0], fp1[1], fp1[2], 0.24, 0.11, 0.12, 8, 6, cFish, 0.55, 0, 1.0);
    }
  }

  if (withNoticeboard) {
    const nb = tw(len * 0.16, deckY + 0.80, -wid * 0.34);
    m.addBox(nb[0], nb[1], nb[2], 0.96, 0.76, 0.12, cPiling, 0.82, 0, 0.92, ang);
    const note = tw(len * 0.16 - 0.14, deckY + 0.82, -wid * 0.34 + 0.07);
    m.addBox(note[0], note[1], note[2], 0.34, 0.42, 0.02, cWhite, 0.76, 0, 1.0, ang);
    const nRoof = tw(len * 0.16, deckY + 1.24, -wid * 0.34);
    m.addBox(nRoof[0], nRoof[1], nRoof[2], 1.18, 0.16, 0.58, cIron, 0.68, 0, 0.94, ang, 0.22);
    for (const px of [-0.36, 0.36]) {
      const pp = tw(len * 0.16 + px, deckY + 0.45, -wid * 0.34);
      m.addBox(pp[0], pp[1], pp[2], 0.08, 0.92, 0.08, cPiling, 0.82, 0, 0.88, ang);
    }
  } else {
    const sp = tw(-len * 0.12, deckY + 0.86, 0.62);
    m.addCylinder(sp[0], sp[1], sp[2], 0.04, 0.04, 1.65, 6, cPiling, 0.82, 0, 0.92);
    const signP = tw(-len * 0.12, deckY + 1.38, 0.82);
    m.addBox(signP[0], signP[1], signP[2], 0.10, 0.28, 0.62, hexToRgb('#35a39a'), 0.68, 0, 0.98, ang);
    const gullP = tw(len * 0.04, deckY + 0.32, wid * 0.45);
    addPerchedSeagull(m, gullP[0], gullP[1], gullP[2], ang + 1.8);
  }
}

// =========================================================================
// 岛屿 1：中央灯塔家园岛（蓝本图 2）
// =========================================================================
function buildHomeLighthouseIsland(m) {
  const hi = WORLD_LANDMARKS.homeIsland;
  const cx = hi.x, cz = hi.z;

  addDetailedCottage(m, cx - 1.5, cz - 0.9, 0.36, '#cc3322', '#dfc496', '#e66e26');
  addLushPalmTree(m, cx - 5.2, cz - 0.6, -1.8, 4.5, 1.04);
  addLushPalmTree(m, cx + 1.4, cz - 3.6,  0.4, 4.7, 1.06);

  const ux = cx - 3.9, uz = cz + 1.4;
  const ugy = Math.max(0.65, getSeabedHeight(ux, uz));
  const cRed = hexToRgb('#d43828'), cWhite = hexToRgb('#ebe3d2'), cTeal = hexToRgb('#2a9991');
  const cOrange = hexToRgb('#e86f24'), cWood = hexToRgb('#996436'), cBush = hexToRgb('#478c3d');

  // 遮阳伞
  m.addCylinder(ux, ugy + 0.98, uz, 0.045, 0.045, 1.95, 8, cWhite, 0.64, 0, 0.94, 0, 0.08, -0.10);
  const segs = 12, topP = [ux - 0.14, ugy + 1.94, uz + 0.10];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const col = i % 2 === 0 ? cRed : cWhite;
    const r = 1.40;
    const p0 = [topP[0] + Math.cos(a0) * r, topP[1] - 0.42, topP[2] + Math.sin(a0) * r];
    const p1 = [topP[0] + Math.cos(a1) * r, topP[1] - 0.42, topP[2] + Math.sin(a1) * r];
    const n = [Math.cos((a0 + a1) * 0.5) * 0.45, 0.89, Math.sin((a0 + a1) * 0.5) * 0.45];
    const i0 = m.addVertex(topP[0], topP[1], topP[2], 0, 1, 0, col, 0.70, 0, 1.0);
    const i1 = m.addVertex(p0[0], p0[1], p0[2], n[0], n[1], n[2], col, 0.70, 0, 0.92);
    const i2 = m.addVertex(p1[0], p1[1], p1[2], n[0], n[1], n[2], col, 0.70, 0, 0.92);
    m.addTri(i0, i2, i1); m.addTri(i0, i1, i2);
  }
  for (let s = 0; s < 5; s++) {
    m.addBox(ux + 1.15 + s * 0.24, ugy + 0.04, uz + 0.72 + s * 0.16, 0.26, 0.04, 0.92, s % 2 === 0 ? cTeal : cWhite, 0.84, 0, 0.94, -0.58);
  }
  // 沙滩折叠木椅 + 小沙堡 + 2 只橘红五角海星 + 螃蟹笼（蓝本图 2 生活叙事细节！）
  m.addBox(ux - 0.65, ugy + 0.26, uz + 0.65, 0.62, 0.06, 0.58, cWood, 0.82, 0, 0.92, 0.45);
  m.addBox(ux - 0.82, ugy + 0.54, uz + 0.48, 0.62, 0.56, 0.06, cWood, 0.82, 0, 0.94, 0.45, -0.25);
  // 迷你沙堡
  const scX = cx - 4.9, scZ = cz + 0.55, scY = Math.max(0.65, getSeabedHeight(scX, scZ));
  m.addCylinder(scX, scY + 0.18, scZ, 0.24, 0.20, 0.36, 8, hexToRgb('#d8ae72'), 0.92, 0, 0.92);
  m.addCylinder(scX + 0.22, scY + 0.14, scZ + 0.10, 0.14, 0.12, 0.28, 8, hexToRgb('#d8ae72'), 0.92, 0, 0.94);
  // 两只橘色沙滩海星
  for (const [stX, stZ] of [[cx - 2.3, cz + 2.5], [cx + 2.3, cz - 1.5]]) {
    const stY = Math.max(0.45, getSeabedHeight(stX, stZ)) + 0.04;
    for (let arm = 0; arm < 5; arm++) {
      const aa = (arm / 5) * Math.PI * 2 + stX;
      m.addBox(stX + Math.cos(aa) * 0.12, stY, stZ + Math.sin(aa) * 0.12, 0.24, 0.045, 0.075, cOrange, 0.72, 0, 0.98, -aa);
    }
  }
  const sbY = Math.max(0.6, getSeabedHeight(cx - 5.7, cz + 0.8));
  m.addSphere(cx - 5.95, sbY + 0.95, cz + 0.85, 0.10, 1.18, 0.34, 12, 8, cOrange, 0.48, 0, 0.96);
  m.addSphere(cx - 5.52, sbY + 1.05, cz + 0.72, 0.10, 1.28, 0.34, 12, 8, cTeal, 0.48, 0, 0.96);
  // 橡木桶（带铁箍）+ 灌木 + 螃蟹
  const bY = Math.max(0.8, getSeabedHeight(cx + 0.45, cz - 2.3));
  m.addCylinder(cx + 0.45, bY + 0.36, cz - 2.3, 0.32, 0.34, 0.72, 12, cWood, 0.80, 0, 0.90, 0, 0, 0, true, true, 0.68);
  m.addTorus(cx + 0.45, bY + 0.20, cz - 2.3, 0.34, 0.024, 12, 6, hexToRgb('#2d3338'), 0.48, 0, 0.92);
  m.addTorus(cx + 0.45, bY + 0.54, cz - 2.3, 0.35, 0.024, 12, 6, hexToRgb('#2d3338'), 0.48, 0, 0.92);
  // 多簇哑光海岸灌木丛（彻底替换塑料绿球！）+ 螃蟹
  const shX = cx + 1.85, shZ = cz - 2.7, shY = Math.max(0.8, getSeabedHeight(shX, shZ));
  const cBushA = hexToRgb('#4f7c38'), cBushB = hexToRgb('#658f42'), cBushC = hexToRgb('#3d632c');
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const rad = i < 7 ? 0.36 : 0.18;
    const by = i < 7 ? 0.22 : 0.44;
    const col = i % 3 === 0 ? cBushA : (i % 3 === 1 ? cBushB : cBushC);
    m.addSphere(shX + Math.cos(a) * rad, shY + by, shZ + Math.sin(a) * rad, 0.26, 0.22, 0.26, 8, 6, col, 0.92, 0, 0.84 + (i >= 7 ? 0.14 : 0), 0.25, i * 11);
  }
  addBeachCrab(m, cx - 6.4, cz + 1.8, 0.6);

  const p = hi.pier;
  addDetailedWoodenPier(m, p.x, p.z, p.angle, p.length, p.width, '#eb5424', true);

  // 明亮雕塑切面灰岩（暖浅灰顶 + 深灰湿基，告别黑球肉丸！）+ 优雅修长红白橘栏灯塔！
  const lh = hi.lighthouse;
  const cRockDry = hexToRgb('#8e918e'), cRockWet = hexToRgb('#4a5156'), cMoss = hexToRgb('#678055');
  const cLantern = hexToRgb('#ffd87a');
  const rocks = [
    [-1.6, 0.62,  1.5, 1.32, 1.02, 1.24],
    [-2.3, 0.42,  0.1, 1.15, 0.88, 1.08],
    [ 1.6, 0.52,  1.4, 1.28, 0.96, 1.18],
    [ 1.8, 0.56, -1.1, 1.38, 1.04, 1.26],
    [-0.9, 0.66, -1.7, 1.34, 1.00, 1.22],
    [ 0.3, 0.40,  1.9, 1.10, 0.76, 1.02],
  ];
  rocks.forEach((r, idx) => m.addSculptedRock(lh.x + r[0], r[1], lh.z + r[2], r[3], r[4], r[5], idx * 31 + 17, cRockDry, cRockWet, cMoss));
  addPerchedSeagull(m, lh.x + 1.25, 1.72, lh.z + 1.05, -0.8);

  // 修长优雅的灯塔比例（蓝本图 2 黄金比例，告别发胖油漆桶！）
  const baseY = 1.48;
  m.addCylinder(lh.x, baseY + 0.34, lh.z, 1.68, 1.48, 0.72, 22, hexToRgb('#dbd3c0'), 0.82, 0, 0.92, 0, 0, 0, true, true, 0.72);
  const bands = [
    { r0: 1.24, r1: 1.14, col: cWhite },
    { r0: 1.14, r1: 1.04, col: cRed },
    { r0: 1.04, r1: 0.95, col: cWhite },
    { r0: 0.95, r1: 0.87, col: cRed },
  ];
  let yc = baseY + 0.68;
  for (const b of bands) {
    m.addCylinder(lh.x, yc + 0.58, lh.z, b.r0, b.r1, 1.18, 22, b.col, 0.66, 0, 0.96);
    yc += 1.16;
  }
  // 立体圆拱木门框与内凹木门 + 侧面小窗
  m.addBox(lh.x, baseY + 1.14, lh.z + 1.14, 0.62, 0.92, 0.14, cOrange, 0.64, 0, 0.95);
  m.addBox(lh.x, baseY + 1.12, lh.z + 1.19, 0.46, 0.80, 0.08, hexToRgb('#6c3e20'), 0.78, 0, 0.88);
  m.addTorus(lh.x, baseY + 1.54, lh.z + 1.16, 0.27, 0.065, 12, 6, cOrange, 0.62, 0, 0.98, 0, Math.PI * 0.5, 0, Math.PI);
  m.addBox(lh.x + 1.00, baseY + 3.40, lh.z + 0.35, 0.12, 0.46, 0.32, cTeal, 0.24, 12.0, 1.0, 0.35);

  // 精致明橘观景阳台 + 暖琥珀通透灯室（不死白过曝！）
  m.addCylinder(lh.x, yc + 0.15, lh.z, 1.18, 1.32, 0.30, 22, cOrange, 0.56, 0, 0.96);
  m.addTorus(lh.x, yc + 0.62, lh.z, 1.24, 0.055, 22, 8, cOrange, 0.56, 0, 1.0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    m.addCylinder(lh.x + Math.cos(a) * 1.24, yc + 0.40, lh.z + Math.sin(a) * 1.24, 0.035, 0.035, 0.46, 6, cOrange, 0.58, 0, 0.98);
  }
  const lanternY = yc + 0.82;
  m.addCylinder(lh.x, lanternY, lh.z, 0.74, 0.74, 0.96, 18, cLantern, 0.14, 2.2, 1.0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    m.addCylinder(lh.x + Math.cos(a) * 0.76, lanternY, lh.z + Math.sin(a) * 0.76, 0.03, 0.03, 0.98, 6, cOrange, 0.54, 0, 1.0);
  }
  m.addCylinder(lh.x, lanternY + 0.82, lh.z, 0.96, 0.12, 0.74, 22, cOrange, 0.54, 0, 0.98);
  m.addSphere(lh.x, lanternY + 1.24, lh.z, 0.14, 0.14, 0.14, 10, 8, cRed, 0.48, 0, 1.0);
}

// =========================================================================
// 岛屿 2：东北 · 海滨渔村集市岛（蓝本图 1）
// =========================================================================
function buildHarborVillageIsland(m) {
  const vi = WORLD_LANDMARKS.villageIsland;
  const cx = vi.x, cz = vi.z;

  addDetailedCottage(m, cx - 5.2, cz - 1.2,  0.22, '#b32d25', '#dec8a2', '#df6c26');
  addDetailedCottage(m, cx + 0.6, cz - 3.6, -0.18, '#bf3428', '#e2cca6', '#e37b34');
  addDetailedCottage(m, cx + 6.4, cz - 0.8, -0.52, '#2a727a', '#dfd0ac', '#2b948c');

  addMarketStall(m, cx - 2.4, cz + 1.2, 0.16, '#b33028');
  addMarketStall(m, cx + 5.6, cz + 1.8, -0.55, '#28807c');

  const wx = cx + 1.4, wz = cz + 0.5;
  const wgy = Math.max(0.85, getSeabedHeight(wx, wz));
  const cStone = hexToRgb('#cfc8b8'), cWellDark = hexToRgb('#24333a'), cRoofRed = hexToRgb('#c03328'), cOak = hexToRgb('#a6703d'), cIron = hexToRgb('#2c3238');
  m.addCylinder(wx, wgy + 0.42, wz, 0.82, 0.86, 0.84, 16, cStone, 0.88, 0, 0.92, 0, 0, 0, true, true, 0.68);
  m.addCylinder(wx, wgy + 0.85, wz, 0.62, 0.62, 0.06, 14, cWellDark, 0.25, 0, 0.78);
  for (const sx of [-0.68, 0.68]) m.addCylinder(wx + sx, wgy + 1.25, wz, 0.06, 0.06, 1.35, 8, cOak, 0.82, 0, 0.92);
  m.addBox(wx, wgy + 2.02, wz - 0.34, 1.85, 0.10, 0.95, cRoofRed, 0.68, 0, 0.98, 0,  0.46, 0);
  m.addBox(wx, wgy + 2.02, wz + 0.34, 1.85, 0.10, 0.95, cRoofRed, 0.68, 0, 0.98, 0, -0.46, 0);

  for (const [bx, bz] of [[wx - 1.55, wz - 0.35], [wx - 1.05, wz - 0.85]]) {
    const bgy = Math.max(0.82, getSeabedHeight(bx, bz));
    m.addCylinder(bx, bgy + 0.44, bz, 0.36, 0.38, 0.88, 14, cOak, 0.80, 0, 0.92, 0, 0, 0, true, true, 0.70);
    m.addTorus(bx, bgy + 0.24, bz, 0.37, 0.028, 14, 6, cIron, 0.48, 0, 0.94);
    m.addTorus(bx, bgy + 0.64, bz, 0.38, 0.028, 14, 6, cIron, 0.48, 0, 0.94);
  }

  const pLeft  = [cx - 0.6, Math.max(0.75, getSeabedHeight(cx - 0.6, cz + 2.8)) + 2.05, cz + 2.8];
  const pRight = [cx + 3.4, Math.max(0.75, getSeabedHeight(cx + 3.4, cz + 3.4)) + 2.05, cz + 3.4];
  m.addCylinder(pLeft[0], pLeft[1] - 1.0, pLeft[2], 0.06, 0.055, 2.2, 8, cOak, 0.82, 0, 0.90);
  m.addCylinder(pRight[0], pRight[1] - 1.0, pRight[2], 0.06, 0.055, 2.2, 8, cOak, 0.82, 0, 0.90);
  const bulbCols = [hexToRgb('#ff7654'), hexToRgb('#ffdd6c'), hexToRgb('#62e8a6'), hexToRgb('#ff9675'), hexToRgb('#70e0fa')];
  let prevPt = pLeft;
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    const curPt = [lerp(pLeft[0], pRight[0], t), lerp(pLeft[1], pRight[1], t) - Math.sin(t * Math.PI) * 0.42, lerp(pLeft[2], pRight[2], t)];
    m.addSegment(prevPt, curPt, 0.018, cIron);
    if (i < 6) m.addSphere(curPt[0], curPt[1] - 0.16, curPt[2], 0.11, 0.15, 0.11, 8, 6, bulbCols[i - 1], 0.15, 4.8, 1.0);
    prevPt = curPt;
  }

  for (const [tx, tz] of [[cx + 3.5, cz + 4.4], [cx + 4.2, cz + 4.8]]) {
    const tgy = Math.max(0.55, getSeabedHeight(tx, tz));
    m.addBox(tx, tgy + 0.25, tz, 0.72, 0.44, 0.52, hexToRgb('#5a4f42'), 0.78, 0, 0.84, 0.28);
  }
  addBeachedRowboat(m, cx - 5.4, cz + 3.5, 0.65, '#2b9592');
  addBeachedRowboat(m, cx + 6.8, cz + 5.2, 1.25, '#d65636');
  addBeachCrab(m, cx + 2.3, cz + 5.1, -0.4);
  addLushPalmTree(m, cx - 8.2, cz + 0.5, -2.2, 5.2, 1.15);
  addLushPalmTree(m, cx + 7.6, cz + 2.4,  1.2, 4.9, 1.12);

  const p = vi.pier;
  addDetailedWoodenPier(m, p.x, p.z, p.angle, p.length, p.width, '#2c58d8', false);
  const sp = vi.sidePier;
  addDetailedWoodenPier(m, sp.x, sp.z, sp.angle, sp.length, sp.width, '#eb9f26', false);
}

// =========================================================================
// 岛屿 3 & 4：石砌深水货运码头 + 切面礁石迷你沙洲
// =========================================================================
function buildStoneCargoWharf(m) {
  const sw = WORLD_LANDMARKS.stoneWharf;
  const cx = sw.x, cz = sw.z, ang = sw.angle;
  const cosA = Math.cos(ang), sinA = Math.sin(ang);
  const tw = (lx, ly, lz) => [cx + lx * cosA + lz * sinA, ly, cz - lx * sinA + lz * cosA];

  const cStoneA = hexToRgb('#bcb5a6'), cStoneB = hexToRgb('#9d9688'), cQuayTop = hexToRgb('#cfc8b8');
  const cTire = hexToRgb('#1b1f25'), cIron = hexToRgb('#2e343a'), cYellow = hexToRgb('#efb924');
  const cLamp = hexToRgb('#ffda7a'), cCrate = hexToRgb('#cc5f2c'), cTeal = hexToRgb('#268880');

  const wallP = tw(0, -0.65, 0);
  m.addBox(wallP[0], wallP[1], wallP[2], sw.length, 3.6, sw.width, cStoneB, 0.88, 0, 0.88, ang);
  const blocks = 10, bStep = sw.length / blocks;
  for (let i = 0; i < blocks; i++) {
    const p = tw(-sw.length * 0.5 + (i + 0.5) * bStep, 1.22, 0);
    m.addBox(p[0], p[1], p[2], bStep - 0.08, 0.22, sw.width + 0.16, i % 2 === 0 ? cQuayTop : cStoneA, 0.86, 0, 0.96, ang);
  }
  for (let i = 0; i < 6; i++) {
    const lx = -sw.length * 0.42 + (i / 5) * (sw.length * 0.84);
    const tp = tw(lx, 0.42, sw.width * 0.54);
    m.addTorus(tp[0], tp[1], tp[2], 0.34, 0.13, 14, 8, cTire, 0.78, 0, 0.84, ang, Math.PI * 0.5, 0);
    if (i % 2 === 0) {
      const bp = tw(lx, 1.52, sw.width * 0.36);
      m.addCylinder(bp[0], bp[1], bp[2], 0.16, 0.20, 0.42, 10, cIron, 0.56, 0, 0.94);
    }
  }
  const fp = tw(sw.length * 0.44, 2.85, sw.width * 0.30);
  m.addCylinder(fp[0], fp[1], fp[2], 0.05, 0.04, 3.2, 8, hexToRgb('#e8e2d2'), 0.58, 0, 0.98);
  const fBase = tw(sw.length * 0.44, 4.10, sw.width * 0.30);
  m.addFlag(fBase[0], fBase[1], fBase[2], cosA, -sinA, 1.55, 0.78, cYellow);
  for (const lx of [-sw.length * 0.32, sw.length * 0.22]) {
    const post = tw(lx, 2.85, -0.4);
    m.addCylinder(post[0], post[1], post[2], 0.06, 0.05, 3.1, 8, cIron, 0.56, 0, 0.96);
    const bulb = tw(lx, 4.35, 0.2);
    m.addSphere(bulb[0], bulb[1], bulb[2], 0.20, 0.22, 0.20, 10, 8, cLamp, 0.14, 4.8, 1.0);
  }
  const c1 = tw(-4.2, 1.85, -1.0); m.addBox(c1[0], c1[1], c1[2], 2.4, 1.15, 1.35, cTeal, 0.66, 0, 0.94, ang);
  const c2 = tw(-1.2, 1.75, -1.1); m.addBox(c2[0], c2[1], c2[2], 1.8, 0.95, 1.25, cCrate, 0.70, 0, 0.94, ang + 0.08);
}

function buildMiniSandbars(m) {
  const m1 = WORLD_LANDMARKS.miniRockIslet;
  const cDry = hexToRgb('#656d72'), cWet = hexToRgb('#30383e');
  m.addSculptedRock(m1.x - 0.35, 0.78, m1.z - 0.15, 1.12, 0.76, 0.96, 19, cDry, cWet);
  m.addSculptedRock(m1.x + 0.65, 0.58, m1.z + 0.38, 0.72, 0.54, 0.68, 43, cDry, cWet);

  const m2 = WORLD_LANDMARKS.miniPalmIslet;
  addLushPalmTree(m, m2.x - 0.2, m2.z - 0.2, 0.9, 3.7, 0.90);
  m.addSculptedRock(m2.x + 0.95, 0.52, m2.z + 0.65, 0.56, 0.40, 0.52, 67, cDry, cWet);
}

function addPerchedSeagull(m, x, y, z, rotY) {
  const cWhite = hexToRgb('#ebe7dc'), cWing = hexToRgb('#748a9e'), cBeak = hexToRgb('#e89624');
  m.addSphere(x, y + 0.15, z, 0.13, 0.11, 0.24, 10, 8, cWhite, 0.68, 0, 0.96);
  const hp = rotateVec(0, 0.27, 0.18, rotY, 0, 0);
  m.addSphere(x + hp[0], y + hp[1], z + hp[2], 0.09, 0.09, 0.10, 8, 6, cWhite, 0.68, 0, 1.0);
  const bp = rotateVec(0, 0.25, 0.30, rotY, 0, 0);
  m.addCylinder(x + bp[0], y + bp[1], z + bp[2], 0.028, 0.005, 0.12, 6, cBeak, 0.55, 0, 1.0, rotY, Math.PI * 0.5, 0);
  const wp = rotateVec(0, 0.17, -0.03, rotY, 0, 0);
  m.addSphere(x + wp[0], y + wp[1], z + wp[2], 0.15, 0.08, 0.22, 8, 6, cWing, 0.72, 0, 0.94);
}

// =========================================================================
// 4. 气动雕塑级展翅海鸥与大嘴鹈鹕（光滑流线躯干 + 拱弧掠翼羽翅 + 着色器实时振翼！）
// =========================================================================
function buildSculptedBirdCore(isPelican) {
  const m = new MeshBuilder();
  const cBody   = isPelican ? hexToRgb('#7e6e60') : hexToRgb('#eee9de');
  const cBreast = isPelican ? hexToRgb('#ede6d8') : hexToRgb('#f2eee4');
  const cWingIn = isPelican ? hexToRgb('#8a796a') : hexToRgb('#a8b6c2');
  const cWingTip= isPelican ? hexToRgb('#242220') : hexToRgb('#2d3640');
  const cBeak   = isPelican ? hexToRgb('#e2a558') : hexToRgb('#ec9a24');

  // 1. 10 环光滑流线气动躯干 + 优雅曲颈 + 圆润头部
  const spine = [
    { z: -0.52, y:  0.02, rx: 0.15, ry: 0.025, col: cWingTip }, // 扇形尾羽尖
    { z: -0.34, y:  0.01, rx: 0.10, ry: 0.06,  col: cBody },
    { z: -0.14, y: -0.01, rx: 0.16, ry: 0.13,  col: cBody },
    { z:  0.08, y: -0.02, rx: 0.19, ry: 0.15,  col: cBreast },
    { z:  0.28, y:  0.02, rx: 0.13, ry: 0.11,  col: cBreast },
    { z:  0.42, y:  0.08, rx: 0.075,ry: 0.08,  col: cBreast }, // 优雅S曲颈
    { z:  0.54, y:  0.11, rx: 0.095,ry: 0.095, col: cBreast }, // 头部
    { z:  0.64, y:  0.10, rx: 0.06, ry: 0.055, col: cBreast },
  ];
  const segU = 12;
  const starts = [];
  for (const st of spine) {
    starts.push(m.verts.length / 12);
    for (let i = 0; i <= segU; i++) {
      const a = (i / segU) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      m.addVertex(ca * st.rx, st.y + sa * st.ry, st.z, ca, sa, 0.15, st.col, 0.68, 0, 0.85 + 0.15 * (sa * 0.5 + 0.5));
    }
  }
  for (let s = 0; s < spine.length - 1; s++) {
    const r0 = starts[s], r1 = starts[s + 1];
    for (let i = 0; i < segU; i++) m.addQuad(r0 + i, r1 + i, r1 + i + 1, r0 + i + 1);
  }

  // 喙与鹈鹕招牌喉囊
  const beakLen = isPelican ? 0.44 : 0.18;
  m.addCylinder(0, 0.09, 0.64 + beakLen * 0.45, isPelican ? 0.055 : 0.032, 0.008, beakLen, 8, cBeak, 0.56, 0, 1.0, 0, Math.PI * 0.52, 0);
  if (isPelican) {
    m.addSphere(0, 0.04, 0.78, 0.055, 0.075, 0.16, 8, 6, hexToRgb('#d49048'), 0.64, 0, 0.94);
  }

  // 2. 真实掠翼曲面气动双翼（8 截面机翼翼型：肩部前掠 -> 肘部微弓 -> 尖锐深色初级飞羽！）
  const spanScale = isPelican ? 1.48 : 1.12;
  const stations = [
    { u: 0.00, zOff:  0.04, yOff:  0.02, chord: 0.40, thick: 0.055, col: cWingIn },
    { u: 0.18, zOff:  0.10, yOff:  0.08, chord: 0.38, thick: 0.048, col: cWingIn },
    { u: 0.38, zOff:  0.12, yOff:  0.12, chord: 0.35, thick: 0.040, col: cWingIn },
    { u: 0.58, zOff:  0.05, yOff:  0.09, chord: 0.29, thick: 0.032, col: mixRgb(cWingIn, cWingTip, 0.35) },
    { u: 0.76, zOff: -0.06, yOff:  0.04, chord: 0.21, thick: 0.022, col: cWingTip },
    { u: 0.92, zOff: -0.18, yOff: -0.02, chord: 0.11, thick: 0.014, col: cWingTip },
    { u: 1.00, zOff: -0.26, yOff: -0.05, chord: 0.03, thick: 0.006, col: cWingTip },
  ];

  // 6 点翼型截面（前缘 -> 上翼面弧 -> 后缘 -> 下翼面弧）
  const foil = [
    [ 0.50,  0.00,  0.0,  0.3,  1.0],
    [ 0.15,  1.00,  0.0,  1.0,  0.2],
    [-0.25,  0.70,  0.0,  0.9, -0.3],
    [-0.50,  0.00,  0.0,  0.0, -1.0],
    [-0.18, -0.42,  0.0, -0.9, -0.2],
    [ 0.22, -0.45,  0.0, -0.9,  0.3],
  ];

  for (const side of [-1, 1]) {
    const wStarts = [];
    for (const st of stations) {
      wStarts.push(m.verts.length / 12);
      const x = side * (0.12 + st.u * spanScale);
      for (let f = 0; f <= foil.length; f++) {
        const pt = foil[f % foil.length];
        const pz = st.zOff + pt[0] * st.chord;
        const py = st.yOff + pt[1] * st.thick;
        const ao = pt[1] >= 0 ? 0.98 : 0.76;
        m.addVertex(x, py, pz, pt[2], pt[3], pt[4], st.col, 0.70, 0, ao);
      }
    }
    for (let s = 0; s < stations.length - 1; s++) {
      const r0 = wStarts[s], r1 = wStarts[s + 1];
      for (let f = 0; f < foil.length; f++) {
        if (side > 0) m.addQuad(r0 + f, r0 + f + 1, r1 + f + 1, r1 + f);
        else          m.addQuad(r0 + f, r1 + f, r1 + f + 1, r0 + f + 1);
      }
    }
  }
  return m.build();
}

export function buildPelicanMesh() { return buildSculptedBirdCore(true); }
export function buildSeagullMesh() { return buildSculptedBirdCore(false); }

export function buildBuoyMesh() {
  const m = new MeshBuilder();
  m.addSphere(0, 0.06, 0, 0.42, 0.34, 0.42, 16, 10, hexToRgb('#e6dfd0'), 0.56, 0, 0.94);
  m.addCylinder(0, 0.36, 0, 0.34, 0.12, 0.42, 16, hexToRgb('#d43c2c'), 0.54, 0, 0.98);
  m.addSphere(0, 0.64, 0, 0.10, 0.12, 0.10, 10, 8, hexToRgb('#ffda6c'), 0.16, 4.0, 1.0);
  return m.build();
}

export function buildSmallBuoyMesh() {
  const m = new MeshBuilder();
  m.addSphere(0, 0.08, 0, 0.21, 0.18, 0.21, 12, 8, hexToRgb('#e6decb'), 0.56, 0, 0.96);
  m.addCylinder(0, 0.18, 0, 0.19, 0.11, 0.15, 12, hexToRgb('#e06424'), 0.54, 0, 0.98);
  return m.build();
}

export function buildFishMesh() {
  const m = new MeshBuilder();
  m.addSphere(0, 0, 0, 0.085, 0.12, 0.25, 8, 6, [1, 1, 1], 0.45, 0.22, 1.0);
  m.addBox(0, 0, -0.26, 0.03, 0.18, 0.14, [1, 0.94, 0.82], 0.52, 0.18, 1.0);
  return m.build();
}

export function buildJellyfishMesh() {
  const m = new MeshBuilder();
  const cBell = hexToRgb('#f59eff');
  m.addSphere(0, 0.12, 0, 0.24, 0.16, 0.24, 10, 7, cBell, 0.28, 0.85, 1.0);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    m.addCylinder(Math.cos(a) * 0.09, -0.14, Math.sin(a) * 0.09, 0.02, 0.012, 0.34, 5, cBell, 0.32, 0.65, 1.0);
  }
  return m.build();
}

export function buildUnitSphereMesh(segU = 12, segV = 8) {
  const m = new MeshBuilder();
  m.addSphere(0, 0, 0, 1, 1, 1, segU, segV, [1, 1, 1], 0.9, 0, 1.0);
  return m.build();
}

export function buildUnitCylinderMesh() {
  const m = new MeshBuilder();
  m.addCylinder(0, 0, 0.5, 1.0, 1.0, 1.0, 8, [1, 1, 1], 0.78, 0.05, 1.0, 0, Math.PI * 0.5, 0);
  return m.build();
}

export function buildLightConeMesh(segs = 24) {
  const verts = [], indices = [];
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a), sa = Math.sin(a);
    verts.push(ca * 0.08, sa * 0.08, 0.0, i / segs, 0.0, 1.0);
    verts.push(ca * 1.0, sa * 1.0, 1.0, i / segs, 1.0, 0.0);
  }
  for (let i = 0; i < segs; i++) {
    const i0 = i * 2;
    indices.push(i0, i0 + 2, i0 + 3, i0, i0 + 3, i0 + 1);
  }
  return { vertices: new Float32Array(verts), indices: new Uint32Array(indices), indexCount: indices.length };
}

export function buildWaterGridMesh(gridN = 220, worldSpan = 128.0) {
  const verts = new Float32Array((gridN + 1) * (gridN + 1) * 4);
  const indices = new Uint32Array(gridN * gridN * 6);
  const half = worldSpan * 0.5;
  let vPtr = 0;
  for (let iz = 0; iz <= gridN; iz++) {
    const sv = (iz / gridN - 0.5) * 2.0;
    const wz = Math.sign(sv) * (0.68 * Math.abs(sv) + 0.32 * sv * sv) * half;
    for (let ix = 0; ix <= gridN; ix++) {
      const su = (ix / gridN - 0.5) * 2.0;
      const wx = Math.sign(su) * (0.68 * Math.abs(su) + 0.32 * su * su) * half;
      verts[vPtr++] = wx;
      verts[vPtr++] = wz;
      verts[vPtr++] = getSeabedHeight(wx, wz);
      verts[vPtr++] = 0.0;
    }
  }
  let iPtr = 0;
  const stride = gridN + 1;
  for (let iz = 0; iz < gridN; iz++) {
    for (let ix = 0; ix < gridN; ix++) {
      const a = iz * stride + ix;
      indices[iPtr++] = a; indices[iPtr++] = a + stride; indices[iPtr++] = a + stride + 1;
      indices[iPtr++] = a; indices[iPtr++] = a + stride + 1; indices[iPtr++] = a + 1;
    }
  }
  return { vertices: verts, indices, indexCount: indices.length };
}
