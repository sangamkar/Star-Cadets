import Phaser from "phaser";
import { RES } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { tick } from "../core/session";
import { fitStatic } from "../core/view";
import { calm } from "../game/fx";
import { arrive, go } from "../game/flow";

/** Calm wind-down when today's play time is used up. */
export class Rest extends Phaser.Scene {
  constructor() {
    super("Rest");
  }

  create() {
    const { vw, vh } = fitStatic(this);
    this.cameras.main.setBackgroundColor("#0a0b26");
    this.add.tileSprite(vw / 2, vh / 2, vw + 40, vh + 40, "stars0");
    const twinkle = this.add.tileSprite(vw / 2, vh / 2, vw + 40, vh + 40, "stars2");
    if (!calm()) this.tweens.add({ targets: twinkle, alpha: 0.3, duration: 2400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    // The Moon with our rocket tucked up beside it, sleeping.
    this.add.image(vw / 2, vh * 0.55, "halo").setScale(9).setTint(0xbfb6ff).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD);
    const moon = this.add.image(vw / 2, vh * 0.62, "moon").setScale(0.6 / RES);
    const rocket = this.add.image(vw / 2 + 40, vh * 0.62 - 330, "rocket").setScale(0.7 / RES).setAngle(8);
    const zzz = this.add.image(rocket.x + 90, rocket.y - 120, "zzz").setScale(1.4 / RES);
    if (!calm()) {
      this.tweens.add({ targets: moon, angle: 6, duration: 9000, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.tweens.add({ targets: rocket, angle: 2, y: rocket.y - 10, duration: 2600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.tweens.add({ targets: zzz, y: zzz.y - 50, alpha: { from: 1, to: 0 }, duration: 2400, repeat: -1 });
    }
    audio.thrust(0);
    audio.setMood("rest");
    this.input.on("pointerdown", () => {
      audio.unlock();
      audio.chirp(0.7, 2);
    });
    arrive(this);

    // A new day (or a parent's refuel) wakes the rocket up again.
    this.time.addEvent({
      delay: 2000,
      loop: true,
      callback: () => {
        const s = load();
        if (!tick(s, 0)) {
          save(s);
          go(this, "Launch");
        }
      },
    });
  }
}
