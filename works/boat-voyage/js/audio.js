// 程序化 Web Audio 港口声景（海浪轻拍 + 柴油小拖船引擎突突声 + 黄铜双音汽笛）

export class HarborAudio {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterGain = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.waveGain = null;
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // 1. 海浪白噪低通滤波
    const bufSize = this.ctx.sampleRate * 3;
    const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) ch[i] = Math.random() * 2 - 1;

    const waveSrc = this.ctx.createBufferSource();
    waveSrc.buffer = noiseBuf;
    waveSrc.loop = true;

    const waveFilter = this.ctx.createBiquadFilter();
    waveFilter.type = 'lowpass';
    waveFilter.frequency.value = 340;

    this.waveGain = this.ctx.createGain();
    this.waveGain.gain.value = 0.14;
    waveSrc.connect(waveFilter);
    waveFilter.connect(this.waveGain);
    this.waveGain.connect(this.masterGain);
    waveSrc.start();

    // 2. 小拖船轻柔低频马达声
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'triangle';
    this.engineOsc.frequency.value = 48;

    const engFilter = this.ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 140;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.045;

    this.engineOsc.connect(engFilter);
    engFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);
    this.engineOsc.start();
  }

  toggle() {
    this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.linearRampToValueAtTime(this.enabled ? 0.55 : 0.0, now + 0.25);
    return this.enabled;
  }

  update(speedAbs, time) {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const freq = 42 + speedAbs * 7.5 + Math.sin(time * 18.0) * 1.8;
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.032 + Math.min(speedAbs / 7, 1) * 0.045, now, 0.1);
    this.waveGain.gain.setTargetAtTime(0.11 + 0.05 * Math.sin(time * 0.55), now, 0.2);
  }

  playHorn() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    const now = this.ctx.currentTime;

    // 温暖复古的港湾拖船双音黄铜汽笛（F2 + C3 和声）
    const freqs = [174.6, 220.0];
    const hornGain = this.ctx.createGain();
    hornGain.gain.setValueAtTime(0.001, now);
    hornGain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    hornGain.gain.setValueAtTime(0.16, now + 0.65);
    hornGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);

    hornGain.connect(filter);
    filter.connect(this.ctx.destination);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.98, now);
      osc.frequency.linearRampToValueAtTime(f, now + 0.12);
      osc.frequency.setValueAtTime(f * 0.99, now + 0.95);
      osc.connect(hornGain);
      osc.start(now);
      osc.stop(now + 1.2);
    }
  }
}
