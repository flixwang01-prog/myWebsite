import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { sharedUniforms } from './materials.js';
import { createAnimeGradePass } from './colorGrading.js';
import { createEnvironment } from './environment.js';
import { createBaseAndWater } from './baseAndWater.js';
import { createBuildingExterior } from './buildingExterior.js';
import { createBuildingInterior } from './buildingInterior.js';
import { createBanyanTree } from './banyanTree.js';
import { createStreetProps } from './streetProps.js';
import { createWildlifeAndFx } from './wildlifeAndFx.js';
import { createCinemaDirector } from './cinemaDirector.js';
import { createAudioEngine } from './audioEngine.js';

export function createDioramaApp({ mode = 'orbit' } = {}) {
  const params = new URLSearchParams(window.location.search);
  const isRecord = mode === 'cinema' && params.get('record') === '1';

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: isRecord,
  });
  const pixelRatio = isRecord ? 1 : Math.min(window.devicePixelRatio, 2);
  const viewW = isRecord ? 1920 : window.innerWidth;
  const viewH = isRecord ? 1080 : window.innerHeight;
  sharedUniforms.uAspect.value = viewW / viewH;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(viewW, viewH, !isRecord);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    36,
    viewW / viewH,
    0.2,
    260
  );
  camera.position.set(27.5, 19.2, 27.5);

  const rtWidth = Math.floor(viewW * pixelRatio);
  const rtHeight = Math.floor(viewH * pixelRatio);
  const renderTarget = new THREE.WebGLRenderTarget(rtWidth, rtHeight, {
    type: THREE.HalfFloatType,
    samples: 4,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(viewW, viewH),
    0.18,
    0.42,
    0.87
  );
  composer.addPass(bloomPass);

  const gradePass = createAnimeGradePass();
  composer.addPass(gradePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  // Assemble Diorama Subsystems
  const envSystem = createEnvironment(scene);
  const baseSystem = createBaseAndWater(scene);
  const extSystem = createBuildingExterior(scene);
  const intSystem = createBuildingInterior(scene);
  const treeSystem = createBanyanTree(scene);
  const streetSystem = createStreetProps(scene);
  const wildlifeSystem = createWildlifeAndFx(scene, {
    dripPoints: [...extSystem.dripPoints, ...treeSystem.dripPoints],
    powerLinePerches: streetSystem.powerLinePerches,
    trafficLightFx: streetSystem.trafficLightFx,
    triggerRipple: baseSystem.triggerRipple,
  });

  let controls = null;
  let director = null;
  let audioEngine = null;
  let elapsedTime = 0;
  let fixedTimeMode = false;
  let lastCinemaTime = 0;

  if (mode === 'orbit') {
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(-0.6, 5.1, -0.6);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 6.5;
    controls.maxDistance = 56.0;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI * 0.62;

    if (params.has('pos')) {
      const p = params.get('pos').split(',').map(Number);
      if (p.length === 3 && p.every(Number.isFinite)) {
        camera.position.set(p[0], p[1], p[2]);
      }
    }
    if (params.has('target')) {
      const tg = params.get('target').split(',').map(Number);
      if (tg.length === 3 && tg.every(Number.isFinite)) {
        controls.target.set(tg[0], tg[1], tg[2]);
      }
    }
    if (params.has('t')) {
      const tVal = Number(params.get('t'));
      if (Number.isFinite(tVal)) {
        elapsedTime = tVal;
        fixedTimeMode = true;
      }
    }
    controls.update();
  } else {
    director = createCinemaDirector(camera, gradePass);
    audioEngine = createAudioEngine();

    if (params.has('t') && !isRecord) {
      const tVal = Number(params.get('t'));
      if (Number.isFinite(tVal)) {
        elapsedTime = tVal;
        fixedTimeMode = true;
      }
    }
    director.evaluate(elapsedTime);
  }

  function onResize() {
    if (isRecord) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    sharedUniforms.uAspect.value = w / h;
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
  }
  window.addEventListener('resize', onResize);

  function renderFrame(dt) {
    if (mode === 'orbit') {
      if (!fixedTimeMode) elapsedTime += dt;
      controls.target.x = THREE.MathUtils.clamp(controls.target.x, -7, 7);
      controls.target.z = THREE.MathUtils.clamp(controls.target.z, -7, 7);
      controls.target.y = THREE.MathUtils.clamp(controls.target.y, -1, 10);
      controls.update();
    } else {
      if (fixedTimeMode) {
        dt = 0.016;
      } else if (audioEngine && audioEngine.isPlaying()) {
        const audioT = audioEngine.getElapsed();
        dt = Math.max(0, audioT - lastCinemaTime);
        lastCinemaTime = audioT;
        elapsedTime = Math.min(audioT, director.duration);
      } else {
        dt = 0;
      }
      director.evaluate(elapsedTime);
    }

    sharedUniforms.uTime.value = elapsedTime;
    envSystem.update(elapsedTime);
    baseSystem.update(elapsedTime);
    extSystem.update(elapsedTime);
    intSystem.update(elapsedTime);
    treeSystem.update(elapsedTime);
    streetSystem.update(elapsedTime);
    wildlifeSystem.update(elapsedTime, dt, mode === 'cinema' ? { enabled: true } : null);

    composer.render();
  }

  // Silent inspection API (zero DOM UI)
  window.__diorama = {
    setCamera(pos, target) {
      if (!controls) return;
      camera.position.set(pos[0], pos[1], pos[2]);
      controls.target.set(target[0], target[1], target[2]);
      controls.update();
      renderFrame(0.016);
    },
    setTime(t) {
      elapsedTime = t;
      fixedTimeMode = true;
      renderFrame(0.016);
    },
    getBounds() {
      const box = new THREE.Box3();
      for (const sys of [
        baseSystem.group,
        extSystem.group,
        intSystem.group,
        treeSystem.group,
        streetSystem.group,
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
        mode,
        childrenCount: document.body.children.length,
        canvasWidth: renderer.domElement.width,
        canvasHeight: renderer.domElement.height,
        cameraPos: camera.position.toArray(),
        time: elapsedTime,
      };
    },
  };

  // Recording helper (for both ?record=1 automation and interactive 'E' export)
  async function recordShowcase({ uploadToServer = false, downloadBlob = false } = {}) {
    if (!audioEngine || !director) return;

    const mimeCandidates = [
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';

    // Warm up shaders & render pipeline before capturing frame 0
    elapsedTime = 0;
    lastCinemaTime = 0;
    fixedTimeMode = true;
    for (let i = 0; i < 20; i++) {
      renderFrame(0.016);
      await new Promise((r) => requestAnimationFrame(r));
    }

    audioEngine.stopAndReset();
    lastCinemaTime = 0;
    elapsedTime = 0;
    fixedTimeMode = false;

    const canvasStream = renderer.domElement.captureStream(30);
    const audioStream = audioEngine.getMediaStream();
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioStream.getAudioTracks(),
    ]);

    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 12000000,
      audioBitsPerSecond: 192000,
    });
    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const stopped = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    recorder.start(500);
    await audioEngine.start();

    await new Promise((resolve) => {
      function checkEnd() {
        if (audioEngine.getElapsed() >= director.duration + 0.2) {
          resolve();
        } else {
          requestAnimationFrame(checkEnd);
        }
      }
      requestAnimationFrame(checkEnd);
    });

    recorder.stop();
    await stopped;
    await audioEngine.pause();

    const blob = new Blob(chunks, { type: mimeType });

    if (uploadToServer) {
      const resp = await fetch('/save-video', {
        method: 'POST',
        headers: { 'Content-Type': mimeType },
        body: blob,
      });
      if (!resp.ok) {
        throw new Error('Failed to upload MP4: ' + resp.status);
      }
      console.log('RECORD_SAVED:' + blob.size);
    }

    if (downloadBlob) {
      const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `reclaimed_street_corner_showcase.${ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }

    return blob;
  }

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    renderFrame(dt);

    if (mode === 'cinema' && !fixedTimeMode && !isRecord && audioEngine && audioEngine.isPlaying()) {
      if (audioEngine.getElapsed() >= director.duration + 0.1) {
        audioEngine.stopAndReset();
        elapsedTime = 0;
        lastCinemaTime = 0;
        audioEngine.start();
      }
    }
  }
  animate();

  return {
    renderer,
    scene,
    camera,
    gradePass,
    director,
    audioEngine,
    isRecord,
    hasStaticTime: fixedTimeMode,
    resetCinema() {
      if (!audioEngine || !director) return;
      audioEngine.stopAndReset();
      elapsedTime = 0;
      lastCinemaTime = 0;
      fixedTimeMode = false;
      audioEngine.start();
    },
    recordShowcase,
  };
}
