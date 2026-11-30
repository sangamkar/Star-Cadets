# Architecture

## Rendering
Phaser 3 with WebGL. The canvas is sized in device pixels (capped at 2×) and shown at CSS size via Phaser's `zoom = 1/DPR`, so it is sharp on Retina iPads (`src/core/view.ts`). Every scene works in design units where the screen is 1080 units tall; each camera's zoom maps those units to canvas pixels.

## Scenes
- `Boot` generates all textures, then starts `Launch` and the `UI` overlay.
- `Launch`: sunset pad. Holding anywhere charges the engines; at full charge the rocket lifts off through the clouds to the star map.
- `Map`: the hub. Tap a planet and the rocket flies there along a curve. The sun, comets, UFOs, crew critters and empty sky all react to taps. Badges show waiting eggs and unseen parts.
- `Blaster`: hand-rolled circle collisions (no physics engine). Auto-fire, drag to steer, tap to zap. After 18 rocks a boss arrives; beating it gives an egg and returns to the map.
- `Ocean`: tap to fire the claw; it grabs the nearest creature within reach and reels it in. Six catches raise a treasure chest holding an egg (once per visit).
- `Nest`: simple hand-written gravity and bounces for critters and fruit, with drag-and-fling. Three taps hatch an egg. Fruit dropped on a critter (or rolling into one) feeds it.
- `Choir`: eight crystals on C pentatonic, so nothing sounds wrong; swiping strums them. Forty notes in one visit earn an egg.
- `Space`: Matter.js physics, no gravity. Holding anywhere steers the rocket toward the finger. Shards are pulled in by a magnet; asteroids bounce; comets drop shards; space buddies chirp. The Moon has gravity near it and any touchdown counts as a landing (a fast one bounces first).
- `Moon`: side-on rover with sprung wheels on a static ground strip. Hold right half to drive, left half to reverse, quick tap to hop. A sleepy alien wakes up as you pass; the crate at the end reveals the next part.
- `Garage`: the rocket is drawn as layers (fins, booster, body, nose). Spare parts drag or tap onto it; the paint bucket cycles colours.
- `Rest`: calm wind-down when today's play time is used up.
- `UI`: screen-space overlay with the shard meter, the garage button, the parent gear and play-time tracking.

Moving between areas goes through `game/flow.ts`, which fades out and redirects to `Rest` when time is up, so the current flight always finishes first. `homeButton(scene)` shows the round star-map button in the overlay while a scene runs. `game/rewards.ts` hands out shards and the egg prize animation.

## Art and sound
All art is drawn with Canvas 2D at 2× and registered as textures (`src/art/textures.ts`). All audio is synthesised with Web Audio (`src/core/audio.ts`): a step sequencer with a mood per area (pad, space, moon, garage, rest) and layered effects (thrust, pickups that climb a pentatonic scale with the combo, bumps, landing fanfare, snaps, creature chirps).

## State
`src/core/storage.ts` keeps one versioned save in `localStorage`. Version 2 replaced the old quiz save; migration keeps only the parent settings. Version 3 added eggs (a fresh save starts with one), critters (`{ seed, fed }`) and per-planet counters; version 2 saves upgrade in place. Parts are ids like `booster.turbo`; crates reveal them in `DISCOVERY_ORDER`.

## Tests
Vitest covers saves, migration, discovery order and play-time limits. Playwright covers the full loop (launch → fly → land → drive → crate → garage → reload), Retina sharpness, frame rate, the parent gate, the session wind-down, offline play and that no request leaves the origin. Test hooks live in `src/testApi.ts` and are only bundled in test mode.
