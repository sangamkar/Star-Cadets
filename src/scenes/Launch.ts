import Phaser from "phaser";
import { tex, RES, ROCKET_H } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { burst, calm, ghostHand, shake } from "../game/fx";
import { arrive, go } from "../game/flow";
import { FLAMES } from "../game/parts";

const SKY_H = 4200;

/** Sunset launch pad: hold anywhere to fire the engines, then lift off. */
export class Launch extends Phaser.Scene {
  rocket!: Phaser.GameObjects.Image;
  smoke!: Phaser.GameObjects.Particles.ParticleEmitter;
  flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  glow!: Phaser.GameObjects.Image;
  ring!: Phaser.GameObjects.Image;
  hand?: { destroy(): void };
  charge = 0;
  holding = false;
  lifted = false;
  liftAt = 0;
  idle = 0;
  vw = 0;
  vh = 0;
  baseX = 0;
  baseY = 0;

  constructor() {
    super("Launch");
  }

  create() {
    this.charge = 0;
    this.holding = false;
    this.lifted = false;
    this.idle = 0;
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    const s = load();

    // Sky: deep space at the top, warm sunset at the horizon.
    tex(this, "sky-launch", 4, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#0b0d2a");
      g.addColorStop(0.55, "#1d1a4f");
      g.addColorStop(0.78, "#6a3f8f");
      g.addColorStop(0.9, "#ff8a6b");
      g.addColorStop(1, "#ffd27a");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 512);
    }, 1);
    this.add.image(vw / 2, vh - SKY_H / 2, "sky-launch").setDisplaySize(vw + 40, SKY_H);
    this.add
      .tileSprite(vw / 2, vh - SKY_H + 1200, vw + 40, 2400, "stars1")
      .setAlpha(0.9);
    this.add.tileSprite(vw / 2, vh - SKY_H + 1200, vw + 40, 2400, "stars2");
    this.add.image(vw * 0.82, vh * 0.3, "ringed").setScale(0.5 / RES).setAlpha(0.8);

    // Sun low on the horizon.
    this.add.image(vw * 0.22, vh * 0.78, "halo").setScale(3.2).setTint(0xffb36b).setAlpha(0.55);
    this.add.circle(vw * 0.22, vh * 0.8, 95, 0xffd98a);

    // Clouds at several heights (the rocket flies through them).
    for (let i = 0; i < 14; i++) {
      const y = vh * 0.5 - i * 260;
      const cl = this.add
        .image(((i * 0.37) % 1) * vw, y, "cloud")
        .setScale((0.8 + (i % 3) * 0.35) / RES)
        .setAlpha(i < 3 ? 0.85 : 0.55)
        .setTint(i < 3 ? 0xffd6e4 : 0xd8d0ff);
      if (!calm())
        this.tweens.add({ targets: cl, x: cl.x + 60, duration: 9000 + i * 500, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    // Rolling hills.
    const hills = this.add.graphics();
    const layers: [number, number, number][] = [
      [0x5a3f8f, vh * 0.74, 40],
      [0x3d2c6e, vh * 0.82, 30],
      [0x2a1f52, vh * 0.9, 22],
    ];
    for (const [color, y, amp] of layers) {
      hills.fillStyle(color, 1);
      hills.beginPath();
      hills.moveTo(-20, vh + 20);
      for (let x = -20; x <= vw + 40; x += 20)
        hills.lineTo(x, y + Math.sin(x / 210 + amp) * amp + Math.sin(x / 90) * amp * 0.3);
      hills.lineTo(vw + 40, vh + 20);
      hills.closePath();
      hills.fillPath();
    }

    // Pad, rocket and the inviting glow.
    this.baseX = vw / 2;
    this.baseY = vh * 0.86;
    this.add.image(this.baseX + 60, this.baseY - 200, "pad").setScale(1 / RES);
    this.glow = this.add
      .image(this.baseX, this.baseY - 60, "halo")
      .setScale(2.2)
      .setTint(0xffb35c)
      .setAlpha(0.5)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.ring = this.add.image(this.baseX, this.baseY - 150, "ring").setScale(1.4).setAlpha(0.6);
    this.tweens.add({ targets: this.glow, alpha: 0.85, scale: 2.6, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.tweens.add({ targets: this.ring, scale: 1.7, alpha: 0.15, duration: 1200, repeat: -1, ease: "Sine.easeOut" });

    this.rocket = this.add.image(this.baseX, this.baseY - 165, "rocket").setScale(1.05 / RES);
    const nozzle = { x: 0, y: (ROCKET_H / 2 - 22) * 1.05 };

    this.smoke = this.add.particles(0, 0, "puff", {
      follow: this.rocket,
      followOffset: nozzle,
      speedX: { min: -260, max: 260 },
      speedY: { min: -20, max: 60 },
      scale: { start: 0.9, end: 3.2 },
      alpha: { start: 0.55, end: 0 },
      tint: [0xf1e8ff, 0xd9cfff, 0xffe0d0],
      lifespan: 1600,
      frequency: 60,
      emitting: false,
    });
    const colors = FLAMES[s.rocket.booster];
    this.flame = this.add.particles(0, 0, "dot", {
      follow: this.rocket,
      followOffset: nozzle,
      speedY: { min: 300, max: 600 },
      speedX: { min: -50, max: 50 },
      scale: { start: 2.2, end: 0.2 },
      alpha: { start: 1, end: 0 },
      tint: colors,
      lifespan: 360,
      frequency: 14,
      blendMode: "ADD",
      emitting: false,
    });
    this.flame.setDepth(1);
    this.rocket.setDepth(2);

    this.input.on("pointerdown", () => {
      audio.unlock();
      audio.setMood("pad");
      this.holding = true;
      this.idle = 0;
      this.charge = Math.min(1, this.charge + 0.12);
      this.hideHint();
      if (!s.taught.includes("launch")) {
        s.taught.push("launch");
        save(s);
      }
    });
    this.input.on("pointerup", () => (this.holding = false));
    this.input.on("pointerupoutside", () => (this.holding = false));

    audio.setMood("pad");
    arrive(this);
    if (!s.taught.includes("launch"))
      this.time.delayedCall(1600, () => this.showHint());
  }

  showHint() {
    if (this.hand || this.lifted) return;
    this.hand = ghostHand(this, { x: this.baseX, y: this.baseY - 240 }, undefined, 1400);
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  update(_t: number, dt: number) {
    if (this.lifted) {
      const age = (this.time.now - this.liftAt) / 1000;
      const vy = Math.min(2600, 120 + age * age * 900);
      this.rocket.y -= (vy * dt) / 1000;
      this.rocket.x = this.baseX + Math.sin(age * 3) * 6;
      const cam = this.cameras.main;
      const targetY = Math.min(this.vh / 2, this.rocket.y + this.vh * 0.1);
      cam.centerOn(this.vw / 2, targetY);
      audio.thrust(1);
      if (this.rocket.y < this.vh - SKY_H + 600) {
        this.lifted = false;
        audio.thrust(0.6);
        go(this, "Space", { fromLaunch: true });
      }
      return;
    }

    this.idle += dt;
    if (this.idle > 5000 && !this.holding) this.showHint();

    if (this.holding) this.charge = Math.min(1, this.charge + dt / 1500);
    else this.charge = Math.max(0, this.charge - dt / 4000);
    const c = this.charge;
    audio.thrust(c * 0.7);
    this.smoke.frequency = c > 0.05 ? Math.max(18, 90 - c * 80) : -1;
    if (c > 0.05 && !this.smoke.emitting) this.smoke.start();
    if (c <= 0.05 && this.smoke.emitting) this.smoke.stop();
    if (c > 0.35 && !this.flame.emitting) this.flame.start();
    if (c <= 0.35 && this.flame.emitting) this.flame.stop();
    const jitter = calm() ? 0 : c * 4;
    this.rocket.x = this.baseX + (Math.random() - 0.5) * jitter;
    this.rocket.y = this.baseY - 165 + (Math.random() - 0.5) * jitter * 0.5;
    this.glow.setTint(Phaser.Display.Color.GetColor(255, 180 - c * 60, 92 - c * 60));
    if (c > 0.6) shake(this, 60, 0.0015 * c);

    if (c >= 1) this.liftoff();
  }

  liftoff() {
    this.lifted = true;
    this.liftAt = this.time.now;
    this.hideHint();
    this.tweens.killTweensOf([this.glow, this.ring]);
    this.ring.setVisible(false);
    this.tweens.add({ targets: this.glow, alpha: 0, duration: 800 });
    this.flame.start();
    this.flame.frequency = 6;
    this.smoke.frequency = 12;
    this.time.delayedCall(1400, () => this.smoke.stop());
    burst(this, this.baseX, this.baseY - 40, { key: "puff", count: 30, speed: 700, tint: 0xf1e8ff, scale: 2, life: 1400 });
    shake(this, 900, 0.006);
    audio.whoosh(1.4, true);
    audio.fanfare(false);
    const s = load();
    s.flights++;
    save(s);
  }
}
