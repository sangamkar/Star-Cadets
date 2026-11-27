import { test, expect } from "vitest";
import { skill, record } from "../src/learning/difficulty";
import { rng, fuel, pattern, dock } from "../src/learning/generators";
import { fresh, migrate } from "../src/core/storage";
import { tick } from "../src/core/session";
test("levels follow independent clean and struggle streaks", () => {
  const s = skill();
  for (const m of [0, 0, 0]) record(s, m);
  expect(s.level).toBe(2);
  record(s, 2);
  record(s, 3);
  expect(s.level).toBe(1);
});
test("seeds replay and each puzzle has a reachable solution", () => {
  for (let l = 1; l <= 4; l++)
    for (let i = 0; i < 80; i++) {
      const a = rng(i),
        b = rng(i);
      expect(a()).toBe(b());
      const f = fuel(l, a);
      expect(f.target).toBeLessThanOrEqual(10);
      expect(f.start).toBeLessThan(f.target);
      expect(pattern(l, a).answer).toBeLessThan(3);
      expect(dock(l, a).angle).toBeLessThan(4);
    }
});
test("migration and local midnight", () => {
  const s = migrate('{"points":10}');
  expect(s.points).toBe(10);
  expect(migrate("oops")).toEqual(fresh());
  expect(tick(s, 900000, new Date(2026, 1, 2))).toBe(true);
  expect(tick(s, 0, new Date(2026, 1, 3))).toBe(false);
});
test("isolated misses break clean streaks and assisted rounds reset struggle streaks", () => {
  const s = skill();
  for (const misses of [0, 0, 1, 0, 0]) record(s, misses);
  expect(s.level).toBe(1);
  record(s, 0);
  expect(s.level).toBe(2);
  for (const misses of [2, 1, 2]) record(s, misses);
  expect(s.level).toBe(2);
  expect(s.struggles).toBe(1);
});
test("levels stay bounded and accuracy keeps only the most recent twelve rounds", () => {
  const s = skill();
  for (let i = 0; i < 20; i++) record(s, 0);
  expect(s.level).toBe(4);
  expect(s.recent).toEqual(Array(12).fill(true));
  for (let i = 0; i < 20; i++) record(s, 2);
  expect(s.level).toBe(1);
  expect(s.recent).toEqual(Array(12).fill(false));
});
test("each generator reproduces the same full sequence for a seed", () => {
  for (const gen of [fuel, pattern, dock]) {
    const a = rng(7541),
      b = rng(7541);
    for (let i = 0; i < 20; i++)
      expect(gen((i % 4) + 1, a)).toEqual(gen((i % 4) + 1, b));
  }
});
test("limits apply at the exact boundary and can be disabled", () => {
  const s = fresh();
  s.limit = 10;
  const today = new Date(2026, 0, 1, 17);
  expect(tick(s, 599999, today)).toBe(false);
  expect(tick(s, 1, today)).toBe(true);
  s.limit = 0;
  expect(tick(s, 900000, today)).toBe(false);
  expect(migrate('{"version":999}')).toEqual(fresh());
});
