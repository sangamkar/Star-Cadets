import type { Save } from "./storage";
let ctx: AudioContext | undefined;
export function unlock() {
  ctx ??= new AudioContext();
  void ctx.resume();
}
export function tone(
  s: Save,
  hz: number,
  duration = 0.18,
  delay = 0,
  music = false,
) {
  if (s.mute || !ctx || document.hidden) return;
  const t = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = music ? "sine" : "triangle";
  o.frequency.value = hz;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(
    Math.max(0.0002, music ? s.music * 0.035 : s.volume * 0.12),
    t + 0.025,
  );
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + duration + 0.02);
}
export function chime(s: Save, combo = 0) {
  [1, 1.25, 1.5].forEach((v, i) =>
    tone(s, (360 + combo * 25) * v, 0.28, i * 0.09),
  );
}
