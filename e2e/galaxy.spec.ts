import { test, expect, type Page } from "@playwright/test";

async function inScene(page: Page, key: string, timeout = 30000) {
  await page.waitForFunction((k) => window.__game?.state().scenes.includes(k), key, { timeout });
}

async function shot(page: Page, name: string) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `test-results/screenshots/${page.viewportSize()!.width}-${name}.png` });
}

const eggs = (page: Page) => page.evaluate(() => window.__game.state().save.eggs);

test("every planet on the star map plays and pays out an egg", async ({ page }) => {
  test.setTimeout(300000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await inScene(page, "Launch");
  await page.evaluate(() => window.__game.goto("Map"));
  await inScene(page, "Map");
  await shot(page, "g01-map");

  // Nest: the welcome egg hatches after three taps.
  expect(await eggs(page)).toBe(1);
  await page.evaluate(() => window.__game.visit("nest"));
  await inScene(page, "Nest");
  for (let i = 0; i < 3; i++) {
    await page.evaluate(() => {
      const s = window.__game.scene("Nest") as unknown as { eggs: unknown[]; tapEgg(e: unknown): void };
      if (s.eggs[0]) s.tapEgg(s.eggs[0]);
    });
    await page.waitForTimeout(250);
  }
  await page.waitForFunction(() => window.__game.state().save.critters.length === 1);
  expect(await eggs(page)).toBe(0);
  await shot(page, "g02-hatched");

  // Blaster: smash rocks until the boss arrives, then beat it.
  await page.evaluate(() => window.__game.goto("Blaster"));
  await inScene(page, "Blaster");
  await page.evaluate(() => {
    const s = window.__game.scene("Blaster") as unknown as { smashed: number; bossTime(): void };
    s.smashed = 18;
    s.bossTime();
  });
  await page.waitForFunction(() => !!(window.__game.scene("Blaster") as unknown as { boss?: unknown }).boss, null, { timeout: 30000 });
  await page.waitForTimeout(2500);
  await shot(page, "g03-boss");
  await page.evaluate(() => {
    const s = window.__game.scene("Blaster") as unknown as { hurtBoss(d: number, x: number, y: number): void };
    s.hurtBoss(99, 500, 300);
  });
  await page.waitForFunction(() => window.__game.state().save.eggs === 1, null, { timeout: 15000 });
  await inScene(page, "Map");

  // Ocean: six catches bring up a treasure chest with an egg inside.
  await page.evaluate(() => window.__game.goto("Ocean"));
  await inScene(page, "Ocean");
  for (let i = 0; i < 6; i++) {
    await page.evaluate(() => {
      type F = { caught: boolean; vx: number; img: { x: number; y: number } };
      const s = window.__game.scene("Ocean") as unknown as { vw: number; swimmers: F[]; shoot(x: number, y: number): void };
      const f = s.swimmers.find((q) => !q.caught && q.img.x > 100 && q.img.x < s.vw - 100)!;
      f.vx = 0;
      s.shoot(f.img.x, f.img.y);
    });
    await page.waitForFunction(() => (window.__game.scene("Ocean") as unknown as { clawState: string }).clawState === "idle", null, { timeout: 20000 });
  }
  expect(await page.evaluate(() => window.__game.state().save.catches)).toBe(6);
  await shot(page, "g04-ocean");
  await page.evaluate(() => {
    const s = window.__game.scene("Ocean") as unknown as { chest: { x: number; y: number }; shoot(x: number, y: number): void };
    s.shoot(s.chest.x, s.chest.y);
  });
  await page.waitForFunction(() => window.__game.state().save.eggs === 2, null, { timeout: 20000 });

  // Choir: real taps on the crystals ring notes.
  await page.evaluate(() => window.__game.goto("Choir"));
  await inScene(page, "Choir");
  const vp = page.viewportSize()!;
  const z = Math.min(vp.height / 1080, vp.width / 1100);
  const crystalY = vp.height - 350 * z;
  for (let i = 0; i < 4; i++) {
    await page.mouse.click(vp.width * (0.2 + i * 0.18), crystalY);
    await page.waitForTimeout(300);
  }
  expect(await page.evaluate(() => window.__game.state().save.notes)).toBeGreaterThanOrEqual(3);
  await shot(page, "g05-choir");

  // The home button returns to the star map, where the crew follows the rocket.
  await page.mouse.click(90 * z, vp.height - 90 * z);
  await inScene(page, "Map");
  await shot(page, "g06-crew");
  expect(errors).toEqual([]);
});
