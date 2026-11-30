/**
 * Alien critters that hatch from eggs. Each one is drawn from a seed, so
 * every critter is different but always looks the same after a reload.
 */
import Phaser from "phaser";
import { tex } from "../art/textures";

export type Critter = { seed: number; fed: number };

export const CRITTER_SIZE = 200;

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BODIES = [
  ["#c9ffd0", "#5ee07a", "#1f8a4a"],
  ["#ffd6f0", "#ff7ac8", "#a3216b"],
  ["#d8e8ff", "#6fa8ff", "#24468a"],
  ["#fff1c2", "#ffc53d", "#b07a10"],
  ["#ecdcff", "#a77bff", "#4a2a9a"],
  ["#d0fff8", "#3fe0c5", "#127a6e"],
  ["#ffd9c8", "#ff8a5c", "#a33a1a"],
  ["#f0ffc2", "#b6e83d", "#5a7a10"],
];

export type Look = {
  colors: string[];
  body: number;
  eyes: number;
  top: number;
  pattern: number;
  mouth: number;
  pitch: number;
};

export function look(seed: number): Look {
  const r = rng(seed * 7919 + 13);
  const pick = (n: number) => Math.floor(r() * n);
  return {
    colors: BODIES[pick(BODIES.length)],
    body: pick(4),
    eyes: [1, 2, 2, 3][pick(4)],
    top: pick(5),
    pattern: pick(3),
    mouth: pick(3),
    pitch: 0.85 + r() * 0.8,
  };
}

function blob(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}

/** Body outline centred at (100, 120). Returns the top y for decorations. */
function bodyPath(c: CanvasRenderingContext2D, kind: number) {
  c.beginPath();
  if (kind === 0) {
    c.ellipse(100, 125, 66, 56, 0, 0, Math.PI * 2);
    return 72;
  }
  if (kind === 1) {
    c.ellipse(100, 112, 50, 72, 0, 0, Math.PI * 2);
    return 44;
  }
  if (kind === 2) {
    c.moveTo(100, 50);
    c.bezierCurveTo(150, 50, 172, 180, 100, 180);
    c.bezierCurveTo(28, 180, 50, 50, 100, 50);
    return 52;
  }
  c.roundRect(40, 64, 120, 112, 38);
  return 66;
}

export function critterKey(seed: number) {
  return "critter-" + seed;
}

/** Make (once) and return the texture key for a critter. */
export function critterTexture(scene: Phaser.Scene, seed: number) {
  const key = critterKey(seed);
  if (scene.textures.exists(key)) return key;
  const L = look(seed);
  const [light, mid, dark] = L.colors;
  tex(scene, key, CRITTER_SIZE, CRITTER_SIZE, (c) => {
    c.lineCap = "round";
    c.lineJoin = "round";
    // Feet.
    c.fillStyle = dark;
    blob(c, 72, 178, 20, 12);
    blob(c, 128, 178, 20, 12);

    const top = bodyPath(c, L.body);
    // Decorations behind the head.
    c.strokeStyle = dark;
    c.fillStyle = mid;
    c.lineWidth = 6;
    if (L.top === 0) {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(100 + s * 18, top + 10);
        c.quadraticCurveTo(100 + s * 30, top - 24, 100 + s * 40, top - 34);
        c.stroke();
      }
    } else if (L.top === 1) {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.moveTo(100 + s * 20, top + 14);
        c.quadraticCurveTo(100 + s * 46, top - 6, 100 + s * 40, top - 36);
        c.quadraticCurveTo(100 + s * 34, top - 6, 100 + s * 8, top + 16);
        c.fillStyle = "#fff6e0";
        c.fill();
        c.lineWidth = 3;
        c.stroke();
      }
    } else if (L.top === 2) {
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(100 + s * 30, top - 14, 14, 38, s * 0.3, 0, Math.PI * 2);
        c.fillStyle = mid;
        c.fill();
        c.lineWidth = 4;
        c.stroke();
        c.beginPath();
        c.ellipse(100 + s * 30, top - 12, 6, 26, s * 0.3, 0, Math.PI * 2);
        c.fillStyle = "#ffc2dc";
        c.fill();
      }
    } else if (L.top === 3) {
      c.fillStyle = dark;
      for (let i = -2; i <= 2; i++) {
        c.beginPath();
        c.moveTo(100 + i * 16 - 9, top + 14);
        c.lineTo(100 + i * 18, top - 22 + Math.abs(i) * 8);
        c.lineTo(100 + i * 16 + 9, top + 14);
        c.closePath();
        c.fill();
      }
    } else {
      c.fillStyle = "#4cc46b";
      c.beginPath();
      c.ellipse(112, top - 12, 22, 10, -0.6, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#2f7a3a";
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(100, top + 8);
      c.lineTo(100, top - 8);
      c.stroke();
    }

    // Body fill.
    bodyPath(c, L.body);
    const g = c.createRadialGradient(80, 90, 8, 100, 120, 90);
    g.addColorStop(0, light);
    g.addColorStop(0.6, mid);
    g.addColorStop(1, dark);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = dark;
    c.stroke();

    // Pattern clipped to the body.
    c.save();
    bodyPath(c, L.body);
    c.clip();
    if (L.pattern === 0) {
      c.fillStyle = "rgba(255,255,255,0.35)";
      for (const [x, y, r] of [[60, 140, 9], [140, 150, 11], [130, 96, 7], [70, 100, 6], [104, 168, 8]]) blob(c, x, y, r, r);
    } else if (L.pattern === 1) {
      c.fillStyle = "rgba(255,255,255,0.4)";
      blob(c, 100, 158, 40, 30);
    } else {
      c.fillStyle = "rgba(0,0,0,0.12)";
      for (let i = 0; i < 4; i++) c.fillRect(30, 120 + i * 18, 140, 7);
    }
    c.restore();

    // Antenna bobbles go on top of the body.
    if (L.top === 0)
      for (const s of [-1, 1]) {
        c.fillStyle = "#fff27a";
        blob(c, 100 + s * 40, top - 36, 10, 10);
        c.fillStyle = "rgba(255,255,255,0.8)";
        blob(c, 100 + s * 40 - 3, top - 39, 3, 3);
      }

    // Eyes.
    const ey = L.body === 1 ? 100 : 112;
    const xs = L.eyes === 1 ? [100] : L.eyes === 2 ? [80, 120] : [72, 100, 128];
    const er = L.eyes === 1 ? 26 : L.eyes === 2 ? 18 : 14;
    xs.forEach((x, i) => {
      const y = L.eyes === 3 && i === 1 ? ey - 14 : ey;
      c.fillStyle = "#fff";
      blob(c, x, y, er, er * 1.08);
      c.lineWidth = 3;
      c.strokeStyle = dark;
      c.stroke();
      c.fillStyle = "#1d1433";
      blob(c, x + er * 0.15, y + er * 0.12, er * 0.55, er * 0.62);
      c.fillStyle = "#fff";
      blob(c, x - er * 0.1, y - er * 0.2, er * 0.22, er * 0.22);
    });

    // Cheeks and mouth.
    c.fillStyle = "rgba(255,90,140,0.45)";
    blob(c, 62, ey + 30, 11, 7);
    blob(c, 138, ey + 30, 11, 7);
    const my = ey + 34;
    c.strokeStyle = "#2b1433";
    c.lineWidth = 4;
    if (L.mouth === 0) {
      c.beginPath();
      c.arc(100, my - 6, 12, 0.2, Math.PI - 0.2);
      c.stroke();
    } else if (L.mouth === 1) {
      c.beginPath();
      c.arc(100, my - 6, 14, 0, Math.PI);
      c.closePath();
      c.fillStyle = "#5a1a3a";
      c.fill();
      c.fillStyle = "#ff8fae";
      blob(c, 100, my + 3, 7, 4);
    } else {
      c.beginPath();
      c.arc(100, my - 6, 12, 0.2, Math.PI - 0.2);
      c.stroke();
      c.fillStyle = "#fff";
      c.beginPath();
      c.moveTo(90, my + 1);
      c.lineTo(94, my + 9);
      c.lineTo(98, my + 3);
      c.closePath();
      c.fill();
    }
  });
  return key;
}

/** Scale for a critter at its current size (they grow a little when fed). */
export function critterScale(cr: Critter, base = 0.5) {
  return base * (1 + Math.min(cr.fed, 10) * 0.03);
}
