import * as THREE from 'three';

/**
 * 判断缓冲区是否为 Binary STL。
 * 优先按标准二进制长度 (84 + faceCount * 50) 校验，避免部分软件导出“solid”开头二进制 STL 时误判。
 */
function isBinarySTL(buffer) {
  if (!(buffer instanceof ArrayBuffer) || buffer.byteLength < 84) {
    return false;
  }

  const view = new DataView(buffer);
  const faceCount = view.getUint32(80, true);
  const expectedLength = 84 + faceCount * 50;

  if (expectedLength === buffer.byteLength) {
    // 进一步排除极低概率长度巧合的 ASCII STL
    const probeBytes = new Uint8Array(buffer, 0, Math.min(512, buffer.byteLength));
    const probeText = new TextDecoder('utf-8', { fatal: false }).decode(probeBytes);
    if (/^\s*solid\b[\s\S]*?\bfacet\s+normal\b/i.test(probeText)) {
      return false;
    }
    return true;
  }

  // 检查是否包含 Binary 控制字符（兼容极少数尾部带填充字节的 Binary STL）
  const headerProbe = new Uint8Array(buffer, 0, Math.min(256, buffer.byteLength));
  const text = new TextDecoder('utf-8', { fatal: false }).decode(headerProbe);
  if (!/^\s*solid\b/i.test(text)) {
    return true;
  }
  return !/\bfacet\b/i.test(text) && !/\bvertex\b/i.test(text);
}

function parseBinarySTL(buffer) {
  const view = new DataView(buffer);
  const faces = view.getUint32(80, true);
  const maxAvailableFaces = Math.floor((buffer.byteLength - 84) / 50);
  const faceCount = Math.min(faces, maxAvailableFaces);

  const vertices = new Float32Array(faceCount * 9);
  const normals = new Float32Array(faceCount * 9);

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  let offset = 84;
  for (let face = 0; face < faceCount; face++) {
    let nx = view.getFloat32(offset, true);
    let ny = view.getFloat32(offset + 4, true);
    let nz = view.getFloat32(offset + 8, true);

    const ax = view.getFloat32(offset + 12, true);
    const ay = view.getFloat32(offset + 16, true);
    const az = view.getFloat32(offset + 20, true);

    const bx = view.getFloat32(offset + 24, true);
    const by = view.getFloat32(offset + 28, true);
    const bz = view.getFloat32(offset + 32, true);

    const cx = view.getFloat32(offset + 36, true);
    const cy = view.getFloat32(offset + 40, true);
    const cz = view.getFloat32(offset + 44, true);

    const base = face * 9;
    vertices[base] = ax;
    vertices[base + 1] = ay;
    vertices[base + 2] = az;
    vertices[base + 3] = bx;
    vertices[base + 4] = by;
    vertices[base + 5] = bz;
    vertices[base + 6] = cx;
    vertices[base + 7] = cy;
    vertices[base + 8] = cz;

    const normalLenSq = nx * nx + ny * ny + nz * nz;
    if (!Number.isFinite(normalLenSq) || normalLenSq < 1e-12) {
      pA.set(ax, ay, az);
      pB.set(bx, by, bz);
      pC.set(cx, cy, cz);
      cb.subVectors(pC, pB);
      ab.subVectors(pA, pB);
      cb.cross(ab).normalize();
      nx = cb.x;
      ny = cb.y;
      nz = cb.z;
    }

    for (let i = 0; i < 3; i++) {
      normals[base + i * 3] = nx;
      normals[base + i * 3 + 1] = ny;
      normals[base + i * 3 + 2] = nz;
    }

    offset += 50;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

function parseASCIISTL(buffer) {
  const text = new TextDecoder('utf-8').decode(buffer);
  const vertices = [];
  const normals = [];

  const facetPattern =
    /facet\s+normal\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)\s+outer\s+loop([\s\S]*?)endloop\s+endfacet/gi;
  const vertexPattern = /vertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/gi;

  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  let facetMatch;
  while ((facetMatch = facetPattern.exec(text)) !== null) {
    let nx = Number.parseFloat(facetMatch[1]);
    let ny = Number.parseFloat(facetMatch[2]);
    let nz = Number.parseFloat(facetMatch[3]);
    const loopBody = facetMatch[4];

    const faceVerts = [];
    vertexPattern.lastIndex = 0;
    let vMatch;
    while ((vMatch = vertexPattern.exec(loopBody)) !== null) {
      faceVerts.push(
        Number.parseFloat(vMatch[1]),
        Number.parseFloat(vMatch[2]),
        Number.parseFloat(vMatch[3])
      );
    }

    if (faceVerts.length < 9) continue;

    // 兼容超过 3 个顶点的多边形扇形三角化
    for (let i = 1; i + 1 < faceVerts.length / 3; i++) {
      const i0 = 0;
      const i1 = i * 3;
      const i2 = (i + 1) * 3;

      const ax = faceVerts[i0];
      const ay = faceVerts[i0 + 1];
      const az = faceVerts[i0 + 2];
      const bx = faceVerts[i1];
      const by = faceVerts[i1 + 1];
      const bz = faceVerts[i1 + 2];
      const cx = faceVerts[i2];
      const cy = faceVerts[i2 + 1];
      const cz = faceVerts[i2 + 2];

      vertices.push(ax, ay, az, bx, by, bz, cx, cy, cz);

      const lenSq = nx * nx + ny * ny + nz * nz;
      let fnx = nx;
      let fny = ny;
      let fnz = nz;
      if (!Number.isFinite(lenSq) || lenSq < 1e-12) {
        pA.set(ax, ay, az);
        pB.set(bx, by, bz);
        pC.set(cx, cy, cz);
        cb.subVectors(pC, pB);
        ab.subVectors(pA, pB);
        cb.cross(ab).normalize();
        fnx = cb.x;
        fny = cb.y;
        fnz = cb.z;
      }

      normals.push(fnx, fny, fnz, fnx, fny, fnz, fnx, fny, fnz);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  if (vertices.length > 0 && normals.length === 0) {
    geometry.computeVertexNormals();
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/**
 * 解析 Binary 或 ASCII STL 的 ArrayBuffer 为 Three.js BufferGeometry。
 * @param {ArrayBuffer} arrayBuffer
 * @returns {THREE.BufferGeometry}
 */
export function parseSTL(arrayBuffer) {
  if (isBinarySTL(arrayBuffer)) {
    return parseBinarySTL(arrayBuffer);
  }
  return parseASCIISTL(arrayBuffer);
}

/**
 * 从 URL 加载并解析 STL 模型文件。
 * @param {string} url
 * @returns {Promise<THREE.BufferGeometry>}
 */
export async function loadSTL(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`无法加载 STL 模型 (${response.status} ${response.statusText})`);
  }
  const buffer = await response.arrayBuffer();
  const geometry = parseSTL(buffer);
  const posAttr = geometry.getAttribute('position');
  if (!posAttr || posAttr.count === 0) {
    throw new Error('STL 文件中未解析到有效三角面数据');
  }
  return geometry;
}
