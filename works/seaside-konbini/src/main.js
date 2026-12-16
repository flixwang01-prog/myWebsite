import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { createEnvironment } from './environment.js';
import { createTerrainAndSea } from './terrainAndSea.js';
import { createStoreExterior } from './storeExterior.js';
import { createStoreInterior } from './storeInterior.js';
import { createStreetAndProps } from './streetAndProps.js';
import { createSeasideProps } from './seasideProps.js';

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  36,
  window.innerWidth / window.innerHeight,
  0.2,
  320
);
camera.position.set(22.5, 15.2, 23.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0.0, 1.0, 0.2);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 6.5;
controls.maxDistance = 54.0;
controls.minPolarAngle = 0.14;
controls.maxPolarAngle = Math.PI * 0.54;
controls.update();

// Multisampled EffectComposer with restrained anime dusk bloom
const pixelRatio = renderer.getPixelRatio();
const rtWidth = Math.floor(window.innerWidth * pixelRatio);
const rtHeight = Math.floor(window.innerHeight * pixelRatio);
const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
  type: THREE.HalfFloatType,
  samples: 4,
});

const composer = new EffectComposer(renderer, renderTarget);
const renderPass = new RenderPass(scene, camera);
composer.addPass(renderPass);

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.23,
  0.38,
  0.88
);
composer.addPass(bloomPass);

const outputPass = new OutputPass();
composer.addPass(outputPass);

// Assemble Diorama Subsystems
const envSystem = createEnvironment(scene);
const terrainSystem = createTerrainAndSea(scene);
const storeExteriorSystem = createStoreExterior(scene);
const storeInteriorSystem = createStoreInterior(scene);
const streetSystem = createStreetAndProps(scene);
const seasideSystem = createSeasideProps(scene);

// Handle Viewport Resize
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
}
window.addEventListener('resize', onResize);

// Silent inspection API for multi-angle verification (zero UI)
window.__diorama = {
  setCamera(pos, target) {
    camera.position.set(pos[0], pos[1], pos[2]);
    controls.target.set(target[0], target[1], target[2]);
    controls.update();
    renderFrame(0.016);
  },
  getBounds() {
    const box = new THREE.Box3();
    for (const sys of [
      terrainSystem.group,
      storeExteriorSystem.group,
      storeInteriorSystem.group,
      streetSystem.group,
      seasideSystem.group,
    ]) {
      box.expandByObject(sys);
    }
    return {
      min: [box.min.x, box.min.y, box.min.z],
      max: [box.max.x, box.max.y, box.max.z],
    };
  },
  getStatus() {
    return {
      childrenCount: document.body.children.length,
      canvasWidth: renderer.domElement.width,
      canvasHeight: renderer.domElement.height,
      cameraPos: camera.position.toArray(),
      target: controls.target.toArray(),
    };
  },
};

const clock = new THREE.Clock();
let elapsedTime = 0;

function renderFrame(dt) {
  elapsedTime += dt;

  // Clamp OrbitControls pan target neatly around diorama
  controls.target.x = THREE.MathUtils.clamp(controls.target.x, -8, 8);
  controls.target.z = THREE.MathUtils.clamp(controls.target.z, -8, 8);
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, -0.5, 6);
  controls.update();

  envSystem.update(elapsedTime);
  const { dripPulse } = storeExteriorSystem.update(elapsedTime, dt);
  storeInteriorSystem.update(elapsedTime, dt);
  streetSystem.update(elapsedTime);
  const { lighthouseAngle } = seasideSystem.update(elapsedTime);
  terrainSystem.update(elapsedTime, { dripPulse, lighthouseAngle });

  composer.render();
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  renderFrame(dt);
}

animate();
