/**
 * Procedural audio: a small music sequencer plus layered sound effects,
 * all synthesised with Web Audio. No audio files are needed.
 */
import { load } from "./storage";
import { clip } from "./familyPack";

export type Mood = "pad" | "space" | "moon" | "garage" | "rest" | "map" | "blaster" | "ocean" | "nest" | "choir";

type Voice = { bar: number; step: number };

// Chord tones as MIDI notes. Warm, simple progressions in C / A minor.
const PROGRESSIONS: Record<Mood, number[][]> = {
  pad: [
    [48, 55, 60, 64],
    [45, 52, 57, 60],
    [41, 48, 53, 57],
    [43, 50, 55, 59],
  ],
  space: [
    [48, 55, 59, 64],
    [45, 52, 55, 60],
    [41, 48, 52, 57],
    [43, 50, 53, 62],
  ],
  moon: [
    [48, 55, 60, 64],
    [53, 57, 60, 65],
    [45, 52, 57, 60],
    [43, 50, 55, 62],
  ],
  garage: [
    [45, 52, 55, 60],
    [50, 57, 60, 65],
    [43, 50, 53, 59],
    [48, 55, 59, 64],
  ],
  rest: [
    [48, 55, 59, 64],
    [41, 48, 52, 57],
    [45, 52, 55, 60],
    [43, 50, 55, 59],
  ],
  map: [
    [48, 55, 60, 64],
    [45, 52, 57, 64],
    [41, 48, 57, 60],
    [43, 50, 55, 62],
  ],
  blaster: [
    [45, 52, 57, 60],
    [41, 48, 53, 57],
    [43, 50, 55, 59],
    [40, 47, 52, 55],
  ],
  ocean: [
    [48, 55, 59, 64],
    [50, 57, 60, 65],
    [45, 52, 55, 60],
    [41, 48, 52, 57],
  ],
  nest: [
    [48, 55, 60, 64],
    [43, 50, 55, 59],
    [45, 52, 57, 60],
    [41, 48, 53, 57],
  ],
  // Only notes from C pentatonic, so anything the child plays fits.
  choir: [
    [48, 55, 60, 64],
    [45, 52, 57, 60],
    [48, 55, 62, 64],
    [45, 52, 55, 60],
  ],
};

const TEMPO: Record<Mood, number> = {
  pad: 92,
  space: 78,
  moon: 112,
  garage: 104,
  rest: 60,
  map: 88,
  blaster: 128,
  ocean: 72,
  nest: 116,
  choir: 100,
};

const PENTA = [0, 2, 4, 7, 9];

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

class Engine {
  ctx?: AudioContext;
  master!: GainNode;
  music!: GainNode;
  sfx!: GainNode;
  reverb!: ConvolverNode;
  reverbSend!: GainNode;
  delay!: DelayNode;
  delaySend!: GainNode;
  noise!: AudioBuffer;
  mood?: Mood;
  moodGain?: GainNode;
  timer = 0;
  nextTime = 0;
  pos: Voice = { bar: 0, step: 0 };
  thrustGain?: GainNode;
  thrustFilter?: BiquadFilterNode;
  rumble?: OscillatorNode;
  duckUntil = 0;
  /** Backing beat on the crystal planet. */
  groove = false;

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.connect(comp);
    this.music = ctx.createGain();
    this.sfx = ctx.createGain();
    this.music.connect(this.master);
    this.sfx.connect(this.master);

    // Noise buffer shared by whooshes, hats and the thruster.
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // Soft generated reverb.
    this.reverb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.4;
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++)
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
    }
    this.reverb.buffer = ir;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.32;
    this.reverbSend.connect(this.reverb).connect(this.master);

    // Echo for the arpeggio.
    this.delay = ctx.createDelay(1);
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 2400;
    this.delay.connect(tone).connect(fb).connect(this.delay);
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.35;
    this.delaySend.connect(this.delay);
    this.delay.connect(this.master);

    this.applySettings();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
    if (this.mood) {
      const m = this.mood;
      this.mood = undefined;
      this.setMood(m);
    }
  }

  applySettings() {
    if (!this.ctx) return;
    const s = load();
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(s.mute ? 0 : 0.9, t, 0.05);
    this.music.gain.setTargetAtTime(s.music * 0.55, t, 0.1);
    this.sfx.gain.setTargetAtTime(s.volume, t, 0.05);
  }

  // ---------- music ----------

  setMood(mood: Mood) {
    if (this.mood === mood) return;
    this.mood = mood;
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const old = this.moodGain;
    if (old) {
      old.gain.setTargetAtTime(0, t, 0.6);
      setTimeout(() => old.disconnect(), 4000);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.setTargetAtTime(1, t + 0.2, 0.8);
    g.connect(this.music);
    this.moodGain = g;
    this.pos = { bar: 0, step: 0 };
    this.nextTime = t + 0.1;
    if (!this.timer)
      this.timer = window.setInterval(() => this.schedule(), 25);
  }

  schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.mood || !this.moodGain) return;
    const stepDur = 60 / TEMPO[this.mood] / 4;
    while (this.nextTime < ctx.currentTime + 0.12) {
      this.playStep(this.mood, this.pos, this.nextTime, stepDur);
      this.nextTime += stepDur;
      if (++this.pos.step === 16) {
        this.pos.step = 0;
        this.pos.bar = (this.pos.bar + 1) % 4;
      }
    }
  }

  playStep(mood: Mood, { bar, step }: Voice, t: number, dur: number) {
    const chord = PROGRESSIONS[mood][bar];
    const out = this.moodGain!;
    const duck = t < this.duckUntil ? 0.45 : 1;
    if (step === 0) {
      // Pad chord, the whole bar.
      for (const n of chord.slice(1))
        this.pad(hz(n), t, dur * 16, out, (mood === "rest" ? 0.05 : 0.035) * duck);
    }
    const bassSteps: Record<Mood, number[]> = {
      pad: [0, 8],
      space: [0],
      moon: [0, 6, 8, 14],
      garage: [0, 3, 8, 10, 11],
      rest: [0],
      map: [0, 10],
      blaster: [0, 2, 4, 6, 8, 10, 12, 14],
      ocean: [0, 12],
      nest: [0, 3, 8, 11],
      choir: this.groove ? [0, 6, 8, 14] : [0],
    };
    if (bassSteps[mood].includes(step))
      this.pluck(hz(chord[0] - 12), t, dur * 3, out, 0.16 * duck, "triangle", 600);

    // Arpeggio.
    const arpEvery: Record<Mood, number> = {
      pad: 4,
      space: 2,
      moon: 2,
      garage: 2,
      rest: 8,
      map: 2,
      blaster: 2,
      ocean: 3,
      nest: 2,
      choir: this.groove ? 4 : 8,
    };
    if (step % arpEvery[mood] === 0) {
      const idx = (step / arpEvery[mood] + bar) % chord.length;
      const note = chord[idx] + 12 + (mood === "space" && step % 8 === 4 ? 12 : 0);
      const skip = mood === "space" && (step === 6 || step === 14);
      if (!skip)
        this.pluck(hz(note), t, dur * 2.5, out, 0.055 * duck, "triangle", 3200, true);
    }

    // Light percussion for the bouncy areas.
    if (mood === "moon" || mood === "garage" || mood === "pad") {
      if (step === 0 || step === 8 || (mood === "garage" && step === 10))
        this.kick(t, out, 0.22 * duck);
      if (mood !== "pad" && step % 4 === 2) this.hat(t, out, 0.035 * duck);
      if (mood === "garage" && (step === 4 || step === 12))
        this.snare(t, out, 0.06 * duck);
    }
    if (mood === "space" && step % 4 === 2) this.hat(t, out, 0.012);
    if (mood === "map" && step % 4 === 2) this.hat(t, out, 0.018);
    if (mood === "blaster") {
      if (step % 4 === 0) this.kick(t, out, 0.24 * duck);
      if (step % 2 === 1) this.hat(t, out, 0.03 * duck);
      if (step === 4 || step === 12) this.snare(t, out, 0.08 * duck);
    }
    if (mood === "nest") {
      if (step === 0 || step === 8) this.kick(t, out, 0.2 * duck);
      if (step === 4 || step === 12) this.hat(t, out, 0.05 * duck);
    }
    if (mood === "choir" && this.groove) {
      if (step === 0 || step === 8 || step === 10) this.kick(t, out, 0.28);
      if (step === 4 || step === 12) this.snare(t, out, 0.1);
      if (step % 2 === 0) this.hat(t, out, 0.035);
    }
  }

  pad(f: number, t: number, len: number, out: AudioNode, vol: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1100;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + len * 0.3);
    g.gain.linearRampToValueAtTime(0.0001, t + len * 1.05);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = f;
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + len * 1.1);
    }
    lp.connect(g);
    g.connect(out);
    g.connect(this.reverbSend);
  }

  pluck(
    f: number,
    t: number,
    len: number,
    out: AudioNode,
    vol: number,
    type: OscillatorType,
    cutoff: number,
    echo = false,
  ) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    o.type = type;
    o.frequency.value = f;
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(cutoff, t);
    lp.frequency.exponentialRampToValueAtTime(cutoff * 0.25, t + len);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(out);
    if (echo) g.connect(this.delaySend);
    g.connect(this.reverbSend);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  kick(t: number, out: AudioNode, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.25);
  }

  hat(t: number, out: AudioNode, vol: number) {
    this.noiseBurst(t, 0.05, out, vol, "highpass", 7000);
  }

  snare(t: number, out: AudioNode, vol: number) {
    this.noiseBurst(t, 0.14, out, vol, "bandpass", 1800);
  }

  noiseBurst(
    t: number,
    len: number,
    out: AudioNode,
    vol: number,
    type: BiquadFilterType,
    freq: number,
    toFreq?: number,
  ) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(f).connect(g).connect(out);
    src.start(t, Math.random());
    src.stop(t + len + 0.05);
    return g;
  }

  // ---------- sound effects ----------

  private ready() {
    return this.ctx && this.ctx.state !== "closed" ? this.ctx : undefined;
  }

  duck(seconds: number) {
    if (this.ctx) this.duckUntil = this.ctx.currentTime + seconds;
  }

  /** Continuous engine. level 0..1. */
  thrust(level: number) {
    const ctx = this.ready();
    if (!ctx) return;
    if (!this.thrustGain) {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      this.thrustFilter = ctx.createBiquadFilter();
      this.thrustFilter.type = "lowpass";
      this.thrustFilter.frequency.value = 300;
      this.thrustGain = ctx.createGain();
      this.thrustGain.gain.value = 0;
      src.connect(this.thrustFilter).connect(this.thrustGain).connect(this.sfx);
      src.start();
      this.rumble = ctx.createOscillator();
      this.rumble.type = "sawtooth";
      this.rumble.frequency.value = 46;
      const rg = ctx.createGain();
      rg.gain.value = 0.25;
      const rl = ctx.createBiquadFilter();
      rl.type = "lowpass";
      rl.frequency.value = 160;
      this.rumble.connect(rl).connect(rg).connect(this.thrustGain);
      this.rumble.start();
    }
    const t = ctx.currentTime;
    this.thrustGain.gain.setTargetAtTime(level * 0.32, t, 0.06);
    this.thrustFilter!.frequency.setTargetAtTime(250 + level * 1100, t, 0.08);
    this.rumble!.frequency.setTargetAtTime(40 + level * 22, t, 0.1);
  }

  /** Bell-like pickup that climbs the scale with the combo. */
  pickup(combo: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const step = Math.min(combo, 14);
    const note = 72 + PENTA[step % 5] + 12 * Math.floor(step / 5);
    for (const [mult, vol, len] of [
      [1, 0.16, 0.35],
      [2, 0.05, 0.25],
      [3.01, 0.03, 0.18],
    ])
      this.pluck(hz(note) * mult, t, len, this.sfx, vol, "sine", 8000);
    if (combo > 0 && combo % 5 === 0) this.sparkle(t + 0.05);
  }

  sparkle(t = this.ctx?.currentTime ?? 0) {
    if (!this.ready()) return;
    for (let i = 0; i < 6; i++)
      this.pluck(hz(84 + PENTA[i % 5] + (i > 4 ? 12 : 0)), t + i * 0.045, 0.3, this.sfx, 0.05, "sine", 9000, true);
  }

  /** Cartoon bump: a thud plus a springy boing. force 0..1 */
  bump(force: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const v = 0.15 + force * 0.25;
    this.kick(t, this.sfx, v);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lg = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(220, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.08);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.4);
    lfo.frequency.value = 18;
    lg.gain.value = 30;
    lfo.connect(lg).connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v * 0.5, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    o.connect(g).connect(this.sfx);
    o.start(t);
    lfo.start(t);
    o.stop(t + 0.5);
    lfo.stop(t + 0.5);
  }

  whoosh(len = 0.6, up = true) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, len, this.sfx, 0.18, "bandpass", up ? 400 : 3000, up ? 3000 : 300);
  }

  /** A happy rising arpeggio, for landings and discoveries. */
  fanfare(big = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.duck(big ? 2.5 : 1.2);
    const st = load();
    if (big && !st.mute) clip("cheer", st.volume);
    const notes = big ? [60, 64, 67, 72, 76, 79, 84] : [67, 72, 76, 79];
    notes.forEach((n, i) => {
      this.pluck(hz(n), t + i * 0.075, 0.5, this.sfx, 0.12, "triangle", 5000, true);
      this.pluck(hz(n) * 2, t + i * 0.075, 0.3, this.sfx, 0.03, "sine", 9000);
    });
    if (big) {
      const end = t + notes.length * 0.075;
      for (const n of [60, 64, 67, 72])
        this.pluck(hz(n), end, 1.4, this.sfx, 0.07, "sawtooth", 2400, true);
      this.sparkle(end + 0.1);
    }
  }

  /** Magnetic clunk when a part snaps on. */
  snap() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.04, this.sfx, 0.3, "highpass", 3000);
    this.kick(t + 0.01, this.sfx, 0.35);
    this.pluck(hz(79), t + 0.06, 0.25, this.sfx, 0.08, "square", 3000);
    this.pluck(hz(86), t + 0.12, 0.35, this.sfx, 0.07, "square", 3000, true);
  }

  pop() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(300, t);
    o.frequency.exponentialRampToValueAtTime(1200, t + 0.06);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.15);
  }

  /** Soft UI tick. */
  tap() {
    const ctx = this.ready();
    if (!ctx) return;
    this.pluck(hz(88), ctx.currentTime, 0.08, this.sfx, 0.06, "sine", 9000);
  }

  /** Cute creature gibberish: a few formant blips. pitch ~ 1 is neutral. */
  chirp(pitch = 1, count = 4) {
    const ctx = this.ready();
    if (!ctx) return;
    let t = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const len = 0.06 + Math.random() * 0.07;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const bp = ctx.createBiquadFilter();
      o.type = "sawtooth";
      const base = (380 + Math.random() * 380) * pitch;
      o.frequency.setValueAtTime(base, t);
      o.frequency.exponentialRampToValueAtTime(base * (0.7 + Math.random() * 0.9), t + len);
      bp.type = "bandpass";
      bp.Q.value = 6;
      bp.frequency.setValueAtTime(900 + Math.random() * 1400, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(bp).connect(g).connect(this.sfx);
      g.connect(this.reverbSend);
      o.start(t);
      o.stop(t + len + 0.02);
      t += len + 0.025 + Math.random() * 0.04;
    }
  }

  /** Wheels crunching on moon dust. */
  crunch(level: number) {
    const ctx = this.ready();
    if (!ctx || level < 0.05) return;
    this.noiseBurst(ctx.currentTime, 0.05, this.sfx, 0.04 * level, "lowpass", 900);
  }

  /** Pew! Pitch varies a little so rapid fire doesn't drone. */
  laser(rainbow = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = rainbow ? "triangle" : "square";
    const f = (rainbow ? 1500 : 1100) + Math.random() * 300;
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.25, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.15);
  }

  /** Rock breaking apart. size 0..1 */
  boom(size: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.2 + size * 0.5, this.sfx, 0.12 + size * 0.2, "lowpass", 2400, 120);
    this.kick(t, this.sfx, 0.2 + size * 0.3);
    if (size > 0.8) this.kick(t + 0.12, this.sfx, 0.35);
  }

  splash() {
    const ctx = this.ready();
    if (!ctx) return;
    this.noiseBurst(ctx.currentTime, 0.35, this.sfx, 0.12, "bandpass", 2400, 500);
  }

  /** Bloop: a quick upward water blip. */
  bloop(pitch = 1) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(260 * pitch, t);
    o.frequency.exponentialRampToValueAtTime(900 * pitch, t + 0.09);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g).connect(this.sfx);
    g.connect(this.reverbSend);
    o.start(t);
    o.stop(t + 0.14);
  }

  /** A crystal bell. index climbs a two-octave pentatonic scale. */
  bell(index: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    const n = 60 + PENTA[((index % 5) + 5) % 5] + 12 * Math.floor(index / 5);
    this.pluck(hz(n), t, 1.4, this.sfx, 0.13, "sine", 9000, true);
    this.pluck(hz(n) * 2, t, 0.8, this.sfx, 0.04, "sine", 9000);
    this.pluck(hz(n) * 3.01, t, 0.4, this.sfx, 0.025, "triangle", 9000);
  }

  /** Drum rocks: 0 kick, 1 snare, 2 hat, 3 boing. */
  drum(kind: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    if (kind === 0) this.kick(t, this.sfx, 0.5);
    else if (kind === 1) this.snare(t, this.sfx, 0.22);
    else if (kind === 2) this.hat(t, this.sfx, 0.12);
    else this.bump(0.5);
  }

  /** Short giggle for tickled critters. */
  giggle(pitch = 1) {
    const ctx = this.ready();
    if (!ctx) return;
    let t = ctx.currentTime;
    for (let i = 0; i < 5; i++) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "triangle";
      const f = (700 + (i % 2) * 180 - i * 30) * pitch;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.3, t + 0.05);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.1, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g).connect(this.sfx);
      o.start(t);
      o.stop(t + 0.08);
      t += 0.085;
    }
  }

  crack() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.noiseBurst(t, 0.06, this.sfx, 0.3, "highpass", 2500);
    this.noiseBurst(t + 0.05, 0.05, this.sfx, 0.2, "highpass", 3500);
  }

  munch() {
    const ctx = this.ready();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (let i = 0; i < 3; i++) this.noiseBurst(t + i * 0.13, 0.07, this.sfx, 0.18, "bandpass", 900 + i * 200);
  }

  /** Sliding whistle for sky drawing. y01: 0 top .. 1 bottom */
  swoop(y01: number) {
    const ctx = this.ready();
    if (!ctx) return;
    const i = Math.round((1 - y01) * 10);
    const t = ctx.currentTime;
    const n = 64 + PENTA[i % 5] + 12 * Math.floor(i / 5);
    this.pluck(hz(n), t, 0.25, this.sfx, 0.05, "sine", 9000, true);
  }
}

export const audio = new Engine();
