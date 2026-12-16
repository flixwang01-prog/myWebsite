import * as THREE from 'three';
import { createToonMaterial } from './materials.js';

export function createWildlifeAndFx(scene, { dripPoints, powerLinePerches, trafficLightFx, triggerRipple }) {
  const group = new THREE.Group();
  group.name = 'wildlife_and_fx';

  // -------------------------------------------------------
  // 1. Butterflies (4) fluttering around wildflowers & bougainvillea
  // -------------------------------------------------------
  const butterflies = [];
  const bfCenters = [
    new THREE.Vector3(-2.5, 1.95, 6.1), // over car-roof wildflowers
    new THREE.Vector3(-5.5, 1.15, 3.3), // over sidewalk planter
    new THREE.Vector3(-0.2, 3.45, 2.7), // near awning bougainvillea
    new THREE.Vector3(2.5, 1.95, -1.2), // near vine-swallowed newsstand
  ];
  const bfColors = [0xffe46b, 0x8ad8f8, 0xffe46b, 0xffa8c8];

  bfCenters.forEach((center, idx) => {
    const bf = new THREE.Group();
    const wMat = createToonMaterial({
      color: bfColors[idx],
      side: THREE.DoubleSide,
      rimStrength: 0.3,
    });
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(0.11, 0.10, 0.12, 0.01);
    wingShape.quadraticCurveTo(0.08, -0.09, 0, -0.04);
    const wingGeo = new THREE.ShapeGeometry(wingShape);
    wingGeo.rotateX(-Math.PI * 0.5);

    const leftWing = new THREE.Mesh(wingGeo, wMat);
    const rightWing = new THREE.Mesh(wingGeo, wMat);
    rightWing.scale.x = -1;
    bf.add(leftWing, rightWing);
    group.add(bf);

    butterflies.push({
      mesh: bf,
      leftWing,
      rightWing,
      center,
      phase: idx * 1.7,
      rx: 0.75 + (idx % 2) * 0.25,
      rz: 0.65 + (idx % 2) * 0.2,
    });
  });

  // -------------------------------------------------------
  // 2. Dragonflies (3) hovering & darting over street pond reeds
  // -------------------------------------------------------
  const dragonflies = [];
  const dfColors = [0x45c8b6, 0x62b4e8, 0xe8a64c];
  for (let i = 0; i < 3; i++) {
    const df = new THREE.Group();
    const bodyMat = createToonMaterial({ color: dfColors[i], glossy: 0.5 });
    const wingMat = new THREE.MeshBasicMaterial({
      color: 0xe6f9ff,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });

    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.008, 0.22, 6), bodyMat);
    tail.rotation.x = Math.PI * 0.5;
    df.add(tail);

    const wings = [];
    [-1, 1].forEach((s) => {
      [0.03, -0.02].forEach((oz) => {
        const wg = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.035), wingMat);
        wg.rotation.x = -Math.PI * 0.5;
        wg.position.set(s * 0.075, 0.01, oz);
        df.add(wg);
        wings.push({ mesh: wg, side: s });
      });
    });

    group.add(df);
    dragonflies.push({
      mesh: df,
      wings,
      phase: i * 2.1,
    });
  }

  // -------------------------------------------------------
  // 3. Small Birds (3) perching on vine power lines & arcing overhead
  // -------------------------------------------------------
  const birds = [];
  const birdColors = [0x8eb868, 0xa88664, 0x7cb678]; // Japanese mejiro & suzume palette
  const perches = powerLinePerches.length > 0
    ? powerLinePerches
    : [new THREE.Vector3(3.2, 6.8, 0.5), new THREE.Vector3(-1.5, 6.2, 2.0), new THREE.Vector3(4.5, 7.1, -0.2)];

  for (let i = 0; i < 3; i++) {
    const bGrp = new THREE.Group();
    const bMat = createToonMaterial({ color: birdColors[i], steps: 2 });
    const bellyMat = createToonMaterial({ color: 0xf4efdc, steps: 2 });
    const beakMat = createToonMaterial({ color: 0xe6a642 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), bMat);
    body.scale.set(0.85, 0.9, 1.35);
    bGrp.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bellyMat);
    belly.position.set(0, -0.03, 0.02);
    bGrp.add(belly);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 8), bMat);
    head.position.set(0, 0.08, 0.10);
    bGrp.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.07, 4), beakMat);
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.07, 0.19);
    bGrp.add(beak);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.14), bMat);
    tail.position.set(0, 0.02, -0.16);
    tail.rotation.x = 0.28;
    bGrp.add(tail);

    const wingGeo = new THREE.BoxGeometry(0.18, 0.015, 0.10);
    wingGeo.translate(0.09, 0, 0);
    const leftWing = new THREE.Mesh(wingGeo, bMat);
    leftWing.position.set(0.04, 0.03, 0);
    const rightWing = new THREE.Mesh(wingGeo, bMat);
    rightWing.scale.x = -1;
    rightWing.position.set(-0.04, 0.03, 0);
    bGrp.add(leftWing, rightWing);

    const startIdx = i % perches.length;
    bGrp.position.copy(perches[startIdx]);
    group.add(bGrp);

    birds.push({
      mesh: bGrp,
      head,
      tail,
      leftWing,
      rightWing,
      state: i === 2 ? 'flying' : 'perched',
      stateTimer: 4.0 + i * 3.8,
      perchIdx: startIdx,
      flightProgress: 0,
      flightDuration: 4.2,
      flightCurve: null,
    });
  }

  function launchBird(b) {
    const p0 = perches[b.perchIdx];
    const nextIdx = (b.perchIdx + 1 + Math.floor(Math.random() * (perches.length - 1))) % perches.length;
    const p3 = perches[nextIdx];
    const p1 = new THREE.Vector3(-1.5 + Math.random() * 5.0, 9.5 + Math.random() * 2.5, 4.5);
    const p2 = new THREE.Vector3(3.5 + Math.random() * 3.0, 10.2 + Math.random() * 2.0, -2.5);
    b.flightCurve = new THREE.CatmullRomCurve3([p0.clone(), p1, p2, p3.clone()]);
    b.perchIdx = nextIdx;
    b.flightProgress = 0;
    b.state = 'flying';
  }
  launchBird(birds[2]);

  // -------------------------------------------------------
  // 4. Water Droplets from Leaf Tips & Broken Concrete Eaves
  // -------------------------------------------------------
  const dropletMat = new THREE.MeshBasicMaterial({
    color: 0xdffcf7,
    transparent: true,
    opacity: 0.85,
  });
  const droplets = dripPoints.map((dp, idx) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.038, 6, 6), dropletMat);
    mesh.scale.set(0.85, 1.35, 0.85);
    group.add(mesh);
    return {
      mesh,
      startPos: new THREE.Vector3(...dp.pos),
      targetY: dp.targetY,
      isIndoor: dp.isIndoor,
      period: 3.4 + (idx % 3) * 1.1,
      offset: idx * 0.85,
      triggeredCycle: -1,
    };
  });

  const cinemaArcs = [
    new THREE.CatmullRomCurve3([
      perches[0].clone().add(new THREE.Vector3(0, 0.09, 0)),
      new THREE.Vector3(5.8, 7.6, -2.2),
      new THREE.Vector3(4.2, 9.2, -5.0),
      new THREE.Vector3(1.5, 10.6, -3.2),
      perches[2 % perches.length].clone().add(new THREE.Vector3(0, 0.09, 0)),
    ]),
    new THREE.CatmullRomCurve3([
      perches[1 % perches.length].clone().add(new THREE.Vector3(0, 0.09, 0)),
      new THREE.Vector3(4.6, 7.9, -1.6),
      new THREE.Vector3(2.8, 9.8, -4.4),
      new THREE.Vector3(-0.2, 11.2, -2.8),
      perches[3 % perches.length].clone().add(new THREE.Vector3(0, 0.09, 0)),
    ]),
  ];
  const firedCinemaRipples = new Set();
  const cinemaDripEvents = [
    { time: 13.5, x: 4.8, z: 5.2, isIndoor: false },
    { time: 15.8, x: 5.5, z: 5.6, isIndoor: false },
    { time: 26.2, x: -2.2, z: -0.9, isIndoor: true },
    { time: 28.6, x: -0.9, z: -1.4, isIndoor: true },
    { time: 30.8, x: -2.6, z: -0.5, isIndoor: true },
  ];

  scene.add(group);

  return {
    group,
    update(t, dt, cinemaCues = null) {
      // Butterflies
      for (const bf of butterflies) {
        const a = t * 1.15 + bf.phase;
        const nx = bf.center.x + Math.sin(a) * bf.rx;
        const ny = bf.center.y + Math.sin(a * 2.3) * 0.25;
        const nz = bf.center.z + Math.sin(a * 0.7) * bf.rz;
        const dx = Math.cos(a) * bf.rx * 1.15;
        const dz = Math.cos(a * 0.7) * 0.7 * bf.rz;
        bf.mesh.position.set(nx, ny, nz);
        bf.mesh.rotation.y = Math.atan2(dx, dz);
        const flap = Math.sin(t * 16.0 + bf.phase) * 0.85;
        bf.leftWing.rotation.z = flap;
        bf.rightWing.rotation.z = -flap;
      }

      // Dragonflies (hover + nimble dart)
      for (const df of dragonflies) {
        const cycle = (t + df.phase) % 5.0;
        const dart = cycle > 3.6 ? Math.sin(((cycle - 3.6) / 1.4) * Math.PI) : 0;
        const baseA = Math.floor((t + df.phase) / 5.0) * 1.8 + df.phase;
        const x = 5.1 + Math.cos(baseA + dart * 1.2) * 1.35;
        const z = 5.4 + Math.sin(baseA + dart * 1.2) * 1.15;
        const y = 0.42 + Math.sin(t * 2.4 + df.phase) * 0.08 + dart * 0.25;
        df.mesh.position.set(x, y, z);
        df.mesh.rotation.y = -baseA - dart * 1.2;
        const flutter = Math.sin(t * 42.0 + df.phase) * 0.45;
        for (const w of df.wings) {
          w.mesh.rotation.z = w.side * flutter;
        }
      }

      // Birds
      if (cinemaCues && cinemaCues.enabled) {
        for (let idx = 0; idx < birds.length; idx++) {
          const b = birds[idx];
          if (idx < 2) {
            if (t >= 34.6 && t <= 38.6) {
              const u = THREE.MathUtils.clamp((t - 34.6) / 4.0, 0, 1);
              const arc = cinemaArcs[idx];
              const p = arc.getPoint(u);
              const tan = arc.getTangent(u);
              b.mesh.position.copy(p);
              b.mesh.lookAt(p.clone().add(tan));
              const flap = Math.sin(t * 24.0 + idx) * 0.88;
              b.leftWing.rotation.z = flap;
              b.rightWing.rotation.z = -flap;
            } else {
              const pIdx = t > 38.6 ? (idx + 2) % perches.length : idx % perches.length;
              b.mesh.position.copy(perches[pIdx]);
              b.mesh.position.y += 0.09;
              b.mesh.rotation.set(0, idx * 0.8, 0);
              b.head.rotation.y = Math.sin(t * 2.1 + idx) * 0.35;
              b.tail.rotation.x = 0.28 + Math.sin(t * 3.5 + idx) * 0.08;
              b.leftWing.rotation.z = -0.15;
              b.rightWing.rotation.z = 0.15;
            }
          } else {
            const pIdx = 4 % perches.length;
            b.mesh.position.copy(perches[pIdx]);
            b.mesh.position.y += 0.09;
            b.mesh.rotation.set(0, 1.2, 0);
            b.head.rotation.y = Math.sin(t * 1.9 + 2.0) * 0.3;
            b.leftWing.rotation.z = -0.15;
            b.rightWing.rotation.z = 0.15;
          }
        }
      } else {
        for (const b of birds) {
          if (b.state === 'perched') {
            b.stateTimer -= dt;
            b.mesh.position.copy(perches[b.perchIdx]);
            b.mesh.position.y += 0.09;
            b.head.rotation.y = Math.sin(t * 2.1 + b.perchIdx) * 0.35;
            b.tail.rotation.x = 0.28 + Math.sin(t * 3.5 + b.perchIdx) * 0.08;
            b.leftWing.rotation.z = -0.15;
            b.rightWing.rotation.z = 0.15;
            if (b.stateTimer <= 0) {
              launchBird(b);
            }
          } else {
            b.flightProgress += dt / b.flightDuration;
            if (b.flightProgress >= 1.0) {
              b.state = 'perched';
              b.stateTimer = 8.0 + Math.random() * 6.0;
              b.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
            } else {
              const p = b.flightCurve.getPoint(b.flightProgress);
              const tan = b.flightCurve.getTangent(b.flightProgress);
              b.mesh.position.copy(p);
              b.mesh.lookAt(p.clone().add(tan));
              const flap = Math.sin(t * 22.0) * 0.85;
              b.leftWing.rotation.z = flap;
              b.rightWing.rotation.z = -flap;
            }
          }
        }
      }

      // Falling water droplets + pond ripple triggers
      for (const d of droplets) {
        const localT = t + d.offset;
        const cycleIdx = Math.floor(localT / d.period);
        const phase = (localT % d.period) / d.period;
        if (phase < 0.22) {
          // Swelling droplet at tip
          d.mesh.visible = true;
          d.mesh.position.copy(d.startPos);
          const sc = 0.3 + (phase / 0.22) * 0.7;
          d.mesh.scale.set(0.85 * sc, 1.35 * sc, 0.85 * sc);
        } else {
          const fallElapsed = (phase - 0.22) * d.period;
          const y = d.startPos.y - 0.5 * 9.8 * fallElapsed * fallElapsed;
          if (y > d.targetY) {
            d.mesh.visible = true;
            d.mesh.position.set(d.startPos.x, y, d.startPos.z);
            d.mesh.scale.set(0.85, 1.45, 0.85);
          } else {
            d.mesh.visible = false;
            if (d.triggeredCycle !== cycleIdx) {
              d.triggeredCycle = cycleIdx;
              triggerRipple(d.startPos.x, d.startPos.z, d.isIndoor, 0.9);
            }
          }
        }
      }

      if (cinemaCues && cinemaCues.enabled) {
        if (t < 0.2 && firedCinemaRipples.size > 0) firedCinemaRipples.clear();
        for (let idx = 0; idx < cinemaDripEvents.length; idx++) {
          const ev = cinemaDripEvents[idx];
          if (t >= ev.time && t <= ev.time + 0.35 && !firedCinemaRipples.has(idx)) {
            firedCinemaRipples.add(idx);
            triggerRipple(ev.x, ev.z, ev.isIndoor, 1.0);
          }
        }
      }

      // Traffic Light Residual-Power Flicker
      let flicker = 0.0;
      if (cinemaCues && cinemaCues.enabled) {
        if (t >= 20.80 && t <= 20.98) flicker = 1.9;
        else if (t >= 21.15 && t <= 21.55) flicker = 2.8;
        else if (t >= 21.60 && t <= 21.72) flicker = 0.9;
      } else {
        const tlCycle = t % 15.5;
        if (tlCycle > 14.2 && tlCycle < 14.38) flicker = 1.6;
        else if (tlCycle > 14.52 && tlCycle < 14.88) flicker = 2.2;
        else if (tlCycle > 14.95 && tlCycle < 15.05) flicker = 0.75;
      }
      trafficLightFx.greenLensMat.emissiveIntensity = flicker;
      trafficLightFx.light.intensity = flicker * 0.45;
    },
  };
}
