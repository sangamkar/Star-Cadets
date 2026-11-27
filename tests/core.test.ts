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
