import Phaser from "phaser";
import { RES } from "../art/textures";
import { audio } from "../core/audio";
import { openParents } from "../core/parents";
import { load, save } from "../core/storage";
import { tick } from "../core/session";
import { fitStatic } from "../core/view";
import { burst, squash } from "../game/fx";

const GIFT_EVERY = 40;

/** Screen-space overlay: shard meter, parent gear, garage button, play-time tracking. */
export class UI extends Phaser.Scene {
  vw = 0;
  vh = 0;
  shardIcon!: Phaser.GameObjects.Image;
  meter!: Phaser.GameObjects.Graphics;
  gear!: Phaser.GameObjects.Image;
  holdRing!: Phaser.GameObjects.Graphics;
  garageBtn!: Phaser.GameObjects.Image;
  garageGlow!: Phaser.GameObjects.Image;
  homeBtn!: Phaser.GameObjects.Image;
  holdStart = 0;
  saveTimer = 0;
  shown = 0;

  constructor() {
    super("UI");
  }

  create() {
    this.shardIcon = this.add.image(0, 0, "shard").setScale(1 / RES);
    this.meter = this.add.graphics();
    this.gear = this.add.image(0, 0, "gear").setScale(1 / RES).setAlpha(0.55).setInteractive();
    this.holdRing = this.add.graphics();
    this.garageGlow = this.add.image(0, 0, "halo").setScale(1.4).setTint(0xffd34f).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.garageBtn = this.add.image(0, 0, "btn-garage").setScale(1.1 / RES).setVisible(false).setInteractive({ useHandCursor: true });
    this.homeBtn = this.add.image(0, 0, "btn-home").setScale(1 / RES).setVisible(false).setInteractive({ useHandCursor: true });
    this.homeBtn.on("pointerdown", (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      audio.unlock();
      audio.tap();
      squash(this, this.homeBtn, 0.25, { x: 1 / RES, y: 1 / RES });
      this.game.events.emit("home");
    });
    this.game.events.on("home-button", (show: boolean) => this.homeBtn.setVisible(show));
    this.layout();
    this.scale.on("resize", this.layout, this);
    this.shown = load().shards;
    this.drawMeter();

    // Parent gear: press and hold for three seconds.
    this.gear.on("pointerdown", () => (this.holdStart = this.time.now));
    const cancel = () => {
      this.holdStart = 0;
      this.holdRing.clear();
    };
    this.gear.on("pointerup", cancel);
    this.gear.on("pointerout", cancel);

    this.garageBtn.on("pointerdown", () => {
      audio.unlock();
      audio.tap();
      squash(this, this.garageBtn, 0.25, { x: 1.1 / RES, y: 1.1 / RES });
      this.game.events.emit("garage");
    });

    this.game.events.on("shard", (p: { x: number; y: number }) => this.fly(p, "shard"));
    this.game.events.on("crystal", (p: { x: number; y: number }) => this.fly(p, "crystal"));
    this.game.events.on("garage-button", (show: boolean, highlight = false) => {
      this.garageBtn.setVisible(show);
      this.tweens.killTweensOf([this.garageBtn, this.garageGlow]);
      this.garageGlow.setAlpha(0);
      this.garageBtn.setScale(1.1 / RES);
      if (show && highlight) {
        this.garageGlow.setAlpha(0.7);
        this.tweens.add({ targets: this.garageBtn, scale: 1.4 / RES, duration: 520, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        this.tweens.add({ targets: this.garageGlow, scale: 2, alpha: 0.3, duration: 520, yoyo: true, repeat: -1 });
        audio.chirp(1.4, 3);
      }
    });
  }

  layout() {
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    this.shardIcon.setPosition(70, 70);
    this.gear.setPosition(vw - 56, 56);
    this.garageBtn.setPosition(vw - 110, vh - 110);
    this.garageGlow.setPosition(vw - 110, vh - 110);
    this.homeBtn.setPosition(90, vh - 90);
    this.drawMeter();
  }

  /** A ring around the shard icon that fills toward the next gift. */
  drawMeter() {
    const g = this.meter;
    g.clear();
    const frac = (this.shown % GIFT_EVERY) / GIFT_EVERY;
    g.lineStyle(9, 0xffffff, 0.12);
    g.strokeCircle(70, 70, 48);
    if (frac > 0) {
      g.lineStyle(9, 0xffd34f, 1);
      g.beginPath();
      g.arc(70, 70, 48, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
      g.strokePath();
    }
  }

  /** Fly a collected item from the game world into the meter. */
  fly(screen: { x: number; y: number }, key: string) {
    const z = this.cameras.main.zoom;
    const img = this.add.image(screen.x / z, screen.y / z, key).setScale(0.7 / RES);
    this.tweens.add({
      targets: img,
      x: 70,
      y: 70,
      scale: 0.4 / RES,
      duration: 520,
      ease: "Cubic.easeIn",
      onComplete: () => {
        img.destroy();
        this.shown++;
        squash(this, this.shardIcon, 0.3, { x: 1 / RES, y: 1 / RES });
        if (this.shown % GIFT_EVERY === 0) {
          audio.fanfare(false);
          burst(this, 70, 70, { count: 30, speed: 500, tint: [0xffd34f, 0xffffff, 0x9ff3ff], depth: 100 });
        }
        this.drawMeter();
      },
    });
  }

  update(_t: number, delta: number) {
    const s = load();
    const dialog = document.querySelector("dialog[open]");
    if (!document.hidden && !dialog) tick(s, Math.min(delta, 250));
    this.saveTimer += delta;
    if (this.saveTimer > 2000) {
      this.saveTimer = 0;
      save(s);
    }

    if (this.holdStart) {
      const f = Math.min(1, (this.time.now - this.holdStart) / 3000);
      this.holdRing.clear();
      this.holdRing.lineStyle(6, 0xffffff, 0.8);
      this.holdRing.beginPath();
      this.holdRing.arc(this.vw - 56, 56, 34, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
      this.holdRing.strokePath();
      if (f >= 1) {
        this.holdStart = 0;
        this.holdRing.clear();
        this.input.activePointer.reset();
        openParents(this.game);
      }
    }
  }
}
