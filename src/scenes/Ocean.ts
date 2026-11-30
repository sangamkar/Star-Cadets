import Phaser from "phaser";
import { RES, tex } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { burst, calm, ghostHand } from "../game/fx";
import { arrive, homeButton } from "../game/flow";
import { giveEgg, giveShard } from "../game/rewards";

type Kind = 0 | 1 | 2 | 3 | 4 | 5;
type Swimmer = {
  img: Phaser.GameObjects.Image;
  kind: Kind;
  vx: number;
  baseY: number;
  t: number;
  scale: number;
  puffed: number;
  caught: boolean;
};
type Bubble = { img: Phaser.GameObjects.Image; vy: number; t: number };

const SURFACE = 150;
const CATCHES_FOR_CHEST = 6;
/** How big each creature is drawn (texture scale, before RES). */
const SIZES: Record<Kind, number> = { 0: 0.9, 1: 0.9, 2: 0.8, 3: 0.85, 4: 0.8, 5: 0.75 };

/** Bubble Sea: tap anywhere and the submarine's claw shoots down to catch sea creatures. */
export class Ocean extends Phaser.Scene {
  vw = 0;
  vh = 0;
  floor = 0;
  sub!: Phaser.GameObjects.Image;
  claw!: Phaser.GameObjects.Image;
  line!: Phaser.GameObjects.Graphics;
  swimmers: Swimmer[] = [];
  bubbles: Bubble[] = [];
  /** idle: hanging under the sub; down: shooting to target; up: reeling in. */
  clawState: "idle" | "down" | "up" = "idle";
  clawTarget = { x: 0, y: 0 };
  held?: Swimmer | "chest";
  subTargetX = 0;
  caughtHere = 0;
  chest?: Phaser.GameObjects.Image;
  chestGiven = false;
  tray: Phaser.GameObjects.GameObject[] = [];
  nextBubble = 0;
  hand?: { destroy(): void };
  touched = false;

  constructor() {
    super("Ocean");
  }

  create() {
    this.swimmers = [];
    this.bubbles = [];
    this.tray = [];
    this.clawState = "idle";
    this.held = undefined;
    this.caughtHere = 0;
    this.chest = undefined;
    this.chestGiven = false;
    this.touched = false;
    this.hand = undefined;
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    this.floor = vh - 110;
    const s = load();

    tex(this, "sea-bg", 4, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#8fe3ff");
      g.addColorStop(0.14, "#8fe3ff");
      g.addColorStop(0.15, "#3fb8e6");
      g.addColorStop(0.5, "#1f6fc2");
      g.addColorStop(1, "#13285e");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 512);
    }, 1);
    this.add.image(vw / 2, vh / 2, "sea-bg").setDisplaySize(vw + 20, vh + 20);
    // Sky clouds and the wavy surface.
    this.add.image(vw * 0.2, 50, "cloud").setScale(0.5 / RES).setAlpha(0.9);
    this.add.image(vw * 0.75, 40, "cloud").setScale(0.4 / RES).setAlpha(0.9);
    const waves = this.add.graphics().setDepth(30);
    waves.fillStyle(0xbff3ff, 0.8);
    for (let x = -40; x < vw + 40; x += 80) waves.fillEllipse(x, SURFACE, 90, 26);
    if (!calm()) this.tweens.add({ targets: waves, x: 40, duration: 1800, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    for (let i = 0; i < Math.ceil(vw / 400) + 1; i++)
      this.add.image(i * 420, SURFACE + 400, "rays").setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.6).setDepth(1);

    // Sea floor: sand, rocks, coral and swaying seaweed.
    const sand = this.add.graphics().setDepth(4);
    sand.fillStyle(0xf2d59a, 1);
    sand.beginPath();
    sand.moveTo(-20, vh + 20);
    for (let x = -20; x <= vw + 40; x += 30) sand.lineTo(x, this.floor + Math.sin(x / 140) * 18);
    sand.lineTo(vw + 40, vh + 20);
    sand.closePath();
    sand.fillPath();
    sand.fillStyle(0xe0bd7a, 1);
    for (let i = 0; i < 30; i++) sand.fillCircle(((i * 173) % vw) + 10, this.floor + 30 + ((i * 37) % 60), 5);
    for (let i = 0; i < 9; i++) {
      const x = (i + 0.5) * (vw / 9) + Phaser.Math.Between(-40, 40);
      const w = this.add.image(x, this.floor + 30, "seaweed").setOrigin(0.5, 1).setScale((0.6 + (i % 3) * 0.25) / RES).setDepth(3);
      if (!calm()) this.tweens.add({ targets: w, angle: { from: -8, to: 8 }, duration: 1600 + i * 120, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    for (const fx of [0.12, 0.45, 0.8]) this.add.image(vw * fx, this.floor + 20, "coral").setOrigin(0.5, 1).setScale(0.9 / RES).setDepth(5);
    for (const fx of [0.3, 0.62, 0.93]) this.add.image(vw * fx, this.floor + 30, "asteroid2").setScale(0.6 / RES).setDepth(5).setTint(0x6d7fa8);

    // Submarine and claw.
    this.sub = this.add.image(vw / 2, SURFACE + 40, "sub").setScale(0.9 / RES).setDepth(40);
    this.subTargetX = this.sub.x;
    this.line = this.add.graphics().setDepth(38);
    this.claw = this.add.image(this.sub.x, this.sub.y + 110, "claw").setScale(0.9 / RES).setDepth(39);

    for (let i = 0; i < 9; i++) this.spawn(true);

    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      audio.unlock();
      this.touched = true;
      audio.setMood("ocean");
      this.hideHint();
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      this.popNear(w.x, w.y);
      if (w.y < SURFACE + 60) {
        this.subTargetX = Phaser.Math.Clamp(w.x, 120, vw - 120);
        audio.bloop(0.8);
        return;
      }
      if (this.clawState === "idle") this.shoot(w.x, Math.min(w.y, this.floor + 20));
    });

    homeButton(this);
    audio.setMood("ocean");
    arrive(this);
    if (!s.taught.includes("ocean")) {
      s.taught.push("ocean");
      save(s);
      this.time.delayedCall(900, () => {
        if (!this.hand && !this.touched) this.hand = ghostHand(this, { x: vw * 0.5, y: vh * 0.6 }, undefined, 700);
      });
    }
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  spawn(anywhere = false) {
    const roll = Math.random();
    const kind = (roll < 0.25 ? 0 : roll < 0.45 ? 1 : roll < 0.58 ? 2 : roll < 0.74 ? 3 : roll < 0.87 ? 4 : 5) as Kind;
    const dir = Math.random() < 0.5 ? 1 : -1;
    const top = SURFACE + 160,
      bottom = this.floor - 80;
    let y = Phaser.Math.Between(top, bottom);
    if (kind === 4) y = this.floor - 60;
    if (kind === 5) y = this.floor - 10;
    const x = anywhere ? Phaser.Math.Between(80, this.vw - 80) : dir > 0 ? -120 : this.vw + 120;
    const scale = SIZES[kind] / RES;
    const img = this.add.image(x, y, "fish" + kind).setScale(scale).setDepth(kind === 5 ? 6 : 20);
    const speed = { 0: 120, 1: 190, 2: 60, 3: 40, 4: 70, 5: 0 }[kind];
    const vx = kind === 5 ? 0 : dir * speed * Phaser.Math.FloatBetween(0.8, 1.2);
    img.setFlipX(vx < 0);
    this.swimmers.push({ img, kind, vx, baseY: y, t: Math.random() * 10, scale, puffed: 0, caught: false });
  }

  popNear(x: number, y: number) {
    for (const b of [...this.bubbles])
      if (Phaser.Math.Distance.Between(b.img.x, b.img.y, x, y) < 60) {
        audio.bloop(1.2 + Math.random() * 0.6);
        burst(this, b.img.x, b.img.y, { count: 8, speed: 200, tint: 0xe8fbff });
        b.img.destroy();
        this.bubbles.splice(this.bubbles.indexOf(b), 1);
      }
    // Pufferfish puff up when you poke near them.
    for (const f of this.swimmers)
      if (f.kind === 2 && !f.caught && Phaser.Math.Distance.Between(f.img.x, f.img.y, x, y) < 120) this.puff(f);
  }

  puff(f: Swimmer) {
    if (f.puffed > 0) return;
    f.puffed = 1.6;
    audio.bloop(0.6);
    this.tweens.add({ targets: f.img, scale: f.scale * 1.6, duration: 200, ease: "Back.easeOut" });
  }

  shoot(x: number, y: number) {
    this.clawState = "down";
    this.clawTarget = { x, y };
    this.subTargetX = Phaser.Math.Clamp(x, 120, this.vw - 120);
    audio.whoosh(0.35, false);
  }

  grab() {
    const { x, y } = this.claw;
    if (this.chest && Phaser.Math.Distance.Between(this.chest.x, this.chest.y, x, y) < 140) {
      this.held = "chest";
      audio.snap();
    } else {
      let best: Swimmer | undefined;
      let bestD = 130;
      for (const f of this.swimmers) {
        const d = Phaser.Math.Distance.Between(f.img.x, f.img.y, x, y);
        if (!f.caught && d < bestD) {
          best = f;
          bestD = d;
        }
      }
      if (best) {
        best.caught = true;
        this.held = best;
        audio.snap();
        audio.chirp(1.4, 2);
        if (best.kind === 4) {
          // Octopus squirts ink, then giggles.
          burst(this, best.img.x, best.img.y, { key: "puff", count: 20, speed: 260, tint: 0x2a1f52, scale: 1.8, life: 1400, depth: 25 });
          this.time.delayedCall(300, () => audio.giggle(1.3));
        }
        if (best.kind === 2) this.puff(best);
      } else {
        audio.bump(0.2);
        burst(this, x, y, { count: 10, speed: 200, tint: 0xe8fbff });
      }
    }
    this.clawState = "up";
  }

  landCatch() {
    const held = this.held;
    this.held = undefined;
    this.clawState = "idle";
    if (!held) return;
    const x = this.sub.x,
      y = this.sub.y;
    if (held === "chest") {
      this.chest!.destroy();
      this.chest = undefined;
      this.chestGiven = true;
      giveEgg(this, this.vw / 2, this.vh / 2);
      return;
    }
    const f = held;
    // Happy spin, then the creature lands in the catch tray and swims home.
    audio.fanfare(false);
    burst(this, x, y + 40, { count: 20, speed: 400, tint: [0xffffff, 0x9ff3ff, 0xffe9a0] });
    giveShard(this, x, y);
    const s = load();
    s.catches++;
    this.caughtHere++;
    this.addToTray(f.kind);
    this.tweens.add({
      targets: f.img,
      angle: 360,
      y: f.img.y - 40,
      duration: 500,
      ease: "Back.easeOut",
      onComplete: () => {
        f.img.setAngle(0);
        f.caught = false;
        f.puffed = 0;
        f.img.setScale(f.scale);
        f.baseY = Phaser.Math.Between(SURFACE + 200, this.floor - 100);
        if (f.kind === 4) f.baseY = this.floor - 60;
        if (f.kind === 5) f.baseY = this.floor - 10;
        this.tweens.add({ targets: f.img, y: f.baseY, duration: 900, ease: "Sine.easeInOut" });
        if (f.vx === 0 && f.kind !== 5) f.vx = 100;
      },
    });
    if (this.caughtHere >= CATCHES_FOR_CHEST && !this.chest && !this.chestGiven) this.showChest();
  }

  addToTray(kind: Kind) {
    if (this.tray.length >= CATCHES_FOR_CHEST * 2) {
      for (const t of this.tray) t.destroy();
      this.tray = [];
    }
    const i = this.tray.length / 2;
    const x = 180 + i * 80,
      y = 70;
    const ring = this.add.circle(x, y, 34, 0xffffff, 0.25).setDepth(60);
    const icon = this.add.image(this.sub.x, this.sub.y, "fish" + kind).setScale(0.1).setDepth(61);
    this.tweens.add({ targets: icon, x, y, scale: 0.42 / RES, duration: 600, ease: "Back.easeOut" });
    this.tray.push(ring, icon);
  }

  showChest() {
    // Keep clear of the home button in the bottom-left corner.
    const x = Phaser.Math.Between(this.vw * 0.3, this.vw * 0.85);
    this.chest = this.add.image(x, this.floor + 400, "chest").setScale(0.9 / RES).setDepth(8);
    this.tweens.add({ targets: this.chest, y: this.floor - 20, duration: 1200, ease: "Back.easeOut" });
    this.tweens.add({ targets: this.chest, angle: { from: -5, to: 5 }, duration: 260, yoyo: true, repeat: -1, delay: 1200 });
    audio.sparkle();
    audio.chirp(1.6, 4);
    this.time.delayedCall(1300, () => {
      if (this.chest && this.clawState === "idle" && !this.hand) this.hand = ghostHand(this, { x: this.chest.x, y: this.chest.y }, undefined, 700);
    });
  }

  update(time: number, dtMs: number) {
    const dt = Math.min(dtMs, 50) / 1000;

    // Submarine glides and bobs on the surface.
    this.sub.x += (this.subTargetX - this.sub.x) * Math.min(1, dt * 4);
    this.sub.y = SURFACE + 40 + Math.sin(time / 500) * 6;
    this.sub.angle = Math.sin(time / 700) * 3 + Phaser.Math.Clamp((this.subTargetX - this.sub.x) / 30, -8, 8);

    // Claw.
    const hang = { x: this.sub.x, y: this.sub.y + 100 };
    if (this.clawState === "idle") {
      this.claw.x = hang.x;
      this.claw.y = hang.y + Math.sin(time / 300) * 4;
    } else if (this.clawState === "down") {
      const d = Phaser.Math.Distance.Between(this.claw.x, this.claw.y, this.clawTarget.x, this.clawTarget.y);
      const step = 1500 * dt;
      if (d <= step) {
        this.claw.setPosition(this.clawTarget.x, this.clawTarget.y);
        this.grab();
      } else {
        this.claw.x += ((this.clawTarget.x - this.claw.x) / d) * step;
        this.claw.y += ((this.clawTarget.y - this.claw.y) / d) * step;
      }
    } else {
      const d = Phaser.Math.Distance.Between(this.claw.x, this.claw.y, hang.x, hang.y);
      const step = 1000 * dt;
      if (d <= step) this.landCatch();
      else {
        this.claw.x += ((hang.x - this.claw.x) / d) * step;
        this.claw.y += ((hang.y - this.claw.y) / d) * step;
      }
      if (this.held === "chest" && this.chest) this.chest.setPosition(this.claw.x, this.claw.y + 50);
      else if (this.held && this.held !== "chest") this.held.img.setPosition(this.claw.x, this.claw.y + 50);
    }
    this.line.clear();
    this.line.lineStyle(6, 0x4b5296, 1);
    this.line.lineBetween(this.sub.x, this.sub.y + 40, this.claw.x, this.claw.y - 10);
    this.line.lineStyle(2, 0xe3e8ff, 1);
    this.line.lineBetween(this.sub.x, this.sub.y + 40, this.claw.x, this.claw.y - 10);

    // Creatures.
    for (const f of [...this.swimmers]) {
      if (f.caught) continue;
      f.t += dt;
      if (f.puffed > 0) {
        f.puffed -= dt;
        if (f.puffed <= 0) this.tweens.add({ targets: f.img, scale: f.scale, duration: 300 });
      }
      const slow = f.puffed > 0 ? 0.3 : 1;
      if (f.kind === 3) {
        // Jellyfish pulse upward, then drift down.
        const pulse = Math.max(0, Math.sin(f.t * 2.2));
        f.baseY += (-pulse * 90 + 30) * dt;
        f.baseY = Phaser.Math.Clamp(f.baseY, SURFACE + 150, this.floor - 120);
        f.img.setScale(f.scale * (1 + pulse * 0.08), f.scale * (1 - pulse * 0.08));
        f.img.y = f.baseY;
      } else if (f.kind === 4) {
        f.img.y = f.baseY - Math.abs(Math.sin(f.t * 2)) * 50;
      } else if (f.kind === 5) {
        f.img.angle += 10 * dt;
      } else {
        f.img.y = f.baseY + Math.sin(f.t * 2) * 16;
      }
      f.img.x += f.vx * dt * slow;
      if ((f.vx > 0 && f.img.x > this.vw + 160) || (f.vx < 0 && f.img.x < -160)) {
        f.img.destroy();
        this.swimmers.splice(this.swimmers.indexOf(f), 1);
        this.spawn();
      }
    }

    // Bubbles rise from the floor; tap them to pop.
    if (time > this.nextBubble) {
      this.nextBubble = time + 450;
      const x = Phaser.Math.Between(40, this.vw - 40);
      const img = this.add.image(x, this.floor, "bubble").setScale(Phaser.Math.FloatBetween(0.5, 1.3) / RES).setDepth(22);
      this.bubbles.push({ img, vy: Phaser.Math.Between(80, 160), t: Math.random() * 6 });
    }
    for (const b of [...this.bubbles]) {
      b.t += dt;
      b.img.y -= b.vy * dt;
      b.img.x += Math.sin(b.t * 3) * 0.8;
      if (b.img.y < SURFACE + 10) {
        b.img.destroy();
        this.bubbles.splice(this.bubbles.indexOf(b), 1);
      }
    }
    if (this.chest && this.held !== "chest" && Math.random() < 0.05)
      burst(this, this.chest.x + Phaser.Math.Between(-40, 40), this.chest.y - 30, { count: 2, speed: 80, tint: 0xffe9a0, depth: 9 });
  }
}
