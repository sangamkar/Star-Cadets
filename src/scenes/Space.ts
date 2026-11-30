import Phaser from "phaser";
import { RES, ROCKET_H } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { zoomFor } from "../core/view";
import { burst, calm, confetti, ghostHand, hitStop, shake, squash } from "../game/fx";
import { arrive, go, homeButton } from "../game/flow";
import { FLAMES } from "../game/parts";

type MBody = MatterJS.BodyType;

const MOON = { x: 9000, y: -150, r: 505 };
const START = { x: 0, y: 600 };
const BOUNDS = { x0: -1800, x1: 10800, y0: -2600, y1: 2600 };
const MAX_SPEED = 17;
const ROCKET_SCALE = 0.8;

type Shard = Phaser.GameObjects.Image & { pulled?: boolean };

/** Open space: steer with one finger, collect shards, bump asteroids, land on the Moon. */
export class Space extends Phaser.Scene {
  rocket!: Phaser.GameObjects.Image;
  body!: MBody;
  flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  starLayers: Phaser.GameObjects.TileSprite[] = [];
  shards: Shard[] = [];
  rocks: { img: Phaser.GameObjects.Image; body: MBody; spin: number }[] = [];
  blips: { img: Phaser.GameObjects.Image; home: { x: number; y: number }; cool: number }[] = [];
  moonBody!: MBody;
  moonImg!: Phaser.GameObjects.Image;
  padGlow!: Phaser.GameObjects.Image;
  arrow!: Phaser.GameObjects.Image;
  hand?: { destroy(): void };
  holding = false;
  pointer = { x: 0, y: 0 };
  heading = -Math.PI / 2;
  combo = 0;
  lastPickup = 0;
  idle = 0;
  landed = false;
  moonHits = 0;
  tumble = 0;
  nextComet = 0;
  baseZoom = 1;
  lead = new Phaser.Math.Vector2();

  constructor() {
    super({
      key: "Space",
      physics: { default: "matter", matter: { gravity: { x: 0, y: 0 }, debug: false } },
    });
  }

  create(data: { fromLaunch?: boolean; fromMap?: boolean }) {
    this.shards = [];
    this.rocks = [];
    this.blips = [];
    this.starLayers = [];
    this.landed = false;
    this.moonHits = 0;
    this.combo = 0;
    this.idle = 0;
    this.holding = false;
    this.nextComet = this.time.now + 6000;
    const s = load();
    const rand = new Phaser.Math.RandomDataGenerator(["stars" + s.flights]);

    this.baseZoom = zoomFor(this) * 0.85;
    const cam = this.cameras.main;
    cam.setZoom(this.baseZoom);
    cam.setBackgroundColor("#0b0d2a");

    // Parallax stars (screen-locked tiles scrolled with the camera).
    for (let k = 0; k < 3; k++) {
      const t = this.add
        .tileSprite(0, 0, 10, 10, "stars" + k)
        .setScrollFactor(0)
        .setOrigin(0.5)
        .setDepth(-100 + k);
      this.starLayers.push(t);
    }
    this.sizeStars();
    this.scale.on("resize", this.onResize, this);
    this.events.once("shutdown", () => this.scale.off("resize", this.onResize, this));

    // Nebulae and distant planets drift slowly behind.
    for (let i = 0; i < 9; i++)
      this.add
        .image(i * 1400 - 1200, rand.between(-1600, 1600), "nebula" + (i % 3))
        .setScale(rand.realInRange(3, 5))
        .setScrollFactor(0.35)
        .setAlpha(0.7)
        .setDepth(-90)
        .setBlendMode(Phaser.BlendModes.ADD);
    this.add.image(3200, -900, "ringed").setScale(1.1 / RES).setScrollFactor(0.45).setDepth(-80);
    this.add.image(6000, 900, "minty").setScale(1.4 / RES).setScrollFactor(0.5).setDepth(-80);

    // Home planet below the start.
    this.add.image(START.x - 700, START.y + 900, "earth").setScale(1 / RES).setDepth(-10);

    // The Moon: destination, with a soft glow and a landing beacon.
    this.add
      .image(MOON.x, MOON.y, "halo")
      .setScale(11)
      .setTint(0xbfb6ff)
      .setAlpha(0.35)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(-6);
    this.moonImg = this.add.image(MOON.x, MOON.y, "moon").setScale(1 / RES).setDepth(-5);
    if (!calm()) this.tweens.add({ targets: this.moonImg, angle: 360, duration: 240000, repeat: -1 });
    this.moonBody = this.matter.add.circle(MOON.x, MOON.y, MOON.r, {
      isStatic: true,
      label: "moon",
      restitution: 0.7,
      friction: 0.2,
    });
    this.padGlow = this.add
      .image(MOON.x - MOON.r - 20, MOON.y, "ring")
      .setScale(1.1)
      .setTint(0x9ff3ff)
      .setDepth(-4);
    this.tweens.add({ targets: this.padGlow, scale: 1.5, alpha: 0.3, duration: 1100, yoyo: true, repeat: -1 });

    // Rocket.
    this.rocket = this.add.image(START.x, START.y, "rocket").setScale(ROCKET_SCALE / RES).setDepth(10);
    this.body = this.matter.add.circle(START.x, START.y, 64, {
      label: "rocket",
      frictionAir: 0.012,
      restitution: 0.75,
      friction: 0,
      density: 0.002,
    });
    this.matter.body.setInertia(this.body, Infinity);
    if (data.fromLaunch || data.fromMap) this.matter.body.setVelocity(this.body, { x: 0, y: -14 });
    this.heading = -Math.PI / 2;

    const colors = FLAMES[s.rocket.booster];
    this.flame = this.add.particles(0, 0, "dot", {
      speed: { min: 260, max: 460 },
      scale: { start: 1.7, end: 0.1 },
      alpha: { start: 1, end: 0 },
      tint: colors,
      lifespan: { min: 220, max: 420 },
      frequency: 12,
      blendMode: "ADD",
      emitting: false,
    });
    this.flame.setDepth(9);
    this.trail = this.add.particles(0, 0, "dot", {
      speed: 10,
      scale: { start: 0.7, end: 0 },
      alpha: { start: 0.35, end: 0 },
      tint: colors[1],
      lifespan: 900,
      frequency: 40,
      blendMode: "ADD",
    });
    this.trail.setDepth(8);

    this.placeShards(rand);
    this.placeRocks(rand);
    this.placeBlips();

    this.arrow = this.add.image(0, 0, "arrow").setDepth(50).setScale(1.2).setVisible(false);

    cam.startFollow(this.rocket, false, 0.08, 0.08);

    // Collisions.
    this.matter.world.on("collisionstart", (ev: Phaser.Physics.Matter.Events.CollisionStartEvent) => {
      for (const pair of ev.pairs) {
        const labels = [pair.bodyA.label, pair.bodyB.label];
        if (!labels.includes("rocket")) continue;
        const other = pair.bodyA.label === "rocket" ? pair.bodyB : pair.bodyA;
        const contact = pair.collision.supports?.[0] ?? { x: this.rocket.x, y: this.rocket.y };
        if (other.label === "moon") this.hitMoon(contact);
        else if (other.label === "rock") this.bumpRock(other, contact);
      }
    });

    // Input: hold anywhere, the rocket flies toward your finger.
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      audio.unlock();
      this.holding = true;
      this.idle = 0;
      this.trackPointer(p);
      if (this.hand) {
        this.hand.destroy();
        this.hand = undefined;
        if (!s.taught.includes("fly")) {
          s.taught.push("fly");
          save(s);
        }
      }
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => this.trackPointer(p));
    this.input.on("pointerup", () => (this.holding = false));
    this.input.on("pointerupoutside", () => (this.holding = false));

    audio.setMood("space");
    arrive(this);
    homeButton(this);
    if (!s.taught.includes("fly")) this.time.delayedCall(1300, () => this.showHint());
  }

  onResize() {
    this.baseZoom = zoomFor(this) * 0.85;
    this.sizeStars();
  }

  sizeStars() {
    const { width, height } = this.scale;
    const z = this.cameras.main.zoom;
    // Screen-locked objects are still zoomed, so size them in world units.
    for (const t of this.starLayers) {
      t.setPosition(width / 2, height / 2);
      t.setSize(width / z + 400, height / z + 400);
    }
  }

  trackPointer(p: Phaser.Input.Pointer) {
    this.pointer.x = p.x;
    this.pointer.y = p.y;
  }

  showHint() {
    if (this.hand || this.landed) return;
    // Demonstrate: press near the rocket and drag toward the next shard / the Moon.
    const target = this.nearestShard() ?? this.moonImg;
    const from = { x: this.rocket.x + 60, y: this.rocket.y - 40 };
    const dx = target.x - this.rocket.x,
      dy = target.y - this.rocket.y;
    const d = Math.hypot(dx, dy) || 1;
    const to = { x: from.x + (dx / d) * 380, y: from.y + (dy / d) * 380 };
    this.hand = ghostHand(this, from, to, 1100);
  }

  nearestShard() {
    let best: Shard | undefined,
      bd = Infinity;
    for (const sh of this.shards) {
      const d = Phaser.Math.Distance.Between(sh.x, sh.y, this.rocket.x, this.rocket.y);
      if (d < bd) {
        bd = d;
        best = sh;
      }
    }
    return bd < 1800 ? best : undefined;
  }

  // ---------- level layout ----------

  placeShards(rand: Phaser.Math.RandomDataGenerator) {
    // Trails of shards that lead toward the Moon, with playful waves and loops.
    let x = START.x + 250,
      y = START.y - 450;
    while (x < MOON.x - 900) {
      const kind = rand.between(0, 2);
      const n = rand.between(7, 11);
      const amp = rand.between(80, 260);
      const ty = Phaser.Math.Clamp(y + rand.between(-500, 500), -1500, 1500);
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        let px = x + u * 900,
          py = Phaser.Math.Linear(y, ty, u);
        if (kind === 0) py += Math.sin(u * Math.PI * 2) * amp;
        if (kind === 1) {
          const a = u * Math.PI * 2;
          px = x + 450 + Math.cos(a) * 260;
          py = (y + ty) / 2 + Math.sin(a) * 260;
        }
        this.addShard(px, py);
      }
      x += 1100 + rand.between(0, 400);
      y = ty;
    }
    // A welcome arc right above the start.
    for (let i = 0; i < 6; i++) this.addShard(START.x + Math.sin(i * 0.5) * 120, START.y - 300 - i * 120);
  }

  addShard(x: number, y: number) {
    const sh = this.add.image(x, y, "shard").setScale(0.75 / RES).setDepth(5) as Shard;
    if (!calm()) {
      this.tweens.add({
        targets: sh,
        scale: { from: 0.68 / RES, to: 0.85 / RES },
        angle: { from: -8, to: 8 },
        duration: 700 + Math.random() * 400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
    this.shards.push(sh);
    return sh;
  }

  placeRocks(rand: Phaser.Math.RandomDataGenerator) {
    for (let i = 0; i < 30; i++) {
      const x = rand.between(600, MOON.x - 800),
        y = rand.between(-2200, 2200);
      if (Math.abs(y - START.y) < 400 && x < 1200) continue;
      const size = rand.realInRange(0.6, 1.5);
      const r = 56 * size;
      const img = this.add
        .image(x, y, "asteroid" + (i % 3))
        .setScale(size / RES)
        .setDepth(4);
      const body = this.matter.add.circle(x, y, r * 0.92, {
        label: "rock",
        restitution: 0.8,
        frictionAir: 0.002,
        density: 0.004,
      });
      this.matter.body.setVelocity(body, { x: rand.realInRange(-0.5, 0.5), y: rand.realInRange(-0.5, 0.5) });
      this.rocks.push({ img, body, spin: rand.realInRange(-0.6, 0.6) });
    }
  }

  placeBlips() {
    for (const [x, y] of [
      [3400, -350],
      [6600, 420],
    ]) {
      const img = this.add.image(x, y, "blip").setScale(0.8 / RES).setDepth(6);
      if (!calm())
        this.tweens.add({ targets: img, y: y - 40, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.blips.push({ img, home: { x, y }, cool: 0 });
    }
  }

  // ---------- events ----------

  bumpRock(rock: MBody, contact: { x: number; y: number }) {
    const rv = Math.hypot(this.body.velocity.x - rock.velocity.x, this.body.velocity.y - rock.velocity.y);
    const force = Phaser.Math.Clamp(rv / MAX_SPEED, 0, 1);
    if (force < 0.08) return;
    audio.bump(force);
    burst(this, contact.x, contact.y, { count: 8 + Math.round(force * 14), speed: 300 + force * 300, tint: [0xffffff, 0xffd98a] });
    squash(this, this.rocket, 0.12 + force * 0.2, { x: ROCKET_SCALE / RES, y: ROCKET_SCALE / RES });
    shake(this, 120 + force * 150, 0.002 + force * 0.006);
    if (force > 0.5) hitStop(this, 55);
    // A little spin for fun.
    this.tumble += (Math.random() < 0.5 ? -1 : 1) * force * 2.2;
  }

  hitMoon(contact: { x: number; y: number }) {
    if (this.landed) return;
    this.moonHits++;
    const speed = Math.hypot(this.body.velocity.x, this.body.velocity.y);
    if (speed > 8 && this.moonHits < 2) {
      // Too fast: cartoon bounce-tumble, then we still land on the next touch.
      audio.bump(1);
      burst(this, contact.x, contact.y, { key: "puff", count: 18, speed: 420, tint: 0xe8e4ff, scale: 1.4, life: 900 });
      shake(this, 260, 0.008);
      hitStop(this, 70);
      this.tumble += 6;
      return;
    }
    this.land(contact);
  }

  land(contact: { x: number; y: number }) {
    this.landed = true;
    this.holding = false;
    this.flame.stop();
    this.trail.stop();
    audio.thrust(0);
    this.hand?.destroy();
    this.matter.body.setStatic(this.body, true);
    // Stand the rocket upright on the surface at the contact point.
    const a = Math.atan2(contact.y - MOON.y, contact.x - MOON.x);
    const surf = { x: MOON.x + Math.cos(a) * (MOON.r + 70), y: MOON.y + Math.sin(a) * (MOON.r + 70) };
    this.tweens.add({
      targets: this.rocket,
      x: surf.x,
      y: surf.y,
      rotation: a + Math.PI / 2,
      duration: 650,
      ease: "Back.easeOut",
    });
    burst(this, surf.x, surf.y, { key: "puff", count: 24, speed: 380, tint: 0xe8e4ff, scale: 1.6, life: 1100 });
    this.time.delayedCall(350, () => {
      confetti(this, surf.x, surf.y - 100, 70);
      audio.fanfare(true);
    });
    this.cameras.main.stopFollow();
    this.cameras.main.pan(surf.x, surf.y, 900, "Sine.easeInOut");
    this.cameras.main.zoomTo(this.baseZoom * 1.25, 900, "Sine.easeInOut");
    const s = load();
    if (!s.stickers.includes("moon")) s.stickers.push("moon");
    save(s);
    this.time.delayedCall(2400, () => go(this, "Moon"));
  }

  collect(sh: Shard) {
    const now = this.time.now;
    this.combo = now - this.lastPickup < 1300 ? this.combo + 1 : 0;
    this.lastPickup = now;
    audio.pickup(this.combo);
    burst(this, sh.x, sh.y, {
      count: 10 + Math.min(20, this.combo * 2),
      speed: 260 + this.combo * 20,
      tint: [0xfff1b0, 0xffd34f, 0xffffff],
      scale: 0.9,
      life: 550,
    });
    const s = load();
    s.shards++;
    this.game.events.emit("shard", this.worldToScreen(sh.x, sh.y), this.combo);
    this.tweens.killTweensOf(sh);
    sh.destroy();
    this.shards.splice(this.shards.indexOf(sh), 1);
  }

  worldToScreen(x: number, y: number) {
    const cam = this.cameras.main;
    return {
      x: (x - cam.worldView.x) * cam.zoom,
      y: (y - cam.worldView.y) * cam.zoom,
    };
  }

  spawnComet() {
    const cam = this.cameras.main.worldView;
    const fromRight = Math.random() < 0.5;
    const sx = fromRight ? cam.right + 300 : cam.x - 300,
      sy = cam.y - 200;
    const ex = fromRight ? cam.x - 300 : cam.right + 300,
      ey = cam.bottom + 200;
    const head = this.add.image(sx, sy, "halo").setScale(0.7).setTint(0xbff6ff).setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    const core = this.add.circle(sx, sy, 14, 0xffffff).setDepth(7);
    const tail = this.add.particles(0, 0, "dot", {
      follow: head,
      speed: 30,
      scale: { start: 1.6, end: 0 },
      alpha: { start: 0.8, end: 0 },
      tint: [0xbff6ff, 0x8f7bff, 0xffffff],
      lifespan: 900,
      frequency: 10,
      blendMode: "ADD",
    });
    tail.setDepth(6);
    let caught = false;
    let dropped = 0;
    this.tweens.add({
      targets: [head, core],
      x: ex,
      y: ey,
      duration: 5200,
      ease: "Linear",
      onUpdate: (tw) => {
        // Comets sprinkle shards to chase.
        if (tw.progress > 0.15 && tw.progress < 0.85 && dropped < 6 && tw.progress > 0.15 + dropped * 0.11) {
          dropped++;
          const sh = this.addShard(head.x, head.y);
          sh.setScale(0);
          this.tweens.add({ targets: sh, scale: 0.75 / RES, duration: 300, ease: "Back.easeOut" });
        }
        if (!caught && Phaser.Math.Distance.Between(head.x, head.y, this.rocket.x, this.rocket.y) < 140) {
          caught = true;
          audio.sparkle();
          audio.chirp(1.6, 3);
          burst(this, head.x, head.y, { count: 40, speed: 600, tint: [0xbff6ff, 0xffffff, 0xffd34f], scale: 1.2 });
          const s = load();
          if (!s.stickers.includes("comet")) s.stickers.push("comet");
        }
      },
      onComplete: () => {
        head.destroy();
        core.destroy();
        this.time.delayedCall(1000, () => tail.destroy());
        tail.stop();
      },
    });
  }

  // ---------- frame ----------

  update(time: number, delta: number) {
    const dt = Math.min(delta, 50) / 16.67;
    const b = this.body;
    const s = load();
    if (!this.landed) {
      // Steering.
      const cam = this.cameras.main;
      if (this.holding) {
        const wp = cam.getWorldPoint(this.pointer.x, this.pointer.y);
        const dx = wp.x - this.rocket.x,
          dy = wp.y - this.rocket.y;
        const d = Math.hypot(dx, dy);
        if (d > 30) {
          const power = Phaser.Math.Clamp(d / 380, 0.35, 1);
          const tx = (dx / d) * MAX_SPEED * power,
            ty = (dy / d) * MAX_SPEED * power;
          const k = 0.055 * dt;
          this.matter.body.setVelocity(b, {
            x: b.velocity.x + (tx - b.velocity.x) * k,
            y: b.velocity.y + (ty - b.velocity.y) * k,
          });
        }
      }
      // Moon gravity.
      const mdx = MOON.x - b.position.x,
        mdy = MOON.y - b.position.y;
      const md = Math.hypot(mdx, mdy);
      if (md < MOON.r + 1100) {
        const g = 0.22 * Math.pow((MOON.r + 120) / md, 2) * dt;
        this.matter.body.setVelocity(b, { x: b.velocity.x + (mdx / md) * g, y: b.velocity.y + (mdy / md) * g });
      }
      // Soft world edges.
      const pushX = b.position.x < BOUNDS.x0 ? 0.4 : b.position.x > BOUNDS.x1 ? -0.4 : 0;
      const pushY = b.position.y < BOUNDS.y0 ? 0.4 : b.position.y > BOUNDS.y1 ? -0.4 : 0;
      if (pushX || pushY)
        this.matter.body.setVelocity(b, { x: b.velocity.x + pushX * dt, y: b.velocity.y + pushY * dt });

      const speed = Math.hypot(b.velocity.x, b.velocity.y);
      if (speed > MAX_SPEED * 1.4) {
        const f = (MAX_SPEED * 1.4) / speed;
        this.matter.body.setVelocity(b, { x: b.velocity.x * f, y: b.velocity.y * f });
      }

      // Sprite follows the body; nose turns toward travel.
      this.rocket.setPosition(b.position.x, b.position.y);
      if (speed > 1.2) {
        const want = Math.atan2(b.velocity.y, b.velocity.x);
        this.heading = Phaser.Math.Angle.RotateTo(this.heading, want, 0.12 * dt);
      }
      this.tumble *= Math.pow(0.93, dt);
      this.rocket.rotation = this.heading + Math.PI / 2 + this.tumble;

      // Flame from the nozzle.
      const back = this.heading + Math.PI;
      const nozzle = (ROCKET_H / 2 - 22) * ROCKET_SCALE;
      const nx = this.rocket.x + Math.cos(back) * nozzle,
        ny = this.rocket.y + Math.sin(back) * nozzle;
      this.flame.setPosition(nx, ny);
      this.trail.setPosition(nx, ny);
      const deg = Phaser.Math.RadToDeg(back);
      this.flame.setEmitterAngle({ min: deg - 12, max: deg + 12 });
      if (this.holding && !this.flame.emitting) this.flame.start();
      if (!this.holding && this.flame.emitting) this.flame.stop();
      audio.thrust(this.holding ? 0.45 + 0.5 * (speed / MAX_SPEED) : 0);

      // Camera: lead the action and zoom out a bit at speed / near the Moon.
      this.lead.x = Phaser.Math.Linear(this.lead.x, -b.velocity.x * 14, 0.04);
      this.lead.y = Phaser.Math.Linear(this.lead.y, -b.velocity.y * 14, 0.04);
      cam.setFollowOffset(this.lead.x, this.lead.y);
      const nearMoon = Phaser.Math.Clamp(1 - (md - MOON.r) / 1600, 0, 1);
      const zt = this.baseZoom * (1 - 0.14 * (speed / MAX_SPEED) - 0.2 * nearMoon);
      cam.setZoom(Phaser.Math.Linear(cam.zoom, zt, 0.03));

      // Shards: magnet and pickup.
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        const d = Phaser.Math.Distance.Between(sh.x, sh.y, this.rocket.x, this.rocket.y);
        if (d < 230) {
          const pull = (1 - d / 230) * 26 * dt + 4;
          sh.x += ((this.rocket.x - sh.x) / d) * pull;
          sh.y += ((this.rocket.y - sh.y) / d) * pull;
        }
        if (d < 75) this.collect(sh);
      }

      // Space buddies say hello when you fly close.
      for (const bl of this.blips) {
        const d = Phaser.Math.Distance.Between(bl.img.x, bl.img.y, this.rocket.x, this.rocket.y);
        if (d < 220 && time > bl.cool) {
          bl.cool = time + 3500;
          audio.chirp(1.2, 5);
          burst(this, bl.img.x, bl.img.y - 30, { count: 14, tint: [0xff8fd0, 0xffffff], speed: 280 });
          this.tweens.add({ targets: bl.img, angle: 360, duration: 700, ease: "Back.easeOut", onComplete: () => bl.img.setAngle(0) });
          squash(this, bl.img, 0.25, { x: 0.8 / RES, y: 0.8 / RES });
          if (!s.stickers.includes("blip")) s.stickers.push("blip");
        }
      }

      // Off-screen arrow toward the Moon.
      const view = cam.worldView;
      const moonVisible = Phaser.Geom.Rectangle.Overlaps(
        view,
        new Phaser.Geom.Rectangle(MOON.x - MOON.r, MOON.y - MOON.r, MOON.r * 2, MOON.r * 2),
      );
      this.arrow.setVisible(!moonVisible);
      if (!moonVisible) {
        const a = Math.atan2(MOON.y - cam.midPoint.y, MOON.x - cam.midPoint.x);
        const rx = view.width / 2 - 90,
          ry = view.height / 2 - 90;
        const t = Math.min(rx / Math.abs(Math.cos(a) || 1e-6), ry / Math.abs(Math.sin(a) || 1e-6));
        this.arrow.setPosition(cam.midPoint.x + Math.cos(a) * t, cam.midPoint.y + Math.sin(a) * t);
        this.arrow.setRotation(a);
        this.arrow.setScale((1.1 + Math.sin(time / 200) * 0.12) / cam.zoom * this.baseZoom);
      }

      // Idle: show the ghost hand again.
      if (!this.holding) {
        this.idle += delta;
        if (this.idle > 7000) {
          this.idle = 0;
          this.hand?.destroy();
          this.hand = undefined;
          this.showHint();
          this.time.delayedCall(4500, () => {
            this.hand?.destroy();
            this.hand = undefined;
          });
        }
      }

      if (time > this.nextComet) {
        this.nextComet = time + Phaser.Math.Between(11000, 17000);
        this.spawnComet();
      }
    }

    // Rocks drift and spin.
    for (const r of this.rocks) {
      r.img.setPosition(r.body.position.x, r.body.position.y);
      r.img.rotation += r.spin * 0.01 * dt;
    }

    // Parallax.
    const cam = this.cameras.main;
    this.starLayers.forEach((t, k) => {
      const f = [0.05, 0.12, 0.25][k];
      t.tilePositionX = cam.scrollX * f;
      t.tilePositionY = cam.scrollY * f;
    });
    this.sizeStars();
  }
}
