import { test, expect, type Page } from "@playwright/test";
async function state(page: Page) {
  return page.evaluate(() => window.__game?.state());
}
async function tap(page: Page, id: string) {
  let p;
  await expect
    .poll(async () => {
      p = (await state(page))?.hits.find((h: { id: string }) => h.id === id);
      return !!p;
    })
    .toBe(true);
  await page.mouse.click(p!.x, p!.y);
}
async function shot(page: Page, scene: string) {
  await page.waitForTimeout(280);
  await page.screenshot({
    path:
      "test-results/screenshots/" +
      page.viewportSize()!.width +
      "-" +
      scene +
      ".png",
  });
}
test("enroll, fly and earn mission stars locally", async ({ page }) => {
  test.setTimeout(180000);
  const leaks: string[] = [];
  page.on("request", (r) => {
    if (
      /^https?:/.test(r.url()) &&
      new URL(r.url()).origin !== "http://localhost:4173"
    )
      leaks.push(r.url());
  });
  await page.goto("/");
  await tap(page, "name1");
  await shot(page, "name");
  await tap(page, "next");
  await shot(page, "look");
  await tap(page, "next");
  await shot(page, "launch");
  await expect.poll(async () => (await state(page)).page).toBe("hub");
  await shot(page, "hub");
  for (const id of [1, 2, 3]) {
    await tap(page, "world" + id);
    await expect.poll(async () => (await state(page)).page).toBe("brief");
    await shot(page, "brief" + id);
    await tap(page, "next");
    await shot(page, "mission" + id);
    while ((await state(page)).page === "mission") {
      const p = (await state(page)).problem;
      if (p.won) {
        await page.waitForTimeout(150);
        continue;
      }
      await tap(
        page,
        id === 1
          ? p.start
            ? "tank" + (p.goal - p.start)
            : "cell" + Math.min(3, p.goal - p.filled)
          : id === 2
            ? "part" + p.answer
            : p.angle !== p.answer
              ? "turn"
              : p.mirror !== p.targetMirror
                ? "flip"
                : "dock",
      );
      await page.waitForTimeout(70);
    }
    await shot(page, "reward");
    await tap(page, "next");
  }
  await page.reload();
  await expect.poll(async () => (await state(page))?.save.points).toBe(75);
  expect(leaks).toEqual([]);
});
test("daily refuel needs a held parent key and challenge", async ({ page }) => {
  await page.goto("/");
  await tap(page, "name1");
  await tap(page, "next");
  await tap(page, "next");
  await expect.poll(async () => (await state(page)).page).toBe("hub");
  await page.evaluate(() => window.__game.advance(900000));
  await expect.poll(async () => (await state(page)).page).toBe("rest");
  await shot(page, "rest");
  await tap(page, "parents");
  await expect(page.locator("dialog")).toHaveCount(0);
  const p = (await state(page)).hits.find(
    (v: { id: string }) => v.id === "parents",
  );
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  await page.waitForTimeout(3200);
  await page.mouse.up();
  await expect(page.locator("dialog")).toBeVisible();
  await shot(page, "gate");
  for (const v of ["7", "3", "9"])
    await page.getByRole("button", { name: v, exact: true }).click();
  await shot(page, "parents");
  await page.getByRole("button", { name: "Refuel for today" }).click();
  await expect.poll(async () => (await state(page)).page).toBe("hub");
});

test("advanced fuel tanks combine and the session waits for landing", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "star-cadets.save",
      JSON.stringify({
        version: 1,
        ready: true,
        skills: { counting: { level: 3, streak: 0, struggles: 0, recent: [] } },
      }),
    ),
  );
  await page.goto("/");
  await tap(page, "world1");
  await tap(page, "next");
  await expect
    .poll(async () => (await state(page)).problem.start)
    .toBeGreaterThan(0);
  await shot(page, "addition");
  await page.evaluate(() => window.__game.advance(900000));
  expect((await state(page)).page).toBe("mission");
  for (let round = 0; round < 5; round++) {
    await expect
      .poll(async () => (await state(page)).problem.round)
      .toBe(round);
    const p = (await state(page)).problem;
    await tap(page, "tank" + (p.goal - p.start));
  }
  await expect.poll(async () => (await state(page)).page).toBe("rest");
  expect((await state(page)).save.points).toBe(25);
});
