import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export default defineConfig({
  testDir: "e2e",
  workers: 2,
  use: {
    baseURL: "http://localhost:4173",
    launchOptions: {
      executablePath: existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined,
    },
  },
  projects: [
    { name: "tablet", use: { viewport: { width: 1180, height: 820 } } },
    { name: "phone", use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: [
    {
      command: "npm run build && npx vite preview --port 4180",
      url: "http://localhost:4180",
      timeout: 120000,
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --mode test --port 4173",
      url: "http://localhost:4173",
      reuseExistingServer: true,
    },
  ],
});
