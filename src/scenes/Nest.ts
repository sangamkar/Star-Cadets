import Phaser from "phaser";
import { RES, tex } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { CRITTER_SIZE, critterScale, critterTexture, look, type Critter } from "../game/critters";
import { burst, calm, confetti, ghostHand, squash } from "../game/fx";
import { arrive, homeButton } from "../game/flow";

type Buddy = {
  data: Critter;
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  pitch: number;
  r: number;
  grounded: boolean;
  nextHop: number;
  goal?: number;
};
type Fruit = {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onTree: boolean;
  home: { x: number; y: number };
};
type Egg = { img: Phaser.GameObjects.Image; crack?: Phaser.GameObjects.Image; taps: number };

const GRAVITY = 2200;
const MAX_SHOWN = 12;

/** Critter Nest: hatch eggs, then tickle, toss and feed your alien buddies. */
export class Nest extends Phaser.Scene {
  vw = 0;
  vh = 0;
  floor = 0;
  buddies: Buddy[] = [];
  fruits: Fruit[] = [];
  eggs: Egg[] = [];
  tree!: Phaser.GameObjects.Image;
  shroom!: Phaser.GameObjects.Ellipse;
  nestX = 0;
  drag?: {
    kind: "buddy" | "fruit";
    obj: Buddy | Fruit;
    start: number;
    moved: number;
    hist: { x: number; y: number; t: number }[];
  };
  hand?: { destroy(): void };

  constructor() {
    super("Nest");
  }

  create() {
    this.buddies = [];
    this.fruits = [];
    this.eggs = [];
    this.drag = undefined;
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    this.floor = vh - 150;
    const s = load();

    tex(this, "nest-sky", 4, 512, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      g.addColorStop(0, "#6a5cff");
      g.addColorStop(0.5, "#ff9ad5");
      g.addColorStop(1, "#ffe1b0");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 512);
    }, 1);
    this.add.image(vw / 2, vh / 2, "nest-sky").setDisplaySize(vw + 20, vh + 20);
    this.add.image(vw * 0.82, vh * 0.18, "ringed").setScale(0.6 / RES);
    this.add.image(vw * 0.6, vh * 0.1, "minty").setScale(0.5 / RES);
    for (let i = 0; i < 4; i++) {
      const cl = this.add.image(((i * 0.31 + 0.1) % 1) * vw, 120 + (i % 2) * 90, "cloud").setScale(0.5 / RES).setAlpha(0.8);
      if (!calm()) this.tweens.add({ targets: cl, x: cl.x + 80, duration: 7000 + i * 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }

    const hills = this.add.graphics();
    for (const [col, y, amp] of [
      [0x7ad98a, this.floor - 120, 40],
      [0x4fc46b, this.floor - 40, 26],
    ] as const) {
      hills.fillStyle(col, 1);
      hills.beginPath();
      hills.moveTo(-20, vh + 20);
      for (let x = -20; x <= vw + 40; x += 20) hills.lineTo(x, y + Math.sin(x / 170 + amp) * amp);
      hills.lineTo(vw + 40, vh + 20);
      hills.closePath();
      hills.fillPath();
    }
    const ground = this.add.graphics().setDepth(2);
    ground.fillStyle(0x3aa85a, 1);
    ground.fillRect(-20, this.floor, vw + 40, vh - this.floor + 20);
    ground.fillStyle(0x2f9e52, 1);
    for (let x = 0; x < vw; x += 26) ground.fillTriangle(x, this.floor + 4, x + 13, this.floor - 16, x + 26, this.floor + 4);

    // Flowers that pop open and sing when tapped.
    for (let i = 0; i < 7; i++) {
      const x = vw * (0.32 + i * 0.075) + Phaser.Math.Between(-20, 20);
      const fl = this.add.image(x, this.floor + 30, "spark").setScale(1.4).setTint([0xff6b9a, 0xffd34f, 0x8f7bff, 0x4dd6c4][i % 4]).setDepth(3);
      fl.setData("note", i);
      fl.setInteractive({ useHandCursor: true });
      fl.on("pointerdown", () => {
        audio.bell(fl.getData("note") + 3);
        squash(this, fl, 0.6, { x: 1.4, y: 1.4 });
        burst(this, fl.x, fl.y, { count: 10, speed: 200, tint: fl.tintTopLeft });
      });
    }

    // Fruit tree on the left.
    this.tree = this.add.image(vw * 0.13, this.floor + 10, "tree").setOrigin(0.5, 1).setScale(0.9 / RES).setDepth(1);
    for (let i = 0; i < 5; i++) this.growFruit(i);

    // Bouncy mushroom on the right.
    const sx = vw * 0.88;
    this.add.rectangle(sx, this.floor - 30, 40, 70, 0xfff1d6).setDepth(3);
    this.shroom = this.add.ellipse(sx, this.floor - 70, 220, 90, 0xff5f8f).setDepth(4);
    for (const [dx, dy, r] of [[-50, -14, 14], [10, -24, 12], [56, -8, 10], [-10, 0, 9]])
      this.add.circle(sx + dx, this.floor - 70 + dy, r, 0xffffff).setDepth(5);

    // Nest and eggs.
    this.nestX = vw * 0.5;
    this.add.image(this.nestX, this.floor - 10, "nest").setScale(0.9 / RES).setDepth(7);
    this.layoutEggs();

    for (const cr of s.critters.slice(-MAX_SHOWN)) this.addBuddy(cr, Phaser.Math.Between(vw * 0.25, vw * 0.8), this.floor - 300 - Math.random() * 200);

    this.input.on("pointerdown", (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (!over.length) this.down(p);
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => this.move(p));
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => this.up(p));
    this.input.on("pointerupoutside", (p: Phaser.Input.Pointer) => this.up(p));

    homeButton(this);
    audio.setMood("nest");
    arrive(this);
    // Wordless hints. The child may already have acted by the time they fire.
    if (this.eggs.length && !s.taught.includes("hatch"))
      this.time.delayedCall(900, () => {
        const e = this.eggs[0];
        if (e && !this.hand && !load().taught.includes("hatch")) this.hand = ghostHand(this, { x: e.img.x, y: e.img.y }, undefined, 500);
      });
    else if (this.buddies.length && !s.taught.includes("feed"))
      this.time.delayedCall(1500, () => {
        const f = this.fruits.find((q) => q.onTree);
        const b = this.buddies[0];
        if (f && b && !this.hand && !this.drag && !load().taught.includes("feed")) this.hand = ghostHand(this, { x: f.x, y: f.y }, { x: b.x, y: this.floor - 60 }, 1300);
      });
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  growFruit(i: number) {
    const spots = [
      [-90, -330],
      [40, -380],
      [110, -290],
      [-20, -250],
      [-130, -230],
    ];
    const [dx, dy] = spots[i % spots.length];
    const x = this.tree.x + dx,
      y = this.tree.y + dy;
    const img = this.add.image(x, y, "fruit" + (i % 3)).setScale(0).setDepth(6);
    this.tweens.add({ targets: img, scale: 0.8 / RES, duration: 600, ease: "Back.easeOut" });
    this.fruits.push({ img, x, y, vx: 0, vy: 0, onTree: true, home: { x, y } });
  }

  layoutEggs() {
    for (const e of this.eggs) {
      e.img.destroy();
      e.crack?.destroy();
    }
    this.eggs = [];
    const n = Math.min(load().eggs, 3);
    for (let i = 0; i < n; i++) {
      const x = this.nestX + (i - (n - 1) / 2) * 90;
      const img = this.add.image(x, this.floor - 60, "egg").setScale(0.95 / RES).setDepth(6);
      if (!calm()) this.tweens.add({ targets: img, angle: { from: -4, to: 4 }, duration: 700 + i * 130, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
      this.eggs.push({ img, taps: 0 });
    }
    if (!n) {
      const ghost = this.add.image(this.nestX, this.floor - 60, "egg").setScale(0.95 / RES).setDepth(6).setTintFill(0xffffff).setAlpha(0.18);
      this.tweens.add({ targets: ghost, alpha: 0.35, duration: 900, yoyo: true, repeat: -1 });
      this.eggs = [];
    }
  }

  addBuddy(cr: Critter, x: number, y: number) {
    const key = critterTexture(this, cr.seed);
    const sc = critterScale(cr, 0.75) / RES;
    const img = this.add.image(x, y, key).setScale(sc).setDepth(10);
    const r = (CRITTER_SIZE * critterScale(cr, 0.75)) / 2 - 12;
    const b: Buddy = { data: cr, img, x, y, vx: 0, vy: 0, spin: 0, pitch: look(cr.seed).pitch, r, grounded: false, nextHop: this.time.now + 1000 + Math.random() * 2000 };
    this.buddies.push(b);
    return b;
  }

  world(p: Phaser.Input.Pointer) {
    return this.cameras.main.getWorldPoint(p.x, p.y);
  }

  down(p: Phaser.Input.Pointer) {
    audio.unlock();
    audio.setMood("nest");
    this.hideHint();
    const w = this.world(p);

    // Eggs first: three taps to hatch.
    const egg = this.eggs.find((e) => Math.abs(e.img.x - w.x) < 60 && Math.abs(e.img.y - w.y) < 75);
    if (egg) return this.tapEgg(egg);

    const fruit = this.fruits.find((f) => Phaser.Math.Distance.Between(f.x, f.y, w.x, w.y) < 60);
    if (fruit) {
      if (fruit.onTree) {
        fruit.onTree = false;
        const s = load();
        if (!s.taught.includes("feed")) {
          s.taught.push("feed");
          save(s);
        }
        audio.pop();
        const idx = this.fruits.filter((f) => f.onTree).length;
        this.time.delayedCall(4000, () => this.growFruit(idx + Phaser.Math.Between(0, 4)));
      }
      this.tweens.killTweensOf(fruit.img);
      fruit.img.setScale(0.8 / RES);
      this.drag = { kind: "fruit", obj: fruit, start: this.time.now, moved: 0, hist: [{ x: w.x, y: w.y, t: this.time.now }] };
      return;
    }

    const buddy = [...this.buddies].reverse().find((b) => Phaser.Math.Distance.Between(b.x, b.y, w.x, w.y) < b.r + 30);
    if (buddy) {
      this.drag = { kind: "buddy", obj: buddy, start: this.time.now, moved: 0, hist: [{ x: w.x, y: w.y, t: this.time.now }] };
      buddy.grounded = false;
      buddy.img.setDepth(20);
      return;
    }

    // Shake the tree to drop fruit.
    if (Math.abs(w.x - this.tree.x) < 200 && w.y < this.floor && w.y > this.tree.y - 560) {
      audio.whoosh(0.4, false);
      this.tweens.add({ targets: this.tree, angle: { from: -3, to: 3 }, duration: 80, yoyo: true, repeat: 3, onComplete: () => this.tree.setAngle(0) });
      const hanging = this.fruits.filter((f) => f.onTree);
      const f = hanging[Math.floor(Math.random() * hanging.length)];
      if (f) {
        f.onTree = false;
        f.vx = Phaser.Math.Between(-100, 250);
        f.vy = -200;
        this.time.delayedCall(4000, () => this.growFruit(Phaser.Math.Between(0, 4)));
      }
      return;
    }

    burst(this, w.x, w.y, { count: 12, speed: 260, tint: [0xffffff, 0xffe9a0, 0xff9ad5] });
    audio.bell(Math.round((1 - w.y / this.vh) * 8));
  }

  move(p: Phaser.Input.Pointer) {
    const d = this.drag;
    if (!d || !p.isDown) return;
    const w = this.world(p);
    const last = d.hist[d.hist.length - 1];
    d.moved += Phaser.Math.Distance.Between(last.x, last.y, w.x, w.y);
    d.hist.push({ x: w.x, y: w.y, t: this.time.now });
    if (d.hist.length > 6) d.hist.shift();
    d.obj.x = w.x;
    d.obj.y = Math.min(w.y, this.floor - 20);
    d.obj.vx = 0;
    d.obj.vy = 0;
    if (d.kind === "buddy" && d.moved > 30 && Math.random() < 0.04) audio.chirp((d.obj as Buddy).pitch * 1.3, 1);
  }

  up(p: Phaser.Input.Pointer) {
    const d = this.drag;
    if (!d) return;
    this.drag = undefined;
    const w = this.world(p);
    const first = d.hist[0];
    const dt = Math.max(16, this.time.now - first.t) / 1000;
    const vx = Phaser.Math.Clamp((w.x - first.x) / dt, -2600, 2600);
    const vy = Phaser.Math.Clamp((w.y - first.y) / dt, -2600, 2600);

    if (d.kind === "buddy") {
      const b = d.obj as Buddy;
      b.img.setDepth(10);
      if (d.moved < 25 && this.time.now - d.start < 400) return this.tickle(b);
      b.vx = vx;
      b.vy = vy;
      b.spin = vx / 300;
      if (Math.hypot(vx, vy) > 600) audio.chirp(b.pitch * 1.5, 3);
      return;
    }
    const f = d.obj as Fruit;
    // Dropped on a critter? Munch!
    const eater = this.buddies.find((b) => Phaser.Math.Distance.Between(b.x, b.y, f.x, f.y) < b.r + 50);
    if (eater) return this.feed(eater, f);
    f.vx = vx * 0.6;
    f.vy = vy * 0.6;
  }

  tickle(b: Buddy) {
    audio.giggle(b.pitch);
    b.vy = -900;
    b.vx = Phaser.Math.Between(-150, 150);
    b.spin = Phaser.Math.FloatBetween(-8, 8);
    b.grounded = false;
    this.hearts(b.x, b.y - b.r, 3);
  }

  feed(b: Buddy, f: Fruit) {
    this.fruits.splice(this.fruits.indexOf(f), 1);
    this.tweens.add({ targets: f.img, x: b.x, y: b.y, scale: 0, duration: 250, onComplete: () => f.img.destroy() });
    audio.munch();
    this.time.delayedCall(450, () => audio.giggle(b.pitch));
    b.data.fed++;
    save(load());
    const sc = critterScale(b.data, 0.75) / RES;
    b.r = (CRITTER_SIZE * critterScale(b.data, 0.75)) / 2 - 12;
    squash(this, b.img, 0.3, { x: sc, y: sc });
    this.hearts(b.x, b.y - b.r, 5);
    burst(this, b.x, b.y, { count: 16, speed: 300, tint: [0xff5f8f, 0xffd34f] });
    b.vy = -500;
    b.grounded = false;
  }

  hearts(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const h = this.add.image(x + Phaser.Math.Between(-40, 40), y, "heart").setScale(0.5 / RES).setDepth(30);
      this.tweens.add({ targets: h, y: y - 120 - Math.random() * 60, alpha: 0, scale: 0.8 / RES, duration: 1100, delay: i * 80, onComplete: () => h.destroy() });
    }
  }

  tapEgg(e: Egg) {
    const s = load();
    if (!s.taught.includes("hatch")) {
      s.taught.push("hatch");
      save(s);
    }
    e.taps++;
    audio.crack();
    this.tweens.killTweensOf(e.img);
    this.tweens.add({ targets: e.img, angle: { from: -14, to: 14 }, duration: 70, yoyo: true, repeat: 3, onComplete: () => e.img.setAngle(0) });
    burst(this, e.img.x, e.img.y, { count: 8, speed: 200, tint: [0xffe3a8, 0xffffff] });
    if (e.taps < 3) {
      e.crack?.destroy();
      e.crack = this.add.image(e.img.x, e.img.y, "crack" + e.taps).setScale(0.95 / RES).setDepth(6.5);
      audio.chirp(1.8, 1 + e.taps);
      return;
    }
    this.hatch(e);
  }

  hatch(e: Egg) {
    const { x, y } = e.img;
    e.img.destroy();
    e.crack?.destroy();
    this.eggs.splice(this.eggs.indexOf(e), 1);
    for (let i = 0; i < 6; i++) {
      const sh = this.add.image(x, y, "shell").setScale(0.8 / RES).setDepth(25);
      const a = -Math.PI / 2 + Phaser.Math.FloatBetween(-1.2, 1.2);
      this.tweens.add({
        targets: sh,
        x: x + Math.cos(a) * 260,
        y: this.floor - 10,
        angle: Phaser.Math.Between(-360, 360),
        duration: 900,
        ease: "Quad.easeIn",
        onComplete: () => this.tweens.add({ targets: sh, alpha: 0, delay: 1500, duration: 600, onComplete: () => sh.destroy() }),
      });
    }
    const s = load();
    s.eggs = Math.max(0, s.eggs - 1);
    const cr: Critter = { seed: Math.floor(Math.random() * 1e9), fed: 0 };
    s.critters.push(cr);
    s.hatched++;
    save(s);
    confetti(this, x, y - 40, 90);
    audio.fanfare(true);
    const b = this.addBuddy(cr, x, y - 20);
    b.vy = -1300;
    b.spin = 10;
    this.time.delayedCall(500, () => audio.giggle(b.pitch));
    this.time.delayedCall(900, () => this.hearts(b.x, b.y - b.r, 6));
    if (this.buddies.length > MAX_SHOWN) {
      const old = this.buddies.shift()!;
      this.tweens.add({ targets: old.img, alpha: 0, duration: 400, onComplete: () => old.img.destroy() });
    }
    this.time.delayedCall(1200, () => this.layoutEggs());
  }

  update(time: number, dtMs: number) {
    const dt = Math.min(dtMs, 40) / 1000;
    const shroomX = this.shroom.x;

    for (const b of this.buddies) {
      const dragging = this.drag?.obj === b;
      if (!dragging) {
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.img.angle += b.spin * 60 * dt;
        // Walls.
        if (b.x < b.r) {
          b.x = b.r;
          b.vx = Math.abs(b.vx) * 0.6;
        }
        if (b.x > this.vw - b.r) {
          b.x = this.vw - b.r;
          b.vx = -Math.abs(b.vx) * 0.6;
        }
        if (b.y < b.r) {
          b.y = b.r;
          b.vy = Math.abs(b.vy) * 0.5;
        }
        // Mushroom trampoline: super bounce!
        if (b.vy > 0 && Math.abs(b.x - shroomX) < 110 && b.y + b.r > this.floor - 100 && b.y + b.r < this.floor - 50) {
          b.y = this.floor - 100 - b.r;
          b.vy = -Math.max(1500, b.vy * 1.05);
          b.spin = Phaser.Math.FloatBetween(-10, 10);
          audio.bump(0.8);
          audio.giggle(b.pitch * 1.2);
          this.tweens.add({ targets: this.shroom, scaleY: 0.7, scaleX: 1.15, duration: 80, yoyo: true });
          burst(this, b.x, b.y + b.r, { count: 10, speed: 260, tint: [0xff5f8f, 0xffffff] });
        }
        // Ground.
        const ground = this.floor - b.r + 6;
        if (b.y >= ground) {
          b.y = ground;
          if (b.vy > 300) {
            const sc = critterScale(b.data, 0.75) / RES;
            squash(this, b.img, Math.min(0.35, b.vy / 4000), { x: sc, y: sc });
            if (b.vy > 900) audio.bump(Math.min(1, b.vy / 2500));
            b.vy = -b.vy * 0.35;
            b.spin *= 0.5;
          } else {
            b.vy = 0;
            b.grounded = true;
          }
          b.vx *= 0.86;
          if (b.grounded) b.img.angle *= 0.8;
        } else b.grounded = false;

        // Wander: hop toward fruit on the ground, or just somewhere fun.
        if (b.grounded && time > b.nextHop) {
          b.nextHop = time + 1200 + Math.random() * 2600;
          const snack = this.fruits.find((f) => !f.onTree && this.drag?.obj !== f && f.y > this.floor - 60);
          const goal = snack ? snack.x : Phaser.Math.Between(this.vw * 0.2, this.vw * 0.82);
          b.vx = Phaser.Math.Clamp(goal - b.x, -1, 1) * Phaser.Math.Between(150, 320);
          b.vy = -Phaser.Math.Between(400, 700);
          b.grounded = false;
          if (Math.random() < 0.3) audio.chirp(b.pitch, 2);
        }
      }
      b.img.setPosition(b.x, b.y);
      if (Math.abs(b.vx) > 20) b.img.setFlipX(b.vx < 0);
    }

    // Loose fruit falls, rolls, and gets eaten by anyone it touches.
    for (const f of [...this.fruits]) {
      if (f.onTree || this.drag?.obj === f) {
        f.img.setPosition(f.x, f.y);
        continue;
      }
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > this.floor - 18) {
        f.y = this.floor - 18;
        f.vy = -f.vy * 0.4;
        if (Math.abs(f.vy) < 60) f.vy = 0;
        f.vx *= 0.9;
      }
      f.x = Phaser.Math.Clamp(f.x, 30, this.vw - 30);
      f.img.setPosition(f.x, f.y);
      f.img.angle += f.vx * dt;
      const eater = this.buddies.find((b) => this.drag?.obj !== b && Phaser.Math.Distance.Between(b.x, b.y, f.x, f.y) < b.r + 20);
      if (eater) this.feed(eater, f);
    }
  }
}
