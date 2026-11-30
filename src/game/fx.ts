import Phaser from "phaser";
import { load } from "../core/storage";
import { reducedMotion } from "../core/view";

export const calm = () => reducedMotion(load().reduced);

const CONFETTI = [0xff6b6b, 0xffc94d, 0x4dd6c4, 0x8f7bff, 0x5ab4ff, 0xff8fd0];

/** One-shot particle burst that cleans itself up. */
export function burst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  opts: {
    key?: string;
    count?: number;
    speed?: number;
    tint?: number | number[];
    scale?: number;
    life?: number;
    gravity?: number;
    depth?: number;
  } = {},
) {
  const {
    key = "spark",
    count = 16,
    speed = 360,
    tint = 0xfff1b0,
    scale = 1,
    life = 700,
    gravity = 0,
    depth = 50,
  } = opts;
  const e = scene.add.particles(x, y, key, {
    speed: { min: speed * 0.35, max: speed },
    angle: { min: 0, max: 360 },
    scale: { start: scale, end: 0, ease: "Quad.easeIn" },
    alpha: { start: 1, end: 0.2 },
    rotate: { min: 0, max: 360 },
    lifespan: { min: life * 0.6, max: life },
    tint,
    gravityY: gravity,
    blendMode: key === "confetti" ? "NORMAL" : "ADD",
    emitting: false,
  });
  e.setDepth(depth);
  e.explode(calm() ? Math.ceil(count / 2) : count);
  scene.time.delayedCall(life + 100, () => e.destroy());
  return e;
}

export function confetti(scene: Phaser.Scene, x: number, y: number, count = 60) {
  return burst(scene, x, y, {
    key: "confetti",
    count,
    speed: 900,
    tint: CONFETTI,
    scale: 1.4,
    life: 1800,
    gravity: 900,
  });
}

/** Freeze physics for a beat on big impacts. */
export function hitStop(scene: Phaser.Scene, ms = 50) {
  if (calm()) return;
  const world = (scene as Phaser.Scene & { matter?: Phaser.Physics.Matter.MatterPhysics }).matter?.world;
  if (!world) return;
  world.enabled = false;
  scene.time.delayedCall(ms, () => (world.enabled = true));
}

export function shake(scene: Phaser.Scene, ms: number, intensity: number) {
  if (calm()) return;
  scene.cameras.main.shake(ms, intensity);
}

/** Squash-and-stretch pop on any scalable object. */
export function squash(
  scene: Phaser.Scene,
  target: Phaser.GameObjects.Components.Transform,
  amount = 0.18,
  base?: { x: number; y: number },
) {
  const bx = base?.x ?? target.scaleX,
    by = base?.y ?? target.scaleY;
  // Only restart our own squash, never other animations on the same object.
  squashes.get(target)?.stop();
  target.setScale(bx * (1 + amount), by * (1 - amount));
  const tw = scene.tweens.add({
    targets: target,
    scaleX: bx,
    scaleY: by,
    duration: 420,
    ease: "Elastic.easeOut",
    easeParams: [1.2, 0.4],
  });
  squashes.set(target, tw);
}

const squashes = new WeakMap<object, Phaser.Tweens.Tween>();

/** Gentle forever bob, for "touch me" invitations. */
export function bob(scene: Phaser.Scene, target: Phaser.GameObjects.Components.Transform, dy = 12, ms = 1100) {
  return scene.tweens.add({
    targets: target,
    y: target.y - dy,
    duration: ms,
    yoyo: true,
    repeat: -1,
    ease: "Sine.easeInOut",
  });
}

/**
 * A wordless ghost hand that demonstrates a gesture: press at `from`,
 * optionally drag to `to`, then release. Repeats until destroyed.
 */
export function ghostHand(
  scene: Phaser.Scene,
  from: { x: number; y: number },
  to?: { x: number; y: number },
  hold = 900,
) {
  const hand = scene.add.image(from.x + 30, from.y + 50, "hand").setScale(0.5).setAlpha(0).setDepth(900);
  const ring = scene.add.image(from.x, from.y, "ring").setScale(0.2).setAlpha(0).setDepth(899);
  const loop = () => {
    if (!hand.active) return;
    hand.setPosition(from.x + 30, from.y + 50).setAlpha(0).setScale(0.5);
    scene.tweens.chain({
      targets: hand,
      tweens: [
        { alpha: 0.9, duration: 250 },
        {
          scale: 0.42,
          duration: 160,
          ease: "Quad.easeOut",
          onComplete: () => {
            ring.setPosition(from.x, from.y).setAlpha(0.9).setScale(0.2);
            scene.tweens.add({ targets: ring, scale: 0.6, alpha: 0, duration: 600 });
          },
        },
        to
          ? { x: to.x + 30, y: to.y + 50, duration: hold, ease: "Sine.easeInOut" }
          : { scale: 0.42, duration: hold },
        { scale: 0.5, alpha: 0, duration: 300 },
      ],
      onComplete: () => scene.time.delayedCall(700, loop),
    });
  };
  loop();
  return {
    destroy() {
      scene.tweens.killTweensOf([hand, ring]);
      hand.destroy();
      ring.destroy();
    },
    move(nf: { x: number; y: number }, nt?: { x: number; y: number }) {
      from.x = nf.x;
      from.y = nf.y;
      if (nt && to) {
        to.x = nt.x;
        to.y = nt.y;
      }
    },
  };
}
