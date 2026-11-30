import Phaser from "phaser";
import { RES } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { burst, confetti, squash } from "./fx";

/** Screen position (canvas pixels) of a world point, for the UI overlay. */
export function toScreen(scene: Phaser.Scene, x: number, y: number) {
  const cam = scene.cameras.main;
  return { x: (x - cam.worldView.x) * cam.zoom, y: (y - cam.worldView.y) * cam.zoom };
}

/** Add one shard to the save and fly it into the meter. */
export function giveShard(scene: Phaser.Scene, x: number, y: number) {
  const s = load();
  s.shards++;
  scene.game.events.emit("shard", toScreen(scene, x, y));
}

/**
 * The big prize: an egg pops out, bounces, then floats away to the nest.
 * Resolves when the animation is done.
 */
export function giveEgg(scene: Phaser.Scene, x: number, y: number, done?: () => void) {
  const s = load();
  s.eggs++;
  save(s);
  audio.fanfare(true);
  confetti(scene, x, y, 90);
  const halo = scene.add.image(x, y, "halo").setScale(0.5).setTint(0xffe9a0).setBlendMode(Phaser.BlendModes.ADD).setDepth(400);
  const egg = scene.add.image(x, y, "egg").setScale(0.2 / RES).setDepth(401);
  scene.tweens.add({ targets: halo, scale: 4, alpha: 0.6, duration: 700, ease: "Back.easeOut" });
  scene.tweens.add({
    targets: egg,
    scale: 2 / RES,
    duration: 700,
    ease: "Back.easeOut",
    onComplete: () => {
      scene.tweens.add({ targets: egg, angle: { from: -12, to: 12 }, duration: 160, yoyo: true, repeat: 5 });
      scene.time.delayedCall(800, () => audio.chirp(1.6, 3));
      scene.time.delayedCall(1900, () => {
        squash(scene, egg, 0.25);
        burst(scene, egg.x, egg.y, { count: 30, speed: 500, tint: [0xffe9a0, 0xffffff, 0x8fd7ff], depth: 402 });
        scene.tweens.add({ targets: [egg, halo], y: y - 900, scale: 0.4, alpha: 0, duration: 900, ease: "Back.easeIn" });
        audio.whoosh(0.7, true);
        scene.time.delayedCall(1000, () => {
          egg.destroy();
          halo.destroy();
          done?.();
        });
      });
    },
  });
}
