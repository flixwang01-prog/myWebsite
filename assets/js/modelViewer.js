import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { loadSTL } from './stlLoader.js';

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
    if (child.geometry) {
      child.geometry.dispose();
    }
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const mat of mats) {
        if (!mat) continue;
        for (const key of Object.keys(mat)) {
          const val = mat[key];
          if (val && typeof val === 'object' && val.isTexture) {
            val.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

/**
 * 在指定容器内创建工业设计工作室风格的 3D 模型交互预览器。
 * 支持 .stl（完全离线）以及 .glb / .gltf 模型。
 */
export function createModelViewer(containerEl, modelConfig) {
  let disposed = false;
  let rafId = 0;
  let wireframeEnabled = false;
  let autoRotateEnabled = false;
  let modelRoot = null;
  let floorRing = null;
  let initialCamPos = new THREE.Vector3(3.2, 2.3, 3.2);
  let initialTarget = new THREE.Vector3(0, 0, 0);

  const bgHex = modelConfig.background || '#EAE8E1';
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.className = 'viewer-canvas';
  containerEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bgHex);

  const camera = new THREE.PerspectiveCamera(38, width / height, 0.05, 500);
  camera.position.copy(initialCamPos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = true;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 1.6;
  controls.target.copy(initialTarget);

  // Studio Three-Point Neutral Lighting
  const hemiLight = new THREE.HemisphereLight(0xfcfbf8, 0x9b988e, 1.35);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xfffcf5, 1.85);
  keyLight.position.set(5, 8, 6);
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xe8eef5, 0.72);
  fillLight.position.set(-6, 3, -4);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xffffff, 0.55);
  rimLight.position.set(0, -4, 5);
  scene.add(rimLight);

  // Subtle studio reference ring (minimalist architectural datum, non-neon)
  const ringGeo = new THREE.RingGeometry(1.48, 1.5, 96);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x161614,
    transparent: true,
    opacity: 0.12,
    side: THREE.DoubleSide
  });
  floorRing = new THREE.Mesh(ringGeo, ringMat);
  floorRing.position.y = -0.002;
  scene.add(floorRing);

  function frameObject(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    if (box.isEmpty()) return;

    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 2.2 / maxDim;
    obj.scale.multiplyScalar(scale);

    // Recompute centered bounding box after scaling so object sits nicely above reference datum
    const scaledBox = new THREE.Box3().setFromObject(obj);
    const scaledCenter = new THREE.Vector3();
    const scaledSize = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    scaledBox.getSize(scaledSize);

    obj.position.x -= scaledCenter.x;
    obj.position.z -= scaledCenter.z;
    obj.position.y -= scaledBox.min.y;

    const radius = Math.max(scaledSize.length() * 0.5, 1.0);
    const dist = radius / Math.sin(THREE.MathUtils.degToRad(camera.fov * 0.5)) * 0.85;

    initialTarget.set(0, scaledSize.y * 0.45, 0);
    initialCamPos.set(dist * 0.72, scaledSize.y * 0.55 + dist * 0.46, dist * 0.76);

    camera.position.copy(initialCamPos);
    camera.near = Math.max(0.01, dist * 0.01);
    camera.far = Math.max(200, dist * 16);
    camera.updateProjectionMatrix();

    controls.target.copy(initialTarget);
    controls.minDistance = Math.max(0.4, dist * 0.28);
    controls.maxDistance = dist * 4.5;
    controls.update();

    if (floorRing) {
      const ringScale = Math.max(scaledSize.x, scaledSize.z) * 0.85;
      floorRing.scale.setScalar(Math.max(ringScale, 0.85));
    }
  }

  function applyWireframe(enabled) {
    if (!modelRoot) return;
    modelRoot.traverse((child) => {
      if (child.isMesh && child.material) {
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        for (const m of mats) {
          m.wireframe = enabled;
        }
      }
    });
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
        // SolidWorks/CAD STL 默认常以 Z 为朝上轴；若模型指定 zUp 则旋转到 Y-up
        if (modelConfig.zUp !== false) {
          geometry.rotateX(-Math.PI / 2);
        }
        const material = new THREE.MeshStandardMaterial({
          color: modelConfig.color ? new THREE.Color(modelConfig.color) : 0xd6d4cd,
          roughness: 0.42,
          metalness: 0.18,
          flatShading: false
        });
        const mesh = new THREE.Mesh(geometry, material);
        modelRoot = new THREE.Group();
        modelRoot.add(mesh);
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
  }

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
  if (resizeObserver) {
    resizeObserver.observe(containerEl);
  }

  function animate() {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
  }

  initLoad();
  animate();

  return {
    resetView() {
      if (disposed) return;
      camera.position.copy(initialCamPos);
      controls.target.copy(initialTarget);
      controls.update();
    },
    toggleWireframe() {
      if (disposed) return false;
      wireframeEnabled = !wireframeEnabled;
      applyWireframe(wireframeEnabled);
      return wireframeEnabled;
    },
    toggleAutoRotate() {
      if (disposed) return false;
      autoRotateEnabled = !autoRotateEnabled;
      controls.autoRotate = autoRotateEnabled;
      return autoRotateEnabled;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      controls.dispose();
      disposeObject3D(modelRoot);
      disposeObject3D(floorRing);
      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode === containerEl) {
        containerEl.removeChild(renderer.domElement);
      }
      containerEl.innerHTML = '';
    }
  };
}
