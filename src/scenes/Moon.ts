import Phaser from "phaser";
import { RES, ROCKET_H } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { zoomFor } from "../core/view";
import { bob, burst, calm, confetti, ghostHand, shake, squash } from "../game/fx";
import { arrive, go, homeButton } from "../game/flow";
import { nextDiscovery, splitPart } from "../game/parts";

type MBody = MatterJS.BodyType;

const LENGTH = 5600;
const STEP = 60;
const BASE_Y = 700;
const CRATE_X = 4900;
const ALIEN_X = 2350;

/** Height of the ground at x (world units, y grows downward). */
function ground(x: number) {
  let y = BASE_Y + Math.sin(x / 420) * 40 + Math.sin(x / 160 + 1) * 12;
  // Craters: smooth dips with raised rims.
  for (const [cx, w, d] of [
    [900, 260, 90],
    [1700, 340, 120],
    [3300, 300, 100],
    [4200, 220, 70],
  ]) {
    const u = (x - cx) / w;
    if (Math.abs(u) < 1.4) y += d * Math.exp(-u * u * 2.2) - 26 * Math.exp(-Math.pow(Math.abs(u) - 1.05, 2) * 18);
  }
  // Ramps: long rise and a sharp drop for big floaty jumps.
  for (const [rx, w, h] of [
    [1250, 300, 150],
    [2900, 360, 190],
    [3850, 260, 130],
  ]) {
    const u = (x - (rx - w)) / w;
    if (u > 0 && u < 1) y -= h * Math.pow(u, 1.6);
    if (u >= 1 && u < 1.25) y -= h * (1 - (u - 1) / 0.25) * (1 - (u - 1) / 0.25);
  }
  // Flat stage for the crate, flat start for the rocket.
  if (x > CRATE_X - 300) y = Phaser.Math.Linear(y, BASE_Y - 20, Math.min(1, (x - (CRATE_X - 300)) / 200));
  if (x < 500) y = Phaser.Math.Linear(BASE_Y, y, Math.max(0, (x - 300) / 200));
  return y;
}

/** Side-on rover drive across bouncy low-gravity hills. */
export class Moon extends Phaser.Scene {
  chassis!: MBody;
  wheels: MBody[] = [];
  roverImg!: Phaser.GameObjects.Image;
  wheelImgs: Phaser.GameObjects.Image[] = [];
  dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  airTrail!: Phaser.GameObjects.Particles.ParticleEmitter;
  crystals: Phaser.GameObjects.Image[] = [];
  alien!: Phaser.GameObjects.Image;
  zzz!: Phaser.GameObjects.Image;
  crate!: Phaser.GameObjects.Image;
  hand?: { destroy(): void };
  starLayers: Phaser.GameObjects.TileSprite[] = [];
  drive = 0;
  downAt = 0;
  pointers = 0;
  airborne = 0;
  awake = false;
  opened = false;
  combo = 0;
  lastPickup = 0;
  idle = 0;
  wasAir = false;

  constructor() {
    super({
      key: "Moon",
      physics: { default: "matter", matter: { gravity: { x: 0, y: 0.55 }, debug: false } },
    });
  }

  create() {
    this.wheels = [];
    this.wheelImgs = [];
    this.crystals = [];
    this.starLayers = [];
    this.awake = false;
    this.opened = false;
    this.drive = 0;
    this.pointers = 0;
    this.combo = 0;
    this.idle = 0;
    const s = load();
    const cam = this.cameras.main;
    cam.setZoom(zoomFor(this) * 0.95);
    cam.setBackgroundColor("#0d0b2e");
    cam.setBounds(-400, -1400, LENGTH + 800, 2600);

    // Sky.
    for (let k = 0; k < 2; k++) {
      const t = this.add.tileSprite(0, 0, 10, 10, "stars" + (k + 1)).setScrollFactor(0).setDepth(-100 + k);
      this.starLayers.push(t);
    }
    this.add.image(900, -150, "earth").setScale(0.55 / RES).setScrollFactor(0.08).setDepth(-90);
    this.add.image(2600, -420, "nebula1").setScale(5).setScrollFactor(0.1).setAlpha(0.6).setDepth(-95).setBlendMode(Phaser.BlendModes.ADD);

    // Distant hills (parallax).
    const far = this.add.graphics().setScrollFactor(0.5).setDepth(-50);
    far.fillStyle(0x2c2754, 1);
    far.beginPath();
    far.moveTo(-1000, 2000);
    for (let x = -1000; x <= LENGTH * 0.6 + 2000; x += 40)
      far.lineTo(x, 380 + Math.sin(x / 300) * 60 + Math.sin(x / 120) * 18);
    far.lineTo(LENGTH * 0.6 + 2000, 2000);
    far.closePath();
    far.fillPath();

    // Ground: visual and physics.
    const g = this.add.graphics().setDepth(0);
    g.fillStyle(0x6f68a3, 1);
    g.beginPath();
    g.moveTo(-400, 2200);
    for (let x = -400; x <= LENGTH + 400; x += 20) g.lineTo(x, ground(x));
    g.lineTo(LENGTH + 400, 2200);
    g.closePath();
    g.fillPath();
    g.fillStyle(0x4c4580, 1);
    g.beginPath();
    g.moveTo(-400, 2200);
    for (let x = -400; x <= LENGTH + 400; x += 20) g.lineTo(x, ground(x) + 70);
    g.lineTo(LENGTH + 400, 2200);
    g.closePath();
    g.fillPath();
    g.lineStyle(8, 0xc9c2f2, 1);
    g.beginPath();
    for (let x = -400; x <= LENGTH + 400; x += 20) {
      if (x === -400) g.moveTo(x, ground(x));
      else g.lineTo(x, ground(x));
    }
    g.strokePath();
    // Pebbles and little craters.
    const rnd = new Phaser.Math.RandomDataGenerator(["moon"]);
    for (let i = 0; i < 120; i++) {
      const x = rnd.between(-300, LENGTH + 300);
      const y = ground(x) + rnd.between(20, 260);
      g.fillStyle(rnd.pick([0x5b548f, 0x847cbc, 0x5b548f]), 1);
      g.fillEllipse(x, y, rnd.between(10, 40), rnd.between(6, 16));
    }
    for (let x = -400; x < LENGTH + 400; x += STEP) {
      const x2 = x + STEP;
      const y1 = ground(x),
        y2 = ground(x2);
      const len = Math.hypot(STEP, y2 - y1);
      const a = Math.atan2(y2 - y1, STEP);
      const t = 60;
      this.matter.add.rectangle(
        (x + x2) / 2 - (Math.sin(a) * t) / 2,
        (y1 + y2) / 2 + Math.cos(a) * t / 2,
        len + 6,
        t,
        { isStatic: true, angle: a, friction: 0.9, label: "ground" },
      );
    }
    // End walls.
    this.matter.add.rectangle(-380, BASE_Y - 600, 60, 1400, { isStatic: true });
    this.matter.add.rectangle(LENGTH + 380, BASE_Y - 600, 60, 1400, { isStatic: true });

    // Our landed rocket at the start.
    this.add.image(260, ground(260) - (ROCKET_H * 0.7) / 2 + 20, "rocket").setScale(0.7 / RES).setDepth(1);

    this.buildRover(560);
    this.placeCrystals();

    // Sleepy alien.
    const ay = ground(ALIEN_X) - 70;
    this.alien = this.add.image(ALIEN_X, ay, "alien-sleep").setScale(1 / RES).setDepth(2);
    this.zzz = this.add.image(ALIEN_X + 60, ay - 90, "zzz").setScale(1 / RES).setDepth(2);
    if (!calm()) {
      this.tweens.add({ targets: this.zzz, y: ay - 130, alpha: { from: 1, to: 0.2 }, duration: 1600, repeat: -1 });
      this.tweens.add({ targets: this.alien, scaleY: 1.04 / RES, duration: 1300, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    // Treasure crate with a beacon of light.
    const cy = ground(CRATE_X) - 52;
    this.add
      .image(CRATE_X, cy - 200, "halo")
      .setScale(1.6, 5)
      .setTint(0xb9adff)
      .setAlpha(0.35)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(1);
    this.crate = this.add.image(CRATE_X, cy, "crate").setScale(1.1 / RES).setDepth(2);
    if (!calm()) this.tweens.add({ targets: this.crate, angle: { from: -3, to: 3 }, duration: 500, yoyo: true, repeat: -1 });

    // Particles.
    this.dust = this.add.particles(0, 0, "puff", {
      speedX: { min: -160, max: -40 },
      speedY: { min: -120, max: -20 },
      scale: { start: 0.35, end: 1.1 },
      alpha: { start: 0.5, end: 0 },
      tint: 0xd8d2ff,
      lifespan: 700,
      frequency: 50,
      emitting: false,
    });
    this.dust.setDepth(3);
    this.airTrail = this.add.particles(0, 0, "dot", {
      follow: this.roverImg,
      speed: 20,
      scale: { start: 1, end: 0 },
      alpha: { start: 0.6, end: 0 },
      tint: [0xffd36b, 0xff8fd0, 0x9ff3ff],
      lifespan: 600,
      frequency: 20,
      blendMode: "ADD",
      emitting: false,
    });
    this.airTrail.setDepth(3);

    cam.startFollow(this.roverImg, false, 0.08, 0.1, -200, 120);
    this.scale.on("resize", this.sizeStars, this);
    this.events.once("shutdown", () => {
      this.scale.off("resize", this.sizeStars, this);
      this.game.events.emit("garage-button", false);
      this.game.events.off("garage", this.toGarage, this);
    });
    this.sizeStars();

    // Input: hold right half to drive, left half to reverse, quick tap to hop.
    this.input.addPointer(1);
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      audio.unlock();
      this.pointers++;
      this.idle = 0;
      this.downAt = this.time.now;
      if (this.pointers > 1) this.hop();
      this.drive = p.x > this.scale.width / 2 ? 1 : -1;
      if (this.hand) {
        this.hand.destroy();
        this.hand = undefined;
        if (!s.taught.includes("drive")) {
          s.taught.push("drive");
          save(s);
        }
      }
    });
    const up = () => {
      this.pointers = Math.max(0, this.pointers - 1);
      if (this.pointers === 0) {
        if (this.time.now - this.downAt < 180) this.hop();
        this.drive = 0;
      }
    };
    this.input.on("pointerup", up);
    this.input.on("pointerupoutside", up);
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (p.isDown && this.pointers === 1) this.drive = p.x > this.scale.width / 2 ? 1 : -1;
    });

    this.game.events.on("garage", this.toGarage, this);
    this.game.events.emit("garage-button", true, false);

    audio.setMood("moon");
    arrive(this);
    homeButton(this);
    if (!s.taught.includes("drive")) this.time.delayedCall(1200, () => this.showHint());
  }

  sizeStars() {
    const { width, height } = this.scale;
    const z = this.cameras.main.zoom;
    for (const t of this.starLayers) {
      t.setPosition(width / 2, height / 2);
      t.setSize(width / z + 400, height / z + 400);
    }
  }

  showHint() {
    if (this.hand) return;
    const cam = this.cameras.main;
    const p = cam.getWorldPoint(this.scale.width * 0.78, this.scale.height * 0.62);
    this.hand = ghostHand(this, { x: p.x, y: p.y }, undefined, 1500);
  }

  buildRover(x: number) {
    const y = ground(x) - 120;
    const group = this.matter.world.nextGroup(true);
    this.chassis = this.matter.add.rectangle(x, y, 190, 46, {
      collisionFilter: { group },
      density: 0.0022,
      friction: 0.5,
      label: "rover",
      chamfer: { radius: 18 },
    });
    for (const dx of [-66, 66]) {
      const w = this.matter.add.circle(x + dx, y + 46, 30, {
        collisionFilter: { group },
        friction: 0.95,
        density: 0.003,
        restitution: 0.25,
        label: "wheel",
      });
      this.matter.add.constraint(this.chassis, w, 0, 0.32, { pointA: { x: dx, y: 34 }, damping: 0.12 });
      this.wheels.push(w);
      this.wheelImgs.push(this.add.image(x + dx, y + 46, "wheel").setScale(1 / RES).setDepth(5));
    }
    this.roverImg = this.add.image(x, y, "rover").setScale(1 / RES).setDepth(4);
  }

  placeCrystals() {
    const spots: [number, number][] = [];
    for (let x = 700; x < CRATE_X - 250; x += 170) spots.push([x, ground(x) - 70]);
    // Floaty arcs over the ramps.
    for (const [rx, h] of [
      [1250, 150],
      [2900, 190],
      [3850, 130],
    ])
      for (let i = 0; i < 6; i++) spots.push([rx + 80 + i * 90, ground(rx) - h - 120 - Math.sin((i / 5) * Math.PI) * 140]);
    for (const [x, y] of spots) {
      if (Math.abs(x - ALIEN_X) < 120) continue;
      const c = this.add.image(x, y, "crystal").setScale(0.75 / RES).setDepth(2);
      if (!calm()) bob(this, c, 10, 900 + Math.random() * 400);
      this.crystals.push(c);
    }
  }

  grounded() {
    return this.wheels.some((w) => {
      const gy = ground(w.position.x);
      return w.position.y > gy - 40;
    });
  }

  hop() {
    if (!this.grounded()) return;
    for (const b of [this.chassis, ...this.wheels])
      this.matter.body.setVelocity(b, { x: b.velocity.x, y: b.velocity.y - 9.5 });
    audio.whoosh(0.35, true);
    audio.chirp(1.4, 2);
    squash(this, this.roverImg, -0.18, { x: 1 / RES, y: 1 / RES });
    burst(this, this.roverImg.x, this.roverImg.y + 60, { key: "puff", count: 10, speed: 200, tint: 0xd8d2ff, scale: 1, life: 600 });
  }

  wakeAlien() {
    this.awake = true;
    this.alien.setTexture("alien-awake");
    this.zzz.destroy();
    this.tweens.killTweensOf(this.alien);
    audio.chirp(1.8, 6);
    audio.sparkle();
    burst(this, this.alien.x, this.alien.y - 40, { count: 24, tint: [0xc8ff9c, 0xfff36b, 0xffffff], speed: 380 });
    const y0 = this.alien.y;
    this.tweens.add({
      targets: this.alien,
      y: y0 - 120,
      duration: 320,
      yoyo: true,
      ease: "Quad.easeOut",
      onComplete: () => {
        if (calm()) return;
        this.tweens.add({ targets: this.alien, angle: { from: -14, to: 14 }, duration: 260, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        this.tweens.add({ targets: this.alien, y: y0 - 30, duration: 260, yoyo: true, repeat: -1, ease: "Quad.easeOut" });
      },
    });
    this.time.addEvent({ delay: 2600, loop: true, callback: () => audio.chirp(1.8, 3) });
    const s = load();
    if (!s.stickers.includes("alien")) s.stickers.push("alien");
    save(s);
  }

  openCrate() {
    this.opened = true;
    const s = load();
    const part = nextDiscovery(s.owned);
    this.tweens.killTweensOf(this.crate);
    shake(this, 200, 0.004);
    this.tweens.add({
      targets: this.crate,
      scaleX: 1.3 / RES,
      scaleY: 0.85 / RES,
      duration: 120,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        audio.pop();
        confetti(this, this.crate.x, this.crate.y - 40, 80);
        burst(this, this.crate.x, this.crate.y - 40, { count: 30, speed: 600, tint: [0xb9adff, 0xffd34f, 0xffffff] });
        this.crate.setAlpha(0.6);
        if (part) {
          s.owned.push(part);
          s.unseen.push(part);
          save(s);
          const [slot, variant] = splitPart(part);
          const oy = { nose: 0.22, fins: 0.67, booster: 0.87 }[slot];
          const prize = this.add
            .image(this.crate.x, this.crate.y - 40, "part-" + slot + "-" + variant)
            .setOrigin(0.5, oy)
            .setScale(0.2 / RES)
            .setDepth(20);
          const glow = this.add
            .image(prize.x, prize.y, "halo")
            .setScale(0.5)
            .setTint(0xffe3a0)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(19);
          audio.fanfare(true);
          this.tweens.add({ targets: [prize, glow], y: this.crate.y - 300, duration: 900, ease: "Back.easeOut" });
          this.tweens.add({ targets: prize, scale: 1.3 / RES, angle: 360, duration: 900, ease: "Back.easeOut" });
          this.tweens.add({ targets: glow, scale: 2.4, duration: 900 });
          this.time.delayedCall(1200, () => {
            if (!calm()) this.tweens.add({ targets: glow, angle: 360, duration: 4000, repeat: -1 });
            this.game.events.emit("garage-button", true, true);
          });
        } else {
          // Everything found already: a crystal fountain instead.
          audio.fanfare(true);
          for (let i = 0; i < 12; i++) {
            const c = this.add.image(this.crate.x, this.crate.y - 40, "crystal").setScale(0.75 / RES).setDepth(3);
            this.tweens.add({
              targets: c,
              x: this.crate.x + (i - 6) * 70,
              y: ground(this.crate.x + (i - 6) * 70) - 70,
              duration: 900,
              ease: "Bounce.easeOut",
              onComplete: () => this.crystals.push(c),
            });
          }
          this.time.delayedCall(1000, () => this.game.events.emit("garage-button", true, true));
        }
      },
    });
  }

  toGarage() {
    go(this, "Garage");
  }

  update(_t: number, delta: number) {
    const dt = Math.min(delta, 50) / 16.67;
    const air = !this.grounded();

    // Drive the wheels.
    const target = this.drive * (this.drive > 0 ? 0.42 : 0.3);
    for (const w of this.wheels) {
      const av = w.angularVelocity + (target - w.angularVelocity) * 0.15 * dt;
      this.matter.body.setAngularVelocity(w, this.drive ? av : w.angularVelocity * 0.97);
    }

    // Keep the rover upright so it never gets stuck on its roof.
    const a = this.chassis.angle;
    if (Math.abs(a) > 0.5 || air) {
      const fix = -a * (air ? 0.02 : 0.05);
      this.matter.body.setAngularVelocity(this.chassis, this.chassis.angularVelocity * 0.9 + fix);
    }

    // Floaty slow motion on big air.
    if (air) this.airborne += delta;
    else this.airborne = 0;
    const big = this.airborne > 350 && !calm();
    const ts = this.matter.world.engine.timing;
    ts.timeScale = Phaser.Math.Linear(ts.timeScale, big ? 0.6 : 1, 0.08);
    if (big && !this.airTrail.emitting) this.airTrail.start();
    if (!big && this.airTrail.emitting) this.airTrail.stop();
    if (this.wasAir && !air && this.airborne === 0) {
      // Landing thump.
      burst(this, this.roverImg.x, this.roverImg.y + 60, { key: "puff", count: 12, speed: 260, tint: 0xd8d2ff, scale: 1.2, life: 700 });
      audio.bump(0.3);
      squash(this, this.roverImg, 0.15, { x: 1 / RES, y: 1 / RES });
    }
    this.wasAir = air;

    // Sync sprites.
    this.roverImg.setPosition(this.chassis.position.x, this.chassis.position.y - 10);
    this.roverImg.setRotation(this.chassis.angle);
    this.wheels.forEach((w, i) => this.wheelImgs[i].setPosition(w.position.x, w.position.y).setRotation(w.angle));

    // Dust and crunch while rolling on the ground.
    const speed = Math.abs(this.chassis.velocity.x);
    this.dust.setPosition(this.wheels[0].position.x, this.wheels[0].position.y + 26);
    if (!air && speed > 2 && !this.dust.emitting) this.dust.start();
    if ((air || speed <= 2) && this.dust.emitting) this.dust.stop();
    if (!air && Math.random() < speed / 30) audio.crunch(Math.min(1, speed / 10));
    audio.thrust(0);

    // Camera leads the way.
    this.cameras.main.setFollowOffset(-Phaser.Math.Clamp(this.chassis.velocity.x * 30, -260, 260) - 120, 120);

    // Crystals.
    const rx = this.roverImg.x,
      ry = this.roverImg.y;
    for (let i = this.crystals.length - 1; i >= 0; i--) {
      const c = this.crystals[i];
      if (Phaser.Math.Distance.Between(c.x, c.y, rx, ry) < 110) {
        const now = this.time.now;
        this.combo = now - this.lastPickup < 1500 ? this.combo + 1 : 0;
        this.lastPickup = now;
        audio.pickup(this.combo + 2);
        burst(this, c.x, c.y, { count: 14, tint: [0x9fffe9, 0x45d6c3, 0xffffff], speed: 300 });
        const s = load();
        s.crystals++;
        const cam = this.cameras.main;
        this.game.events.emit("crystal", { x: (c.x - cam.worldView.x) * cam.zoom, y: (c.y - cam.worldView.y) * cam.zoom });
        this.tweens.killTweensOf(c);
        c.destroy();
        this.crystals.splice(i, 1);
      }
    }

    if (!this.awake && Math.abs(rx - ALIEN_X) < 320) this.wakeAlien();
    if (!this.opened && Math.abs(rx - CRATE_X) < 170) this.openCrate();

    // Idle hint.
    if (this.pointers === 0) {
      this.idle += delta;
      if (this.idle > 7000 && !this.opened) {
        this.idle = 0;
        this.hand?.destroy();
        this.hand = undefined;
        this.showHint();
        this.time.delayedCall(4000, () => {
          this.hand?.destroy();
          this.hand = undefined;
        });
      }
    }

    // Parallax stars.
    const cam = this.cameras.main;
    this.starLayers.forEach((t, k) => {
      t.tilePositionX = cam.scrollX * [0.04, 0.1][k];
      t.tilePositionY = cam.scrollY * [0.04, 0.1][k];
    });
  }
}
