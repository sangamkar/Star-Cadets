import Phaser from "phaser";
import { makeTextures, makeRocket, makePart } from "../art/textures";
import { makeGalaxyTextures } from "../art/galaxy";
import { load } from "../core/storage";
import { VARIANTS, type Slot } from "../game/parts";

/** Generates every texture, then starts the game and the overlay. */
export class Boot extends Phaser.Scene {
  constructor() {
    super("Boot");
  }
  create() {
    makeTextures(this);
    makeGalaxyTextures(this);
    const s = load();
    makeRocket(this, s.rocket);
    for (const slot of Object.keys(VARIANTS) as Slot[])
      for (const v of VARIANTS[slot]) makePart(this, slot, v, s.rocket.paint);
    this.scene.launch("UI");
    this.scene.start("Launch");
  }
}
