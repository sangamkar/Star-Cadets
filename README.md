# Star Cadets

A wordless, touch-first space game for 5–6 year olds. Hold anywhere to launch, then pick a planet on the star map. Every planet plays differently:

- **The Moon**: fly through space collecting star shards, land, drive a bouncy rover and find new rocket parts in crates.
- **Asteroid Belt**: drag to steer, lasers fire by themselves, tap rocks to zap them with lightning. Catch the rainbow star for triple shots, then beat a goofy boss rock to crack it open.
- **Bubble Sea**: tap anywhere and the submarine's claw shoots down to catch fish, jellyfish, pufferfish (they puff up) and an inky octopus. Six catches bring up a treasure chest.
- **Critter Nest**: tap eggs to hatch your own unique alien. Tickle, toss and feed your critters; the mushroom is a trampoline. Fed critters grow.
- **Crystal Planet**: a giant xylophone (tap or swipe across), drum rocks, a moon that turns a beat on, falling stars to catch and a sky you can draw music on.
- **Space Garage**: snap on new rocket parts and repaint.

Eggs are the big prize on the Asteroid Belt, Bubble Sea and Crystal Planet; they hatch in the nest, and your critters then follow your rocket around the star map and dance on the Crystal Planet. On the map itself, the sun giggles, the planets' eyes follow your rocket, UFOs do loops and comets burst into shards when tapped.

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

- `src/scenes/`: one scene per area (`Launch`, `Map`, `Space`, `Moon`, `Garage`, `Blaster`, `Ocean`, `Nest`, `Choir`, `Rest`) plus the `UI` overlay
- `src/art/galaxy.ts`: art for the star map and the newer planets
- `src/game/critters.ts`: hatchable aliens, each drawn from a seed
- `src/art/textures.ts`: all art, drawn in code at 2× and turned into textures at boot
- `src/core/audio.ts`: procedural music sequencer and layered sound effects (Web Audio, no files)
- `src/game/parts.ts`: rocket parts and the order crates reveal them
- `src/core/storage.ts`: the versioned local save

See `docs/ARCHITECTURE.md` and `docs/DECISIONS.md` for details and `docs/FAMILY_PACK.md` for private customisations.
