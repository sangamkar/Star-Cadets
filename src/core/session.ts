import type { Save } from "./storage";

/** Adds visible play time. Returns true once today's limit is used up. */
export function tick(s: Save, ms: number, date = new Date()) {
  const day = date.toDateString();
  if (s.day !== day) {
    s.day = day;
    s.elapsed = 0;
  }
  s.elapsed += Math.max(0, ms);
  return timeUp(s);
}

export function timeUp(s: Save) {
  return s.limit > 0 && s.elapsed >= s.limit * 60000;
}
