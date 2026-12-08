// Harbor City Kickoff: every sound is synthesized with WebAudio. No audio files.
// One file, one job: kick thumps, whistles, the crowd and the goal horn.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdLevel = 0.0;
  }

  ensure() {
    if (!this.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      // A low bed of crowd noise that swells on goals.
      const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 480;
      filter.Q.value = 0.6;
      this.crowdGain = this.ctx.createGain();
      this.crowdGain.gain.value = 0.0;
      source.connect(filter).connect(this.crowdGain).connect(this.ctx.destination);
      source.start();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.crowdGain && this.ctx) {
      this.crowdGain.gain.setTargetAtTime(muted ? 0 : this.crowdLevel, this.ctx.currentTime, 0.1);
    }
  }

  setCrowd(level) {
    this.crowdLevel = level;
    if (this.crowdGain && this.ctx && !this.muted) {
      this.crowdGain.gain.setTargetAtTime(level, this.ctx.currentTime, 0.4);
    }
  }

  // Short low thump when a foot meets the ball.
  kick(power = 0.6) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.12);
    gain.gain.setValueAtTime(0.5 * power + 0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  // Two-tone referee whistle. `long` is the full-time blast.
  whistle(long = false) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const blasts = long ? [0, 0.35, 0.7] : [0];
    const dur = long ? 0.3 : 0.45;
    for (const offset of blasts) {
      const t = t0 + offset;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2350, t);
      osc.frequency.setValueAtTime(2150, t + dur * 0.5);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.setValueAtTime(0.12, t + dur - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  // The crowd roars: a swell of filtered noise plus a rising cheer tone.
  cheer() {
    if (!this.ctx || this.muted) return;
    this.setCrowd(0.16);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.linearRampToValueAtTime(520, t + 0.9);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 1.5);
    window.setTimeout(() => this.setCrowd(0.035), 2600);
  }

  // A low brass-ish horn for a goal.
  horn() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    for (const freq of [196, 246.9, 293.7]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.07, t + 0.05);
      gain.gain.setValueAtTime(0.07, t + 0.55);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    }
  }
}
