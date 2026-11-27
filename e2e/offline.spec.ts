import { test, expect } from "@playwright/test";
test("installed production game reopens offline with its voice cache", async ({
  page,
  context,
}) => {
  const leaks: string[] = [];
  context.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      new URL(r.url()).origin !== "http://localhost:4180"
    )
      leaks.push(r.url());
  });
  await page.goto("http://localhost:4180");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("canvas")).toBeVisible();
  expect(
    await page.evaluate(async () => {
      const manifest = await (await fetch("./manifest.webmanifest")).json();
      return (
        manifest.name === "Star Cadets" &&
        (await fetch("./voice/b6c625ac.mp3")).ok
      );
    }),
  ).toBe(true);
  expect(await page.evaluate(() => "__game" in window)).toBe(false);
  expect(leaks).toEqual([]);
});
