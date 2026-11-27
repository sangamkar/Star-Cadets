import { skill } from "../learning/difficulty";
export const fresh = () => ({
  version: 1,
  name: "Cadet Nova",
  ready: false,
  helmet: 0,
  ship: 1,
  suit: 0,
  points: 0,
  badges: [] as string[],
  skills: {
    counting: skill(),
    addition: skill(),
    patterns: skill(),
    spatial: skill(),
  },
  limit: 15,
  day: "",
  elapsed: 0,
  mute: false,
  volume: 0.65,
  music: 0.2,
  rate: 0.9,
  voice: "",
  reduced: false,
});
export type Save = ReturnType<typeof fresh>;
export function migrate(raw: string | null): Save {
  try {
    const old = JSON.parse(raw || "null");
    if (!old || typeof old !== "object" || old.version > 1) return fresh();
    const s = { ...fresh(), ...old, version: 1 };
    s.skills = { ...fresh().skills, ...old.skills };
    return s;
  } catch {
    return fresh();
  }
}
export const key = "star-cadets.save";
export function load() {
  try {
    return migrate(localStorage.getItem(key));
  } catch {
    return fresh();
  }
}
export function save(s: Save) {
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* Play continues when storage is unavailable. */
  }
}
