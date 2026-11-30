import { STARTER_PARTS, type RocketBuild } from "../game/parts";
import type { Critter } from "../game/critters";

export const VERSION = 3;

export const fresh = () => ({
  version: VERSION,
  name: "Cadet Nova",
  rocket: {
    nose: "classic",
    fins: "classic",
    booster: "spark",
    paint: 0,
  } as RocketBuild,
  owned: [...STARTER_PARTS] as string[],
  /** Parts found but not yet looked at in the garage. */
  unseen: [] as string[],
  shards: 0,
  crystals: 0,
  /** Discoveries for the future sticker book. */
  stickers: [] as string[],
  /** One-time ghost-hand demos already shown. */
  taught: [] as string[],
  flights: 0,
  /** Eggs waiting in the nest. The first one is a welcome gift. */
  eggs: 1,
  /** Hatched alien buddies. */
  critters: [] as Critter[],
  /** Seed for the next critter to hatch. */
  hatched: 0,
  /** Sea creatures caught (and let go) in the Bubble Sea. */
  catches: 0,
  /** Rocks blasted in the asteroid belt. */
  blasted: 0,
  /** Notes played on the crystal planet. */
  notes: 0,
  /** Planet the rocket last visited, for the star map. */
  at: "",
  limit: 15,
  day: "",
  elapsed: 0,
  mute: false,
  volume: 0.8,
  music: 0.5,
  reduced: false,
});

export type Save = ReturnType<typeof fresh>;

/** Settings worth carrying over from any older save. */
const SETTINGS = ["limit", "mute", "volume", "music", "reduced", "name"] as const;

export function migrate(raw: string | null): Save {
  const s = fresh();
  try {
    const old = JSON.parse(raw || "null");
    if (!old || typeof old !== "object" || old.version > VERSION) return s;
    if (old.version === VERSION || old.version === 2) {
      const merged = { ...s, ...old };
      merged.rocket = { ...s.rocket, ...old.rocket };
      merged.version = VERSION;
      for (const key of ["owned", "unseen", "stickers", "taught", "critters"] as const)
        if (!Array.isArray(merged[key])) merged[key] = [...s[key]];
      for (const p of STARTER_PARTS)
        if (!merged.owned.includes(p)) merged.owned.push(p);
      return merged;
    }
    // Version 1 was the quiz prototype: keep only parent settings.
    for (const key of SETTINGS)
      if (typeof old[key] === typeof s[key])
        (s as Record<string, unknown>)[key] = old[key];
    if (old.volume !== undefined) s.volume = Math.max(0.5, old.volume);
    return s;
  } catch {
    return s;
  }
}

export const key = "star-cadets.save";

let current: Save | undefined;

export function load(): Save {
  if (current) return current;
  try {
    current = migrate(localStorage.getItem(key));
  } catch {
    current = fresh();
  }
  return current;
}

export function save(s: Save = load()) {
  current = s;
  try {
    localStorage.setItem(key, JSON.stringify(s));
  } catch {
    /* Play continues when storage is unavailable. */
  }
}

export function reset() {
  const keep = load();
  current = fresh();
  for (const k of SETTINGS)
    (current as Record<string, unknown>)[k] = keep[k];
  save(current);
  return current;
}
