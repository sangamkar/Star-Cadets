export type Slot = "nose" | "fins" | "booster";

export type RocketBuild = {
  nose: string;
  fins: string;
  booster: string;
  paint: number;
};

export const PAINTS = [
  0xf4f1ff, // moon white
  0xff6b6b, // tomato
  0x4dd6c4, // teal
  0xffc94d, // sunflower
  0x8f7bff, // violet
  0x5ab4ff, // sky
];

export const VARIANTS: Record<Slot, string[]> = {
  nose: ["classic", "bubble", "star"],
  fins: ["classic", "swept", "wing"],
  booster: ["spark", "turbo", "rainbow"],
};

/** Flame colours per booster, outer to inner. */
export const FLAMES: Record<string, number[]> = {
  spark: [0xff5a36, 0xffa63d, 0xfff2a8],
  turbo: [0x3d7bff, 0x52d8ff, 0xe8fbff],
  rainbow: [0xff4fa3, 0xffd34f, 0x6bffb8],
};

export const STARTER_PARTS = ["nose.classic", "fins.classic", "booster.spark"];

/** The order in which crates on the Moon reveal new parts. */
export const DISCOVERY_ORDER = [
  "booster.turbo",
  "nose.bubble",
  "fins.swept",
  "nose.star",
  "fins.wing",
  "booster.rainbow",
];

export function nextDiscovery(owned: string[]) {
  return DISCOVERY_ORDER.find((p) => !owned.includes(p));
}

export function partId(slot: Slot, variant: string) {
  return slot + "." + variant;
}

export function splitPart(id: string): [Slot, string] {
  const [slot, variant] = id.split(".");
  return [slot as Slot, variant];
}
