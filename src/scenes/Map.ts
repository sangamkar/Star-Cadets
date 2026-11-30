import Phaser from "phaser";
import { RES } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { critterScale, critterTexture, look } from "../game/critters";
import { bob, burst, calm, ghostHand, squash } from "../game/fx";
import { arrive, go, type SceneKey } from "../game/flow";
import { giveShard } from "../game/rewards";

type PlanetDef = {
  id: string;
  key: string;
  scene: SceneKey;
  fx: number;
  fy: number;
  /** Radius of the round part inside the texture, in design units. */
  r: number;
  pitch: number;
  eyes?: boolean;
};

export const PLANETS: PlanetDef[] = [
  { id: "moon", key: "moon", scene: "Space", fx: 0.17, fy: 0.3, r: 520, pitch: 0.9, eyes: true },
  { id: "blaster", key: "p-blaster", scene: "Blaster", fx: 0.83, fy: 0.3, r: 112, pitch: 0.7, eyes: true },
  { id: "ocean", key: "p-ocean", scene: "Ocean", fx: 0.17, fy: 0.76, r: 112, pitch: 1.2, eyes: true },
  { id: "nest", key: "p-nest", scene: "Nest", fx: 0.83, fy: 0.76, r: 112, pitch: 1.5, eyes: true },
  { id: "choir", key: "p-choir", scene: "Choir", fx: 0.5, fy: 0.86, r: 112, pitch: 1.3, eyes: true },
  { id: "garage", key: "station", scene: "Garage", fx: 0.5, fy: 0.13, r: 120, pitch: 1, eyes: false },
];

const PLANET_R = 100;

type Planet = {
  def: PlanetDef;
  img: Phaser.GameObjects.Image;
  eyes: { white: Phaser.GameObjects.Image; pupil: Phaser.GameObjects.Image }[];
  x: number;
  y: number;
};

/** The star map: a hub where every planet, the sun and passing UFOs react to a tap. */
export class StarMap extends Phaser.Scene {
  vw = 0;
  vh = 0;
  planets: Planet[] = [];
  rocket!: Phaser.GameObjects.Image;
  flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  sun!: Phaser.GameObjects.Image;
  sunRays!: Phaser.GameObjects.Image;
  crew: { img: Phaser.GameObjects.Image; lag: number; pitch: number; base: number }[] = [];
  trail: { x: number; y: number }[] = [];
  flying = false;
  idle = 0;
  hand?: { destroy(): void };
  ufo?: Phaser.GameObjects.Image;
  nextUfo = 0;
  nextComet = 0;
  stars!: Phaser.GameObjects.TileSprite[];

  constructor() {
    super("Map");
  }

  create() {
    this.planets = [];
    this.crew = [];
    this.trail = [];
    this.flying = false;
    this.idle = 0;
    this.hand = undefined;
    this.ufo = undefined;
    this.nextUfo = this.time.now + 4000;
    this.nextComet = this.time.now + 2500;
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    const s = load();

    this.cameras.main.setBackgroundColor("#0b0d2a");
    this.stars = [0, 1, 2].map((k) =>
      this.add.tileSprite(vw / 2, vh / 2, vw + 40, vh + 40, "stars" + k).setAlpha(0.9),
    );
    for (let i = 0; i < 5; i++)
      this.add
        .image((i / 4) * vw, (i % 2 ? 0.25 : 0.7) * vh, "nebula" + (i % 3))
        .setScale(3)
        .setAlpha(0.55)
        .setBlendMode(Phaser.BlendModes.ADD);

    // Sun in the middle with orbit rings through every planet.
    const sx = vw * 0.5,
      sy = vh * 0.48;
    const orbits = this.add.graphics();
    orbits.lineStyle(3, 0xffffff, 0.1);
    const radii = new Set(PLANETS.map((p) => Math.round(Math.hypot((p.fx * vw - sx) / 1.6, p.fy * vh - sy))));
    for (const r of radii) orbits.strokeEllipse(sx, sy, r * 3.2, r * 2);
    this.sunRays = this.add.image(sx, sy, "halo").setScale(4).setTint(0xffb347).setAlpha(0.45).setBlendMode(Phaser.BlendModes.ADD);
    this.sun = this.add.image(sx, sy, "sun").setScale(0.75 / RES).setInteractive({ useHandCursor: true, pixelPerfect: false });
    if (!calm()) this.tweens.add({ targets: this.sun, angle: { from: -4, to: 4 }, duration: 2400, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.tweens.add({ targets: this.sunRays, scale: 4.6, alpha: 0.3, duration: 1600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.sun.on("pointerdown", () => this.tickleSun());

    // Planets.
    for (const def of PLANETS) {
      const x = def.fx * vw,
        y = def.fy * vh;
      const img = this.add.image(x, y, def.key).setScale(PLANET_R / def.r / RES);
      // Generous circular hit area (texture space) so small fingers can't miss.
      img.setInteractive(new Phaser.Geom.Circle(img.width / 2, img.height / 2, def.r * RES * 1.3), Phaser.Geom.Circle.Contains);
      if (img.input) img.input.cursor = "pointer";
      const eyes: Planet["eyes"] = [];
      if (def.eyes)
        for (const side of [-1, 1]) {
          const white = this.add.image(x + side * 30, y - 8, "eye").setScale(0.55 / RES);
          const pupil = this.add.image(x + side * 30, y - 8, "pupil").setScale(0.55 / RES);
          eyes.push({ white, pupil });
        }
      const p: Planet = { def, img, eyes, x, y };
      this.planets.push(p);
      if (!calm()) {
        const parts = [img, ...eyes.flatMap((e) => [e.white, e.pupil])];
        this.tweens.add({ targets: parts, y: "-=10", duration: 1300 + Math.random() * 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      }
      img.on("pointerdown", () => this.visit(def.id));
    }

    // Badges: eggs waiting in the nest, new parts in the garage.
    if (s.eggs > 0) this.badge("nest", "egg", 0.9);
    if (s.unseen.length) this.badge("garage", "shard", 0.8);

    // The rocket, parked next to the last planet visited.
    const home = this.planets.find((p) => p.def.id === s.at);
    const rx = home ? home.x + (home.x < vw / 2 ? 150 : -150) : vw * 0.36;
    const ry = home ? home.y : vh * 0.5;
    this.rocket = this.add.image(rx, ry, "rocket").setScale(0.36 / RES).setDepth(20);
    if (!calm()) bob(this, this.rocket, 10, 900);
    this.flame = this.add.particles(0, 0, "dot", {
      speed: { min: 60, max: 140 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [0xff5a36, 0xffa63d, 0xfff2a8],
      lifespan: 380,
      frequency: 16,
      blendMode: "ADD",
      emitting: false,
    });
    this.flame.setDepth(19);

    // Your crew of hatched critters follows the rocket around.
    s.critters.slice(-6).forEach((cr, i) => {
      const key = critterTexture(this, cr.seed);
      const base = critterScale(cr, 0.34) / RES;
      const img = this.add.image(rx - 60 - i * 40, ry + 60, key).setScale(base).setDepth(18).setInteractive({ useHandCursor: true });
      const member = { img, lag: 10 + i * 9, pitch: look(cr.seed).pitch, base };
      img.on("pointerdown", (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
        ev.stopPropagation();
        audio.unlock();
        audio.giggle(member.pitch);
        squash(this, img, 0.3, { x: base, y: base });
        this.hearts(img.x, img.y - 30, 2);
      });
      this.crew.push(member);
    });
    for (let i = 0; i < 80; i++) this.trail.push({ x: rx, y: ry });

    // Tap empty space to paint twinkling stars that ring like bells.
    this.input.on("pointerdown", (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      audio.unlock();
      audio.setMood("map");
      this.idle = 0;
      this.hideHint();
      if (over.length) return;
      const wp = this.cameras.main.getWorldPoint(p.x, p.y);
      this.twinkle(wp.x, wp.y);
    });

    audio.setMood("map");
    arrive(this);
    if (!s.taught.includes("map")) this.time.delayedCall(1200, () => this.showHint(s.eggs > 0 ? "nest" : "moon"));
  }

  badge(id: string, key: string, scale: number) {
    const p = this.planets.find((q) => q.def.id === id)!;
    const glow = this.add.image(p.x + 70, p.y - 90, "halo").setScale(0.9).setTint(0xffe9a0).setBlendMode(Phaser.BlendModes.ADD).setDepth(5);
    const b = this.add.image(p.x + 70, p.y - 90, key).setScale(scale / RES).setDepth(6);
    this.tweens.add({ targets: [b, glow], y: "-=16", duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.tweens.add({ targets: b, angle: { from: -10, to: 10 }, duration: 300, yoyo: true, repeat: -1 });
  }

  showHint(id?: string) {
    if (this.hand || this.flying) return;
    const opts = this.planets.filter((p) => !id || p.def.id === id);
    const p = opts[Math.floor(Math.random() * opts.length)];
    this.hand = ghostHand(this, { x: p.x, y: p.y }, undefined, 900);
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  tickleSun() {
    audio.unlock();
    this.idle = 0;
    this.hideHint();
    audio.giggle(0.8);
    this.sun.setTexture("sun-happy");
    squash(this, this.sun, 0.2, { x: 0.75 / RES, y: 0.75 / RES });
    burst(this, this.sun.x, this.sun.y, { count: 40, speed: 600, tint: [0xffd34f, 0xffa63d, 0xffffff], scale: 1.6, life: 900 });
    this.time.delayedCall(1300, () => this.sun.active && this.sun.setTexture("sun"));
  }

  twinkle(x: number, y: number) {
    const idx = Math.round((1 - y / this.vh) * 9);
    audio.bell(idx);
    const st = this.add.image(x, y, "shard").setScale(0).setDepth(3);
    this.tweens.add({ targets: st, scale: 0.5 / RES, angle: 180, duration: 400, ease: "Back.easeOut" });
    this.tweens.add({ targets: st, alpha: 0, delay: 2600, duration: 1400, onComplete: () => st.destroy() });
    burst(this, x, y, { count: 12, speed: 260, tint: [0xffffff, 0xfff1b0, 0x9ff3ff] });
  }

  hearts(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const h = this.add.image(x + (i - n / 2) * 30, y, "heart").setScale(0.4 / RES).setDepth(30);
      this.tweens.add({ targets: h, y: y - 90 - i * 20, alpha: 0, duration: 900, delay: i * 90, onComplete: () => h.destroy() });
    }
  }

  /** Fly the rocket to a planet and land there. */
  visit(id: string) {
    if (this.flying) return;
    const p = this.planets.find((q) => q.def.id === id);
    if (!p) return;
    audio.unlock();
    this.idle = 0;
    this.hideHint();
    const s = load();
    if (!s.taught.includes("map")) s.taught.push("map");
    s.at = id;
    save(s);
    this.flying = true;
    audio.chirp(p.def.pitch, 3);
    squash(this, p.img, 0.2);
    for (const e of p.eyes) this.tweens.add({ targets: [e.white, e.pupil], scale: 0.8 / RES, duration: 200, yoyo: true, hold: 700 });

    this.tweens.killTweensOf(this.rocket);
    const from = new Phaser.Math.Vector2(this.rocket.x, this.rocket.y);
    const to = new Phaser.Math.Vector2(p.x, p.y);
    const mid = from.clone().lerp(to, 0.5);
    const normal = new Phaser.Math.Vector2(-(to.y - from.y), to.x - from.x).normalize().scale(180);
    const curve = new Phaser.Curves.QuadraticBezier(from, mid.add(normal), to);
    const dist = from.distance(to);
    this.flame.start();
    audio.whoosh(0.9, true);
    audio.thrust(0.6);
    const t = { v: 0 };
    this.tweens.add({
      targets: t,
      v: 1,
      duration: 700 + dist * 0.9,
      ease: "Sine.easeInOut",
      onUpdate: () => {
        const pt = curve.getPoint(t.v);
        const tan = curve.getTangent(t.v);
        this.rocket.setPosition(pt.x, pt.y);
        this.rocket.setRotation(Math.atan2(tan.y, tan.x) + Math.PI / 2);
        this.rocket.setScale((0.36 - t.v * t.v * 0.3) / RES);
        const back = new Phaser.Math.Vector2(0, 1).rotate(this.rocket.rotation).scale(40 * (1 - t.v * 0.8));
        this.flame.setPosition(pt.x + back.x, pt.y + back.y);
      },
      onComplete: () => {
        this.flame.stop();
        audio.thrust(0);
        this.rocket.setVisible(false);
        burst(this, p.x, p.y, { count: 30, speed: 420, tint: [0xffffff, 0xffe9a0, 0x9ff3ff] });
        audio.fanfare(false);
        squash(this, p.img, 0.3);
        const cam = this.cameras.main;
        cam.pan(p.x, p.y, 700, "Sine.easeIn");
        cam.zoomTo(cam.zoom * 2.6, 700, "Sine.easeIn");
        this.time.delayedCall(350, () => go(this, p.def.scene, { fromMap: true }));
      },
    });
  }

  launchUfo() {
    const fromLeft = Math.random() < 0.5;
    const y = this.vh * (0.2 + Math.random() * 0.6);
    const ufo = this.add
      .image(fromLeft ? -120 : this.vw + 120, y, "ufo")
      .setScale(0.8 / RES)
      .setDepth(25)
      .setInteractive({ useHandCursor: true });
    this.ufo = ufo;
    let hit = false;
    const fly = this.tweens.add({
      targets: ufo,
      x: fromLeft ? this.vw + 120 : -120,
      duration: 7000,
      onUpdate: () => (ufo.y = y + Math.sin(ufo.x / 80) * 30),
      onComplete: () => {
        ufo.destroy();
        if (this.ufo === ufo) this.ufo = undefined;
      },
    });
    ufo.on("pointerdown", (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      if (hit) return;
      hit = true;
      audio.unlock();
      audio.chirp(1.8, 5);
      fly.pause();
      // Loop-the-loop, then drop a little shower of shards.
      this.tweens.add({ targets: ufo, angle: 360, duration: 700, ease: "Cubic.easeInOut", onComplete: () => fly.resume() });
      for (let i = 0; i < 3; i++)
        this.time.delayedCall(150 + i * 150, () => {
          if (!ufo.active) return;
          audio.pickup(i);
          burst(this, ufo.x, ufo.y, { count: 10, speed: 300, tint: [0xffd34f, 0xffffff] });
          giveShard(this, ufo.x, ufo.y);
        });
    });
  }

  launchComet() {
    const y = this.vh * Math.random() * 0.5;
    const c = this.add.image(-200, y, "comet").setScale(0.8 / RES).setAngle(20).setDepth(2).setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: c, x: this.vw + 300, y: y + (this.vw + 500) * Math.tan(Phaser.Math.DegToRad(20)), duration: 3800, onComplete: () => c.destroy() });
    c.on("pointerdown", (_p: unknown, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev.stopPropagation();
      audio.unlock();
      audio.sparkle();
      burst(this, c.x + 70, c.y + 25, { count: 30, speed: 500, tint: [0x9ff3ff, 0xffffff, 0xff8fd0], scale: 1.4 });
      giveShard(this, c.x + 70, c.y + 25);
      c.destroy();
    });
  }

  update(time: number, dt: number) {
    this.stars.forEach((t, k) => (t.tilePositionX += dt * 0.004 * (k + 1)));

    // Pupils follow the rocket.
    for (const p of this.planets)
      for (const e of p.eyes) {
        const a = Math.atan2(this.rocket.y - e.white.y, this.rocket.x - e.white.x);
        e.pupil.setPosition(e.white.x + Math.cos(a) * 6, e.white.y + Math.sin(a) * 6);
      }

    // Crew trails behind the rocket.
    this.trail.unshift({ x: this.rocket.x, y: this.rocket.y + 40 });
    this.trail.length = 80;
    this.crew.forEach((m, i) => {
      let tx: number, ty: number;
      if (this.flying) {
        const pt = this.trail[Math.min(m.lag, 79)];
        tx = pt.x;
        ty = pt.y;
      } else {
        const a = time / 1400 + (i * Math.PI * 2) / this.crew.length;
        tx = this.rocket.x + Math.cos(a) * 110;
        ty = this.rocket.y + Math.sin(a) * 60 + 20;
      }
      m.img.x += (tx - m.img.x) * 0.12;
      m.img.y += (ty - m.img.y) * 0.12;
      m.img.setFlipX(tx < m.img.x);
    });

    if (time > this.nextUfo && !this.ufo && !this.flying) {
      this.launchUfo();
      this.nextUfo = time + 9000 + Math.random() * 5000;
    }
    if (time > this.nextComet) {
      this.launchComet();
      this.nextComet = time + 4000 + Math.random() * 4000;
    }

    this.idle += dt;
    if (this.idle > 9000 && !this.flying) {
      this.idle = 0;
      this.showHint();
    }
  }
}
