import * as THREE from 'three';

/**
 * 构建完全离线的摄影棚 PMREM 环境贴图（零 CDN 依赖，零 RoomEnvironment 依赖）。
 * 供待机 3D 光学云台仪与作品弹窗 STL 查看器共用。
 */
export function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x11141a);

  function addSoftbox(width, height, colorHex, intensity, pos, target) {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex).multiplyScalar(intensity),
      side: THREE.DoubleSide
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(target[0], target[1], target[2]);
    envScene.add(mesh);
    return { geo, mat };
  }

  const disposables = [
    addSoftbox(14, 4.2, 0xf6f8fc, 2.3, [0, 9.0, 2.0], [0, 0, 0]),       // 大顶灯柔光带
    addSoftbox(6, 7.2, 0xffe0b8, 2.6, [8.5, 2.8, 4.8], [0, 0, 0]),      // 暖白右主光
    addSoftbox(8, 6.2, 0x8ea9cc, 1.55, [-8.5, 1.6, 3.2], [0, 0, 0]),    // 冷灰蓝左补光
    addSoftbox(11, 3.6, 0xe8f0ff, 2.9, [-1.5, 5.2, -8.5], [0, 0, 0]),   // 后侧轮廓软光
    addSoftbox(16, 16, 0x222630, 0.72, [0, -7.5, 0], [0, 0, 0])         // 暗面中性漫反射
  ];

  const envRT = pmrem.fromScene(envScene, 0.035);

  for (const item of disposables) {
    item.geo.dispose();
    item.mat.dispose();
  }
  pmrem.dispose();

  return envRT;
}

/**
 * 构建用于圆环侧面的精密刻度环（贴合金属倒角槽，无外凸方牙）。
 */
function createGraduationMarks(radius, zWidth, count, matMajor, matMinor) {
  const group = new THREE.Group();
  const minorGeo = new THREE.BoxGeometry(0.012, 0.008, zWidth * 0.42);
  const majorGeo = new THREE.BoxGeometry(0.018, 0.01, zWidth * 0.62);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const tick = new THREE.Mesh(isMajor ? majorGeo : minorGeo, isMajor ? matMajor : matMinor);
    tick.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    tick.rotation.z = a + Math.PI / 2;
    group.add(tick);
  }
  return group;
}

/**
 * 构建球面透镜片（真实的双面凸面光学玻璃穹顶）。
 */
function createLensMeniscus(radius, sphereRadius, mat) {
  const maxTheta = Math.asin(Math.min(0.95, radius / sphereRadius));
  const geo = new THREE.SphereGeometry(sphereRadius, 64, 24, 0, Math.PI * 2, 0, maxTheta);
  // Shift cap so rim lies cleanly at z = 0 pointing +Z
  const rimY = Math.cos(maxTheta) * sphereRadius;
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, -rimY);
  return new THREE.Mesh(geo, mat);
}

/**
 * 构建程序化同心车削拉丝金属贴图（用于 roughnessMap 与 bumpMap，消除平滑塑料感）。
 */
function createBrushedMetalTexture() {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#bcbcbc';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  // Concentric lathe-turned micro-grooves
  for (let r = 8; r < size * 0.72; r += 1.5) {
    const shade = Math.round(155 + ((Math.sin(r * 1.9) * 0.5 + 0.5) * 42) + (Math.random() - 0.5) * 20);
    const v = Math.max(150, Math.min(220, shade));
    ctx.strokeStyle = `rgba(${v},${v},${v},0.38)`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Subtle axial micro-grain so flat faces also catch fine shimmer
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const v = Math.round(155 + Math.random() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    ctx.fillRect(x, y, 2, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 在 OLED 待机画布中创建精密加工风格的 3D 机械万向节光学镜头仪（Three.js r170 离线渲染）。
 * 设计准则：
 * - 自适应横竖屏视锥距离，确保桌面与移动端均完整留白居中、绝不遮挡 FLIX / WANG 与边框
 * - 真实万向节枢轴与带法兰轴承座结构（X 轴连外环→中环，Y 轴连中环→内镜筒）
 * - 多片镀膜光学玻璃 + 9 叶石墨光圈虹膜（无初学者线框二十面体、无悬浮轨道环、无廉价橙色泛光）
 */
export function createHeroSculpture(containerEl, { onTelemetry } = {}) {
  const width = Math.max(containerEl.clientWidth || 720, 240);
  const height = Math.max(containerEl.clientHeight || 520, 240);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;
  renderer.domElement.className = 'sculpture-canvas';
  containerEl.innerHTML = '';
  containerEl.appendChild(renderer.domElement);

  const envRT = createStudioEnvMap(renderer);
  const brushedTex = createBrushedMetalTexture();
  const scene = new THREE.Scene();
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 60);
  const BOUNDING_RADIUS = 1.82;
  let baseCamDist = 9.4;

  function updateCameraFit() {
    const aspect = Math.max(camera.aspect, 0.4);
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
    // Keep ample obsidian margin so FLIX / WANG stay crisp and unobstructed on desktop & mobile
    const fill = aspect < 1.0 ? 0.58 : 0.55;
    const distV = BOUNDING_RADIUS / (Math.tan(vFov / 2) * fill);
    const distH = BOUNDING_RADIUS / (Math.tan(hFov / 2) * fill);
    baseCamDist = Math.max(distV, distH);
  }
  updateCameraFit();
  camera.position.set(0, 0.15, baseCamDist);
  camera.lookAt(0, 0, 0);

  // Neutral photographic studio lighting (no gaming-PC orange underglow)
  const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.25);
  keyLight.position.set(5.2, 4.0, 4.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xc8daf2, 1.8);
  rimLight.position.set(-5.0, 3.6, -4.0);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0x9ab0cc, 0.85);
  fillLight.position.set(-4.5, -1.0, 4.0);
  scene.add(fillLight);

  const bounceLight = new THREE.DirectionalLight(0x4e5768, 0.55);
  bounceLight.position.set(0, -5.0, 2.5);
  scene.add(bounceLight);

  // Machined Materials with subtle lathe-turned radial brushed maps
  const matTitanium = new THREE.MeshStandardMaterial({
    color: 0xc2c8d0,
    metalness: 0.86,
    roughness: 0.34,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.004,
    envMapIntensity: 1.25
  });

  const matSteel = new THREE.MeshStandardMaterial({
    color: 0xa6aeb9,
    metalness: 0.88,
    roughness: 0.28,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.003,
    envMapIntensity: 1.3
  });

  const matAnodized = new THREE.MeshStandardMaterial({
    color: 0x343942,
    metalness: 0.72,
    roughness: 0.38,
    roughnessMap: brushedTex,
    bumpMap: brushedTex,
    bumpScale: 0.003,
    envMapIntensity: 1.15
  });

  const matBlade = new THREE.MeshStandardMaterial({
    color: 0x3f4652,
    metalness: 0.78,
    roughness: 0.3,
    envMapIntensity: 1.18
  });

  const matIrisBlade = new THREE.MeshStandardMaterial({
    color: 0x262b34,
    metalness: 0.74,
    roughness: 0.34,
    envMapIntensity: 1.15
  });

  const matGunmetal = new THREE.MeshStandardMaterial({
    color: 0x252930,
    metalness: 0.82,
    roughness: 0.32,
    envMapIntensity: 1.16
  });

  const matOpticalBlack = new THREE.MeshStandardMaterial({
    color: 0x0b0d11,
    roughness: 0.85,
    metalness: 0.1
  });

  // Subtle matte pigment orange anodized accent (NO neon emission blowout)
  const matOrange = new THREE.MeshStandardMaterial({
    color: 0xd94818,
    metalness: 0.26,
    roughness: 0.36,
    emissive: 0x240902,
    emissiveIntensity: 0.08
  });

  // Leica-inspired blue-emerald multi-coated optical glass meniscus (soft strip reflections, no dust dot)
  const matLensGlass = new THREE.MeshPhysicalMaterial({
    color: 0x162738,
    metalness: 0.1,
    roughness: 0.11,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    reflectivity: 0.85,
    transparent: true,
    opacity: 0.54,
    envMapIntensity: 1.75
  });

  const matInnerGlass = new THREE.MeshPhysicalMaterial({
    color: 0x1e3348,
    metalness: 0.1,
    roughness: 0.12,
    clearcoat: 0.6,
    clearcoatRoughness: 0.18,
    transparent: true,
    opacity: 0.42,
    envMapIntensity: 1.5
  });

  // Root Assembly — sculptural 3/4 oblique presentation pose
  const root = new THREE.Group();
  root.rotation.set(0.32, -0.52, 0.06);
  scene.add(root);

  // 1) Outer Chamfered Brushed-Titanium Gimbal Ring (crisp support loops keep flat faces razor sharp)
  const outerGroup = new THREE.Group();
  root.add(outerGroup);

  const outerProfile = [
    new THREE.Vector2(1.48, -0.15),
    new THREE.Vector2(1.488, -0.15),
    new THREE.Vector2(1.652, -0.15),
    new THREE.Vector2(1.66, -0.15),
    new THREE.Vector2(1.71, -0.1),
    new THREE.Vector2(1.71, -0.092),
    new THREE.Vector2(1.71, 0.092),
    new THREE.Vector2(1.71, 0.1),
    new THREE.Vector2(1.66, 0.15),
    new THREE.Vector2(1.652, 0.15),
    new THREE.Vector2(1.488, 0.15),
    new THREE.Vector2(1.48, 0.15),
    new THREE.Vector2(1.43, 0.1),
    new THREE.Vector2(1.43, 0.092),
    new THREE.Vector2(1.43, -0.092),
    new THREE.Vector2(1.43, -0.1),
    new THREE.Vector2(1.48, -0.15)
  ];
  const outerRingGeo = new THREE.LatheGeometry(outerProfile, 96);
  outerRingGeo.rotateX(Math.PI / 2);
  outerGroup.add(new THREE.Mesh(outerRingGeo, matTitanium));

  // Flush precision radial graduation marks around outer chamfer rim
  const gradMarks = createGraduationMarks(1.712, 0.18, 48, matSteel, matAnodized);
  outerGroup.add(gradMarks);

  // Countersunk machined alignment bezel at 12 o'clock on the outer face
  const socketGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.04, 32);
  socketGeo.rotateX(Math.PI / 2);
  const topSocket = new THREE.Mesh(socketGeo, matGunmetal);
  topSocket.position.set(0, 1.57, 0.136);

  const microCollarGeo = new THREE.TorusGeometry(0.052, 0.007, 10, 32);
  const topCollar = new THREE.Mesh(microCollarGeo, matSteel);
  topCollar.position.set(0, 1.57, 0.152);

  const pinGeo = new THREE.CylinderGeometry(0.032, 0.032, 0.038, 24);
  pinGeo.rotateX(Math.PI / 2);
  const topPin = new THREE.Mesh(pinGeo, matOrange);
  topPin.position.set(0, 1.57, 0.148);
  outerGroup.add(topSocket, topCollar, topPin);

  // Symmetric horizontal X-axis trunnion shafts with flanged anodized bearing collets
  const trunnionGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.28, 20);
  trunnionGeo.rotateZ(Math.PI / 2);
  const xColletGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.075, 24);
  xColletGeo.rotateZ(Math.PI / 2);
  const xRetainGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.12, 20);
  xRetainGeo.rotateZ(Math.PI / 2);

  for (const sign of [-1, 1]) {
    const shaft = new THREE.Mesh(trunnionGeo, matSteel);
    shaft.position.set(sign * 1.38, 0, 0);
    const outerCollet = new THREE.Mesh(xColletGeo, matAnodized);
    outerCollet.position.set(sign * 1.44, 0, 0);
    const midCollet = new THREE.Mesh(xColletGeo, matAnodized);
    midCollet.position.set(sign * 1.31, 0, 0);
    const retainRing = new THREE.Mesh(xRetainGeo, matSteel);
    retainRing.position.set(sign * 1.375, 0, 0);
    outerGroup.add(shaft, outerCollet, midCollet, retainRing);
  }

  // 2) Middle Dark-Anodized Gimbal Ring + 6 Beveled Iris Shutter Blades
  const middleGroup = new THREE.Group();
  outerGroup.add(middleGroup);

  const midProfile = [
    new THREE.Vector2(1.13, -0.115),
    new THREE.Vector2(1.138, -0.115),
    new THREE.Vector2(1.282, -0.115),
    new THREE.Vector2(1.29, -0.115),
    new THREE.Vector2(1.33, -0.08),
    new THREE.Vector2(1.33, -0.072),
    new THREE.Vector2(1.33, 0.072),
    new THREE.Vector2(1.33, 0.08),
    new THREE.Vector2(1.29, 0.115),
    new THREE.Vector2(1.282, 0.115),
    new THREE.Vector2(1.138, 0.115),
    new THREE.Vector2(1.13, 0.115),
    new THREE.Vector2(1.09, 0.08),
    new THREE.Vector2(1.09, 0.072),
    new THREE.Vector2(1.09, -0.072),
    new THREE.Vector2(1.09, -0.08),
    new THREE.Vector2(1.13, -0.115)
  ];
  const midRingGeo = new THREE.LatheGeometry(midProfile, 80);
  midRingGeo.rotateX(Math.PI / 2);
  middleGroup.add(new THREE.Mesh(midRingGeo, matAnodized));

  // Fine brushed trim ring on front & rear faces of middle gimbal
  const midTrimGeo = new THREE.TorusGeometry(1.21, 0.01, 12, 80);
  const midTrimF = new THREE.Mesh(midTrimGeo, matSteel);
  midTrimF.position.z = 0.116;
  const midTrimB = new THREE.Mesh(midTrimGeo, matSteel);
  midTrimB.position.z = -0.116;
  middleGroup.add(midTrimF, midTrimB);

  // Symmetric vertical Y-axis trunnion pins with flanged bearing bushings
  const vTrunGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.28, 18);
  const vBushGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.065, 20);
  for (const sign of [-1, 1]) {
    const vShaft = new THREE.Mesh(vTrunGeo, matSteel);
    vShaft.position.set(0, sign * 1.04, 0);
    const outerBush = new THREE.Mesh(vBushGeo, matAnodized);
    outerBush.position.set(0, sign * 1.09, 0);
    const innerBush = new THREE.Mesh(vBushGeo, matAnodized);
    innerBush.position.set(0, sign * 0.92, 0);
    middleGroup.add(vShaft, outerBush, innerBush);
  }

  // 6 interlocking beveled mechanical shutter vanes
  const vaneShape = new THREE.Shape();
  vaneShape.moveTo(-0.31, -0.07);
  vaneShape.lineTo(0.24, -0.11);
  vaneShape.lineTo(0.41, 0.13);
  vaneShape.lineTo(-0.15, 0.21);
  vaneShape.closePath();

  const vaneGeo = new THREE.ExtrudeGeometry(vaneShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.01,
    bevelSegments: 2
  });
  vaneGeo.translate(0, 0, -0.013);

  const shutterPivots = [];
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(angle) * 0.9, Math.sin(angle) * 0.9, i % 2 === 0 ? 0.02 : -0.02);
    pivot.rotation.z = angle + Math.PI * 0.56;
    const vane = new THREE.Mesh(vaneGeo, matBlade);
    vane.position.set(-0.09, -0.05, 0);
    pivot.add(vane);
    middleGroup.add(pivot);
    shutterPivots.push({ pivot, baseAngle: angle, baseZRot: pivot.rotation.z });
  }

  // 3) Inner Telescoping Precision Optical Barrel & 9-Blade Leica Lens Assembly
  const innerGroup = new THREE.Group();
  middleGroup.add(innerGroup);

  const barrelProfile = [
    new THREE.Vector2(0.68, -0.22),
    new THREE.Vector2(0.688, -0.22),
    new THREE.Vector2(0.832, -0.22),
    new THREE.Vector2(0.84, -0.22),
    new THREE.Vector2(0.89, -0.16),
    new THREE.Vector2(0.89, -0.152),
    new THREE.Vector2(0.89, 0.152),
    new THREE.Vector2(0.89, 0.16),
    new THREE.Vector2(0.84, 0.22),
    new THREE.Vector2(0.832, 0.22),
    new THREE.Vector2(0.688, 0.22),
    new THREE.Vector2(0.68, 0.22),
    new THREE.Vector2(0.64, 0.16),
    new THREE.Vector2(0.64, 0.152),
    new THREE.Vector2(0.64, -0.152),
    new THREE.Vector2(0.64, -0.16),
    new THREE.Vector2(0.68, -0.22)
  ];
  const coreBarrelGeo = new THREE.LatheGeometry(barrelProfile, 80);
  coreBarrelGeo.rotateX(Math.PI / 2);
  innerGroup.add(new THREE.Mesh(coreBarrelGeo, matGunmetal));

  // Front & rear stepped brushed lens retaining collars (telescope along Z with SPLIT)
  const collarProfile = [
    new THREE.Vector2(0.63, -0.065),
    new THREE.Vector2(0.638, -0.065),
    new THREE.Vector2(0.812, -0.065),
    new THREE.Vector2(0.82, -0.065),
    new THREE.Vector2(0.85, -0.04),
    new THREE.Vector2(0.85, -0.032),
    new THREE.Vector2(0.85, 0.032),
    new THREE.Vector2(0.85, 0.04),
    new THREE.Vector2(0.82, 0.065),
    new THREE.Vector2(0.812, 0.065),
    new THREE.Vector2(0.638, 0.065),
    new THREE.Vector2(0.63, 0.065),
    new THREE.Vector2(0.61, 0.04),
    new THREE.Vector2(0.61, -0.04),
    new THREE.Vector2(0.63, -0.065)
  ];
  const collarGeo = new THREE.LatheGeometry(collarProfile, 80);
  collarGeo.rotateX(Math.PI / 2);

  const frontCollar = new THREE.Group();
  frontCollar.add(new THREE.Mesh(collarGeo, matSteel));
  // Smooth matte orange enamel accent ring recessed inside a dark milled channel
  const orangeGrooveGeo = new THREE.TorusGeometry(0.735, 0.022, 12, 96);
  const orangeGroove = new THREE.Mesh(orangeGrooveGeo, matGunmetal);
  orangeGroove.position.z = 0.061;
  frontCollar.add(orangeGroove);

  const orangeLineGeo = new THREE.TorusGeometry(0.735, 0.013, 16, 96);
  const orangeLine = new THREE.Mesh(orangeLineGeo, matOrange);
  orangeLine.position.z = 0.067;
  frontCollar.add(orangeLine);

  // Real convex front multi-coated optical glass element
  const frontLens = createLensMeniscus(0.61, 1.48, matLensGlass);
  frontLens.position.z = 0.02;
  frontCollar.add(frontLens);
  innerGroup.add(frontCollar);

  const rearCollar = new THREE.Group();
  rearCollar.add(new THREE.Mesh(collarGeo, matTitanium));
  const rearLens = createLensMeniscus(0.6, 1.56, matInnerGlass);
  rearLens.rotation.y = Math.PI;
  rearLens.position.z = -0.02;
  rearCollar.add(rearLens);
  innerGroup.add(rearCollar);

  // Deep matte optical black chamber backing
  const chamberBackGeo = new THREE.CircleGeometry(0.62, 48);
  const chamberBack = new THREE.Mesh(chamberBackGeo, matOpticalBlack);
  chamberBack.position.z = -0.06;
  innerGroup.add(chamberBack);

  // 3 stepped dark concentric internal baffle rings for authentic barrel depth
  const baffleSpecs = [
    { r: 0.56, z: -0.02 },
    { r: 0.46, z: -0.035 },
    { r: 0.36, z: -0.05 }
  ];
  for (const b of baffleSpecs) {
    const bGeo = new THREE.TorusGeometry(b.r, 0.016, 10, 64);
    const bMesh = new THREE.Mesh(bGeo, matGunmetal);
    bMesh.position.z = b.z;
    innerGroup.add(bMesh);
  }

  // 9-blade graphite optical aperture iris around clean dark central pupil
  const irisBladeShape = new THREE.Shape();
  irisBladeShape.moveTo(0, -0.02);
  irisBladeShape.lineTo(0.36, -0.09);
  irisBladeShape.lineTo(0.41, 0.08);
  irisBladeShape.lineTo(0.06, 0.19);
  irisBladeShape.closePath();

  const irisBladeGeo = new THREE.ExtrudeGeometry(irisBladeShape, {
    depth: 0.008,
    bevelEnabled: true,
    bevelThickness: 0.002,
    bevelSize: 0.003,
    bevelSegments: 1
  });
  irisBladeGeo.translate(0, 0, -0.004);

  const irisPivots = [];
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const pivot = new THREE.Group();
    pivot.position.set(Math.cos(angle) * 0.49, Math.sin(angle) * 0.49, -0.005 + (i % 2 === 0 ? 0.002 : -0.002));
    pivot.rotation.z = angle + Math.PI * 0.72;
    pivot.add(new THREE.Mesh(irisBladeGeo, matIrisBlade));
    innerGroup.add(pivot);
    irisPivots.push({ pivot, baseZRot: pivot.rotation.z });
  }

  const innerPupilRingGeo = new THREE.TorusGeometry(0.25, 0.008, 12, 48);
  const innerPupilRing = new THREE.Mesh(innerPupilRingGeo, matSteel);
  innerPupilRing.position.z = 0.004;
  innerGroup.add(innerPupilRing);

  // State & Interaction
  let disposed = false;
  let paused = false;
  let rafId = 0;
  let lastTime = performance.now();

  let spinRate = 0.72;
  let baseSplit = 0.38;
  let splitPinned = false;
  let userPinTimer = 0;

  let orbitAzimuth = 128;
  let rotX = 0.32;
  let rotY = -0.52;
  let dragVelX = 0;
  let dragVelY = 0;
  let hoverX = 0;
  let hoverY = 0;
  let isDragging = false;
  let lastPtrX = 0;
  let lastPtrY = 0;
  let breathPhase = 0;
  let lastTelemetryEmit = 0;

  const dom = renderer.domElement;

  function onPointerDown(e) {
    isDragging = true;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    dragVelX = 0;
    dragVelY = 0;
    dom.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e) {
    const rect = dom.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.22;
      hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.16;
    }
    if (!isDragging) return;
    const dx = e.clientX - lastPtrX;
    const dy = e.clientY - lastPtrY;
    lastPtrX = e.clientX;
    lastPtrY = e.clientY;
    dragVelY = dx * 0.008;
    dragVelX = dy * 0.0065;
    rotY += dragVelY;
    rotX = Math.max(-1.0, Math.min(1.0, rotX + dragVelX));
    orbitAzimuth += dx * 0.6;
  }

  function onPointerUp(e) {
    if (!isDragging) return;
    isDragging = false;
    try {
      dom.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function onPointerLeave() {
    hoverX = 0;
    hoverY = 0;
  }

  dom.addEventListener('pointerdown', onPointerDown);
  dom.addEventListener('pointermove', onPointerMove);
  dom.addEventListener('pointerup', onPointerUp);
  dom.addEventListener('pointercancel', onPointerUp);
  dom.addEventListener('pointerleave', onPointerLeave);

  function resize() {
    if (disposed) return;
    const w = Math.max(containerEl.clientWidth, 1);
    const h = Math.max(containerEl.clientHeight, 1);
    camera.aspect = w / h;
    updateCameraFit();
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (resizeObserver) resizeObserver.observe(containerEl);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function renderFrame(now) {
    if (disposed || paused) {
      rafId = 0;
      return;
    }
    rafId = requestAnimationFrame(renderFrame);

    const dt = Math.min((now - lastTime) * 0.001, 0.05);
    lastTime = now;

    if (!isDragging) {
      rotY += dragVelY;
      rotX = Math.max(-1.0, Math.min(1.0, rotX + dragVelX));
      dragVelX *= 0.92;
      dragVelY *= 0.92;
      const autoStep = reducedMotion ? 0 : dt * 0.24 * spinRate;
      rotY += autoStep;
      orbitAzimuth += (autoStep + dragVelY) * (180 / Math.PI);
    }

    camera.position.x += (hoverX * 1.15 - camera.position.x) * 0.06;
    camera.position.y += (0.15 - hoverY * 0.9 - camera.position.y) * 0.06;
    camera.position.z += (baseCamDist - camera.position.z) * 0.08;
    camera.lookAt(0, 0, 0);

    if (splitPinned) {
      userPinTimer -= dt;
      if (userPinTimer <= 0) splitPinned = false;
    } else if (!reducedMotion) {
      breathPhase += dt * 0.78;
    }
    const breath = splitPinned || reducedMotion ? 0 : Math.sin(breathPhase) * 0.09;
    const effectiveSplit = Math.max(0, Math.min(1, baseSplit + breath));

    // Authentic coupled gimbal kinematics
    root.rotation.x = rotX;
    root.rotation.y = rotY;
    middleGroup.rotation.x = Math.sin(breathPhase * 0.65) * 0.16 + effectiveSplit * 0.22;
    innerGroup.rotation.y = Math.sin(breathPhase * 0.45) * 0.2 + effectiveSplit * 0.18;

    // Exploded-view telescoping lens collars along Z
    const zGap = 0.25 + effectiveSplit * 0.64;
    frontCollar.position.z = zGap;
    rearCollar.position.z = -zGap;

    // Mechanical shutter vanes pivot smoothly open
    for (const item of shutterPivots) {
      const radial = 0.88 + effectiveSplit * 0.24;
      item.pivot.position.x = Math.cos(item.baseAngle) * radial;
      item.pivot.position.y = Math.sin(item.baseAngle) * radial;
      item.pivot.rotation.z = item.baseZRot + effectiveSplit * 0.36;
    }

    // 9-blade optical aperture iris breathes subtly open/closed with SPLIT
    for (const item of irisPivots) {
      item.pivot.rotation.z = item.baseZRot + (effectiveSplit - 0.38) * 0.32;
    }

    // Warm key light orbital sweep coupled to SPLIT gauge
    const lightAngle = 0.55 + effectiveSplit * 1.35;
    keyLight.position.set(
      Math.cos(lightAngle) * 5.8,
      3.4 + effectiveSplit * 1.4,
      Math.sin(lightAngle) * 5.2
    );

    renderer.render(scene, camera);

    if (onTelemetry && now - lastTelemetryEmit > 45) {
      lastTelemetryEmit = now;
      const wrappedDeg = ((orbitAzimuth % 360) + 360) % 360;
      onTelemetry({
        azimuthDeg: wrappedDeg,
        splitNorm: effectiveSplit,
        spinVel: spinRate
      });
    }
  }

  function startLoop() {
    if (!disposed && !paused && !rafId) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(renderFrame);
    }
  }

  startLoop();

  return {
    setOrbitDrive(norm01) {
      const clamped = Math.max(0, Math.min(1, norm01));
      spinRate = 0.18 + clamped * 2.2;
      const targetAz = clamped * 360;
      orbitAzimuth = targetAz;
      rotY = (targetAz * Math.PI) / 180;
    },
    setSplitTarget(norm01) {
      baseSplit = Math.max(0, Math.min(1, norm01));
      splitPinned = true;
      userPinTimer = 2.6;
    },
    pause() {
      paused = true;
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    resume() {
      if (!disposed && paused) {
        paused = false;
        startLoop();
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('pointerleave', onPointerLeave);

      scene.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => m.dispose());
        }
      });
      brushedTex.dispose();
      envRT.dispose();
      renderer.dispose();
      if (dom.parentNode === containerEl) {
        containerEl.removeChild(dom);
      }
    }
  };
}
