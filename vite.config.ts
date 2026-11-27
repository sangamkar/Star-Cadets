import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { cpSync, existsSync } from "node:fs";
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [
    {
      name: "private-family-pack",
      apply: "build",
      generateBundle() {
        if (process.env.VITE_FAMILY_PACK === "1" && existsSync("family-pack"))
          cpSync("family-pack", "dist/family-pack", { recursive: true });
      },
    },
    VitePWA({
      disable: mode === "test",
      registerType: "autoUpdate",
      manifest: {
        name: "Star Cadets",
        short_name: "Star Cadets",
        description: "A space adventure for young cadets",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "any",
        background_color: "#131a37",
        theme_color: "#131a37",
        icons: [192, 512].map((n) => ({
          src: "icon-" + n + ".png",
          sizes: n + "x" + n,
          type: "image/png",
          purpose: "any",
        })),
      },
      workbox: {
        globPatterns: [
          "**/*.{js,css,html,png,svg,webmanifest,json,m4a,mp3,wav,webp,jpg}",
        ],
        navigateFallback: "index.html",
      },
    }),
  ],
}));
