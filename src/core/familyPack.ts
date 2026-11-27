type Pack = {
  cadetName?: string;
  lines?: Record<string, string>;
  art?: Record<string, string>;
};
export let pack: Pack = {};
export function asset(path?: string) {
  if (
    !path ||
    !/^([\w.-]+\/)*[\w.-]+$/.test(path) ||
    path.split("/").includes("..")
  )
    return;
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
const art = new Map<string, HTMLImageElement>();
export function prepareArt() {
  for (const [key, value] of Object.entries(pack.art || {})) {
    const url = asset(value);
    if (!url) continue;
    const image = new Image();
    image.onload = () => art.set(key, image);
    image.src = url;
  }
}
export function drawing(key: string) {
  return art.get(key);
}
