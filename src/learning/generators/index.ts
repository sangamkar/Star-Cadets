export function rng(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function fuel(level: number, rand: () => number) {
  const target = 3 + Math.floor(rand() * Math.min(8, 2 + 2 * level));
  return {
    target,
    start: level >= 3 ? 1 + Math.floor(rand() * (target - 1)) : 0,
  };
}
export function pattern(level: number, rand: () => number) {
  const offset = Math.floor(rand() * 3),
    seq = [
      [0, 1],
      [0, 0, 1],
      [0, 1, 2],
      [0, 1, 0, 0, 1, 0, 0, 0, 1],
    ][level - 1];
  const n = level === 4 ? 8 : seq.length + 2;
  const items = Array.from(
    { length: n + 1 },
    (_, i) => (seq[i % seq.length] + offset) % 3,
  );
  return { answer: items.pop()!, items };
}
export function dock(level: number, rand: () => number) {
  return {
    angle: 1 + Math.floor(rand() * 3),
    mirror: level >= 3 && rand() > 0.5,
  };
}
