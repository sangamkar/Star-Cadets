import Phaser from "phaser";
import { load, save } from "../core/storage";
import { timeUp } from "../core/session";
import { audio } from "../core/audio";

export type SceneKey = "Launch" | "Space" | "Moon" | "Garage" | "Rest";

let busy = false;

/**
 * Move between areas with a soft fade. If today's play time is used up,
 * the next stop is always the overnight rest instead.
 */
export function go(from: Phaser.Scene, to: SceneKey, data: object = {}) {
  if (busy) return;
  busy = true;
  const s = load();
  save(s);
  const target: SceneKey = to !== "Rest" && timeUp(s) ? "Rest" : to;
  const cam = from.cameras.main;
  audio.whoosh(0.5, false);
  cam.fadeOut(320, 18, 16, 48);
  cam.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
    busy = false;
    from.scene.start(target, data);
  });
}

export function arrive(scene: Phaser.Scene) {
  busy = false;
  scene.cameras.main.fadeIn(420, 18, 16, 48);
}
