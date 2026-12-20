/**
 * UNIT FW-01 背景音乐引擎
 * - 当 SITE_CONFIG.bgm.src 配置了音频路径时，使用 <audio> 循环播放自定义音频并平滑淡入淡出。
 * - 默认（src 为空）使用纯 Web Audio API 合成温暖、克制的 Lo-Fi / 工业控制台氛围配乐（零外部依赖）。
 * - 支持视频播放时自动压低/暂停背景音乐（ducking），视频结束后平滑恢复。
 */

const STEP_BEATS = 0.5; // eighth note
const BPM = 68;
const STEP_SEC = (60 / BPM) * STEP_BEATS;
const LOOP_STEPS = 64; // 8 bars of 4/4 (8 * 8 eighth-note steps)

// 8-bar warm studio progression (Fmaj7 -> Em7 -> Dm9 -> Cmaj9 -> Fmaj7 -> G6 -> Am9 -> G9sus4)
const CHORDS = [
  { step: 0, bass: 41, notes: [53, 57, 60, 64] },  // Fmaj7
  { step: 8, bass: 40, notes: [52, 55, 59, 62] },  // Em7
  { step: 16, bass: 38, notes: [50, 53, 57, 64] }, // Dm9
  { step: 24, bass: 36, notes: [48, 52, 55, 62] }, // Cmaj9
  { step: 32, bass: 41, notes: [53, 57, 60, 64] }, // Fmaj7
  { step: 40, bass: 43, notes: [55, 59, 62, 64] }, // G6
  { step: 48, bass: 45, notes: [52, 55, 59, 64] }, // Am9
  { step: 56, bass: 43, notes: [53, 57, 60, 62] }  // G9sus4
];

// Sparse, crystalline celesta/kalimba motif across the 64 eighth-note steps
const MELODY = new Map([
  [2, { midi: 72, dur: 2.2, vel: 0.42 }],
  [5, { midi: 76, dur: 1.8, vel: 0.36 }],
  [10, { midi: 74, dur: 2.4, vel: 0.38 }],
  [14, { midi: 71, dur: 1.6, vel: 0.32 }],
  [18, { midi: 72, dur: 2.0, vel: 0.4 }],
  [21, { midi: 69, dur: 1.8, vel: 0.34 }],
  [26, { midi: 67, dur: 2.8, vel: 0.36 }],
  [30, { midi: 72, dur: 1.6, vel: 0.3 }],
  [34, { midi: 76, dur: 2.2, vel: 0.42 }],
  [37, { midi: 79, dur: 2.0, vel: 0.36 }],
  [42, { midi: 76, dur: 2.2, vel: 0.38 }],
  [45, { midi: 74, dur: 1.8, vel: 0.34 }],
  [50, { midi: 72, dur: 2.4, vel: 0.4 }],
  [54, { midi: 76, dur: 1.8, vel: 0.34 }],
  [58, { midi: 74, dur: 2.6, vel: 0.38 }],
  [62, { midi: 72, dur: 2.0, vel: 0.3 }]
]);

const CHORD_MAP = new Map(CHORDS.map((c) => [c.step, c]));

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function createReverbIR(ac, durationSec = 2.6) {
  const len = Math.floor(ac.sampleRate * durationSec);
  const ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const decay = Math.pow(1 - i / len, 2.8);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.78 + white * 0.22;
      data[i] = lp * decay * 0.55;
    }
  }
  return ir;
}

export function createBgmEngine(options = {}) {
  const customSrc = typeof options.src === 'string' ? options.src.trim() : '';
  const baseVolume = Math.max(0.05, Math.min(1, Number(options.volume) || 0.85));

  let isPlaying = false;
  let isDucked = false;
  let useAudioEl = Boolean(customSrc);

  // HTMLAudioElement mode state
  let audioEl = null;
  let fadeRaf = 0;

  // Web Audio synth mode state
  let ctx = null;
  let masterGain = null;
  let dryBus = null;
  let wetBus = null;
  let reverbNode = null;
  let schedulerTimer = 0;
  let nextStepTime = 0;
  let currentStep = 0;
  let pauseTimer = 0;

  function effectiveVolume() {
    if (!isPlaying) return 0;
    return isDucked ? baseVolume * 0.14 : baseVolume;
  }

  /* ------------------------------------------------------------------------
     Custom <audio> file mode
     ------------------------------------------------------------------------ */
  function rampAudioElVolume(targetVol, durationMs, onDone) {
    if (!audioEl) return;
    if (fadeRaf) cancelAnimationFrame(fadeRaf);
    const startVol = audioEl.volume;
    const t0 = performance.now();

    function tick(now) {
      const t = Math.min(1, (now - t0) / Math.max(16, durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      audioEl.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));
      if (t < 1) {
        fadeRaf = requestAnimationFrame(tick);
      } else {
        fadeRaf = 0;
        if (onDone) onDone();
      }
    }
    fadeRaf = requestAnimationFrame(tick);
  }

  function ensureAudioEl() {
    if (audioEl) return audioEl;
    audioEl = new Audio(customSrc);
    audioEl.loop = true;
    audioEl.preload = 'auto';
    audioEl.volume = 0;
    return audioEl;
  }

  /* ------------------------------------------------------------------------
     Web Audio procedural ambient synth mode
     ------------------------------------------------------------------------ */
  function ensureAudioContext() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 16;
    comp.ratio.value = 2.8;
    comp.attack.value = 0.01;
    comp.release.value = 0.22;

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.95;

    wetBus = ctx.createGain();
    wetBus.gain.value = 0.62;

    reverbNode = ctx.createConvolver();
    reverbNode.buffer = createReverbIR(ctx, 2.6);

    dryBus.connect(masterGain);
    reverbNode.connect(wetBus);
    wetBus.connect(masterGain);
    masterGain.connect(comp);
    comp.connect(ctx.destination);

    return ctx;
  }

  function routeVoice(node, dryAmt = 0.85, wetAmt = 0.45) {
    const gDry = ctx.createGain();
    gDry.gain.value = dryAmt;
    node.connect(gDry);
    gDry.connect(dryBus);

    const gWet = ctx.createGain();
    gWet.gain.value = wetAmt;
    node.connect(gWet);
    gWet.connect(reverbNode);
  }

  function playRhodesNote(time, midi, dur, vel = 0.34) {
    const freq = midiToFreq(midi);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(2200, time);
    lpf.frequency.exponentialRampToValueAtTime(650, time + Math.min(dur, 2.8));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.44, time + 0.035);
    env.gain.exponentialRampToValueAtTime(vel * 0.2, time + Math.min(dur * 0.65, 1.8));
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.25);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, time);
    osc2.detune.setValueAtTime(3.5, time);

    const g2 = ctx.createGain();
    g2.gain.value = 0.16;

    osc1.connect(lpf);
    osc2.connect(g2);
    g2.connect(lpf);
    lpf.connect(env);
    routeVoice(env, 0.82, 0.54);

    osc1.start(time);
    osc2.start(time);
    const stopAt = time + dur + 0.32;
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  function playWarmBass(time, midi, dur) {
    const freq = midiToFreq(midi);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(320, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(0.36, time + 0.08);
    env.gain.exponentialRampToValueAtTime(0.22, time + dur * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.2);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(freq, time);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.68;

    osc.connect(lpf);
    sub.connect(subGain);
    subGain.connect(lpf);
    lpf.connect(env);
    routeVoice(env, 0.94, 0.16);

    osc.start(time);
    sub.start(time);
    const stopAt = time + dur + 0.26;
    osc.stop(stopAt);
    sub.stop(stopAt);
  }

  function playBellPluck(time, midi, dur, vel = 0.36) {
    const freq = midiToFreq(midi);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(3400, time);
    lpf.frequency.exponentialRampToValueAtTime(1000, time + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(vel * 0.38, time + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 3, time);
    const ovGain = ctx.createGain();
    ovGain.gain.setValueAtTime(0.08, time);
    ovGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.28);

    osc.connect(lpf);
    overtone.connect(ovGain);
    ovGain.connect(lpf);
    lpf.connect(env);
    routeVoice(env, 0.55, 0.72);

    osc.start(time);
    overtone.start(time);
    const stopAt = time + dur + 0.1;
    osc.stop(stopAt);
    overtone.stop(stopAt);
  }

  function scheduleStep(stepIndex, time) {
    const chord = CHORD_MAP.get(stepIndex);
    if (chord) {
      const barDur = STEP_SEC * 7.6;
      playWarmBass(time, chord.bass, barDur);
      chord.notes.forEach((midi, idx) => {
        // Gentle strummed onset for organic feel
        playRhodesNote(time + idx * 0.028, midi, barDur, 0.34 - idx * 0.03);
      });
    }

    const note = MELODY.get(stepIndex);
    if (note) {
      playBellPluck(time, note.midi, note.dur, note.vel);
    }
  }

  function schedulerTick() {
    if (!ctx || !isPlaying) return;
    const lookahead = 0.26;
    while (nextStepTime < ctx.currentTime + lookahead) {
      scheduleStep(currentStep, nextStepTime);
      nextStepTime += STEP_SEC;
      currentStep = (currentStep + 1) % LOOP_STEPS;
    }
  }

  function rampSynthGain(target, durationSec) {
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    const safeTarget = Math.max(0.0001, target);
    masterGain.gain.cancelScheduledValues(now);
    masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
    masterGain.gain.linearRampToValueAtTime(safeTarget, now + durationSec);
  }

  async function startSynth() {
    const ac = ensureAudioContext();
    if (!ac) return false;
    if (pauseTimer) {
      clearTimeout(pauseTimer);
      pauseTimer = 0;
    }
    if (ac.state === 'suspended') {
      await ac.resume();
    }
    nextStepTime = ac.currentTime + 0.05;
    schedulerTick();
    if (!schedulerTimer) {
      schedulerTimer = window.setInterval(schedulerTick, 110);
    }
    rampSynthGain(effectiveVolume(), 0.45);
    return true;
  }

  function stopSynth() {
    if (schedulerTimer) {
      clearInterval(schedulerTimer);
      schedulerTimer = 0;
    }
    if (ctx && masterGain) {
      rampSynthGain(0.0001, 0.28);
      if (pauseTimer) clearTimeout(pauseTimer);
      pauseTimer = window.setTimeout(() => {
        if (!isPlaying && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
        pauseTimer = 0;
      }, 320);
    }
  }

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */
  async function play() {
    if (isPlaying) return true;
    isPlaying = true;

    if (useAudioEl) {
      try {
        const el = ensureAudioEl();
        await el.play();
        rampAudioElVolume(effectiveVolume(), 420);
        return true;
      } catch (err) {
        // Fallback to built-in Web Audio synth if custom audio fails to load
        console.warn('[bgmEngine] Custom audio unavailable, falling back to synth:', err);
        useAudioEl = false;
      }
    }

    try {
      return await startSynth();
    } catch (err) {
      isPlaying = false;
      console.warn('[bgmEngine] Unable to start audio:', err);
      return false;
    }
  }

  function pause() {
    if (!isPlaying) return;
    isPlaying = false;

    if (useAudioEl && audioEl) {
      rampAudioElVolume(0, 260, () => {
        if (!isPlaying && audioEl) audioEl.pause();
      });
      return;
    }

    stopSynth();
  }

  async function toggle() {
    if (isPlaying) {
      pause();
      return false;
    }
    return await play();
  }

  function setDucked(ducked) {
    const next = Boolean(ducked);
    if (isDucked === next) return;
    isDucked = next;
    if (!isPlaying) return;

    if (useAudioEl && audioEl) {
      rampAudioElVolume(effectiveVolume(), 260);
    } else if (ctx && masterGain) {
      rampSynthGain(effectiveVolume(), 0.28);
    }
  }

  return {
    play,
    pause,
    toggle,
    setDucked,
    isPlaying: () => isPlaying
  };
}
