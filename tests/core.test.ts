import { test, expect } from "vitest";
import { fresh, migrate, VERSION } from "../src/core/storage";
import { tick, timeUp } from "../src/core/session";
import { look } from "../src/game/critters";
import { DISCOVERY_ORDER, STARTER_PARTS, nextDiscovery, splitPart, partId } from "../src/game/parts";

test("a fresh save starts with the starter rocket", () => {
  const s = fresh();
  expect(s.version).toBe(VERSION);
  expect(s.owned).toEqual(STARTER_PARTS);
  expect(s.rocket).toEqual({ nose: "classic", fins: "classic", booster: "spark", paint: 0 });
});

test("old quiz saves keep parent settings but drop quiz progress", () => {
  const s = migrate(JSON.stringify({ version: 1, points: 75, limit: 20, mute: true, skills: {} }));
  expect(s.version).toBe(VERSION);
  expect(s.limit).toBe(20);
  expect(s.mute).toBe(true);
  expect("points" in s).toBe(false);
  expect(s.owned).toEqual(STARTER_PARTS);
});

test("current saves round-trip and repair missing fields", () => {
  const s = fresh();
  s.rocket.booster = "turbo";
  const back = migrate(JSON.stringify({ ...s, stickers: "oops", owned: ["booster.turbo"] }));
  expect(back.rocket.booster).toBe("turbo");
  expect(back.stickers).toEqual([]);
  for (const p of STARTER_PARTS) expect(back.owned).toContain(p);
});

test("garbage and future saves fall back to a fresh save", () => {
  expect(migrate("not json")).toEqual(fresh());
  expect(migrate(JSON.stringify({ version: 99 }))).toEqual(fresh());
  expect(migrate(null)).toEqual(fresh());
});

test("discoveries come in a fixed order and run out", () => {
  const owned = [...STARTER_PARTS];
  for (const expected of DISCOVERY_ORDER) {
    expect(nextDiscovery(owned)).toBe(expected);
    owned.push(expected);
  }
  expect(nextDiscovery(owned)).toBeUndefined();
  expect(splitPart(partId("fins", "wing"))).toEqual(["fins", "wing"]);
});

test("play time resets at local midnight and respects the limit", () => {
  const s = fresh();
  s.limit = 10;
  const day = new Date(2026, 0, 1, 17);
  expect(tick(s, 599_999, day)).toBe(false);
  expect(tick(s, 1, day)).toBe(true);
  expect(timeUp(s)).toBe(true);
  expect(tick(s, 0, new Date(2026, 0, 2, 8))).toBe(false);
  s.limit = 0;
  expect(tick(s, 9_000_000, day)).toBe(false);
});

test("version 2 saves keep their rocket and get a welcome egg", () => {
  const v2 = { version: 2, rocket: { nose: "star", fins: "wing", booster: "turbo", paint: 2 }, owned: [...STARTER_PARTS, "nose.star"], shards: 40 };
  const s = migrate(JSON.stringify(v2));
  expect(s.version).toBe(VERSION);
  expect(s.rocket.nose).toBe("star");
  expect(s.shards).toBe(40);
  expect(s.eggs).toBe(1);
  expect(s.critters).toEqual([]);
});

test("critters look the same every time for the same seed", () => {
  expect(look(1234)).toEqual(look(1234));
  const kinds = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(look(i))));
  expect(kinds.size).toBeGreaterThan(30);
});
