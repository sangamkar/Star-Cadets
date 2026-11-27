/**
 * All art is generated at boot by drawing vector shapes into canvases at
 * twice the design resolution, so it stays crisp on Retina screens.
 */
import Phaser from "phaser";
import { FLAMES, PAINTS, type RocketBuild, type Slot } from "../game/parts";

export const RES = 2;
type C = CanvasRenderingContext2D;

const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");

function shade(n: number, amt: number) {
  const r = (n >> 16) & 255,
    g = (n >> 8) & 255,
    b = n & 255;
  const f = (v: number) =>
    Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt);
  return "#" + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function tex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (c: C, w: number, h: number) => void,
  res = RES,
) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const t = scene.textures.createCanvas(key, Math.ceil(w * res), Math.ceil(h * res))!;
  const c = t.context;
  c.save();
  c.scale(res, res);
  draw(c, w, h);
  c.restore();
  t.refresh();
  return key;
}

/** Image at design size from a RES-scale texture. */
export function img(scene: Phaser.Scene, x: number, y: number, key: string) {
  return scene.add.image(x, y, key).setScale(1 / RES);
}

function glow(c: C, x: number, y: number, r: number, color: string, alpha = 1) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
}

function starPath(c: C, x: number, y: number, r: number, inner: number, points = 5, rot = -Math.PI / 2) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? inner : r;
    const a = rot + (i * Math.PI) / points;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
}

// ---------------- rocket ----------------

export const ROCKET_W = 150;
export const ROCKET_H = 300;

export function drawFins(c: C, variant: string, paint: number, cx: number, top: number) {
  const accent = variant === "wing" ? "#ffb23d" : variant === "swept" ? "#ff5d8f" : "#ff6b4a";
  const dark = variant === "wing" ? "#c97a12" : variant === "swept" ? "#c23a66" : "#c9452c";
  for (const s of [-1, 1]) {
    c.beginPath();
    if (variant === "swept") {
      c.moveTo(cx + s * 30, top + 120);
      c.quadraticCurveTo(cx + s * 78, top + 170, cx + s * 74, top + 250);
      c.lineTo(cx + s * 30, top + 205);
    } else if (variant === "wing") {
      c.moveTo(cx + s * 30, top + 95);
      c.lineTo(cx + s * 75, top + 165);
      c.quadraticCurveTo(cx + s * 82, top + 210, cx + s * 62, top + 230);
      c.lineTo(cx + s * 30, top + 212);
    } else {
      c.moveTo(cx + s * 30, top + 140);
      c.quadraticCurveTo(cx + s * 70, top + 170, cx + s * 68, top + 236);
      c.lineTo(cx + s * 30, top + 212);
    }
    c.closePath();
    const g = c.createLinearGradient(cx, top + 120, cx + s * 75, top + 240);
    g.addColorStop(0, accent);
    g.addColorStop(1, dark);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = shade(paint, -0.55);
    c.stroke();
  }
  // Centre fin seen edge-on.
  rr(c, cx - 5, top + 175, 10, 60, 5);
  c.fillStyle = dark;
  c.fill();
}

export function drawBody(c: C, paint: number, cx: number, top: number) {
  // Body: a rounded capsule with side shading.
  c.beginPath();
  c.moveTo(cx - 34, top + 80);
  c.bezierCurveTo(cx - 40, top + 140, cx - 38, top + 200, cx - 30, top + 225);
  c.lineTo(cx + 30, top + 225);
  c.bezierCurveTo(cx + 38, top + 200, cx + 40, top + 140, cx + 34, top + 80);
  c.closePath();
  const g = c.createLinearGradient(cx - 40, 0, cx + 40, 0);
  g.addColorStop(0, shade(paint, -0.28));
  g.addColorStop(0.35, shade(paint, 0.25));
  g.addColorStop(0.6, hex(paint));
  g.addColorStop(1, shade(paint, -0.38));
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = shade(paint, -0.55);
  c.stroke();
  // Stripe.
  rr(c, cx - 37, top + 186, 74, 14, 4);
  c.fillStyle = "rgba(40,30,90,0.25)";
  c.fill();
  // Porthole.
  c.beginPath();
  c.arc(cx, top + 128, 22, 0, Math.PI * 2);
  c.fillStyle = "#3b3f73";
  c.fill();
  c.lineWidth = 6;
  c.strokeStyle = "#d9dcf2";
  c.stroke();
  const w = c.createRadialGradient(cx - 6, top + 120, 2, cx, top + 128, 22);
  w.addColorStop(0, "#9ff3ff");
  w.addColorStop(1, "#3e73c9");
  c.beginPath();
  c.arc(cx, top + 128, 18, 0, Math.PI * 2);
  c.fillStyle = w;
  c.fill();
  c.beginPath();
  c.ellipse(cx - 7, top + 120, 6, 4, -0.6, 0, Math.PI * 2);
  c.fillStyle = "rgba(255,255,255,0.85)";
  c.fill();
  // Rim light.
  c.beginPath();
  c.moveTo(cx - 24, top + 92);
  c.bezierCurveTo(cx - 29, top + 140, cx - 28, top + 190, cx - 22, top + 214);
  c.lineWidth = 4;
  c.strokeStyle = "rgba(255,255,255,0.45)";
  c.stroke();
}

export function drawNose(c: C, variant: string, paint: number, cx: number, top: number) {
  const red = variant === "star" ? "#8f7bff" : variant === "bubble" ? "#4dd6c4" : "#ff6b4a";
  c.beginPath();
  if (variant === "bubble") {
    c.moveTo(cx - 34, top + 82);
    c.bezierCurveTo(cx - 40, top + 30, cx + 40, top + 30, cx + 34, top + 82);
  } else {
    c.moveTo(cx - 34, top + 82);
    c.bezierCurveTo(cx - 32, top + 50, cx - 12, top + 18, cx, top + 6);
    c.bezierCurveTo(cx + 12, top + 18, cx + 32, top + 50, cx + 34, top + 82);
  }
  c.closePath();
  const g = c.createLinearGradient(cx - 34, 0, cx + 34, 0);
  g.addColorStop(0, shade(parseInt(red.slice(1), 16), -0.3));
  g.addColorStop(0.35, shade(parseInt(red.slice(1), 16), 0.25));
  g.addColorStop(1, shade(parseInt(red.slice(1), 16), -0.35));
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = shade(paint, -0.55);
  c.stroke();
  if (variant === "bubble") {
    c.beginPath();
    c.ellipse(cx - 10, top + 52, 9, 6, -0.5, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fill();
  }
  if (variant === "star") {
    starPath(c, cx, top - 4, 16, 7);
    c.fillStyle = "#ffd34f";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#b8860b";
    c.stroke();
  }
  // Collar.
  rr(c, cx - 36, top + 76, 72, 10, 5);
  c.fillStyle = "#d9dcf2";
  c.fill();
}

export function drawBooster(c: C, variant: string, cx: number, top: number) {
  const col = FLAMES[variant][1];
  if (variant === "turbo") {
    // Twin side pods make the turbo unmistakable.
    for (const s of [-1, 1]) {
      rr(c, cx + s * 44 - 11, top + 168, 22, 74, 11);
      const pg = c.createLinearGradient(cx + s * 44 - 11, 0, cx + s * 44 + 11, 0);
      pg.addColorStop(0, "#2b5bd6");
      pg.addColorStop(0.45, "#8fd8ff");
      pg.addColorStop(1, "#1f3f9e");
      c.fillStyle = pg;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = "#16245e";
      c.stroke();
      c.beginPath();
      c.moveTo(cx + s * 44 - 9, top + 242);
      c.lineTo(cx + s * 44 + 9, top + 242);
      c.lineTo(cx + s * 44 + 12, top + 256);
      c.lineTo(cx + s * 44 - 12, top + 256);
      c.closePath();
      c.fillStyle = "#3b4170";
      c.fill();
      glow(c, cx + s * 44, top + 258, 14, "rgba(82,216,255,0.9)");
    }
  }
  c.beginPath();
  c.moveTo(cx - 24, top + 222);
  c.lineTo(cx + 24, top + 222);
  c.lineTo(cx + 32, top + 258);
  c.lineTo(cx - 32, top + 258);
  c.closePath();
  const g = c.createLinearGradient(cx - 32, 0, cx + 32, 0);
  g.addColorStop(0, "#5a5f86");
  g.addColorStop(0.4, "#c6c9e3");
  g.addColorStop(1, "#4a4e74");
  c.fillStyle = g;
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = "#2b2d4d";
  c.stroke();
  rr(c, cx - 30, top + 236, 60, 7, 3);
  c.fillStyle = hex(col);
  c.fill();
  if (variant !== "spark") glow(c, cx, top + 262, 18, variant === "turbo" ? "rgba(82,216,255,0.8)" : "rgba(255,120,200,0.8)");
  if (variant === "rainbow") {
    // Big star-shaped exhaust ring.
    starPath(c, cx, top + 262, 30, 16, 6, 0);
    c.lineWidth = 4;
    c.strokeStyle = "#ffd34f";
    c.stroke();
    ["#ff4fa3", "#ffd34f", "#6bffb8"].forEach((k, i) => {
      rr(c, cx - 30 + i * 20, top + 236, 20, 7, 2);
      c.fillStyle = k;
      c.fill();
    });
  }
}

export function makeRocket(scene: Phaser.Scene, build: RocketBuild, key = "rocket") {
  const paint = PAINTS[build.paint % PAINTS.length];
  return tex(scene, key, ROCKET_W, ROCKET_H, (c, w) => {
    const cx = w / 2,
      top = 20;
    drawFins(c, build.fins, paint, cx, top);
    drawBooster(c, build.booster, cx, top);
    drawBody(c, paint, cx, top);
    drawNose(c, build.nose, paint, cx, top);
  });
}

/** A single part texture, drawn in the same frame as the rocket. */
export function makePart(scene: Phaser.Scene, slot: Slot, variant: string, paint: number) {
  const key = "part-" + slot + "-" + variant;
  const color = PAINTS[paint % PAINTS.length];
  return tex(scene, key, ROCKET_W, ROCKET_H, (c, w) => {
    const cx = w / 2,
      top = 20;
    if (slot === "nose") drawNose(c, variant, color, cx, top);
    if (slot === "fins") drawFins(c, variant, color, cx, top);
    if (slot === "booster") drawBooster(c, variant, cx, top);
  });
}

// ---------------- everything else ----------------

export function makeTextures(scene: Phaser.Scene) {
  // Particles (low-res is fine, they are soft).
  tex(scene, "dot", 32, 32, (c) => glow(c, 16, 16, 16, "rgba(255,255,255,1)"), 1);
  tex(scene, "puff", 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 4, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.6, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  }, 1);
  tex(scene, "spark", 32, 32, (c) => {
    glow(c, 16, 16, 12, "rgba(255,255,255,0.7)");
    starPath(c, 16, 16, 15, 3, 4, 0);
    c.fillStyle = "#fff";
    c.fill();
  }, 1);
  tex(scene, "confetti", 12, 18, (c) => {
    rr(c, 0, 0, 12, 18, 3);
    c.fillStyle = "#fff";
    c.fill();
  }, 1);

  // Star shard collectible.
  tex(scene, "shard", 72, 72, (c) => {
    glow(c, 36, 36, 36, "rgba(255,220,120,0.55)");
    starPath(c, 36, 36, 26, 12);
    const g = c.createLinearGradient(16, 12, 56, 60);
    g.addColorStop(0, "#fff6c4");
    g.addColorStop(0.5, "#ffd34f");
    g.addColorStop(1, "#ff9f2e");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = "#fff4d1";
    c.stroke();
    starPath(c, 33, 32, 9, 4);
    c.fillStyle = "rgba(255,255,255,0.9)";
    c.fill();
  });

  // Moon crystal.
  tex(scene, "crystal", 60, 80, (c) => {
    glow(c, 30, 44, 34, "rgba(120,255,230,0.45)");
    const shards: [number, number, number, number][] = [
      [30, 8, 12, 64],
      [16, 30, 9, 64],
      [44, 26, 9, 64],
    ];
    for (const [x, top, half, bottom] of shards) {
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(x + half, top + 16);
      c.lineTo(x + half * 0.7, bottom);
      c.lineTo(x - half * 0.7, bottom);
      c.lineTo(x - half, top + 16);
      c.closePath();
      const g = c.createLinearGradient(x - half, 0, x + half, 0);
      g.addColorStop(0, "#9fffe9");
      g.addColorStop(0.5, "#45d6c3");
      g.addColorStop(1, "#1f8f9a");
      c.fillStyle = g;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = "#e3fff9";
      c.stroke();
    }
  });

  // Asteroids.
  for (let k = 0; k < 3; k++) {
    tex(scene, "asteroid" + k, 140, 140, (c) => {
      const pts = 11;
      c.beginPath();
      for (let i = 0; i < pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const r = 56 + Math.sin(i * (2.3 + k) + k) * 7 + Math.cos(i * 1.7) * 4;
        c.lineTo(70 + Math.cos(a) * r, 70 + Math.sin(a) * r);
      }
      c.closePath();
      const g = c.createRadialGradient(52, 48, 10, 70, 70, 70);
      const base = [["#b8a6d9", "#6e5c99", "#3d3163"], ["#c9a88f", "#86624f", "#4a3530"], ["#a9b6cf", "#5e6d8c", "#333d58"]][k];
      g.addColorStop(0, base[0]);
      g.addColorStop(0.6, base[1]);
      g.addColorStop(1, base[2]);
      c.fillStyle = g;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = base[2];
      c.stroke();
      for (const [x, y, r] of [
        [52, 58, 11],
        [86, 82, 14],
        [80, 44, 7],
        [54, 92, 6],
      ]) {
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fillStyle = "rgba(20,10,40,0.28)";
        c.fill();
        c.beginPath();
        c.arc(x - r * 0.25, y - r * 0.25, r * 0.7, 0, Math.PI * 2);
        c.fillStyle = "rgba(255,255,255,0.08)";
        c.fill();
      }
    });
  }

  planet(scene, "earth", 300, ["#7fd8ff", "#2f7fd6", "#173a7a"], (c, r) => {
    c.fillStyle = "#4fcf86";
    for (const [x, y, w, h, a] of [
      [-90, -60, 110, 70, 0.4],
      [40, 30, 140, 80, -0.3],
      [-40, 120, 90, 50, 0.2],
      [120, -130, 70, 40, 0.8],
    ]) {
      c.beginPath();
      c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(255,255,255,0.75)";
    for (const [x, y, w] of [
      [-140, -150, 90],
      [60, -40, 120],
      [-60, 60, 80],
      [110, 160, 90],
    ]) {
      rr(c, x, y, w, 18, 9);
      c.fill();
    }
    void r;
  });

  planet(scene, "moon", 520, ["#f2efff", "#b9b3d6", "#5d5784"], (c) => {
    for (const [x, y, r] of [
      [-200, -120, 70],
      [120, -260, 46],
      [180, 60, 90],
      [-80, 200, 60],
      [-300, 160, 40],
      [40, -60, 34],
      [300, -150, 30],
      [-20, 360, 50],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = "rgba(70,60,120,0.22)";
      c.fill();
      c.beginPath();
      c.arc(x + r * 0.12, y + r * 0.12, r * 0.8, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,255,255,0.12)";
      c.fill();
    }
  });

  // Distant planets for decoration.
  planet(scene, "ringed", 90, ["#ffd9a8", "#e68d5c", "#8a3f4f"], () => {}, true);
  planet(scene, "minty", 60, ["#d1fff0", "#58d6b0", "#1f6d70"], () => {});

  // Nebula clouds (soft, low-res).
  const nebula = [
    ["rgba(143,123,255,0.5)", "rgba(255,95,160,0.3)"],
    ["rgba(77,214,196,0.35)", "rgba(90,180,255,0.3)"],
    ["rgba(255,140,90,0.3)", "rgba(255,95,160,0.3)"],
  ];
  nebula.forEach(([a, b], k) =>
    tex(scene, "nebula" + k, 512, 340, (c) => {
      for (let i = 0; i < 9; i++) {
        const x = 110 + ((i * 97 + k * 31) % 300),
          y = 90 + ((i * 53 + k * 17) % 170);
        glow(c, x, y, 90 + (i % 3) * 30, i % 2 ? a : b);
      }
    }, 1),
  );

  // Star field tiles for parallax.
  for (let k = 0; k < 3; k++) {
    tex(scene, "stars" + k, 512, 512, (c) => {
      const n = [140, 60, 22][k];
      let seed = 17 + k * 101;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      for (let i = 0; i < n; i++) {
        const x = rnd() * 512,
          y = rnd() * 512,
          r = [0.9, 1.6, 2.6][k] * (0.6 + rnd() * 0.6);
        const tint = ["#ffffff", "#cfd8ff", "#ffe9c4", "#ffd0f0"][Math.floor(rnd() * 4)];
        if (k === 2) glow(c, x, y, r * 4, "rgba(255,255,255,0.25)");
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        c.fillStyle = tint;
        c.globalAlpha = 0.5 + rnd() * 0.5;
        c.fill();
        c.globalAlpha = 1;
      }
    }, 1);
  }

  // Fluffy cloud.
  tex(scene, "cloud", 360, 160, (c) => {
    c.fillStyle = "#ffffff";
    for (const [x, y, r] of [
      [80, 100, 55],
      [150, 70, 70],
      [230, 85, 60],
      [290, 110, 45],
      [180, 115, 55],
    ]) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = "rgba(200,180,230,0.35)";
    rr(c, 40, 120, 290, 30, 15);
    c.fill();
  });

  // Launch pad and tower.
  tex(scene, "pad", 520, 420, (c) => {
    // Tower.
    const tx = 380;
    c.fillStyle = "#3a2f5e";
    rr(c, tx, 40, 26, 340, 6);
    c.fill();
    c.strokeStyle = "#5c4f8c";
    c.lineWidth = 5;
    for (let y = 60; y < 370; y += 40) {
      c.beginPath();
      c.moveTo(tx, y);
      c.lineTo(tx + 26, y + 34);
      c.moveTo(tx + 26, y);
      c.lineTo(tx, y + 34);
      c.stroke();
    }
    c.fillStyle = "#ff6b4a";
    c.beginPath();
    c.arc(tx + 13, 34, 9, 0, Math.PI * 2);
    c.fill();
    glow(c, tx + 13, 34, 24, "rgba(255,120,80,0.6)");
    rr(c, 300, 150, 90, 12, 6);
    c.fillStyle = "#5c4f8c";
    c.fill();
    // Platform.
    const g = c.createLinearGradient(0, 360, 0, 420);
    g.addColorStop(0, "#6a5fa0");
    g.addColorStop(1, "#2f2853");
    rr(c, 60, 360, 400, 60, 18);
    c.fillStyle = g;
    c.fill();
    rr(c, 60, 360, 400, 10, 6);
    c.fillStyle = "#9d93d6";
    c.fill();
    for (let i = 0; i < 7; i++) {
      rr(c, 90 + i * 52, 384, 30, 8, 4);
      c.fillStyle = i % 2 ? "#ffc94d" : "#2f2853";
      c.fill();
    }
  });

  // Ghost hand pointer.
  tex(scene, "hand", 90, 110, (c) => {
    c.fillStyle = "#ffffff";
    c.strokeStyle = "#3b2f6b";
    c.lineWidth = 4;
    c.beginPath();
    c.roundRect(30, 6, 22, 60, 11);
    c.roundRect(16, 44, 58, 56, 22);
    c.fill();
    c.stroke();
    c.beginPath();
    c.roundRect(32, 8, 18, 58, 9);
    c.roundRect(18, 46, 54, 52, 20);
    c.fill();
  });

  // Glow ring for touch targets.
  tex(scene, "ring", 200, 200, (c) => {
    c.beginPath();
    c.arc(100, 100, 80, 0, Math.PI * 2);
    c.lineWidth = 14;
    c.strokeStyle = "rgba(255,230,160,0.9)";
    c.shadowColor = "rgba(255,210,120,1)";
    c.shadowBlur = 24;
    c.stroke();
  });

  // Big soft glow (for pads, beacons, planets).
  tex(scene, "halo", 256, 256, (c) => glow(c, 128, 128, 128, "rgba(255,255,255,0.9)"), 1);

  // Edge arrow pointing to the destination.
  tex(scene, "arrow", 90, 90, (c) => {
    glow(c, 45, 45, 45, "rgba(255,220,140,0.5)");
    c.beginPath();
    c.moveTo(78, 45);
    c.lineTo(26, 18);
    c.lineTo(38, 45);
    c.lineTo(26, 72);
    c.closePath();
    c.fillStyle = "#ffd98a";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#fff4d1";
    c.stroke();
  });

  // Space buddy creature: a jelly-satellite.
  tex(scene, "blip", 160, 180, (c) => {
    glow(c, 80, 70, 80, "rgba(255,140,220,0.35)");
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(48 + i * 21, 100);
      c.bezierCurveTo(40 + i * 21, 130, 60 + i * 21, 140, 50 + i * 21, 170);
      c.lineWidth = 7;
      c.lineCap = "round";
      c.strokeStyle = "#ff8fd0";
      c.stroke();
    }
    c.beginPath();
    c.ellipse(80, 72, 58, 46, 0, Math.PI, 0);
    c.lineTo(138, 100);
    c.bezierCurveTo(110, 112, 50, 112, 22, 100);
    c.closePath();
    const g = c.createLinearGradient(0, 30, 0, 110);
    g.addColorStop(0, "#ffd1f0");
    g.addColorStop(1, "#ff6fbf");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#c2468f";
    c.stroke();
    // Antenna.
    c.beginPath();
    c.moveTo(80, 28);
    c.lineTo(80, 8);
    c.stroke();
    glow(c, 80, 8, 12, "rgba(255,255,160,1)");
    // Face.
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(80 + s * 18, 70, 8, 10, 0, 0, Math.PI * 2);
      c.fillStyle = "#3b1d47";
      c.fill();
      c.beginPath();
      c.arc(80 + s * 18 - 2, 66, 3, 0, Math.PI * 2);
      c.fillStyle = "#fff";
      c.fill();
    }
    c.beginPath();
    c.arc(80, 84, 8, 0.1, Math.PI - 0.1);
    c.lineWidth = 3.5;
    c.strokeStyle = "#3b1d47";
    c.stroke();
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(80 + s * 34, 84, 8, 5, 0, 0, Math.PI * 2);
      c.fillStyle = "rgba(255,90,150,0.6)";
      c.fill();
    }
  });

  // Rover parts.
  tex(scene, "rover", 220, 120, (c) => {
    // Body.
    c.beginPath();
    c.moveTo(20, 70);
    c.lineTo(36, 34);
    c.lineTo(150, 34);
    c.lineTo(200, 62);
    c.lineTo(204, 88);
    c.lineTo(16, 88);
    c.closePath();
    const g = c.createLinearGradient(0, 30, 0, 90);
    g.addColorStop(0, "#ffd36b");
    g.addColorStop(1, "#ff9a3c");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#9c4f1c";
    c.stroke();
    // Canopy with cadet.
    c.beginPath();
    c.ellipse(92, 34, 40, 30, 0, Math.PI, 0);
    c.fillStyle = "rgba(160,230,255,0.55)";
    c.fill();
    c.strokeStyle = "#e9fbff";
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.arc(92, 22, 15, 0, Math.PI * 2);
    c.fillStyle = "#f4f1ff";
    c.fill();
    c.beginPath();
    c.ellipse(95, 22, 10, 8, 0, 0, Math.PI * 2);
    c.fillStyle = "#2c2f5e";
    c.fill();
    c.beginPath();
    c.arc(98, 19, 3, 0, Math.PI * 2);
    c.fillStyle = "#9ff3ff";
    c.fill();
    // Headlight and antenna.
    glow(c, 200, 70, 18, "rgba(255,255,200,0.9)");
    c.beginPath();
    c.moveTo(40, 34);
    c.lineTo(30, 4);
    c.strokeStyle = "#9c4f1c";
    c.stroke();
    glow(c, 30, 4, 8, "rgba(255,90,90,1)");
    rr(c, 30, 64, 150, 8, 4);
    c.fillStyle = "rgba(156,79,28,0.4)";
    c.fill();
  });
  tex(scene, "wheel", 64, 64, (c) => {
    c.beginPath();
    c.arc(32, 32, 30, 0, Math.PI * 2);
    c.fillStyle = "#2b2648";
    c.fill();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      c.beginPath();
      c.arc(32 + Math.cos(a) * 28, 32 + Math.sin(a) * 28, 4, 0, Math.PI * 2);
      c.fill();
    }
    c.beginPath();
    c.arc(32, 32, 16, 0, Math.PI * 2);
    c.fillStyle = "#c6c9e3";
    c.fill();
    c.beginPath();
    c.arc(32, 32, 6, 0, Math.PI * 2);
    c.fillStyle = "#ff9a3c";
    c.fill();
    rr(c, 29, 18, 6, 12, 3);
    c.fillStyle = "#7d80a8";
    c.fill();
  });

  // Moon alien: asleep and awake.
  for (const awake of [false, true]) {
    tex(scene, awake ? "alien-awake" : "alien-sleep", 140, 160, (c) => {
      // Antennae.
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(70 + s * 18, 50);
        c.quadraticCurveTo(70 + s * 40, awake ? 10 : 30, 70 + s * 44, awake ? 6 : 36);
        c.lineWidth = 5;
        c.strokeStyle = "#3e9a4f";
        c.stroke();
        c.beginPath();
        c.arc(70 + s * 44, awake ? 6 : 36, 8, 0, Math.PI * 2);
        c.fillStyle = awake ? "#fff36b" : "#9be08a";
        c.fill();
      }
      c.beginPath();
      c.ellipse(70, 100, 52, 56, 0, 0, Math.PI * 2);
      const g = c.createRadialGradient(54, 80, 8, 70, 100, 60);
      g.addColorStop(0, "#c8ff9c");
      g.addColorStop(1, "#4fbf5f");
      c.fillStyle = g;
      c.fill();
      c.lineWidth = 4;
      c.strokeStyle = "#2e7a3c";
      c.stroke();
      if (awake) {
        c.beginPath();
        c.arc(70, 88, 22, 0, Math.PI * 2);
        c.fillStyle = "#fff";
        c.fill();
        c.beginPath();
        c.arc(74, 90, 11, 0, Math.PI * 2);
        c.fillStyle = "#2b1d47";
        c.fill();
        c.beginPath();
        c.arc(78, 85, 4, 0, Math.PI * 2);
        c.fillStyle = "#fff";
        c.fill();
        c.beginPath();
        c.ellipse(70, 124, 16, 11, 0, 0, Math.PI);
        c.fillStyle = "#2b1d47";
        c.fill();
      } else {
        c.beginPath();
        c.arc(70, 90, 16, 0.15, Math.PI - 0.15);
        c.lineWidth = 4;
        c.strokeStyle = "#2b1d47";
        c.stroke();
        c.beginPath();
        c.arc(70, 124, 5, 0, Math.PI * 2);
        c.fillStyle = "#2b1d47";
        c.fill();
      }
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(70 + s * 34, 112, 8, 5, 0, 0, Math.PI * 2);
        c.fillStyle = "rgba(255,120,150,0.5)";
        c.fill();
      }
    });
  }
  tex(scene, "zzz", 60, 60, (c) => {
    c.font = "900 34px ui-rounded, 'Trebuchet MS', sans-serif";
    c.fillStyle = "#e8e4ff";
    c.fillText("z", 10, 46);
    c.font = "900 22px ui-rounded, 'Trebuchet MS', sans-serif";
    c.fillText("z", 34, 22);
  });

  // Treasure crate.
  tex(scene, "crate", 130, 110, (c) => {
    rr(c, 6, 30, 118, 74, 12);
    const g = c.createLinearGradient(0, 30, 0, 104);
    g.addColorStop(0, "#9c8cff");
    g.addColorStop(1, "#5a48c9");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#2f2380";
    c.stroke();
    rr(c, 2, 16, 126, 26, 10);
    c.fillStyle = "#b9adff";
    c.fill();
    c.stroke();
    rr(c, 54, 16, 22, 88, 6);
    c.fillStyle = "#ffd34f";
    c.fill();
    c.stroke();
    starPath(c, 65, 66, 13, 6);
    c.fillStyle = "#fff6c4";
    c.fill();
  });

  // Buttons / icons (child UI is icon-only).
  tex(scene, "btn-launch", 200, 200, (c) => {
    glow(c, 100, 100, 100, "rgba(255,200,90,0.5)");
    c.beginPath();
    c.arc(100, 100, 74, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, 26, 0, 174);
    g.addColorStop(0, "#ffd98a");
    g.addColorStop(1, "#ff8a3d");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = "#fff4d1";
    c.stroke();
    // Little rocket glyph.
    c.save();
    c.translate(100, 100);
    c.rotate(0.5);
    c.beginPath();
    c.moveTo(0, -44);
    c.bezierCurveTo(22, -24, 20, 14, 14, 26);
    c.lineTo(-14, 26);
    c.bezierCurveTo(-20, 14, -22, -24, 0, -44);
    c.fillStyle = "#fff";
    c.fill();
    c.beginPath();
    c.arc(0, -8, 8, 0, Math.PI * 2);
    c.fillStyle = "#ff8a3d";
    c.fill();
    c.beginPath();
    c.moveTo(-10, 30);
    c.lineTo(0, 50);
    c.lineTo(10, 30);
    c.fillStyle = "#ffe36b";
    c.fill();
    c.restore();
  });
  tex(scene, "btn-garage", 140, 140, (c) => {
    c.beginPath();
    c.arc(70, 70, 56, 0, Math.PI * 2);
    c.fillStyle = "rgba(40,34,90,0.85)";
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = "#a99cff";
    c.stroke();
    // Wrench glyph.
    c.save();
    c.translate(70, 70);
    c.rotate(-0.8);
    rr(c, -7, -6, 14, 40, 7);
    c.fillStyle = "#ffd98a";
    c.fill();
    c.beginPath();
    c.arc(0, -16, 16, 0, Math.PI * 2);
    c.fill();
    rr(c, -6, -36, 12, 16, 3);
    c.fillStyle = "rgba(40,34,90,1)";
    c.fill();
    c.restore();
  });
  tex(scene, "gear", 80, 80, (c) => {
    c.translate(40, 40);
    c.fillStyle = "rgba(255,255,255,0.35)";
    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      rr(c, -5, -26, 10, 12, 3);
      c.fill();
    }
    c.beginPath();
    c.arc(0, 0, 18, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(0, 0, 7, 0, Math.PI * 2);
    c.globalCompositeOperation = "destination-out";
    c.fill();
  });
  tex(scene, "paint", 90, 90, (c) => {
    PAINTS.forEach((p, i) => {
      c.beginPath();
      c.moveTo(45, 45);
      c.arc(45, 45, 38, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
      c.fillStyle = hex(p);
      c.fill();
    });
    c.beginPath();
    c.arc(45, 45, 38, 0, Math.PI * 2);
    c.lineWidth = 5;
    c.strokeStyle = "#fff4d1";
    c.stroke();
  });
  // Slot marker in the garage.
  tex(scene, "slot", 120, 120, (c) => {
    c.setLineDash([12, 10]);
    c.beginPath();
    c.arc(60, 60, 48, 0, Math.PI * 2);
    c.lineWidth = 6;
    c.strokeStyle = "rgba(255,230,160,0.9)";
    c.stroke();
  });
}

function planet(
  scene: Phaser.Scene,
  key: string,
  r: number,
  [light, mid, dark]: string[],
  detail: (c: C, r: number) => void,
  ring = false,
) {
  const pad = ring ? r * 0.9 : r * 0.25;
  const size = (r + pad) * 2;
  tex(scene, key, size, size, (c) => {
    const cx = size / 2;
    glow(c, cx, cx, r + pad, mid.replace("#", "#") + "55");
    if (ring) {
      c.save();
      c.translate(cx, cx);
      c.rotate(-0.35);
      c.beginPath();
      c.ellipse(0, 0, r * 1.7, r * 0.45, 0, Math.PI, Math.PI * 2);
      c.lineWidth = r * 0.16;
      c.strokeStyle = "#ffe7c2";
      c.stroke();
      c.restore();
    }
    c.save();
    c.beginPath();
    c.arc(cx, cx, r, 0, Math.PI * 2);
    c.clip();
    const g = c.createRadialGradient(cx - r * 0.35, cx - r * 0.35, r * 0.1, cx, cx, r);
    g.addColorStop(0, light);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, dark);
    c.fillStyle = g;
    c.fillRect(0, 0, size, size);
    c.translate(cx, cx);
    detail(c, r);
    c.translate(-cx, -cx);
    // Terminator shadow.
    const s = c.createRadialGradient(cx - r * 0.5, cx - r * 0.5, r * 0.6, cx, cx, r * 1.25);
    s.addColorStop(0, "rgba(0,0,0,0)");
    s.addColorStop(1, "rgba(20,10,60,0.55)");
    c.fillStyle = s;
    c.fillRect(0, 0, size, size);
    c.restore();
    // Rim light.
    c.beginPath();
    c.arc(cx, cx, r - 2, Math.PI * 0.95, Math.PI * 1.6);
    c.lineWidth = 5;
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.stroke();
    if (ring) {
      c.save();
      c.translate(cx, cx);
      c.rotate(-0.35);
      c.beginPath();
      c.ellipse(0, 0, r * 1.7, r * 0.45, 0, 0, Math.PI);
      c.lineWidth = r * 0.16;
      c.strokeStyle = "#ffe7c2";
      c.stroke();
      c.restore();
    }
  });
}

export function planetRadius(key: string) {
  return { earth: 300, moon: 520, ringed: 90, minty: 60 }[key] ?? 100;
}
