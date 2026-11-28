import { test, expect } from "@playwright/test";

test("installed production game reopens offline and contacts no one", async ({ page, context }) => {
  const leaks: string[] = [];
  context.on("request", (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== "http://localhost:4180") leaks.push(r.url());
  });
  await page.goto("http://localhost:4180");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("canvas")).toBeVisible();
  expect(
    await page.evaluate(async () => (await (await fetch("./manifest.webmanifest")).json()).name),
  ).toBe("Star Cadets");
  // Test hooks never ship.
  expect(await page.evaluate(() => "__game" in window)).toBe(false);
  expect(leaks).toEqual([]);
});
