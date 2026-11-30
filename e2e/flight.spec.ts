import { test, expect, type Page } from "@playwright/test";

const ORIGIN = "http://localhost:4173";

async function state(page: Page) {
  return page.evaluate(() => window.__game.state());
}

async function inScene(page: Page, key: string, timeout = 20000) {
  await page.waitForFunction((k) => window.__game?.state().scenes.includes(k), key, { timeout });
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/screenshots/${page.viewportSize()!.width}-${name}.png` });
}

/** Hold the screen until the rocket lifts off (slow machines charge more slowly). */
async function holdToLaunch(page: Page) {
  await page.mouse.down();
  await page.waitForFunction(() => (window.__game.scene("Launch") as unknown as { lifted: boolean }).lifted, null, { timeout: 20000 });
  await page.mouse.up();
}

async function fresh(page: Page) {
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await inScene(page, "Launch");
}

test("launch, fly, land, find a part, snap it on and relaunch", async ({ page }) => {
  test.setTimeout(240000);
  const leaks: string[] = [];
  page.on("request", (r) => {
    if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== ORIGIN) leaks.push(r.url());
  });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await fresh(page);
  await shot(page, "01-launch");

  // Hold anywhere to fire the engines; no text, no menus.
  const vp = page.viewportSize()!;
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await holdToLaunch(page);
  await shot(page, "02-liftoff");
  // Lift-off lands on the star map; the Moon trip starts from there.
  await inScene(page, "Map");
  await shot(page, "02b-map");
  await page.evaluate(() => window.__game.visit("moon"));
  await inScene(page, "Space");
  await shot(page, "03-space");

  // Steering toward the finger moves the rocket.
  const before = (await state(page)).rocket!;
  await page.mouse.move(vp.width * 0.85, vp.height * 0.3);
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await page.mouse.up();
  const after = (await state(page)).rocket!;
  expect(after.x).toBeGreaterThan(before.x + 50);

  for (let i = 0; i < 5; i++) {
    await page.evaluate(() => window.__game.collectShard());
    await page.waitForTimeout(250);
  }
  expect((await state(page)).save.shards).toBeGreaterThanOrEqual(5);
  await shot(page, "04-shards");

  await page.evaluate(() => window.__game.approachMoon());
  await page.waitForFunction(() => window.__game.state().rocket?.landed, null, { timeout: 10000 });
  await shot(page, "05-landed");
  await inScene(page, "Moon");
  await shot(page, "06-moon");

  // Hold the right side to drive.
  await page.mouse.move(vp.width * 0.85, vp.height * 0.6);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  await shot(page, "07-driving");

  await page.evaluate(() => window.__game.driveToCrate());
  await page.waitForFunction(() => window.__game.crateOpened(), null, { timeout: 10000 });
  await page.waitForFunction(() => window.__game.state().save.owned.includes("booster.turbo"), null, { timeout: 5000 });
  await shot(page, "08-crate");

  // The glowing garage button takes us to the workshop.
  await page.waitForTimeout(1400);
  const z = Math.min(vp.height / 1080, vp.width / 1100);
  await page.mouse.click(vp.width - 110 * z, vp.height - 110 * z);
  await inScene(page, "Garage");
  await shot(page, "09-garage");
  expect(await page.evaluate(() => window.__game.tray())).toContain("booster.turbo");
  expect(await page.evaluate(() => window.__game.equipFirst())).toBe("booster.turbo");
  await page.waitForTimeout(600);
  await shot(page, "10-equipped");
  const s = (await state(page)).save;
  expect(s.rocket.booster).toBe("turbo");
  expect(s.unseen).toEqual([]);

  // Progress survives a reload.
  await page.reload();
  await inScene(page, "Launch");
  expect((await state(page)).save.rocket.booster).toBe("turbo");

  expect(errors).toEqual([]);
  expect(leaks).toEqual([]);
});

test("canvas renders one pixel per device pixel on Retina", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(ORIGIN + "/");
  await inScene(page, "Launch");
  const c = await page.evaluate(() => {
    const el = document.querySelector("canvas")!;
    return { w: el.width, css: el.clientWidth };
  });
  expect(c.w).toBeGreaterThanOrEqual(c.css * 2 * 0.95);
  await ctx.close();
});

test("flight keeps a smooth frame rate", async ({ page }) => {
  await fresh(page);
  const vp = page.viewportSize()!;
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await holdToLaunch(page);
  await inScene(page, "Map");
  await page.evaluate(() => window.__game.visit("moon"));
  await inScene(page, "Space");
  await page.mouse.move(vp.width * 0.9, vp.height * 0.4);
  await page.mouse.down();
  const avg = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const times: number[] = [];
        let last = performance.now();
        const start = last;
        const frame = (t: number) => {
          times.push(t - last);
          last = t;
          if (t - start < 5000) requestAnimationFrame(frame);
          else resolve(times.reduce((a, b) => a + b, 0) / times.length);
        };
        requestAnimationFrame(frame);
      }),
  );
  await page.mouse.up();
  console.log("average frame ms", avg.toFixed(1));
  expect(avg).toBeLessThan(20);
});

test("the parent gear needs a three-second hold and an adult check", async ({ page }) => {
  await fresh(page);
  const vp = page.viewportSize()!;
  const z = Math.min(vp.height / 1080, vp.width / 1100);
  const gear = { x: vp.width - 56 * z, y: 56 * z };
  await page.mouse.click(gear.x, gear.y);
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.mouse.move(gear.x, gear.y);
  await page.mouse.down();
  await page.waitForTimeout(3300);
  await page.mouse.up();
  await expect(page.locator("dialog")).toBeVisible();
  for (const v of ["7", "3", "9"]) await page.getByRole("button", { name: v, exact: true }).click();
  await expect(page.getByText("Daily play")).toBeVisible();
  await shot(page, "11-parents");
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("dialog")).toHaveCount(0);
});

test("when play time is up the next stop is the overnight rest", async ({ page }) => {
  await fresh(page);
  await page.evaluate(() => window.__game.advance(16 * 60000));
  const vp = page.viewportSize()!;
  await page.mouse.move(vp.width / 2, vp.height / 2);
  await holdToLaunch(page);
  await inScene(page, "Rest");
  await shot(page, "12-rest");
});
