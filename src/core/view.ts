import Phaser from "phaser";

/** Device pixel ratio we render at (capped for performance). */
export const DPR = Math.min(window.devicePixelRatio || 1, 2);

/** Design height in world units; width follows the screen's aspect ratio. */
export const DESIGN_H = 1080;
const MIN_W = 1100;

export function screenSize() {
  const main = document.getElementById("game")!;
  const r = main.getBoundingClientRect();
  return {
    w: Math.max(1, Math.round(r.width || window.innerWidth)),
    h: Math.max(1, Math.round(r.height || window.innerHeight)),
  };
}

/** Resize the backing canvas so it has one pixel per device pixel. */
export function watchResize(game: Phaser.Game) {
  const apply = () => {
    const { w, h } = screenSize();
    game.scale.resize(Math.round(w * DPR), Math.round(h * DPR));
  };
  window.addEventListener("resize", apply);
  window.addEventListener("orientationchange", () => setTimeout(apply, 200));
  apply();
}

/** Zoom that maps design units to canvas pixels. */
export function zoomFor(scene: Phaser.Scene) {
  const { width, height } = scene.scale;
  return Math.min(height / DESIGN_H, width / MIN_W);
}

/**
 * Point a static (non-following) camera so that world (0,0) is the top-left
 * corner. Returns the visible size in world units.
 */
export function fitStatic(scene: Phaser.Scene, cam = scene.cameras.main) {
  const z = zoomFor(scene);
  cam.setSize(scene.scale.width, scene.scale.height);
  cam.setZoom(z);
  const vw = scene.scale.width / z,
    vh = scene.scale.height / z;
  cam.centerOn(vw / 2, vh / 2);
  return { vw, vh, z };
}

/** Visible size in world units for a following camera. */
export function visible(scene: Phaser.Scene) {
  const z = scene.cameras.main.zoom;
  return { vw: scene.scale.width / z, vh: scene.scale.height / z };
}

export function reducedMotion(reduced: boolean) {
  return reduced || matchMedia("(prefers-reduced-motion: reduce)").matches;
}
