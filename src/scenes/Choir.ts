import Phaser from "phaser";
import { RES, tex } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { critterScale, critterTexture } from "../game/critters";
import { burst, calm, ghostHand, squash } from "../game/fx";
import { arrive, homeButton } from "../game/flow";
import { giveEgg, giveShard } from "../game/rewards";

const COLORS = [0xff5f6b, 0xff9f3d, 0xffd34f, 0x6be07a, 0x3fd8e0, 0x5a8cff, 0xb07bff, 0xff7ad0];
const DRUMS = [0xff6b6b, 0xffd34f, 0x4dd6c4, 0xb07bff];
const NOTES_FOR_EGG = 40;

type Crystal = { img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; x: number; top: number; w: number; i: number; sc: number };
type Faller = { img: Phaser.GameObjects.Image; target: Crystal; t: number };

/** Crystal Choir: a giant xylophone, drum rocks and a sky you can draw music on. */
export class Choir extends Phaser.Scene {
  vw = 0;
  vh = 0;
  floor = 0;
  crystals: Crystal[] = [];
  drums: Phaser.GameObjects.Image[] = [];
  dancers: { img: Phaser.GameObjects.Image; base: number; y: number }[] = [];
  fallers: Faller[] = [];
  moon!: Phaser.GameObjects.Image;
  trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  lastCrystal = -1;
  lastSwoop = 0;
  notesHere = 0;
  eggGiven = false;
  nextFaller = 0;
  hand?: { destroy(): void };
  touched = false;
  beatAt = 0;

  constructor() {
    super("Choir");
  }

  create() {
    this.crystals = [];
    this.drums = [];
    this.dancers = [];
    this.fallers = [];
    this.notesHere = 0;
    this.eggGiven = false;
    this.lastCrystal = -1;
    this.nextFaller = this.time.now + 2500;
    this.touched = false;
    this.hand = undefined;
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    this.floor = vh - 230;
    const s = load();

    tex(this, "choir-sky", 4, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#0e0830");
      g.addColorStop(0.6, "#3a1f7a");
      g.addColorStop(1, "#8a4fbf");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 512);
    }, 1);
    this.add.image(vw / 2, vh / 2, "choir-sky").setDisplaySize(vw + 20, vh + 20);
    this.add.tileSprite(vw / 2, vh / 2, vw + 40, vh + 40, "stars1");
    this.add.tileSprite(vw / 2, vh / 2, vw + 40, vh + 40, "stars2");

    // The moon toggles a backing beat.
    this.moon = this.add.image(vw - 200, 170, "bigmoon").setScale(0.8 / RES).setInteractive({ useHandCursor: true });
    this.moon.on("pointerdown", () => {
      audio.unlock();
      audio.groove = !audio.groove;
      audio.setMood("choir");
      audio.tap();
      squash(this, this.moon, 0.25, { x: 0.8 / RES, y: 0.8 / RES });
      this.moon.setTint(audio.groove ? 0xffffff : 0xd8c8ff);
    });
    this.moon.setTint(audio.groove ? 0xffffff : 0xd8c8ff);

    // Purple hills and the stage.
    const g = this.add.graphics();
    g.fillStyle(0x2a1660, 1);
    g.beginPath();
    g.moveTo(-20, vh + 20);
    for (let x = -20; x <= vw + 40; x += 20) g.lineTo(x, this.floor - 30 + Math.sin(x / 200) * 30);
    g.lineTo(vw + 40, vh + 20);
    g.closePath();
    g.fillPath();
    g.fillStyle(0x1a0d44, 1);
    g.fillRect(-20, this.floor, vw + 40, vh);

    // Crystals: tall and low on the left, short and high on the right.
    const n = 8;
    const left = vw * 0.08,
      span = vw * 0.84;
    for (let i = 0; i < n; i++) {
      const x = left + (span * (i + 0.5)) / n;
      const sc = (1.25 - i * 0.07) / RES;
      const h = 300 * sc * RES;
      const glow = this.add.image(x, this.floor - h / 2, "halo").setScale(1.6, 3).setTint(COLORS[i]).setAlpha(0.25).setBlendMode(Phaser.BlendModes.ADD);
      const img = this.add.image(x, this.floor + 10, "crystal").setOrigin(0.5, 1).setScale(sc).setTint(COLORS[i]);
      this.crystals.push({ img, glow, x, top: this.floor + 10 - h, w: 60 * sc * RES, i, sc });
      if (!calm()) this.tweens.add({ targets: glow, alpha: 0.4, duration: 1400 + i * 100, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    // Your crew dances at the front of the stage.
    const crew = s.critters.slice(-5);
    crew.forEach((cr, i) => {
      const base = critterScale(cr, 0.5) / RES;
      const x = vw * (0.5 + (i - (crew.length - 1) / 2) * 0.075);
      const y = vh - 70;
      const img = this.add.image(x, y, critterTexture(this, cr.seed)).setScale(base).setDepth(20);
      this.dancers.push({ img, base, y });
    });

    // Drum rocks along the bottom.
    const dx = crew.length ? [0.16, 0.28, 0.72, 0.84] : [0.2, 0.4, 0.6, 0.8];
    DRUMS.forEach((col, k) => {
      const d = this.add.image(vw * dx[k], vh - 90, "drum").setScale(0.8 / RES).setTint(col).setDepth(15);
      this.drums.push(d);
    });

    this.trail = this.add.particles(0, 0, "spark", {
      speed: { min: 20, max: 90 },
      scale: { start: 1.1, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 1400,
      tint: COLORS,
      blendMode: "ADD",
      emitting: false,
    });
    this.trail.setDepth(5);

    this.input.on("pointerdown", (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      audio.unlock();
      this.touched = true;
      audio.setMood("choir");
      this.hideHint();
      if (over.length) return;
      this.lastCrystal = -1;
      this.touch(p, true);
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (p.isDown) this.touch(p, false);
    });
    this.input.on("pointerup", () => (this.lastCrystal = -1));

    homeButton(this);
    audio.setMood("choir");
    arrive(this);
    if (!s.taught.includes("choir")) {
      s.taught.push("choir");
      save(s);
      const a = this.crystals[1],
        b = this.crystals[6];
      this.time.delayedCall(800, () => {
        if (!this.hand && !this.touched) this.hand = ghostHand(this, { x: a.x, y: a.top + 120 }, { x: b.x, y: b.top + 120 }, 1400);
      });
    }
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  touch(p: Phaser.Input.Pointer, fresh: boolean) {
    const w = this.cameras.main.getWorldPoint(p.x, p.y);
    const c = this.crystals.find((q) => Math.abs(w.x - q.x) < q.w * 0.75 + 10 && w.y > q.top - 30 && w.y < this.floor + 20);
    if (c) {
      if (c.i !== this.lastCrystal) this.ring(c);
      this.lastCrystal = c.i;
      return;
    }
    this.lastCrystal = -1;
    if (fresh) {
      const d = this.drums.findIndex((dr) => Math.abs(dr.x - w.x) < 90 && Math.abs(dr.y - w.y) < 60);
      if (d >= 0) return this.drum(d);
    }
    // Paint music in the sky.
    if (w.y < this.floor - 40) {
      this.trail.emitParticleAt(w.x, w.y, fresh ? 8 : 3);
      if (this.time.now - this.lastSwoop > 70) {
        this.lastSwoop = this.time.now;
        audio.swoop(w.y / this.floor);
      }
    }
  }

  ring(c: Crystal) {
    audio.bell(c.i);
    c.img.setTintFill(0xffffff);
    this.time.delayedCall(90, () => c.img.setTint(COLORS[c.i]));
    squash(this, c.img, 0.08, { x: c.sc, y: c.sc });
    c.glow.setAlpha(0.9);
    this.tweens.add({ targets: c.glow, alpha: 0.25, duration: 600 });
    // A beam of light that blooms into a firework.
    const beam = this.add.rectangle(c.x, c.top, 22, 10, COLORS[c.i], 0.9).setOrigin(0.5, 1).setBlendMode(Phaser.BlendModes.ADD).setDepth(4);
    const peak = 80 + Math.random() * 120;
    this.tweens.add({
      targets: beam,
      height: c.top - peak,
      alpha: 0,
      duration: 450,
      ease: "Quad.easeOut",
      onComplete: () => beam.destroy(),
    });
    this.time.delayedCall(380, () => burst(this, c.x, peak, { count: 22, speed: 380, tint: [COLORS[c.i], 0xffffff], scale: 1.3, life: 1000, gravity: 200 }));
    this.dance(c.i);
    this.catchStar(c);
    this.countNote();
  }

  drum(k: number) {
    const d = this.drums[k];
    audio.drum(k);
    squash(this, d, 0.3, { x: 0.8 / RES, y: 0.8 / RES });
    const ring = this.add.image(d.x, d.y, "ring").setScale(0.4).setTint(DRUMS[k]).setDepth(14);
    this.tweens.add({ targets: ring, scale: 1.4, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
    this.dance(k * 2);
    this.cameras.main.shake(80, k === 0 ? 0.004 : 0.0015);
    this.countNote();
  }

  dance(i: number) {
    this.dancers.forEach((d, j) => {
      if (calm()) return;
      this.tweens.killTweensOf(d.img);
      d.img.y = d.y;
      d.img.setScale(d.base);
      this.tweens.add({ targets: d.img, y: d.y - 50 - ((i + j) % 3) * 20, duration: 160, yoyo: true, ease: "Quad.easeOut" });
      this.tweens.add({ targets: d.img, angle: (i + j) % 2 ? 15 : -15, duration: 160, yoyo: true });
    });
  }

  countNote() {
    const s = load();
    s.notes++;
    this.notesHere++;
    if (this.notesHere >= NOTES_FOR_EGG && !this.eggGiven) {
      this.eggGiven = true;
      this.time.delayedCall(600, () => giveEgg(this, this.vw / 2, this.vh * 0.35));
    }
  }

  /** Tap the crystal a falling star is heading for, just as it arrives. */
  catchStar(c: Crystal) {
    const f = this.fallers.find((q) => q.target === c && q.t > 0.55);
    if (!f) return;
    this.fallers.splice(this.fallers.indexOf(f), 1);
    burst(this, f.img.x, f.img.y, { count: 40, speed: 600, tint: [0xffffff, COLORS[c.i], 0xffe9a0], scale: 1.6 });
    audio.sparkle();
    giveShard(this, f.img.x, f.img.y);
    f.img.destroy();
  }

  update(time: number, dtMs: number) {
    const dt = Math.min(dtMs, 50) / 1000;
    if (time > this.nextFaller) {
      this.nextFaller = time + 2600 + Math.random() * 2000;
      const target = this.crystals[Math.floor(Math.random() * this.crystals.length)];
      const img = this.add.image(target.x + Phaser.Math.Between(-300, 300), -40, "shard").setScale(0.6 / RES).setDepth(6);
      this.fallers.push({ img, target, t: 0 });
    }
    for (const f of [...this.fallers]) {
      f.t += dt / 2.6;
      const sx = f.img.getData("sx") ?? f.img.x;
      f.img.setData("sx", sx);
      f.img.x = Phaser.Math.Linear(sx, f.target.x, f.t);
      f.img.y = Phaser.Math.Linear(-40, f.target.top - 20, f.t * f.t);
      f.img.angle += 200 * dt;
      // Glow brighter when it's the moment to tap.
      f.img.setScale((0.6 + (f.t > 0.55 ? 0.3 + Math.sin(time / 60) * 0.1 : 0)) / RES);
      if (f.t >= 1) {
        // Missed is fine: the crystal chimes softly by itself.
        this.fallers.splice(this.fallers.indexOf(f), 1);
        burst(this, f.img.x, f.img.y, { count: 10, speed: 200, tint: COLORS[f.target.i] });
        audio.bell(f.target.i + 5);
        f.img.destroy();
      }
    }
    if (audio.groove && time - this.beatAt > 60000 / 100) {
      this.beatAt = time;
      squash(this, this.moon, 0.06, { x: 0.8 / RES, y: 0.8 / RES });
    }
  }
}
