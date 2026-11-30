/** Test-only hooks for Playwright. Never included in production builds. */
import type Phaser from "phaser";
import { load, save } from "./core/storage";
import { tick } from "./core/session";
import type { Space } from "./scenes/Space";
import type { Moon } from "./scenes/Moon";
import type { Garage } from "./scenes/Garage";

declare global {
  interface Window {
    __game: ReturnType<typeof api>;
  }
}

function api(game: Phaser.Game) {
  const active = () =>
    game.scene
      .getScenes(true)
      .map((s) => s.scene.key)
      .filter((k) => k !== "UI");
  const get = <T>(key: string) => game.scene.getScene(key) as unknown as T;
  return {
    state() {
      const s = load();
      const space = get<Space>("Space");
      return {
        scenes: active(),
        save: s,
        canvas: { w: game.canvas.width, h: game.canvas.height },
        rocket: active().includes("Space") ? { x: space.rocket.x, y: space.rocket.y, landed: space.landed } : null,
        shardsLeft: active().includes("Space") ? space.shards.length : null,
      };
    },
    /** Move the rocket next to the next shard so the magnet collects it. */
    collectShard() {
      const space = get<Space>("Space");
      const sh = space.nearestShard() ?? space.shards[0];
      if (!sh) return false;
      space.matter.body.setPosition(space.body, { x: sh.x - 40, y: sh.y }, false);
      space.matter.body.setVelocity(space.body, { x: 0, y: 0 });
      return true;
    },
    /** Drop the rocket gently just above the Moon. */
    approachMoon() {
      const space = get<Space>("Space");
      space.matter.body.setPosition(space.body, { x: 9000 - 505 - 140, y: -150 }, false);
      space.matter.body.setVelocity(space.body, { x: 2, y: 0 });
    },
    /** Teleport the rover just before the crate. */
    driveToCrate() {
      const moon = get<Moon>("Moon");
      const cx = moon.chassis.position.x;
      for (const b of [moon.chassis, ...moon.wheels]) {
        const dx = b.position.x - cx;
        moon.matter.body.setPosition(b, { x: 4760 + dx, y: b.position.y - 300 }, false);
        moon.matter.body.setVelocity(b, { x: 0, y: 0 });
      }
    },
    alienAwake: () => get<Moon>("Moon").awake,
    crateOpened: () => get<Moon>("Moon").opened,
    /** Snap the first spare part in the tray onto the rocket. */
    equipFirst() {
      const garage = get<Garage>("Garage");
      const card = garage.cards[0];
      if (!card) return null;
      garage.equip(card);
      return card.id;
    },
    /** Direct access to a scene for smoke tests. */
    scene: (key: string) => get<Record<string, unknown>>(key),
    /** Jump straight to any scene (for screenshots and smoke tests). */
    goto(key: string) {
      for (const k of active()) game.scene.stop(k);
      game.scene.start(key, { fromMap: true });
    },
    /** Fly from the star map to a planet, as if it were tapped. */
    visit(id: string) {
      (get<{ visit(id: string): void }>("Map")).visit(id);
    },
    tray: () => get<Garage>("Garage").cards.map((c) => c.id),
    advance(ms: number) {
      const s = load();
      tick(s, ms);
      save(s);
    },
  };
}

export function install(game: Phaser.Game) {
  window.__game = api(game);
}
