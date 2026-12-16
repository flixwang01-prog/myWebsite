import * as THREE from 'three';

function easeInOutCubic(x) {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(x) {
  const t = THREE.MathUtils.clamp(x, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

/**
 * 7-shot 45.0s choreographed cinema timeline synced to 15 bars at 80 BPM (3.0s / bar).
 */
export function createCinemaDirector(camera, gradePass) {
  const duration = 45.0;

  const shots = [
    // Shot 1 (0.0 - 6.0s): Grand Establishing Reveal
    {
      start: 0.0,
      end: 6.0,
      ease: easeOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(33.5, 24.5, 31.5),
        new THREE.Vector3(29.5, 20.8, 29.2),
        new THREE.Vector3(28.2, 19.8, 28.2),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.6, 6.2, -0.6),
        new THREE.Vector3(-0.6, 5.9, -0.6),
      ]),
      fov0: 37,
      fov1: 38,
      warmth0: 0.02,
      warmth1: 0.04,
      sat: 1.12,
      contrast: 1.06,
    },
    // Shot 2 (6.0 - 12.0s): Cutaway Plinth & Hanging Roots Low Glide
    {
      start: 6.0,
      end: 12.0,
      ease: easeInOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(14.2, 0.3, 17.4),
        new THREE.Vector3(16.8, 1.2, 15.8),
        new THREE.Vector3(17.2, 2.9, 12.4),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.5, -0.9, 1.8),
        new THREE.Vector3(0.2, -0.5, 1.0),
        new THREE.Vector3(-0.8, 1.2, 2.0),
      ]),
      fov0: 34,
      fov1: 33,
      warmth0: -0.04,
      warmth1: -0.02,
      sat: 1.14,
      contrast: 1.07,
    },
    // Shot 3 (12.0 - 18.0s): Street Corner Macro Tracking — Car Wildflowers & Crystal Pond
    {
      start: 12.0,
      end: 18.0,
      ease: easeInOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-6.8, 3.6, 13.6),
        new THREE.Vector3(1.8, 3.8, 14.4),
        new THREE.Vector3(10.6, 4.6, 12.6),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.4, 1.1, 6.0),
        new THREE.Vector3(1.8, 0.7, 5.4),
        new THREE.Vector3(5.0, 0.1, 5.3),
      ]),
      fov0: 32,
      fov1: 31,
      warmth0: 0.04,
      warmth1: 0.06,
      sat: 1.16,
      contrast: 1.06,
    },
    // Shot 4 (18.0 - 24.0s): Nostalgic Props & Residual-Power Traffic Light Flicker
    {
      start: 18.0,
      end: 24.0,
      ease: easeInOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.2, 1.8, 10.2),
        new THREE.Vector3(4.8, 3.4, 11.0),
        new THREE.Vector3(7.8, 4.8, 11.4),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.8, 1.4, 2.2),
        new THREE.Vector3(0.4, 2.8, 2.4),
        new THREE.Vector3(2.2, 4.2, 2.5),
      ]),
      fov0: 32,
      fov1: 34,
      warmth0: 0.06,
      warmth1: 0.10,
      sat: 1.14,
      contrast: 1.08,
    },
    // Shot 5 (24.0 - 33.0s): Secret-Base Interior Push-In through Open Front Doorway
    {
      start: 24.0,
      end: 33.0,
      ease: easeInOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(1.4, 2.05, 5.2),
        new THREE.Vector3(-0.45, 1.85, 2.6),
        new THREE.Vector3(-0.95, 1.75, 0.7),
        new THREE.Vector3(-2.15, 1.65, -0.05),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2.8, 1.5, -1.8),
        new THREE.Vector3(-3.4, 1.45, -2.2),
        new THREE.Vector3(-3.9, 1.35, -2.55),
        new THREE.Vector3(-4.25, 1.2, -2.8),
      ]),
      fov0: 38,
      fov1: 36,
      warmth0: 0.14,
      warmth1: 0.20,
      sat: 1.18,
      contrast: 1.07,
    },
    // Shot 6 (33.0 - 39.0s): Back-Right Overpass, Graffiti & Bird Flight Crane Rise
    {
      start: 33.0,
      end: 39.0,
      ease: easeInOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(16.4, 5.2, -13.8),
        new THREE.Vector3(18.6, 9.6, -13.2),
        new THREE.Vector3(19.4, 14.2, -10.8),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.8, 3.6, -3.4),
        new THREE.Vector3(0.4, 5.8, -2.6),
        new THREE.Vector3(-1.5, 8.6, -2.0),
      ]),
      fov0: 35,
      fov1: 36,
      warmth0: 0.08,
      warmth1: 0.12,
      sat: 1.14,
      contrast: 1.06,
    },
    // Shot 7 (39.0 - 45.0s): Grand Golden-Hour Pull-Back & Final Fade
    {
      start: 39.0,
      end: 45.0,
      ease: easeInOutCubic,
      posCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(24.5, 17.8, 26.8),
        new THREE.Vector3(28.5, 19.8, 28.6),
        new THREE.Vector3(31.5, 21.5, 30.0),
      ]),
      targetCurve: new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.6, 5.5, -0.6),
        new THREE.Vector3(-0.6, 5.8, -0.6),
      ]),
      fov0: 37,
      fov1: 38,
      warmth0: 0.12,
      warmth1: 0.16,
      sat: 1.15,
      contrast: 1.06,
    },
  ];

  const tmpPos = new THREE.Vector3();
  const tmpTarget = new THREE.Vector3();

  function evaluate(rawT) {
    const t = THREE.MathUtils.clamp(rawT, 0, duration);
    let active = shots[shots.length - 1];
    for (let i = 0; i < shots.length; i++) {
      if (t >= shots[i].start && t <= shots[i].end) {
        active = shots[i];
        break;
      }
    }

    const u = active.ease((t - active.start) / Math.max(active.end - active.start, 0.001));
    active.posCurve.getPoint(u, tmpPos);
    active.targetCurve.getPoint(u, tmpTarget);

    // Subtle organic handheld breath
    tmpPos.x += Math.sin(t * 0.72) * 0.032;
    tmpPos.y += Math.cos(t * 0.58) * 0.028;

    camera.position.copy(tmpPos);
    camera.lookAt(tmpTarget);
    camera.fov = THREE.MathUtils.lerp(active.fov0, active.fov1, u);
    camera.updateProjectionMatrix();

    // Grade uniforms
    const ufm = gradePass.uniforms;
    ufm.uWarmth.value = THREE.MathUtils.lerp(active.warmth0, active.warmth1, u);
    ufm.uSaturation.value = active.sat;
    ufm.uContrast.value = active.contrast;
    ufm.uVignette.value = 0.24;
    ufm.uLetterbox.value = 0.092;
    ufm.uGrain.value = 0.009;

    // Fade & Sunlit Light-Leak Dissolves
    let fade = 0.0;
    let lightLeak = 0.03;

    if (t < 1.4) {
      fade = 1.0 - easeOutCubic(t / 1.4);
    } else if (t >= 23.5 && t <= 24.0) {
      const d = (t - 23.5) / 0.5;
      fade = d * 0.30;
      lightLeak = 0.04 + d * 0.32;
    } else if (t > 24.0 && t <= 24.6) {
      const d = 1.0 - (t - 24.0) / 0.6;
      fade = d * 0.30;
      lightLeak = 0.14 + d * 0.22;
    } else if (t > 24.6 && t < 33.0) {
      lightLeak = 0.14;
    } else if (t >= 38.6 && t <= 39.0) {
      const d = (t - 38.6) / 0.4;
      fade = d * 0.22;
      lightLeak = 0.05 + d * 0.26;
    } else if (t > 39.0 && t <= 39.5) {
      const d = 1.0 - (t - 39.0) / 0.5;
      fade = d * 0.22;
      lightLeak = 0.08 + d * 0.22;
    } else if (t >= 43.0) {
      fade = easeInOutCubic((t - 43.0) / 2.0);
    }

    ufm.uFade.value = fade;
    ufm.uLightLeak.value = lightLeak;
  }

  return {
    duration,
    evaluate,
  };
}
