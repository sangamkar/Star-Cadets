/**
 * Optional private customisations, loaded from the gitignored family-pack/
 * folder only when built with VITE_FAMILY_PACK=1.
 */
type Pack = {
  cadetName?: string;
  /** Recorded clips for big moments, e.g. { "cheer": "audio/woohoo.m4a" }. */
  clips?: Record<string, string>;
};

export let pack: Pack = {};

export function asset(path?: string) {
  if (!path || !/^([\w.-]+\/)*[\w.-]+$/.test(path) || path.split("/").includes("..")) return;
  return "./family-pack/" + path;
}

export async function loadPack() {
  if (import.meta.env.VITE_FAMILY_PACK !== "1") return;
  try {
    const r = await fetch("./family-pack/manifest.json");
    if (r.ok) pack = await r.json();
  } catch {
    /* Optional pack. */
  }
}

let playing: HTMLAudioElement | undefined;

/** Play a recorded family clip if there is one. Returns true if it played. */
export function clip(id: string, volume: number) {
  const url = asset(pack.clips?.[id]);
  if (!url) return false;
  playing?.pause();
  playing = new Audio(url);
  playing.volume = volume;
  void playing.play().catch(() => {});
  return true;
}
