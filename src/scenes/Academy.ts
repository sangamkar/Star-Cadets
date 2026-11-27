import { terrain } from "../ui/terrain";
import { instructions } from "../content/lines";
import { openParents } from "../core/parents";
import { missions } from "./missions";
import { rng } from "../learning/generators";
import { record } from "../learning/difficulty";
import Phaser from "phaser";
import {
  box,
  oval,
  star,
  label,
  emblem,
  planet,
  cadet,
  ship,
  palette,
  worlds,
  type C,
} from "../ui/art";
import { names, destinations } from "../content/planets";
import { load, save } from "../core/storage";
import { tick } from "../core/session";
import { tone, unlock, chime } from "../core/audio";
import { speak } from "../core/narrator";
import { pack } from "../core/familyPack";
type Hit = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fn: () => void;
};
export class Academy extends Phaser.Scene {
  s = load();
  page = "name";
  id = 1;
  selected = -1;
  hits: Hit[] = [];
  canvas!: Phaser.Textures.CanvasTexture;
  image!: Phaser.GameObjects.Image;
  c!: C;
  w = 0;
  h = 0;
  t = 0;
  entered = 0;
  lastInput = 0;
  released = "";
  releasedAt = -1000;
  flight?: {
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    start: number;
  };
  line = "";
  lineId = "";
  down?: Hit;
  startX = 0;
  startY = 0;
  pan = 0;
  zoom = 1;
  clock = 0;
  lastTick = 0;
  hold = 0;
  locked = false;
  briefTimer = 0;
  get small() {
    return this.w < 650;
  }
  get mid() {
    return this.w / 2;
  }
  get motion() {
    return !(
      this.s.reduced || matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }
  create() {
    this.canvas = this.textures.createCanvas("cockpit", 1, 1)!;
    this.image = this.add.image(0, 0, "cockpit").setOrigin(0);
    this.c = this.canvas.context;
    this.resize();
    this.scale.on("resize", () => this.resize());
    this.go(this.s.ready ? "hub" : "name");
    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      unlock();
      this.lastInput = this.time.now;
      this.down = [...this.hits]
        .reverse()
        .find((h) => this.inside(h, p.x, p.y));
      this.startX = p.x;
      this.startY = p.y;
      this.hold = this.down?.id === "parents" ? this.time.now : 0;
    });
    this.input.on("pointerup", (p: Phaser.Input.Pointer) => {
      const d = this.down;
      this.lastInput = this.time.now;
      this.down = undefined;
      this.hold = 0;
      if (!d) return;
      this.released = d.id;
      this.releasedAt = this.time.now;
      if (this.inside(d, p.x, p.y) || this.drop(d.id, p.x, p.y)) {
        tone(this.s, 460, 0.1);
        d.fn();
      }
    });
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (this.page === "hub" && p.isDown && !this.down) {
        this.pan = Phaser.Math.Clamp(
          this.pan + p.x - p.prevPosition.x,
          -100,
          100,
        );
      }
    });
    this.input.on(
      "wheel",
      (_p: unknown, _g: unknown, _x: number, y: number) =>
        (this.zoom = Phaser.Math.Clamp(this.zoom - y * 0.001, 0.82, 1.25)),
    );
    if (import.meta.env.MODE === "test")
      Object.assign(window, {
        __game: {
          state: () => ({
            page: this.page,
            id: this.id,
            save: this.s,
            hits: this.hits.map(({ id, x, y, w, h }) => ({
              id,
              x: x + w / 2,
              y: y + h / 2,
            })),
            problem: this.problemState(),
          }),
          advance: (ms: number) => {
            tick(this.s, ms);
            this.checkRest();
          },
        },
      });
  }
  resize() {
    this.w = Math.round(this.scale.width);
    this.h = Math.round(this.scale.height);
    this.canvas.setSize(this.w, this.h);
    this.image.setDisplaySize(this.w, this.h);
  }
  inside(h: Hit, x: number, y: number) {
    return x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h;
  }
  say(id: string, line: string) {
    this.lineId = id;
    this.line = line;
    speak(this.s, id, line);
  }
  go(page: string) {
    this.page = page;
    this.entered = this.time.now;
    this.lastInput = this.entered;
    this.down = undefined;
    this.hits = [];
    this.briefTimer = 0;
    const lines: Record<string, string> = {
      ...instructions,
      brief: destinations[this.id - 1].verb,
    };
    if (lines[page]) this.say(page, lines[page]);
    if (page === "brief") this.briefTimer = this.time.now + 10000;
    if (this.motion) this.cameras.main.fadeIn(230, 17, 19, 46);
  }
  checkRest() {
    if (
      tick(this.s, 0) &&
      ["hub", "look", "name", "reward"].includes(this.page)
    )
      this.go("rest");
  }
  update(time: number) {
    this.t = this.motion ? time / 1000 : 1;
    this.clock = time;
    if (time - this.lastTick >= 1000) {
      if (!document.hidden && !document.querySelector("dialog[open]"))
        tick(this.s, Math.min(1500, time - this.lastTick));
      this.lastTick = time;
      save(this.s);
      this.checkRest();
      if (Math.floor(time / 1000) % 4 === 0)
        tone(
          this.s,
          [131, 165, 196, 220][Math.floor(time / 4000) % 4],
          2,
          0,
          true,
        );
    }
    if (this.hold && time - this.hold >= 3000) {
      this.down = undefined;
      this.hold = 0;
      this.parents();
    }
    if (this.briefTimer && time >= this.briefTimer) this.begin();
    if (
      this.page !== "rest" &&
      this.line &&
      time - this.lastInput > 6500 &&
      !document.querySelector("dialog[open]")
    ) {
      speak(this.s, this.lineId, this.line);
      this.lastInput = time;
    }
    this.hits = [];
    this.sky();
    if (["mission", "brief", "reward"].includes(this.page))
      terrain(this.c, this.w, this.h, this.id, this.t);
    this.header();
    if (this.page === "name") this.namePicker();
    else if (this.page === "look") this.look();
    else if (this.page === "hub") this.map();
    else this.activity();
    this.guidance();
    if (
      this.down?.id.startsWith("cell") &&
      this.page === "mission"
    ) {
      const p = this.input.activePointer;
      if (
        Phaser.Math.Distance.Between(p.x, p.y, this.startX, this.startY) > 8
      ) {
        const n = Number(this.down.id.slice(4));
        for (let i = 0; i < n; i++)
          box(
            this.c,
            p.x + (i - (n - 1) / 2) * 18 - 7,
            p.y - 18,
            14,
            28,
            5,
            palette[n],
          );
      }
    }
    this.canvas.refresh();
  }
  sky() {
    const { c, w, h, t } = this;
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#131a37");
    g.addColorStop(0.55, "#222047");
    g.addColorStop(1, "#39254f");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 85; i++) {
      const x = (i * 177.13 + Math.sin(t * 0.12 + i) * 3) % w,
        y = (i * 113.32) % h;
      if (i % 7 === 0) star(c, x, y, 2.6 + Math.sin(t + i), "#b9b0e1");
      else oval(c, x, y, 1, 1, "#a7a6c788");
    }
    c.save();
    c.strokeStyle = "#b4aec61c";
    c.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.ellipse(
        w * 0.87,
        h * 0.32,
        w * 0.58 + i * 22,
        h * 0.32 + i * 17,
        -0.4,
        0,
        7,
      );
      c.stroke();
    }
    c.restore();
  }
  hit(id: string, x: number, y: number, w: number, h: number, fn: () => void) {
    this.hits.push({ id, x, y, w, h, fn });
  }
  button(
    id: string,
    text: string,
    x: number,
    y: number,
    w: number,
    h: number,
    fn: () => void,
    accent = false,
  ) {
    const { c } = this;
    c.save();
    if (this.motion) {
      const age = this.clock - this.releasedAt;
      const scale =
        this.down?.id === id
          ? 0.96
          : this.released === id && age < 350
            ? 1 +
              0.06 * Math.sin((age / 350) * Math.PI * 2) * Math.exp(-age / 120)
            : 1;
      c.translate(x + w / 2, y + h / 2);
      c.scale(scale, scale);
      c.translate(-x - w / 2, -y - h / 2);
    }
    box(c, x, y + 4, w, h, Math.min(22, h / 2), accent ? "#a56d24" : "#10132a");
    box(
      c,
      x,
      y,
      w,
      h,
      Math.min(22, h / 2),
      accent ? "#ffcd70" : "#303252",
      accent ? "#ffe4a1" : "#525575",
    );
    label(
      c,
      text,
      x + w / 2,
      y + h / 2,
      Math.min(23, w * 0.24),
      accent ? "#372b38" : "#eeeaff",
    );
    c.restore();
    this.hit(
      id,
      Math.max(
        0,
        Math.min(this.w - Math.max(80, w), x - Math.max(0, 80 - w) / 2),
      ),
      y - Math.max(0, 80 - h) / 2,
      Math.max(80, w),
      Math.max(80, h),
      fn,
    );
  }
  header() {
    const { c, w, small } = this;
    const y = small ? 32 : 43;
    star(c, small ? 24 : 48, y, small ? 15 : 20, "#ffcf79");
    label(
      c,
      "Star Cadets",
      small ? 47 : 80,
      y,
      small ? 21 : 30,
      "#fff2de",
      850,
      "left",
    );
    const edge = w - (small ? 0 : 20);
    ["repeat", "mute", "parents"].forEach((id, i) => {
      const targetWidth = i === 2 ? 45 : 80;
      const x = edge - [205, 125, 45][i] + (targetWidth - 39) / 2;
      box(c, x, y - 19, 39, 38, 14, "#282b47", "#474a68");
      label(c, ["↻", this.s.mute ? "♫̸" : "♫", "⚙"][i], x + 19, y, 22);
      this.hit(id, x - (targetWidth - 39) / 2, 0, targetWidth, 80, () => {
        if (id === "mute") {
          this.s.mute = !this.s.mute;
          save(this.s);
          speak(this.s, this.lineId, this.line);
        }
        if (id === "repeat") speak(this.s, this.lineId, this.line);
      });
    });
    c.fillStyle = "#ffffff18";
    c.fillRect(small ? 12 : 32, y * 2 - 1, w - (small ? 24 : 64), 1);
  }
  title(kicker: string, heading: string) {
    const { c, small, mid, h } = this;
    const y = small ? 88 : Math.max(98, h * 0.142);
    label(c, kicker, mid, y, small ? 11 : 13, "#8bdfd3", 800);
    label(
      c,
      heading,
      mid,
      y + (small ? 34 : 43),
      Math.min(small ? 30 : 55, this.w / (heading.length * 0.61)),
      "#fff3df",
      900,
    );
  }
  namePicker() {
    const { c, w, h, small, t } = this;
    this.title("✦   CADET ACADEMY", "Choose your cadet name");
    const cols = small ? 2 : 4,
      rows = 8 / cols,
      gap = small ? 9 : 16,
      total = Math.min(w - (small ? 26 : 90), 1024),
      cw = (total - gap * (cols - 1)) / cols,
      top = small ? 151 : Math.max(190, h * 0.265),
      bottom = h - (small ? 92 : 119),
      ch = (bottom - top - gap * (rows - 1)) / rows;
    names.forEach((name, i) => {
      const x = (w - total) / 2 + (i % cols) * (cw + gap),
        y = top + Math.floor(i / cols) * (ch + gap);
      const color = palette[[1, 4, 0, 2, 5, 0, 3, 2][i]],
        sel = this.selected === i;
      const g = c.createLinearGradient(x, y, x + cw, y + ch);
      g.addColorStop(0, color + "39");
      g.addColorStop(1, "#282643");
      box(c, x, y + 4, cw, ch, 20, "#11132e");
      box(c, x, y, cw, ch, 20, g, sel ? "#ffe5a2" : color + "77");
      emblem(
        c,
        i,
        x + cw / 2,
        y + ch * 0.42,
        Math.min(ch * 0.32, cw * 0.36, 61),
        t,
      );
      label(
        c,
        name,
        x + cw / 2,
        y + ch * 0.82,
        Math.min(small ? 17 : 23, cw / (name.length * 0.57)),
      );
      if (sel) label(c, "✓", x + cw - 19, y + 19, 20, "#ffe4ac");
      this.hit("name" + i, x, y, cw, ch, () => {
        this.selected = i;
        this.s.name = name === "Nova" ? "Cadet Nova" : name;
        this.say("name." + i, name);
        save(this.s);
      });
    });
    this.next("Next   →", () => {
      if (this.selected < 0) this.s.name = pack.cadetName || this.s.name;
      this.go("look");
    });
  }
  next(text: string, fn: () => void) {
    this.button("next", text, this.mid - 100, this.h - 77, 200, 54, fn, true);
  }
  look() {
    const { c, h, mid, small, t } = this;
    this.title("✦   CADET ACADEMY", "Suit up, " + this.s.name);
    cadet(
      c,
      mid - 52,
      h * 0.43,
      small ? 1 : 1.55,
      palette[this.s.helmet],
      this.s.suit,
      t,
    );
    ship(c, mid + 69, h * 0.43, small ? 0.72 : 1.15, palette[this.s.ship], t);
    const keys = ["helmet", "suit", "ship"] as const;
    keys.forEach((key, i) => {
      const w = Math.min(126, (this.w - 44) / 3),
        x = mid + (i - 1) * (w + 7) - w / 2,
        y = h * 0.66;
      this.button(key, ["Helmet", "Suit", "Ship"][i], x, y, w, 80, () => {
        this.s[key] = (this.s[key] + 1) % (key === "suit" ? 4 : 6);
        this.say(key, ["Helmet", "Suit pattern", "Ship color"][i]);
        save(this.s);
      });
      oval(c, x + w / 2, y + 66, 8, 4, palette[this.s[key]]);
    });
    this.next("Liftoff   →", () => {
      this.s.ready = true;
      save(this.s);
      this.go("launch");
      this.say("launch", this.s.name + ", three, two, one, liftoff!");
    });
  }
  map() {
    const { c, w, h, small, mid, t } = this;
    this.title("✦   FLIGHT DECK", "Your solar system");
    const goal =
      destinations.find((d) => !this.s.badges.includes(d.name))?.id || 1;
    const xy = small
      ? [
          [0.07, 0.37],
          [0.37, 0.32],
          [0.72, 0.43],
          [0.33, 0.55],
          [0.72, 0.63],
          [0.29, 0.75],
          [0.8, 0.8],
        ]
      : [
          [0.03, 0.5],
          [0.21, 0.45],
          [0.38, 0.58],
          [0.53, 0.37],
          [0.69, 0.53],
          [0.83, 0.38],
          [0.93, 0.65],
        ];
    worlds.forEach((name, i) => {
      const x = mid + (w * xy[i][0] - mid) * this.zoom + this.pan,
        y = h * xy[i][1],
        r = (small ? 32 : 47) * (i === 0 ? 1.35 : i === 2 ? 0.74 : 1);
      c.save();
      if (i > 3) c.globalAlpha = 0.55;
      planet(c, x, y, r, i, t);
      c.restore();
      label(c, name + (i > 3 ? "  ☾" : ""), x, y + r + 17, small ? 15 : 19);
      if (i === goal)
        star(c, x + r * 0.85, y - r * 0.82, 8 + Math.sin(t) * 2, "#ffda87");
      if (i === 4 && this.s.badges.length === 3) {
        star(c, x + r, y - r, 9 + 3 * Math.sin(t), "#ffe19c");
        label(c, "Coming soon", x, y + r + 36, 13, "#ffe19c");
      }
      if (i === this.id && this.s.badges.length)
        star(
          c,
          x + Math.cos(t * 0.45) * r - 8,
          y + Math.sin(t * 0.45) * r + 13,
          6,
          "#ffcf80",
        );
      if (i === this.id && !this.flight)
        ship(
          c,
          x + Math.cos(t * 0.45) * r,
          y + Math.sin(t * 0.45) * r,
          0.28,
          palette[this.s.ship],
          t,
          this.s.badges,
        );
      this.hit(
        "world" + i,
        x - Math.max(40, r),
        y - r,
        Math.max(80, r * 2),
        Math.max(80, r * 2 + 25),
        () => {
          if (i >= 1 && i <= 3) {
            if (this.flight) return;
            const origin = xy[this.id];
            this.flight = {
              fromX: mid + (w * origin[0] - mid) * this.zoom + this.pan,
              fromY: h * origin[1],
              toX: x,
              toY: y,
              start: this.clock,
            };
            this.id = i;
          } else
            this.say(
              "world" + i,
              i === 0
                ? "Our sun keeps every planet warm."
                : i === 4 && this.s.badges.length === 3
                  ? "Jupiter is waking up. More adventures coming soon!"
                  : "This planet is sleeping.",
            );
        },
      );
    });
    label(
      c,
      "★ " +
        this.s.points +
        "    ·    " +
        ["Cadet", "Pilot", "Commander", "Captain"][
          Math.min(3, Math.floor(this.s.points / 25))
        ],
      mid,
      h - 40,
      21,
      "#ffce80",
    );
    if (this.flight) {
      const f = this.flight,
        u = Math.min(1, (this.clock - f.start) / (this.motion ? 700 : 120)),
        ease = u * u * (3 - 2 * u);
      ship(
        c,
        f.fromX + (f.toX - f.fromX) * ease,
        f.fromY + (f.toY - f.fromY) * ease - Math.sin(u * Math.PI) * 34,
        0.42,
        palette[this.s.ship],
        t,
        this.s.badges,
      );
      if (u === 1) {
        this.flight = undefined;
        this.go("brief");
      }
    }
    this.button(
      "zoom",
      "±",
      w - 61,
      h - 64,
      45,
      42,
      () => (this.zoom = this.zoom > 1 ? 0.85 : 1.2),
    );
  }
  guidance() {
    const { c, t, w, h } = this;
    const idle = this.clock - this.lastInput;
    if (idle > 4500 || (this.misses >= 2 && this.page === "mission")) {
      const id =
        this.page === "name"
          ? this.selected < 0
            ? "name1"
            : "next"
          : this.page === "hub"
            ? "world" +
              (destinations.find((d) => !this.s.badges.includes(d.name))?.id ||
                1)
            : this.page === "mission"
              ? this.id === 1
                ? this.start
                  ? "tank" + (this.goal - this.start)
                  : "cell1"
                : this.id === 2
                  ? "part" + this.answer
                  : this.angle !== this.answer
                    ? "turn"
                    : this.mirrored !== this.targetMirror
                      ? "flip"
                      : "dock"
              : "next";
      const a = this.hits.find((v) => v.id === id);
      if (a) {
        const x = a.x + a.w * 0.8,
          y = a.y + 8 + Math.sin(t * 3) * 4;
        c.save();
        c.translate(x, y);
        c.rotate(-0.35);
        box(c, -3, -15, 7, 23, 4, "#ffdfa2");
        box(c, -9, -1, 22, 17, 7, "#ffdfa2");
        c.restore();
      }
    }
    if (this.wonAt && this.page === "mission") {
      const f = (this.clock - this.wonAt) / 1450;
      for (let i = 0; i < 28; i++) {
        const angle = i * 2.399;
        star(
          c,
          w * 0.5 + Math.cos(angle) * f * 165,
          h * 0.49 + Math.sin(angle) * f * 130 + f * f * 34,
          Math.max(0, 5 * (1 - f)),
          palette[i % 6],
        );
      }
    }
  }
  parents() {
    openParents(this);
  }
  round = 0;
  misses = 0;
  filled = 0;
  goal = 3;
  start = 0;
  random = rng(Date.now());
  skillKey: keyof typeof this.s.skills = "counting";
  wonAt = 0;
  hintAt = 0;
  answer = 0;
  items: number[] = [];
  angle = 0;
  mirrored = false;
  targetMirror = false;
  problemState() {
    return {
      round: this.round,
      goal: this.goal,
      start: this.start,
      filled: this.filled,
      answer: this.answer,
      angle: this.angle,
      mirror: this.mirrored,
      targetMirror: this.targetMirror,
      won: !!this.wonAt,
    };
  }
  drop(id: string, x: number, y: number) {
    return (
      (id.startsWith("cell") || id.startsWith("tank")) &&
      Math.abs(x - this.mid) < 120 &&
      Math.abs(y - this.h * 0.49) < 120
    );
  }
  begin() {
    this.round = 0;
    this.go("mission");
    this.newRound();
  }
  newRound() {
    this.misses = 0;
    this.wonAt = 0;
    this.hintAt = 0;
    this.lastInput = this.time.now;
    this.makePuzzle();
  }
  makePuzzle() {
    missions[this.id].initialize(this);
  }
  miss(line: string) {
    this.misses++;
    this.hintAt = this.clock;
    this.say("hint" + this.id, line);
    tone(this.s, 195, 0.24);
  }
  win() {
    record(this.s.skills[this.skillKey], this.misses);
    this.wonAt = this.clock;
    chime(this.s, this.round);
    if (this.motion) this.cameras.main.shake(120, 0.0015);
    this.say(
      "success" + this.id,
      ["", "Ignition! Up we go!", "Wheels rolling!", "Cargo docked!"][this.id],
    );
    save(this.s);
  }
  afterWin() {
    if (++this.round < 5) this.newRound();
    else {
      const d = destinations[this.id - 1];
      this.s.points += 25;
      if (!this.s.badges.includes(d.name)) this.s.badges.push(d.name);
      save(this.s);
      this.go("reward");
      this.say("reward", "Mission complete! You earned twenty five stars!");
    }
  }
  activity() {
    const { c, mid, h } = this,
      d = destinations[this.id - 1];
    if (this.page === "launch") {
      const age = (this.clock - this.entered) / 1000;
      this.title(
        "✦   STAR CADET ACADEMY",
        age < 2.1 ? String(3 - Math.floor(age / 0.7)) : "Liftoff!",
      );
      terrain(c, this.w, h, 1, this.t);
      for (let i = 0; i < 15; i++)
        oval(
          c,
          mid + Math.sin(i * 4) * age * 22,
          h * 0.66 + Math.cos(i) * 12,
          12 + age * 7,
          8 + age * 5,
          "#b7a7bf55",
        );
      ship(
        c,
        mid,
        h * 0.49 - Math.max(0, age - 2.1) ** 2 * h,
        1.25,
        palette[this.s.ship],
        this.t,
      );
      if (age > 3.1) this.go("hub");
      return;
    }
    if (this.page === "rest") {
      this.title("☾   OVERNIGHT REFUEL", "See you tomorrow");
      planet(c, mid, h * 0.49, 78, 2, this.t);
      ship(c, mid + 57, h * 0.47, 0.48, palette[this.s.ship], this.t);
      label(c, "Rest well, " + this.s.name, mid, h * 0.71, 24, "#d7cee9");
      return;
    }
    if (this.page === "brief") {
      this.title(d.name.toUpperCase(), d.title);
      const age = (this.clock - this.entered) / 1000;
      planet(c, mid, h * 0.46, Math.min(this.w * 0.2, 99), this.id, this.t);
      ship(
        c,
        mid + Math.sin(age * 0.7) * 60,
        h * 0.62 - Math.min(age, 6) * h * 0.035,
        0.56,
        palette[this.s.ship],
        this.t,
      );
      this.next("Launch   →", () => this.begin());
      return;
    }
    if (this.page === "mission") {
      this.title(
        d.name.toUpperCase() + "     •     " + (this.round + 1) + " / 5",
        d.title,
      );
      for (let i = 0; i < 5; i++)
        box(
          c,
          mid - 75 + i * 31,
          h * 0.27,
          25,
          6,
          3,
          i <= this.round ? "#8de4cc" : "#535270",
        );
      this.board();
      if (this.wonAt && this.clock - this.wonAt >= 1450) this.afterWin();
      return;
    }
    this.title("★   FLIGHT LOG", "Mission complete!");
    emblem(c, 1, mid, h * 0.47, 80, this.t);
    label(c, "+25 stars", mid, h * 0.66, 29, "#ffd790");
    label(
      c,
      d.name +
        " badge  ·  " +
        ["", "Comet trail", "Wing fins", "Star decal"][this.id],
      mid,
      h * 0.73,
      18,
      "#c9c4e5",
    );
    this.next("Flight deck   →", () => this.go("hub"));
  }
  board() {
    missions[this.id].draw(this);
  }
}
