import { test, expect } from "@playwright/test";
test("academy boots", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("canvas")).toBeVisible();
});
