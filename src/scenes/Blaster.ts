import Phaser from "phaser";
import { RES } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { burst, calm, ghostHand, shake, squash } from "../game/fx";
import { arrive, go, homeButton } from "../game/flow";
import { FLAMES } from "../game/parts";
import { giveEgg, giveShard } from "../game/rewards";

type Rock = { img: Phaser.GameObjects.Image; vx: number; vy: number; spin: number; r: number; hp: number; big: boolean };
type Bolt = { img: Phaser.GameObjects.Image; vx: number; vy: number };
type Gem = { img: Phaser.GameObjects.Image; vy: number; vx: number };

const ROCKS_FOR_BOSS = 18;
const BOSS_HP = 40;

/** Asteroid Belt: drag to fly, lasers fire by themselves, tap rocks to zap them. */
export class Blaster extends Phaser.Scene {
  vw = 0;
  vh = 0;
  ship!: Phaser.GameObjects.Image;
  flame!: Phaser.GameObjects.Particles.ParticleEmitter;
  target = { x: 0, y: 0 };
  rocks: Rock[] = [];
  bolts: Bolt[] = [];
  gems: Gem[] = [];
  star?: Phaser.GameObjects.Image;
  stars: Phaser.GameObjects.TileSprite[] = [];
  bar!: Phaser.GameObjects.Graphics;
  nextShot = 0;
  nextRock = 0;
  nextStar = 0;
  rainbowUntil = 0;
  smashed = 0;
  combo = 0;
  comboAt = 0;
  boss?: {
    img: Phaser.GameObjects.Image;
    eyes: { white: Phaser.GameObjects.Image; pupil: Phaser.GameObjects.Image; dx: number; dy: number }[];
    hp: number;
    t: number;
    nextSpit: number;
    dead: boolean;
  };
  finished = false;
  laserTint = 0xffffff;
  hand?: { destroy(): void };
  touched = false;
  wobble = 0;

  constructor() {
    super("Blaster");
  }

  create() {
    this.rocks = [];
    this.bolts = [];
    this.gems = [];
    this.star = undefined;
    this.boss = undefined;
    this.finished = false;
    this.smashed = 0;
    this.combo = 0;
    this.rainbowUntil = 0;
    this.nextShot = 0;
    this.nextRock = this.time.now + 600;
    this.nextStar = this.time.now + 9000;
    this.touched = false;
    this.hand = undefined;
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    const s = load();
    this.laserTint = FLAMES[s.rocket.booster][1];

    this.cameras.main.setBackgroundColor("#120a24");
    for (let i = 0; i < 3; i++)
      this.add.image(vw * (0.2 + i * 0.3), vh * (0.3 + (i % 2) * 0.4), "nebula" + ((i + 2) % 3)).setScale(4).setAlpha(0.6).setBlendMode(Phaser.BlendModes.ADD);
    this.stars = [0, 1, 2].map((k) => this.add.tileSprite(vw / 2, vh / 2, vw + 40, vh + 40, "stars" + k));
    this.add.image(vw * 0.85, vh * 0.2, "p-blaster").setScale(0.6 / RES).setAlpha(0.7);

    this.ship = this.add.image(vw / 2, vh - 200, "rocket").setScale(0.5 / RES).setDepth(20);
    this.target = { x: this.ship.x, y: this.ship.y };
    this.flame = this.add.particles(0, 0, "dot", {
      follow: this.ship,
      followOffset: { x: 0, y: 70 },
      speedY: { min: 200, max: 420 },
      speedX: { min: -40, max: 40 },
      scale: { start: 1.4, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: FLAMES[s.rocket.booster],
      lifespan: 300,
      frequency: 18,
      blendMode: "ADD",
    });
    this.flame.setDepth(19);
    this.bar = this.add.graphics().setDepth(50);
    this.drawBar();

    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      audio.unlock();
      this.touched = true;
      audio.setMood("blaster");
      this.hideHint();
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      // Tapping a rock zaps it with a lightning bolt.
      const rock = this.rocks.find((r) => Phaser.Math.Distance.Between(r.img.x, r.img.y, w.x, w.y) < r.r + 40);
      if (rock) this.zap(rock);
      else if (this.boss && !this.boss.dead && Phaser.Math.Distance.Between(this.boss.img.x, this.boss.img.y, w.x, w.y) < 170) this.zapBoss(w.x, w.y);
      else if (this.star && Phaser.Math.Distance.Between(this.star.x, this.star.y, w.x, w.y) < 90) this.powerUp();
      this.steer(w.x, w.y);
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      const w = this.cameras.main.getWorldPoint(p.x, p.y);
      this.steer(w.x, w.y);
    });

    homeButton(this);
    audio.setMood("blaster");
    arrive(this);
    if (!s.taught.includes("blaster")) {
      s.taught.push("blaster");
      save(s);
      this.time.delayedCall(800, () => {
        if (!this.hand && !this.touched) this.hand = ghostHand(this, { x: vw * 0.3, y: vh * 0.75 }, { x: vw * 0.7, y: vh * 0.75 }, 1200);
      });
    }
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  steer(x: number, y: number) {
    // Keep the ship above the finger so it stays visible.
    this.target.x = Phaser.Math.Clamp(x, 60, this.vw - 60);
    this.target.y = Phaser.Math.Clamp(y - 140, this.vh * 0.35, this.vh - 120);
  }

  drawBar() {
    const g = this.bar;
    g.clear();
    const x = this.vw - 46,
      top = 170,
      h = this.vh - 380;
    g.fillStyle(0xffffff, 0.12);
    g.fillRoundedRect(x - 14, top, 28, h, 14);
    const f = this.boss ? this.boss.hp / BOSS_HP : Math.min(1, this.smashed / ROCKS_FOR_BOSS);
    const col = this.boss ? 0xff6b6b : 0xffd34f;
    if (f > 0) {
      g.fillStyle(col, 1);
      g.fillRoundedRect(x - 10, top + h - h * f + 4, 20, Math.max(12, h * f - 8), 10);
    }
  }

  rainbow() {
    return this.time.now < this.rainbowUntil;
  }

  fire() {
    const rb = this.rainbow();
    const angles = rb ? [-0.22, 0, 0.22] : [0];
    audio.laser(rb);
    for (const a of angles) {
      const img = this.add
        .image(this.ship.x + a * 120, this.ship.y - 80, "laser")
        .setScale(0.9)
        .setRotation(a)
        .setTint(rb ? Phaser.Display.Color.HSVToRGB(Math.random(), 0.7, 1).color : this.laserTint)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(15);
      this.bolts.push({ img, vx: Math.sin(a) * 1700, vy: -Math.cos(a) * 1700 });
    }
  }

  spawnRock(x?: number, y?: number, big?: boolean) {
    const isBig = big ?? Math.random() < 0.45;
    const r = isBig ? 70 : 40;
    const img = this.add
      .image(x ?? Phaser.Math.Between(80, this.vw - 120), y ?? -80, "asteroid" + Phaser.Math.Between(0, 2))
      .setScale((r / 56) * (1 / RES))
      .setDepth(10);
    this.rocks.push({
      img,
      vx: Phaser.Math.Between(-60, 60),
      vy: Phaser.Math.Between(140, 240) + this.smashed * 4,
      spin: Phaser.Math.FloatBetween(-2, 2),
      r,
      hp: isBig ? 3 : 1,
      big: isBig,
    });
  }

  hitRock(rock: Rock, dmg = 1) {
    rock.hp -= dmg;
    rock.img.setTintFill(0xffffff);
    this.time.delayedCall(60, () => rock.img.active && rock.img.clearTint());
    squash(this, rock.img, 0.15, { x: (rock.r / 56) / RES, y: (rock.r / 56) / RES });
    if (rock.hp > 0) {
      audio.bump(0.2);
      return;
    }
    this.smash(rock);
  }

  smash(rock: Rock) {
    const { x, y } = rock.img;
    this.rocks.splice(this.rocks.indexOf(rock), 1);
    rock.img.destroy();
    audio.boom(rock.big ? 0.7 : 0.35);
    burst(this, x, y, { key: "puff", count: rock.big ? 16 : 8, speed: 300, tint: [0xb8a6d9, 0x86624f, 0xa9b6cf], scale: 1.4, life: 700 });
    burst(this, x, y, { count: rock.big ? 24 : 12, speed: 520, tint: [0xffd34f, 0xff8a3d, 0xffffff] });
    if (rock.big) {
      shake(this, 120, 0.004);
      this.spawnRock(x - 30, y, false);
      this.spawnRock(x + 30, y, false);
      const kids = this.rocks.slice(-2);
      kids[0].vx = -220;
      kids[1].vx = 220;
    }
    for (let i = 0; i < (rock.big ? 2 : 1); i++) {
      const img = this.add.image(x, y, "gem" + Phaser.Math.Between(0, 2)).setScale(0.8 / RES).setDepth(12);
      this.gems.push({ img, vx: Phaser.Math.Between(-120, 120), vy: Phaser.Math.Between(-200, -60) });
    }
    if (!this.boss) {
      this.smashed++;
      const s = load();
      s.blasted++;
      this.drawBar();
      if (this.smashed >= ROCKS_FOR_BOSS) this.bossTime();
    }
  }

  zap(rock: Rock) {
    this.lightning(rock.img.x, rock.img.y);
    this.hitRock(rock, 3);
  }

  zapBoss(x: number, y: number) {
    this.lightning(x, y);
    this.hurtBoss(3, x, y);
  }

  lightning(x: number, y: number) {
    const g = this.add.graphics().setDepth(16).setBlendMode(Phaser.BlendModes.ADD);
    const draw = (w: number, col: number, a: number) => {
      g.lineStyle(w, col, a);
      g.beginPath();
      g.moveTo(this.ship.x, this.ship.y - 70);
      const steps = 7;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        g.lineTo(Phaser.Math.Linear(this.ship.x, x, t) + Phaser.Math.Between(-30, 30), Phaser.Math.Linear(this.ship.y - 70, y, t) + Phaser.Math.Between(-20, 20));
      }
      g.lineTo(x, y);
      g.strokePath();
    };
    draw(16, 0x8fd7ff, 0.35);
    draw(5, 0xffffff, 1);
    this.tweens.add({ targets: g, alpha: 0, duration: 220, onComplete: () => g.destroy() });
    audio.laser(true);
    audio.crack();
  }

  powerUp() {
    if (!this.star) return;
    burst(this, this.star.x, this.star.y, { count: 40, speed: 600, tint: [0xff5f8f, 0xffd34f, 0x6bffb8, 0x5ab4ff, 0xb07bff], scale: 1.5 });
    this.star.destroy();
    this.star = undefined;
    this.rainbowUntil = this.time.now + 9000;
    audio.fanfare(false);
    squash(this, this.ship, 0.3, { x: 0.5 / RES, y: 0.5 / RES });
  }

  bossTime() {
    audio.chirp(0.5, 6);
    shake(this, 600, 0.006);
    const img = this.add.image(this.vw / 2, -260, "boss").setScale(0.85 / RES).setDepth(11);
    const eyes = [-1, 1].map((sd) => {
      const white = this.add.image(0, 0, "eye").setScale(1.3 / RES).setDepth(12);
      const pupil = this.add.image(0, 0, "pupil").setScale(1.3 / RES).setDepth(13);
      return { white, pupil, dx: sd * 44, dy: -30 };
    });
    this.boss = { img, eyes, hp: BOSS_HP, t: 0, nextSpit: this.time.now + 3000, dead: false };
    this.tweens.add({ targets: img, y: 270, duration: 1600, ease: "Back.easeOut" });
    this.drawBar();
  }

  hurtBoss(dmg: number, x: number, y: number) {
    const b = this.boss;
    if (!b || b.dead) return;
    b.hp = Math.max(0, b.hp - dmg);
    b.img.setTint(0xffb0b0);
    this.time.delayedCall(70, () => b.img.active && b.img.clearTint());
    burst(this, x, y, { count: 6, speed: 300, tint: [0xd9b3a1, 0xffd34f] });
    if (b.hp % 5 === 0) audio.chirp(0.55, 2);
    else audio.bump(0.1);
    squash(this, b.img, 0.06, { x: 0.85 / RES, y: 0.85 / RES });
    this.drawBar();
    if (b.hp <= 0) this.bossDown();
  }

  bossDown() {
    const b = this.boss!;
    b.dead = true;
    this.finished = true;
    for (const r of [...this.rocks]) this.smash(r);
    for (let i = 0; i < 6; i++)
      this.time.delayedCall(i * 220, () => {
        audio.boom(0.9);
        shake(this, 200, 0.01);
        burst(this, b.img.x + Phaser.Math.Between(-140, 140), b.img.y + Phaser.Math.Between(-140, 140), {
          count: 30,
          speed: 600,
          tint: [0xffd34f, 0xff8a3d, 0xffffff],
          scale: 1.6,
        });
      });
    this.time.delayedCall(1400, () => {
      const { x, y } = b.img;
      burst(this, x, y, { key: "puff", count: 40, speed: 700, tint: [0xd9b3a1, 0x9a5f58], scale: 2.4, life: 1200 });
      b.img.destroy();
      for (const e of b.eyes) {
        e.white.destroy();
        e.pupil.destroy();
      }
      for (let i = 0; i < 10; i++) {
        const img = this.add.image(x, y, "gem" + (i % 3)).setScale(0.8 / RES).setDepth(12);
        this.gems.push({ img, vx: Phaser.Math.Between(-400, 400), vy: Phaser.Math.Between(-500, -100) });
      }
      giveEgg(this, x, y, () => go(this, "Map"));
    });
  }

  update(time: number, dtMs: number) {
    const dt = Math.min(dtMs, 50) / 1000;
    const { vw, vh } = this;
    this.stars.forEach((t, k) => (t.tilePositionY -= dtMs * 0.08 * (k + 1)));

    // Ship eases toward the finger and leans into turns.
    const dx = this.target.x - this.ship.x;
    this.ship.x += dx * Math.min(1, dt * 9);
    this.ship.y += (this.target.y - this.ship.y) * Math.min(1, dt * 9);
    this.wobble *= 0.9;
    this.ship.setRotation(Phaser.Math.Clamp(dx / 600, -0.35, 0.35) + Math.sin(time / 40) * this.wobble);

    if (!this.finished && time > this.nextShot) {
      this.fire();
      this.nextShot = time + (this.rainbow() ? 150 : 210);
    }
    if (!this.boss && !this.finished && time > this.nextRock) {
      this.spawnRock();
      this.nextRock = time + Math.max(450, 1000 - this.smashed * 25);
    }
    if (!this.star && !this.finished && time > this.nextStar) {
      this.star = this.add.image(Phaser.Math.Between(120, vw - 160), -60, "powerstar").setScale(0.9 / RES).setDepth(14);
      this.nextStar = time + 16000;
    }
    if (this.star) {
      this.star.y += 120 * dt;
      this.star.x += Math.sin(time / 300) * 2;
      this.star.angle += 90 * dt;
      if (Phaser.Math.Distance.Between(this.star.x, this.star.y, this.ship.x, this.ship.y) < 100) this.powerUp();
      else if (this.star.y > vh + 80) {
        this.star.destroy();
        this.star = undefined;
      }
    }
    if (this.rainbow()) this.flame.setParticleTint(Phaser.Display.Color.HSVToRGB((time / 600) % 1, 0.7, 1).color);

    // Lasers.
    for (const b of [...this.bolts]) {
      b.img.x += b.vx * dt;
      b.img.y += b.vy * dt;
      let hit = false;
      for (const r of this.rocks)
        if (Phaser.Math.Distance.Between(b.img.x, b.img.y, r.img.x, r.img.y) < r.r) {
          this.hitRock(r);
          hit = true;
          break;
        }
      const boss = this.boss;
      if (!hit && boss && !boss.dead && Phaser.Math.Distance.Between(b.img.x, b.img.y, boss.img.x, boss.img.y) < 160) {
        this.hurtBoss(1, b.img.x, b.img.y);
        hit = true;
      }
      if (hit || b.img.y < -80) {
        if (hit) burst(this, b.img.x, b.img.y, { count: 5, speed: 200, tint: this.laserTint });
        b.img.destroy();
        this.bolts.splice(this.bolts.indexOf(b), 1);
      }
    }

    // Rocks drift, spin and bounce off the ship (no damage, just a boing).
    for (const r of [...this.rocks]) {
      r.img.x += r.vx * dt;
      r.img.y += r.vy * dt;
      r.img.rotation += r.spin * dt;
      if (r.img.x < r.r || r.img.x > vw - r.r) r.vx = -r.vx;
      const d = Phaser.Math.Distance.Between(r.img.x, r.img.y, this.ship.x, this.ship.y);
      if (d < r.r + 55 && r.vy > -50) {
        const a = Math.atan2(r.img.y - this.ship.y, r.img.x - this.ship.x);
        r.vx = Math.cos(a) * 420;
        r.vy = Math.sin(a) * 420 - 100;
        this.wobble = 0.3;
        audio.bump(0.6);
        squash(this, this.ship, 0.25, { x: 0.5 / RES, y: 0.5 / RES });
        this.hitRock(r);
        continue;
      }
      if (r.vy < 140) r.vy += 260 * dt;
      if (r.img.y > vh + 120) {
        r.img.destroy();
        this.rocks.splice(this.rocks.indexOf(r), 1);
      }
    }

    // Gems float, then get pulled into the ship.
    for (const g of [...this.gems]) {
      const d = Phaser.Math.Distance.Between(g.img.x, g.img.y, this.ship.x, this.ship.y);
      if (d < 500) {
        const pull = (1 - d / 500) * 2600 + 300;
        g.vx += ((this.ship.x - g.img.x) / d) * pull * dt;
        g.vy += ((this.ship.y - g.img.y) / d) * pull * dt;
      } else g.vy += 220 * dt;
      g.vx *= 0.97;
      g.vy *= 0.97;
      g.img.x += g.vx * dt;
      g.img.y += g.vy * dt;
      g.img.angle += 120 * dt;
      if (d < 60) {
        if (time - this.comboAt > 1200) this.combo = 0;
        this.comboAt = time;
        audio.pickup(this.combo++);
        giveShard(this, g.img.x, g.img.y);
        g.img.destroy();
        this.gems.splice(this.gems.indexOf(g), 1);
      } else if (g.img.y > vh + 80) {
        g.img.destroy();
        this.gems.splice(this.gems.indexOf(g), 1);
      }
    }

    // The boss sways, watches you, and burps out little rocks.
    const b = this.boss;
    if (b && !b.dead) {
      b.t += dt;
      if (b.img.y >= 260) b.img.x = vw / 2 + Math.sin(b.t * 0.8) * (vw * 0.28);
      b.img.angle = Math.sin(b.t * 2) * 6;
      if (time > b.nextSpit && b.img.y >= 260) {
        b.nextSpit = time + 2200;
        audio.chirp(0.45, 2);
        squash(this, b.img, 0.12, { x: 0.85 / RES, y: 0.85 / RES });
        this.spawnRock(b.img.x, b.img.y + 120, false);
      }
    }
    if (b && b.img.active)
      for (const e of b.eyes) {
        const rot = b.img.rotation;
        const ex = b.img.x + e.dx * Math.cos(rot) - e.dy * Math.sin(rot);
        const ey = b.img.y + e.dx * Math.sin(rot) + e.dy * Math.cos(rot);
        e.white.setPosition(ex, ey);
        const a = Math.atan2(this.ship.y - ey, this.ship.x - ex);
        e.pupil.setPosition(ex + Math.cos(a) * 12, ey + Math.sin(a) * 12);
      }

    if (calm()) this.wobble = 0;
  }
}
