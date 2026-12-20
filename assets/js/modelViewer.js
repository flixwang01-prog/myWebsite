import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadSTL } from './stlLoader.js';
import { createStudioEnvMap } from './heroSculpture.js';

function inferFormat(modelConfig) {
  if (modelConfig.format) {
    return String(modelConfig.format).toLowerCase();
  }
  const cleanPath = String(modelConfig.src || '').split('?')[0].toLowerCase();
  if (cleanPath.endsWith('.stl')) return 'stl';
  if (cleanPath.endsWith('.glb')) return 'glb';
  if (cleanPath.endsWith('.gltf')) return 'gltf';
  return 'stl';
}

function isDarkHex(hexStr) {
  const c = new THREE.Color(hexStr || '#12151a');
  return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b < 0.42;
}

function createContactShadowTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.48);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  g.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createStudioFloorTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, 'rgba(42, 48, 58, 0.45)');
  g.addColorStop(0.6, 'rgba(24, 28, 34, 0.24)');
  g.addColorStop(1, 'rgba(18, 21, 26, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

async function importGLTFLoader() {
  try {
    const mod = await import('../../vendor/three/examples/jsm/loaders/GLTFLoader.js');
    return mod.GLTFLoader;
  } catch {
    const cdnMod = await import(
      'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js'
    );
    return cdnMod.GLTFLoader;
  }
}

function disposeObject3D(root) {
  if (!root) return;
  root.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = mat[key];
          if (val && typeof val === 'object' && val.isTexture) val.dispose();
        }
        mat.dispose();
      }
    }
  });
}

/**
 * 工业摄影棚风格 3D 模型交互预览器（无浮空全息环，配备柔和着陆阴影与机械棱线增强）。
 */
export function createModelViewer(containerEl, modelConfig) {
  let disposed = false;
  let rafId = 0;
  let wireframeEnabled = false;
  let autoRotateEnabled = false;
  let needsRender = true;
  let activeUntil = 0;
  function requestRender(durationMs = 0) {
    needsRender = true;
    if (durationMs > 0) {
      activeUntil = Math.max(activeUntil, performance.now() + durationMs);
    }
  }
  let modelRoot = null;
  let shadowPlane = null;
  let studioFloor = null;
  let edgeOverlay = null;
  let initialCamPos = new THREE.Vector3(3.2, 2.3, 3.2);
  let initialTarget = new THREE.Vector3(0, 0, 0);

  const bgHex = modelConfig.background || '#1d2027';
  const darkViewport = isDarkHex(bgHex);
  containerEl.innerHTML = '';

  const statusOverlay = document.createElement('div');
  statusOverlay.className = 'viewer-status';
  statusOverlay.innerHTML = `
    <div class="viewer-spinner" aria-hidden="true"></div>
    <p class="viewer-status-title">正在载入 3D 几何体...</p>
    <p class="viewer-status-sub">LOADING STUDIO VIEWPORT</p>
  `;
  containerEl.appendChild(statusOverlay);

  const width = Math.max(containerEl.clientWidth || 720, 240);
  const height = Math.max(containerEl.clientHeight || 440, 200);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = darkViewport ? 1.02 : 1.04;
  renderer.domElement.className = 'viewer-canvas';
  containerEl.appendChild(renderer.domElement);

  const envRT = createStudioEnvMap(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(darkViewport ? '#12151a' : bgHex);
  scene.environment = envRT.texture;
  scene.fog = new THREE.Fog(darkViewport ? 0x12151a : 0xeae8e1, 8, 22);

  const camera = new THREE.PerspectiveCamera(36, width / height, 0.05, 500);
  camera.position.copy(initialCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = true;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 1.4;
  controls.target.copy(initialTarget);
  controls.addEventListener('start', () => requestRender(600));
  controls.addEventListener('change', () => requestRender(350));
  controls.addEventListener('end', () => requestRender(900));

  // Sculpted high-contrast 3-point studio lighting (warm key / cool slate fill / crisp rim)
  const hemiLight = new THREE.HemisphereLight(
    darkViewport ? 0xcad6e8 : 0xfcfbf8,
    darkViewport ? 0x181b22 : 0x8b887e,
    darkViewport ? 0.5 : 1.1
  );
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffeed8, darkViewport ? 2.1 : 1.9);
  keyLight.position.set(6, 9, 4.5);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x6e85a6, darkViewport ? 0.58 : 0.65);
  fillLight.position.set(-7, 2.5, -2.5);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xd9e6fa, darkViewport ? 1.25 : 0.6);
  rimLight.position.set(-2.5, 5.2, -7.5);
  scene.add(rimLight);

  // Grounded studio cyclorama floor + soft radial contact shadow (NO hologram rings)
  const floorTex = createStudioFloorTexture();
  const floorGeo = new THREE.PlaneGeometry(14, 14);
  floorGeo.rotateX(-Math.PI / 2);
  studioFloor = new THREE.Mesh(
    floorGeo,
    new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      depthWrite: false
    })
  );
  studioFloor.position.y = -0.004;
  scene.add(studioFloor);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(3.2, 3.2);
  shadowGeo.rotateX(-Math.PI / 2);
  shadowPlane = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: darkViewport ? 0.9 : 0.45
    })
  );
  shadowPlane.position.y = -0.001;
  scene.add(shadowPlane);

  function frameObject(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 2.3 / maxDim;
    obj.scale.multiplyScalar(scale);

    const scaledBox = new THREE.Box3().setFromObject(obj);
    const scaledCenter = new THREE.Vector3();
    const scaledSize = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    scaledBox.getSize(scaledSize);

    obj.position.x -= scaledCenter.x;
    obj.position.z -= scaledCenter.z;
    obj.position.y -= scaledBox.min.y;

    const radius = Math.max(scaledSize.length() * 0.5, 1.0);
    const dist = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov * 0.5))) * 0.86;

    initialTarget.set(0, scaledSize.y * 0.44, 0);
    initialCamPos.set(dist * 0.72, scaledSize.y * 0.52 + dist * 0.44, dist * 0.76);

    camera.position.copy(initialCamPos);
    camera.near = Math.max(0.01, dist * 0.01);
    camera.far = Math.max(200, dist * 16);
    camera.updateProjectionMatrix();

    controls.target.copy(initialTarget);
    controls.minDistance = Math.max(0.4, dist * 0.28);
    controls.maxDistance = dist * 4.2;
    controls.update();

    if (shadowPlane) {
      shadowPlane.scale.set(
        Math.max(scaledSize.x * 0.62, 0.65),
        1,
        Math.max(scaledSize.z * 0.62, 0.65)
      );
    }
  }

  function applyWireframe(enabled) {
    if (!modelRoot) return;
    modelRoot.traverse((child) => {
      if (child.isMesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) m.wireframe = enabled;
      }
    });
    if (edgeOverlay) edgeOverlay.visible = !enabled;
  }

  function showError(message) {
    if (disposed) return;
    statusOverlay.classList.remove('hidden');
    statusOverlay.innerHTML = `
      <p class="viewer-status-title">3D 模型预览暂不可用</p>
      <p class="viewer-status-sub">${message}</p>
    `;
  }

  async function initLoad() {
    const fmt = inferFormat(modelConfig);
    try {
      if (fmt === 'stl') {
        const geometry = await loadSTL(modelConfig.src);
        if (disposed) {
          geometry.dispose();
          return;
        }
        if (modelConfig.zUp !== false) {
          geometry.rotateX(-Math.PI / 2);
        }
        const material = new THREE.MeshStandardMaterial({
          color: 0xb2b8c2,
          roughness: 0.36,
          metalness: 0.44,
          envMapIntensity: 0.95,
          flatShading: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        modelRoot = new THREE.Group();
        modelRoot.add(mesh);

        // Add subtle CAD crease edges only on lighter meshes so large assemblies stay 60fps
        const triCount = geometry.attributes.position ? geometry.attributes.position.count / 3 : 0;
        if (triCount > 0 && triCount <= 25000) {
          const edgesGeo = new THREE.EdgesGeometry(geometry, 32);
          const edgesMat = new THREE.LineBasicMaterial({
            color: 0x0e1014,
            transparent: true,
            opacity: 0.24
          });
          edgeOverlay = new THREE.LineSegments(edgesGeo, edgesMat);
          modelRoot.add(edgeOverlay);
        }
      } else if (fmt === 'glb' || fmt === 'gltf') {
        let GLTFLoader;
        try {
          GLTFLoader = await importGLTFLoader();
        } catch {
          showError(
            '离线环境下未能加载 GLTFLoader；建议上传 .stl 文件或接入联网 CDN 后预览 .glb 模型。'
          );
          return;
        }
        if (disposed) return;
        const loader = new GLTFLoader();
        const gltf = await loader.loadAsync(modelConfig.src);
        if (disposed) {
          disposeObject3D(gltf.scene);
          return;
        }
        modelRoot = gltf.scene;
      } else {
        showError(`暂不支持的模型格式: ${fmt}`);
        return;
      }

      scene.add(modelRoot);
      frameObject(modelRoot);
      requestRender(150);
      statusOverlay.classList.add('hidden');
    } catch (err) {
      console.error('[modelViewer]', err);
      showError(err?.message || '模型文件读取失败，请确认路径或格式正确。');
    }
  }

  function resize() {
    if (disposed) return;
    const w = Math.max(containerEl.clientWidth, 1);
    const h = Math.max(containerEl.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    requestRender(120);
  }

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (resizeObserver) resizeObserver.observe(containerEl);

  function animate(now = performance.now()) {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    if (autoRotateEnabled || needsRender || now < activeUntil) {
      needsRender = false;
      controls.update();
      renderer.render(scene, camera);
    }
  }

  initLoad();
  animate();

  return {
    resetView() {
      if (disposed) return;
      camera.position.copy(initialCamPos);
      controls.target.copy(initialTarget);
      controls.update();
      requestRender(400);
    },
    toggleWireframe() {
      if (disposed) return false;
      wireframeEnabled = !wireframeEnabled;
      applyWireframe(wireframeEnabled);
      requestRender(120);
      return wireframeEnabled;
    },
    toggleAutoRotate() {
      if (disposed) return false;
      autoRotateEnabled = !autoRotateEnabled;
      controls.autoRotate = autoRotateEnabled;
      requestRender(200);
      return autoRotateEnabled;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      controls.dispose();
      disposeObject3D(modelRoot);
      disposeObject3D(shadowPlane);
      disposeObject3D(studioFloor);
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode === containerEl) {
        containerEl.removeChild(renderer.domElement);
      }
      containerEl.innerHTML = '';
    }
  };
}
