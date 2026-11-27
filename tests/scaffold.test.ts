import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
test("private pack excluded", () =>
  expect(readFileSync(".gitignore", "utf8")).toContain("family-pack/"));
