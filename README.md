# Star Cadets

A wordless, touch-first space game for 5–6 year olds. Hold anywhere to launch, fly toward your finger to collect star shards, bounce off asteroids, land on the Moon, drive a bouncy rover, find a new rocket part in a crate, and snap it on in the garage.

There is nothing to read, no quiz, no score and no way to fail. Everything runs on the device: no accounts, no analytics, no network requests.

## Run it

Use Node 22.12+.

```bash
npm ci
npm run dev
```

Quality checks:

```bash
npm run lint
npm test
npx playwright install chromium
npm run e2e
```

Stop any other Vite dev server for this project before `npm run e2e`; two dev servers share Vite's dependency cache and keep reloading each other.

`npm run build` writes a static site to `dist/`. Serve it from HTTPS or localhost, open it once on the iPad and use Share → Add to Home Screen. The service worker caches the whole game for offline play.

## For grown-ups

Hold the gear in the top-right corner for three seconds, then tap seven, three, nine. Settings: sound, music and effects volume, daily play time (default 15 minutes), reduced motion, refuel for today, reset.

When play time is up, the current flight finishes and the rocket goes to sleep beside the Moon until the next day.

## Where things live

- `src/scenes/`: one scene per area (`Launch`, `Space`, `Moon`, `Garage`, `Rest`) plus the `UI` overlay
- `src/art/textures.ts`: all art, drawn in code at 2× and turned into textures at boot
- `src/core/audio.ts`: procedural music sequencer and layered sound effects (Web Audio, no files)
- `src/game/parts.ts`: rocket parts and the order crates reveal them
- `src/core/storage.ts`: the versioned local save

See `docs/ARCHITECTURE.md` and `docs/DECISIONS.md` for details and `docs/FAMILY_PACK.md` for private customisations.
