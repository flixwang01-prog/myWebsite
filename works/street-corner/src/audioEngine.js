/**
 * Original 15-bar Japanese anime soundtrack (D Major, 80 BPM, 45.0s) &
 * scene-synchronized procedural SFX synthesized purely in Web Audio API.
 */
export function createAudioEngine() {
  let ctx = null;
  let masterGain = null;
  let reverbNode = null;
  let dryBus = null;
  let wetBus = null;
  let mediaDest = null;
  let noiseBuffer = null;

  let startAcTime = 0;
  let pausedAt = 0;
  let isPlaying = false;
  let scheduled = false;
  let activeNodes = [];

  function midiToFreq(m) {
    return 440 * Math.pow(2, (m - 69) / 12);
  }

  function createReverbIR(ac, durationSec = 2.8) {
    const len = Math.floor(ac.sampleRate * durationSec);
    const ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.6);
        const white = Math.random() * 2 - 1;
        lp = lp * 0.72 + white * 0.28;
        data[i] = lp * decay * 0.65;
      }
    }
    return ir;
  }

  function createNoiseBuffer(ac, seconds = 4.0) {
    const len = Math.floor(ac.sampleRate * seconds);
    const buf = ac.createBuffer(2, len, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.96300 * b1 + w * 0.2965164;
        b2 = 0.57000 * b2 + w * 1.0526913;
        data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.12;
      }
    }
    return buf;
  }

  function init() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx({ sampleRate: 48000 });

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.85;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.006;
    comp.release.value = 0.22;

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.78;
    wetBus = ctx.createGain();
    wetBus.gain.value = 0.44;

    reverbNode = ctx.createConvolver();
    reverbNode.buffer = createReverbIR(ctx, 2.8);

    dryBus.connect(masterGain);
    reverbNode.connect(wetBus);
    wetBus.connect(masterGain);
    masterGain.connect(comp);
    comp.connect(ctx.destination);

    mediaDest = ctx.createMediaStreamDestination();
    comp.connect(mediaDest);

    noiseBuffer = createNoiseBuffer(ctx, 4.0);
  }

  function trackNode(n) {
    activeNodes.push(n);
    return n;
  }

  function routeVoice(node, dryAmt = 1.0, wetAmt = 0.42) {
    const gDry = ctx.createGain();
    gDry.gain.value = dryAmt;
    node.connect(gDry);
    gDry.connect(dryBus);

    const gWet = ctx.createGain();
    gWet.gain.value = wetAmt;
    node.connect(gWet);
    gWet.connect(reverbNode);
  }

  // Warm Felt Piano (fundamental + soft harmonics + hammer thump)
  function playPiano(tStart, midi, dur, vel = 0.65) {
    if (tStart < 0) return;
    const absT = startAcTime + tStart;
    const freq = midiToFreq(midi);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1400 + vel * 2400, absT);
    lpf.frequency.exponentialRampToValueAtTime(520, absT + Math.min(dur, 2.2));

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, absT);
    env.gain.linearRampToValueAtTime(vel * 0.22, absT + 0.012);
    env.gain.exponentialRampToValueAtTime(vel * 0.09, absT + 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, absT + dur);

    lpf.connect(env);
    routeVoice(env, 0.85, 0.45);

    const partials = [
      { mult: 1, type: 'triangle', gain: 0.72, det: -1.5 },
      { mult: 1, type: 'sine', gain: 0.42, det: 1.5 },
      { mult: 2, type: 'sine', gain: 0.16, det: 0.5 },
      { mult: 3, type: 'sine', gain: 0.05, det: -0.5 },
    ];
    partials.forEach((p) => {
      const osc = trackNode(ctx.createOscillator());
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, absT);
      osc.detune.setValueAtTime(p.det, absT);
      const pg = ctx.createGain();
      pg.gain.value = p.gain;
      osc.connect(pg);
      pg.connect(lpf);
      osc.start(absT);
      osc.stop(absT + dur + 0.05);
    });
  }

  // Lush Stereo String Pad
  function playStringPad(tStart, midiList, dur, vol = 0.14) {
    const absT = startAcTime + tStart;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, absT);
    env.gain.linearRampToValueAtTime(vol, absT + 0.85);
    env.gain.setValueAtTime(vol, absT + Math.max(dur - 1.1, 0.9));
    env.gain.exponentialRampToValueAtTime(0.0001, absT + dur);

    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(1650, absT);
    lpf.connect(env);
    routeVoice(env, 0.55, 0.65);

    midiList.forEach((m) => {
      const freq = midiToFreq(m);
      [-7, 7].forEach((det) => {
        const osc = trackNode(ctx.createOscillator());
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, absT);
        osc.detune.setValueAtTime(det, absT);
        const g = ctx.createGain();
        g.gain.value = 0.12;
        osc.connect(g);
        g.connect(lpf);
        osc.start(absT);
        osc.stop(absT + dur + 0.08);
      });
    });
  }

  // Sparkling Celesta / Music-Box
  function playCelesta(tStart, midi, dur = 1.4, vel = 0.45) {
    const absT = startAcTime + tStart;
    const freq = midiToFreq(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, absT);
    env.gain.linearRampToValueAtTime(vel * 0.16, absT + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, absT + dur);
    routeVoice(env, 0.65, 0.72);

    [1, 2, 4].forEach((mult, idx) => {
      const osc = trackNode(ctx.createOscillator());
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * mult, absT);
      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.7 : idx === 1 ? 0.25 : 0.08;
      osc.connect(g);
      g.connect(env);
      osc.start(absT);
      osc.stop(absT + dur + 0.05);
    });
  }

  // Soft Fingerpicked Acoustic Guitar
  function playGuitar(tStart, midi, dur = 1.6, vel = 0.42) {
    const absT = startAcTime + tStart;
    const freq = midiToFreq(midi);
    const bpf = ctx.createBiquadFilter();
    bpf.type = 'lowpass';
    bpf.frequency.setValueAtTime(2200, absT);
    bpf.frequency.exponentialRampToValueAtTime(560, absT + 0.65);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, absT);
    env.gain.linearRampToValueAtTime(vel * 0.14, absT + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, absT + dur);

    bpf.connect(env);
    routeVoice(env, 0.8, 0.32);

    const osc = trackNode(ctx.createOscillator());
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, absT);
    osc.connect(bpf);
    osc.start(absT);
    osc.stop(absT + dur + 0.05);
  }

  // SFX: Reverberant Water Droplet Plink
  function playDropletSfx(tStart, indoor = false) {
    const absT = startAcTime + tStart;
    const osc = trackNode(ctx.createOscillator());
    osc.type = 'sine';
    const base = indoor ? 680 : 760;
    osc.frequency.setValueAtTime(base, absT);
    osc.frequency.exponentialRampToValueAtTime(base * 2.15, absT + 0.085);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, absT);
    env.gain.linearRampToValueAtTime(0.11, absT + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, absT + 0.16);
    osc.connect(env);
    routeVoice(env, 0.6, indoor ? 0.85 : 0.45);
    osc.start(absT);
    osc.stop(absT + 0.22);
  }

  // SFX: Japanese White-Eye / Sparrow Melodic Chirps
  function playBirdChirp(tStart, basePitch = 2800) {
    const absT = startAcTime + tStart;
    [0, 0.14].forEach((off, idx) => {
      const osc = trackNode(ctx.createOscillator());
      osc.type = 'sine';
      const f0 = basePitch + idx * 320;
      osc.frequency.setValueAtTime(f0, absT + off);
      osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, absT + off + 0.04);
      osc.frequency.exponentialRampToValueAtTime(f0 * 0.92, absT + off + 0.09);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, absT + off);
      env.gain.linearRampToValueAtTime(0.048, absT + off + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, absT + off + 0.105);
      osc.connect(env);
      routeVoice(env, 0.55, 0.55);
      osc.start(absT + off);
      osc.stop(absT + off + 0.13);
    });
  }

  // SFX: Wing Flutter Whoosh at Bird Launch
  function playWingFlutter(tStart) {
    const absT = startAcTime + tStart;
    [0, 0.09, 0.18].forEach((off) => {
      const src = trackNode(ctx.createBufferSource());
      src.buffer = noiseBuffer;
      const bpf = ctx.createBiquadFilter();
      bpf.type = 'bandpass';
      bpf.frequency.value = 1150;
      bpf.Q.value = 1.8;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, absT + off);
      env.gain.linearRampToValueAtTime(0.08, absT + off + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, absT + off + 0.08);
      src.connect(bpf);
      bpf.connect(env);
      routeVoice(env, 0.7, 0.35);
      src.start(absT + off, 0.4, 0.1);
    });
  }

  // SFX: Traffic Light Relay Click & Electric Micro-Buzz
  function playTrafficFlickerSfx(tStart, dur) {
    const absT = startAcTime + tStart;
    // Crisp relay click
    const clickSrc = trackNode(ctx.createBufferSource());
    clickSrc.buffer = noiseBuffer;
    const hpf = ctx.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.value = 2200;
    const clickEnv = ctx.createGain();
    clickEnv.gain.setValueAtTime(0.16, absT);
    clickEnv.gain.exponentialRampToValueAtTime(0.0001, absT + 0.028);
    clickSrc.connect(hpf);
    hpf.connect(clickEnv);
    routeVoice(clickEnv, 0.9, 0.25);
    clickSrc.start(absT, 0.1, 0.04);

    // Subtle 120Hz/360Hz electric hum
    [120, 360].forEach((f, idx) => {
      const osc = trackNode(ctx.createOscillator());
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, absT);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, absT);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.024, absT + 0.012);
      env.gain.setValueAtTime(idx === 0 ? 0.05 : 0.02, absT + dur - 0.02);
      env.gain.exponentialRampToValueAtTime(0.0001, absT + dur);
      osc.connect(env);
      routeVoice(env, 0.8, 0.3);
      osc.start(absT);
      osc.stop(absT + dur + 0.02);
    });
  }

  function scheduleAll() {
    if (scheduled) return;
    scheduled = true;

    const B = 0.75; // 80 BPM -> 1 beat = 0.75s, 1 bar = 3.0s

    // ---------------------------------------------------------
    // A. Ambient Wind & Stream Beds (0 - 45s)
    // ---------------------------------------------------------
    const windSrc = trackNode(ctx.createBufferSource());
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windBpf = ctx.createBiquadFilter();
    windBpf.type = 'bandpass';
    windBpf.frequency.value = 420;
    windBpf.Q.value = 0.9;
    const windLfo = trackNode(ctx.createOscillator());
    windLfo.frequency.value = 0.14;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 180;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windBpf.frequency);

    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.001, startAcTime);
    windGain.gain.linearRampToValueAtTime(0.055, startAcTime + 2.0);
    windGain.gain.setValueAtTime(0.055, startAcTime + 23.5);
    windGain.gain.linearRampToValueAtTime(0.018, startAcTime + 25.0); // softer indoors
    windGain.gain.setValueAtTime(0.018, startAcTime + 32.5);
    windGain.gain.linearRampToValueAtTime(0.052, startAcTime + 34.0);
    windGain.gain.linearRampToValueAtTime(0.0001, startAcTime + 45.0);
    windSrc.connect(windBpf);
    windBpf.connect(windGain);
    windGain.connect(dryBus);
    windSrc.start(startAcTime);
    windSrc.stop(startAcTime + 45.2);
    windLfo.start(startAcTime);
    windLfo.stop(startAcTime + 45.2);

    // Clear Stream & Pond Babble during Shot 2-3 (9.5 - 18.2s)
    const waterSrc = trackNode(ctx.createBufferSource());
    waterSrc.buffer = noiseBuffer;
    waterSrc.loop = true;
    const waterBpf = ctx.createBiquadFilter();
    waterBpf.type = 'bandpass';
    waterBpf.frequency.value = 1380;
    waterBpf.Q.value = 2.6;
    const waterGain = ctx.createGain();
    waterGain.gain.setValueAtTime(0.0001, startAcTime);
    waterGain.gain.setValueAtTime(0.0001, startAcTime + 9.2);
    waterGain.gain.linearRampToValueAtTime(0.068, startAcTime + 12.2);
    waterGain.gain.setValueAtTime(0.068, startAcTime + 17.0);
    waterGain.gain.linearRampToValueAtTime(0.0001, startAcTime + 19.2);
    waterSrc.connect(waterBpf);
    waterBpf.connect(waterGain);
    waterGain.connect(dryBus);
    waterSrc.start(startAcTime + 9.0);
    waterSrc.stop(startAcTime + 19.5);

    // ---------------------------------------------------------
    // B. Synchronized Procedural SFX Events
    // ---------------------------------------------------------
    playBirdChirp(2.2, 2750);
    playBirdChirp(4.4, 3050);
    playDropletSfx(13.5, false);
    playDropletSfx(15.8, false);
    playTrafficFlickerSfx(20.80, 0.18);
    playTrafficFlickerSfx(21.15, 0.40);
    playDropletSfx(26.2, true);
    playDropletSfx(28.6, true);
    playDropletSfx(30.8, true);
    playBirdChirp(34.1, 2900);
    playWingFlutter(34.6);
    playBirdChirp(35.4, 3150);
    playBirdChirp(37.2, 2850);

    // Sunlit Dissolve Air Chimes
    [23.8, 38.8].forEach((ct) => {
      playCelesta(ct, 86, 2.2, 0.34);
      playCelesta(ct + 0.12, 93, 2.2, 0.28);
    });

    // ---------------------------------------------------------
    // C. Original 15-Bar Anime Score (D Major, 80 BPM)
    // ---------------------------------------------------------
    // Chord progression per bar (15 bars, 4 beats/bar, B=0.75s):
    const bars = [
      { bass: 50, arp: [62, 66, 69, 73, 76], mel: [[0, 78, 2.4]] }, // 1: Dmaj9
      { bass: 47, arp: [59, 64, 66, 69, 74], mel: [[1.5, 76, 1.5], [3.0, 74, 1.2]] }, // 2: Bm7(11)
      { bass: 43, arp: [55, 59, 62, 66, 71], mel: [[0, 74, 1.8], [2.0, 76, 1.4], [3.0, 78, 1.2]] }, // 3: Gmaj7
      { bass: 45, arp: [57, 61, 64, 66, 71], mel: [[0, 76, 2.2], [2.5, 73, 1.4]] }, // 4: A6/9
      { bass: 42, arp: [54, 62, 66, 69, 74], mel: [[0, 78, 1.6], [2.0, 81, 1.8]] }, // 5: Dmaj9/F#
      { bass: 43, arp: [55, 59, 64, 66, 71], mel: [[0, 79, 1.5], [2.0, 78, 1.5], [3.0, 76, 1.2]] }, // 6: Gmaj7 -> A7sus4
      { bass: 47, arp: [59, 62, 66, 69], mel: [[0, 74, 2.2]] }, // 7: Bm7 (hush before traffic flicker)
      { bass: 45, arp: [57, 62, 64, 69], mel: [[2.5, 74, 1.5], [3.5, 76, 0.9]] }, // 8: A7sus4 (leaves 20.4-22.0 open!)
      { bass: 50, arp: [62, 66, 69, 73, 76], mel: [[0, 86, 1.8], [2.0, 85, 1.2], [3.0, 81, 1.4]] }, // 9: Dmaj9 (interior soar!)
      { bass: 47, arp: [59, 62, 66, 71, 74], mel: [[0, 83, 1.6], [2.0, 81, 1.4], [3.0, 78, 1.2]] }, // 10: Bm7 -> F#m7
      { bass: 43, arp: [55, 59, 62, 66, 74], mel: [[0, 79, 1.6], [2.0, 78, 1.6], [3.0, 76, 1.4]] }, // 11: Gmaj7 -> A7sus4
      { bass: 43, arp: [55, 59, 62, 66, 71], mel: [[0, 78, 1.8], [2.5, 81, 1.4]] }, // 12: Gmaj7 -> F#m7
      { bass: 40, arp: [52, 59, 64, 67, 74], mel: [[0, 76, 2.0], [2.5, 73, 1.5]] }, // 13: Em7 -> A7sus4
      { bass: 50, arp: [62, 66, 69, 73, 76], mel: [[0, 78, 2.8], [3.0, 76, 1.6]] }, // 14: Dmaj9
      { bass: 50, arp: [62, 66, 69, 73], mel: [[0, 74, 4.4]] }, // 15: Final Dmaj9 resolve
    ];

    bars.forEach((bar, bIdx) => {
      const barT = bIdx * 4 * B;
      const isHush = bIdx === 6 || bIdx === 7;
      const isClimax = bIdx >= 8 && bIdx <= 10;
      const velScale = isHush ? 0.58 : isClimax ? 1.0 : 0.82;

      // Bass + broken piano arpeggio
      playPiano(barT, bar.bass, bIdx === 14 ? 4.5 : 3.2, 0.70 * velScale);
      bar.arp.forEach((note, nIdx) => {
        if (isHush && bIdx === 7 && nIdx > 1) return; // keep space for traffic flicker!
        const stepT = barT + nIdx * 0.5 * B;
        playPiano(stepT, note, 2.4, (0.50 - nIdx * 0.03) * velScale);
      });

      // Piano melody
      bar.mel.forEach(([beatOff, note, durBeats]) => {
        playPiano(barT + beatOff * B, note, durBeats * B * 1.4, (isClimax ? 0.78 : 0.62) * velScale);
        if (isClimax) {
          playPiano(barT + beatOff * B, note - 12, durBeats * B * 1.3, 0.42);
        }
      });

      // Fingerpicked acoustic guitar in Bars 3-6 & 12-13
      if ((bIdx >= 2 && bIdx <= 5) || bIdx === 11 || bIdx === 12) {
        [0, 1.5, 2.5, 3.5].forEach((bo, idx) => {
          const gNote = bar.arp[idx % bar.arp.length];
          playGuitar(barT + bo * B, gNote, 1.4, 0.36);
        });
      }

      // Celesta sparkles
      if (bIdx === 0 || bIdx === 4 || isClimax || bIdx === 14) {
        playCelesta(barT + 1.5 * B, bar.arp[bar.arp.length - 1] + 12, 1.8, isClimax ? 0.48 : 0.32);
      }
    });

    // Lush String Pads across middle & climax sections
    playStringPad(12.0, [62, 66, 69, 73], 6.2, 0.11);
    playStringPad(24.0, [62, 66, 69, 73], 9.2, 0.18);
    playStringPad(33.0, [59, 64, 69, 74], 5.8, 0.12);
    playStringPad(39.0, [62, 66, 69, 73], 5.8, 0.14);
  }

  async function start() {
    init();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (!scheduled) {
      startAcTime = ctx.currentTime + 0.05 - pausedAt;
      scheduleAll();
    }
    isPlaying = true;
  }

  async function pause() {
    if (!ctx || !isPlaying) return;
    pausedAt = getElapsed();
    await ctx.suspend();
    isPlaying = false;
  }

  function stopAndReset() {
    activeNodes.forEach((n) => {
      try {
        n.stop();
      } catch {}
    });
    activeNodes = [];
    scheduled = false;
    pausedAt = 0;
    isPlaying = false;
  }

  function getElapsed() {
    if (!ctx) return 0;
    if (!isPlaying) return pausedAt;
    return Math.max(0, ctx.currentTime - startAcTime);
  }

  function getMediaStream() {
    init();
    return mediaDest.stream;
  }

  return {
    init,
    start,
    pause,
    stopAndReset,
    getElapsed,
    getMediaStream,
    isPlaying: () => isPlaying,
  };
}
