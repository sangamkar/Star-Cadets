import Phaser from "phaser";
import { drawBody, makePart, makeRocket, RES, ROCKET_H, ROCKET_W, tex } from "../art/textures";
import { audio } from "../core/audio";
import { load, save } from "../core/storage";
import { fitStatic } from "../core/view";
import { bob, burst, calm, ghostHand, shake, squash } from "../game/fx";
import { arrive, go, homeButton } from "../game/flow";
import { PAINTS, VARIANTS, partId, splitPart, type Slot } from "../game/parts";

const SLOTS: Slot[] = ["fins", "booster", "nose"];
const ORIGIN_Y: Record<Slot, number> = { nose: 0.22, fins: 0.67, booster: 0.87 };
const SCALE = 1.7;

type Card = {
  id: string;
  img: Phaser.GameObjects.Image;
  bg: Phaser.GameObjects.Image;
  home: { x: number; y: number };
  badge?: Phaser.GameObjects.Image;
};

/** Snap new parts onto the rocket, paint it, launch. */
export class Garage extends Phaser.Scene {
  vw = 0;
  vh = 0;
  rx = 0;
  ry = 0;
  layers: Partial<Record<Slot | "body", Phaser.GameObjects.Image>> = {};
  cards: Card[] = [];
  hand?: { destroy(): void };
  launchBtn!: Phaser.GameObjects.Image;

  constructor() {
    super("Garage");
  }

  create() {
    this.cards = [];
    this.layers = {};
    const { vw, vh } = fitStatic(this);
    this.vw = vw;
    this.vh = vh;
    this.rx = vw * 0.56;
    this.ry = vh * 0.5;
    const s = load();
    this.input.dragDistanceThreshold = 8;

    // Workshop backdrop.
    tex(this, "garage-bg", 4, 256, (c) => {
      const g = c.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, "#1a1745");
      g.addColorStop(0.7, "#2c2468");
      g.addColorStop(1, "#3b2f7d");
      c.fillStyle = g;
      c.fillRect(0, 0, 4, 256);
    }, 1);
    this.add.image(vw / 2, vh / 2, "garage-bg").setDisplaySize(vw + 20, vh + 20);
    const grid = this.add.graphics();
    grid.lineStyle(2, 0xffffff, 0.05);
    for (let x = 0; x < vw; x += 80) grid.lineBetween(x, 0, x, vh * 0.8);
    for (let y = 0; y < vh * 0.8; y += 80) grid.lineBetween(0, y, vw, y);
    // Window to space.
    const win = this.add.graphics();
    win.fillStyle(0x0b0d2a, 1);
    win.fillRoundedRect(vw * 0.72, vh * 0.12, vw * 0.22, vh * 0.32, 40);
    this.add.tileSprite(vw * 0.83, vh * 0.28, vw * 0.21, vh * 0.3, "stars1").setAlpha(0.9);
    this.add.image(vw * 0.87, vh * 0.22, "moon").setScale(0.12 / RES);
    win.lineStyle(14, 0x6a5fa0, 1);
    win.strokeRoundedRect(vw * 0.72, vh * 0.12, vw * 0.22, vh * 0.32, 40);
    // Floor and spotlight.
    const floor = this.add.graphics();
    floor.fillStyle(0x221c52, 1);
    floor.fillRect(0, vh * 0.8, vw, vh * 0.2);
    floor.fillStyle(0x4b3f9a, 1);
    floor.fillRect(0, vh * 0.8, vw, 10);
    this.add
      .image(this.rx, this.ry + 40, "halo")
      .setScale(4.2, 6)
      .setTint(0x9f8cff)
      .setAlpha(0.35)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.add.ellipse(this.rx, vh * 0.81, 360, 60, 0x0b0a24, 0.5);

    // Rocket made of layers so parts can swap.
    this.drawBodyTex(s.rocket.paint);
    for (const slot of SLOTS) {
      if (slot === "nose") this.layers.body = this.add.image(this.rx, this.ry, "garage-body").setScale(SCALE / RES);
      this.layers[slot] = this.add.image(this.rx, this.ry, "part-" + slot + "-" + s.rocket[slot]).setScale(SCALE / RES);
    }
    // Order: fins, booster, body, nose.
    this.layers.fins!.setDepth(1);
    this.layers.booster!.setDepth(2);
    this.layers.body!.setDepth(3);
    this.layers.nose!.setDepth(4);
    if (!calm())
      this.tweens.add({
        targets: Object.values(this.layers),
        y: this.ry - 14,
        duration: 1600,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });

    this.buildTray();

    // Paint bucket.
    const paint = this.add.image(this.rx + 330, vh * 0.7, "paint").setScale(1.3 / RES).setInteractive({ useHandCursor: true });
    paint.on("pointerdown", () => {
      audio.unlock();
      const st = load();
      st.rocket.paint = (st.rocket.paint + 1) % PAINTS.length;
      save(st);
      this.drawBodyTex(st.rocket.paint);
      this.layers.body!.setTexture("garage-body");
      squash(this, paint, 0.25, { x: 1.3 / RES, y: 1.3 / RES });
      squash(this, this.layers.body!, 0.08, { x: SCALE / RES, y: SCALE / RES });
      burst(this, this.rx, this.ry, { key: "puff", count: 26, speed: 420, tint: PAINTS[st.rocket.paint], scale: 1.1, life: 800, depth: 10 });
      audio.pop();
      audio.chirp(1.5, 2);
    });
    paint.setAngle(-8);
    if (!calm()) this.tweens.add({ targets: paint, angle: 8, duration: 900, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });

    // Launch button.
    this.launchBtn = this.add
      .image(vw - 150, vh - 150, "btn-launch")
      .setScale(1.25 / RES)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: this.launchBtn, scale: 1.4 / RES, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    this.launchBtn.on("pointerdown", () => this.launch());

    // Dragging parts.
    this.input.on("dragstart", (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      audio.unlock();
      audio.tap();
      this.hideHint();
      this.tweens.killTweensOf(obj);
      obj.setDepth(30);
      this.tweens.add({ targets: obj, scale: (SCALE * 0.85) / RES, duration: 150 });
    });
    this.input.on("drag", (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image, x: number, y: number) => {
      obj.setPosition(x, y);
    });
    this.input.on("dragend", (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.Image) => {
      const card = this.cards.find((c) => c.img === obj);
      if (!card) return;
      const [slot] = splitPart(card.id);
      const target = this.slotPoint(slot);
      if (Phaser.Math.Distance.Between(obj.x, obj.y, target.x, target.y) < 260) this.equip(card);
      else this.returnCard(card);
    });

    audio.setMood("garage");
    arrive(this);
    homeButton(this);
    const fresh = this.cards.find((c) => s.unseen.includes(c.id));
    if (fresh) this.time.delayedCall(900, () => this.showHint(fresh));
  }

  drawBodyTex(paint: number) {
    const color = PAINTS[paint % PAINTS.length];
    tex(this, "garage-body", ROCKET_W, ROCKET_H, (c, w) => drawBody(c, color, w / 2, 20));
  }

  /** Where a slot's anchor sits on the displayed rocket. */
  slotPoint(slot: Slot) {
    return { x: this.rx, y: this.ry + (ORIGIN_Y[slot] - 0.5) * ROCKET_H * SCALE };
  }

  buildTray() {
    for (const c of this.cards) {
      c.img.destroy();
      c.bg.destroy();
      c.badge?.destroy();
    }
    this.cards = [];
    const s = load();
    const spare: string[] = [];
    for (const slot of SLOTS)
      for (const v of VARIANTS[slot]) {
        const id = partId(slot, v);
        if (s.owned.includes(id) && s.rocket[slot] !== v) spare.push(id);
      }
    // Newest finds first.
    spare.sort((a, b) => Number(s.unseen.includes(b)) - Number(s.unseen.includes(a)));
    const colX = this.vw * 0.14;
    const gap = Math.min(250, (this.vh * 0.8) / Math.max(1, Math.ceil(spare.length / 2)));
    spare.forEach((id, i) => {
      const x = colX + (i % 2) * 230 - 115 + 120,
        y = this.vh * 0.2 + Math.floor(i / 2) * gap;
      const bg = this.add.image(x, y, "halo").setScale(1.5).setTint(0x8f7bff).setAlpha(0.35);
      const [slot, variant] = splitPart(id);
      const img = this.add
        .image(x, y, "part-" + slot + "-" + variant)
        .setOrigin(0.5, ORIGIN_Y[slot])
        .setScale((SCALE * 0.7) / RES)
        .setDepth(10)
        .setInteractive({ draggable: true, useHandCursor: true });
      // A quick tap also snaps the part on.
      img.on("pointerup", (p: Phaser.Input.Pointer) => {
        if (p.getDistance() < 8) {
          const card = this.cards.find((c) => c.img === img);
          if (card) this.equip(card);
        }
      });
      const card: Card = { id, img, bg, home: { x, y } };
      if (s.unseen.includes(id)) {
        card.badge = this.add.image(x + 70, y - 70, "shard").setScale(0.8 / RES).setDepth(11);
        if (!calm()) {
          bob(this, img, 10, 700);
          this.tweens.add({ targets: card.badge, angle: 360, duration: 3000, repeat: -1 });
        }
        bg.setTint(0xffd34f).setAlpha(0.55);
      }
      this.cards.push(card);
    });
  }

  returnCard(card: Card) {
    this.tweens.add({
      targets: card.img,
      x: card.home.x,
      y: card.home.y,
      scale: (SCALE * 0.7) / RES,
      duration: 380,
      ease: "Back.easeOut",
      onComplete: () => card.img.setDepth(10),
    });
    audio.bump(0.1);
  }

  equip(card: Card) {
    const s = load();
    const [slot, variant] = splitPart(card.id);
    const target = this.slotPoint(slot);
    card.img.disableInteractive();
    this.hideHint();
    this.tweens.killTweensOf(card.img);
    card.badge?.destroy();
    this.tweens.add({
      targets: card.img,
      x: target.x,
      y: target.y,
      scale: SCALE / RES,
      duration: 260,
      ease: "Quad.easeIn",
      onComplete: () => {
        s.rocket[slot] = variant;
        s.unseen = s.unseen.filter((u) => u !== card.id);
        save(s);
        makePart(this, slot, variant, s.rocket.paint);
        this.layers[slot]!.setTexture("part-" + slot + "-" + variant);
        audio.snap();
        audio.chirp(1.3, 3);
        shake(this, 140, 0.004);
        burst(this, target.x, target.y, { count: 26, speed: 460, tint: [0xffd34f, 0xffffff, 0x9ff3ff], depth: 25 });
        for (const k of Object.keys(this.layers) as (Slot | "body")[])
          squash(this, this.layers[k]!, 0.1, { x: SCALE / RES, y: SCALE / RES });
        this.buildTray();
        this.tweens.add({ targets: this.launchBtn, angle: { from: -12, to: 12 }, duration: 120, yoyo: true, repeat: 3, onComplete: () => this.launchBtn.setAngle(0) });
      },
    });
  }

  showHint(card: Card) {
    if (this.hand) return;
    const t = this.slotPoint(splitPart(card.id)[0]);
    this.hand = ghostHand(this, { x: card.home.x, y: card.home.y }, { x: t.x, y: t.y }, 1200);
  }

  hideHint() {
    this.hand?.destroy();
    this.hand = undefined;
  }

  launch() {
    audio.unlock();
    const s = load();
    makeRocket(this, s.rocket);
    squash(this, this.launchBtn, 0.3, { x: 1.25 / RES, y: 1.25 / RES });
    audio.whoosh(0.8, true);
    shake(this, 300, 0.006);
    for (const k of Object.keys(this.layers) as (Slot | "body")[])
      this.tweens.add({ targets: this.layers[k]!, y: -600, duration: 700, ease: "Quad.easeIn" });
    burst(this, this.rx, this.ry + 220, { key: "puff", count: 30, speed: 500, tint: 0xf1e8ff, scale: 2, life: 1200 });
    this.time.delayedCall(500, () => go(this, "Map"));
  }
}
