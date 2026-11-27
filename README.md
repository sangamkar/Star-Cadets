# Star Cadets

A touch-first space adventure for ages 5–6. Enroll at the academy, fuel rockets on Earth, repair the Moon rover and dock cargo on Mars. Each five-round flight earns stars and a destination badge.

Use Node 22.12+ and npm. Run `npm ci`, then `npm run dev`. Run `npm run lint`, `npm test` and `npm run e2e` for quality checks. Install Chromium with `npx playwright install chromium` if the system has no Chromium installation. Build with `npm run build`. Serve dist/ from HTTPS or localhost. Open the production game online once, then use Safari’s Share → Add to Home Screen on iPad. The service worker caches the game for subsequent offline launches.

Hold the gear for three seconds to open the adult challenge. Parent settings include sound, narration, daily play minutes, reset and a local skill log. All progress stays in the browser.

See docs/FAMILY_PACK.md for private customizations. Destination descriptions live in src/content/planets.ts, puzzle generators in src/learning/generators and mission renderers in src/scenes/missions. Register each mission's puzzle and renderer in the mission dispatch table. Keep puzzle logic independent of Phaser.
