import type { Save } from "./storage";
export function tick(s: Save, ms: number, date = new Date()) {
  const day = date.toDateString();
  if (s.day !== day) {
    s.day = day;
    s.elapsed = 0;
  }
  s.elapsed += Math.max(0, ms);
  return s.limit > 0 && s.elapsed >= s.limit * 60000;
}
