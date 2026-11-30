/**
 * Art for the galaxy map and the new planets. Everything is drawn in code
 * at 2x, like the rest of the game.
 */
import Phaser from "phaser";
import { tex } from "./textures";

type C = CanvasRenderingContext2D;

function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}

function star(c: C, x: number, y: number, r: number, inner: number, points = 5) {
  c.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const rr = i % 2 ? inner : r;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
}

/** Shaded sphere clipped to a circle, with a rim light and shadow. */
function ball(c: C, cx: number, cy: number, r: number, [light, mid, dark]: string[], detail: (c: C) => void = () => {}) {
  c.save();
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.clip();
  const g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  g.addColorStop(0, light);
  g.addColorStop(0.6, mid);
  g.addColorStop(1, dark);
  c.fillStyle = g;
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
  c.translate(cx, cy);
  detail(c);
  c.translate(-cx, -cy);
  const s = c.createRadialGradient(cx - r * 0.5, cy - r * 0.5, r * 0.6, cx, cy, r * 1.25);
  s.addColorStop(0, "rgba(0,0,0,0)");
  s.addColorStop(1, "rgba(20,10,60,0.22)");
  c.fillStyle = s;
  c.fillRect(cx - r, cy - r, r * 2, r * 2);
  c.restore();
  c.beginPath();
  c.arc(cx, cy, r - 2, Math.PI * 0.95, Math.PI * 1.6);
  c.lineWidth = Math.max(3, r * 0.04);
  c.strokeStyle = "rgba(255,255,255,0.55)";
  c.stroke();
}

function blob(c: C, x: number, y: number, w: number, h: number, a = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, a, 0, Math.PI * 2);
  c.fill();
}

export function makeGalaxyTextures(scene: Phaser.Scene) {
  // ---------- shared bits ----------
  tex(scene, "eye", 60, 60, (c) => {
    c.beginPath();
    c.arc(30, 30, 27, 0, Math.PI * 2);
    c.fillStyle = "#fff";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#2b1b4a";
    c.stroke();
  });
  tex(scene, "pupil", 30, 30, (c) => {
    c.beginPath();
    c.arc(15, 15, 13, 0, Math.PI * 2);
    c.fillStyle = "#24163f";
    c.fill();
    c.beginPath();
    c.arc(10, 10, 4.5, 0, Math.PI * 2);
    c.fillStyle = "#fff";
    c.fill();
  });
  tex(scene, "heart", 64, 60, (c) => {
    c.beginPath();
    c.moveTo(32, 56);
    c.bezierCurveTo(2, 36, 0, 10, 18, 6);
    c.bezierCurveTo(28, 4, 32, 14, 32, 18);
    c.bezierCurveTo(32, 14, 36, 4, 46, 6);
    c.bezierCurveTo(64, 10, 62, 36, 32, 56);
    c.fillStyle = "#ff5f8f";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#c2335f";
    c.stroke();
    c.beginPath();
    c.ellipse(20, 18, 6, 4, -0.6, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.7)";
    c.fill();
  });
  tex(scene, "note", 60, 70, (c) => {
    c.fillStyle = "#fff";
    c.beginPath();
    c.ellipse(20, 56, 14, 10, -0.4, 0, Math.PI * 2);
    c.fill();
    c.fillRect(30, 8, 6, 48);
    c.beginPath();
    c.moveTo(36, 8);
    c.quadraticCurveTo(56, 18, 50, 36);
    c.quadraticCurveTo(48, 24, 36, 22);
    c.fill();
  });
  tex(scene, "egg", 90, 110, (c) => {
    glow(c, 45, 58, 50, "rgba(255,240,180,0.5)");
    c.beginPath();
    c.moveTo(45, 8);
    c.bezierCurveTo(80, 8, 86, 70, 80, 82);
    c.bezierCurveTo(72, 104, 18, 104, 10, 82);
    c.bezierCurveTo(4, 70, 10, 8, 45, 8);
    const g = c.createRadialGradient(32, 36, 6, 45, 60, 60);
    g.addColorStop(0, "#fffdf2");
    g.addColorStop(0.7, "#ffe3a8");
    g.addColorStop(1, "#e9a960");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 3.5;
    c.strokeStyle = "#b86e3a";
    c.stroke();
    c.save();
    c.clip();
    c.fillStyle = "#8fd7ff";
    for (const [x, y, r] of [[30, 40, 8], [58, 30, 6], [62, 66, 10], [26, 76, 7], [45, 54, 5]]) blob(c, x, y, r, r * 0.85);
    c.fillStyle = "#ff8fd0";
    for (const [x, y, r] of [[44, 22, 5], [70, 48, 5], [40, 88, 6]]) blob(c, x, y, r, r * 0.85);
    c.restore();
    c.beginPath();
    c.ellipse(30, 30, 8, 14, -0.4, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.6)";
    c.fill();
  });
  for (let k = 1; k <= 2; k++)
    tex(scene, "crack" + k, 90, 110, (c) => {
      c.lineWidth = 3.5;
      c.lineJoin = "round";
      c.strokeStyle = "#6b3a1c";
      c.beginPath();
      c.moveTo(14, 56);
      const pts = k === 1 ? [[26, 46], [34, 58], [44, 48]] : [[26, 46], [34, 58], [44, 48], [54, 60], [64, 46], [78, 56]];
      for (const [x, y] of pts) c.lineTo(x, y);
      c.stroke();
      if (k === 2) {
        c.beginPath();
        c.moveTo(44, 48);
        c.lineTo(40, 30);
        c.lineTo(48, 22);
        c.stroke();
      }
    });
  tex(scene, "shell", 50, 40, (c) => {
    c.beginPath();
    c.moveTo(4, 30);
    c.lineTo(12, 10);
    c.lineTo(22, 22);
    c.lineTo(32, 6);
    c.lineTo(46, 28);
    c.quadraticCurveTo(26, 42, 4, 30);
    c.fillStyle = "#ffe3a8";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#b86e3a";
    c.stroke();
  });
  tex(scene, "btn-home", 140, 140, (c) => {
    glow(c, 70, 70, 70, "rgba(120,200,255,0.4)");
    c.beginPath();
    c.arc(70, 70, 56, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, 14, 0, 126);
    g.addColorStop(0, "#7fd0ff");
    g.addColorStop(1, "#3a6fd6");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = "#fff";
    c.stroke();
    // Little sun and orbiting planet: "back to the star map".
    c.beginPath();
    c.ellipse(70, 72, 36, 16, -0.3, 0, Math.PI * 2);
    c.lineWidth = 3;
    c.strokeStyle = "rgba(255,255,255,0.8)";
    c.stroke();
    glow(c, 70, 72, 28, "rgba(255,230,120,0.9)");
    c.beginPath();
    c.arc(70, 72, 14, 0, Math.PI * 2);
    c.fillStyle = "#ffd34f";
    c.fill();
    c.beginPath();
    c.arc(102, 62, 9, 0, Math.PI * 2);
    c.fillStyle = "#ff8fd0";
    c.fill();
  });

  // ---------- map ----------
  for (const happy of [false, true])
    tex(scene, happy ? "sun-happy" : "sun", 420, 420, (c) => {
      glow(c, 210, 210, 210, "rgba(255,200,90,0.55)");
      c.save();
      c.translate(210, 210);
      for (let i = 0; i < 14; i++) {
        c.rotate((Math.PI * 2) / 14);
        c.beginPath();
        c.moveTo(-22, -120);
        c.quadraticCurveTo(0, -190, 22, -120);
        c.fillStyle = i % 2 ? "#ffb347" : "#ffd34f";
        c.fill();
      }
      c.restore();
      ball(c, 210, 210, 122, ["#fff6c2", "#ffd34f", "#ff9f3d"]);
      // Face.
      c.fillStyle = "#5a2a1a";
      c.strokeStyle = "#5a2a1a";
      c.lineCap = "round";
      c.lineWidth = 8;
      for (const s of [-1, 1]) {
        if (happy) {
          c.beginPath();
          c.arc(210 + s * 42, 200, 16, Math.PI * 1.1, Math.PI * 1.9);
          c.stroke();
        } else {
          blob(c, 210 + s * 42, 196, 13, 18);
          c.fillStyle = "#fff";
          blob(c, 210 + s * 42 - 4, 188, 5, 6);
          c.fillStyle = "#5a2a1a";
        }
        c.fillStyle = "rgba(255,110,90,0.55)";
        blob(c, 210 + s * 72, 236, 18, 11);
        c.fillStyle = "#5a2a1a";
      }
      c.beginPath();
      if (happy) {
        c.arc(210, 236, 30, 0.1, Math.PI - 0.1);
        c.closePath();
        c.fillStyle = "#8a2f2a";
        c.fill();
        c.fillStyle = "#ff8c8c";
        blob(c, 210, 256, 14, 7);
      } else {
        c.arc(210, 232, 24, 0.2, Math.PI - 0.2);
        c.stroke();
      }
    });

  tex(scene, "p-blaster", 300, 300, (c) => {
    glow(c, 150, 150, 150, "rgba(255,120,80,0.45)");
    ball(c, 150, 150, 112, ["#ffc48f", "#e0643d", "#6e2440"], (c) => {
      c.strokeStyle = "#ffdf6b";
      c.lineWidth = 6;
      c.lineCap = "round";
      for (const [x1, y1, x2, y2] of [[-80, -20, -20, 10], [-20, 10, 10, -40], [20, 40, 80, 20], [-40, 60, 0, 90]]) {
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
      for (const [x, y, r] of [[40, -50, 22], [-50, -60, 14], [-60, 30, 18], [60, 70, 12]]) {
        c.fillStyle = "rgba(60,10,30,0.35)";
        blob(c, x, y, r, r);
      }
    });
  });
  tex(scene, "p-ocean", 300, 300, (c) => {
    glow(c, 150, 150, 150, "rgba(90,200,255,0.45)");
    ball(c, 150, 150, 112, ["#b8f4ff", "#2fa3e6", "#163a8a"], (c) => {
      c.strokeStyle = "rgba(255,255,255,0.6)";
      c.lineWidth = 7;
      c.lineCap = "round";
      for (let i = -3; i <= 3; i++) {
        c.beginPath();
        for (let x = -120; x <= 120; x += 10) c.lineTo(x, i * 32 + Math.sin(x / 18 + i) * 7);
        c.stroke();
      }
      c.fillStyle = "#4fcf86";
      blob(c, -40, -30, 26, 16, 0.3);
    });
  });
  tex(scene, "p-nest", 300, 300, (c) => {
    glow(c, 150, 150, 150, "rgba(120,255,150,0.4)");
    ball(c, 150, 150, 112, ["#d8ffb0", "#5ccf63", "#1f6b4a"], (c) => {
      for (const [x, y, r] of [[-60, -30, 30], [10, -70, 24], [50, 0, 34], [-20, 50, 28], [70, 70, 20], [-80, 60, 18]]) {
        c.fillStyle = "#2f9e52";
        blob(c, x, y, r, r * 0.85);
        c.fillStyle = "#8be37a";
        blob(c, x - r * 0.3, y - r * 0.3, r * 0.45, r * 0.35);
      }
      c.fillStyle = "#ff6b8f";
      for (const [x, y] of [[-50, -40], [60, -8], [-10, 40], [20, -80]]) blob(c, x, y, 6, 6);
    });
  });
  tex(scene, "p-choir", 300, 300, (c) => {
    glow(c, 150, 150, 150, "rgba(200,140,255,0.5)");
    ball(c, 150, 150, 112, ["#f1d6ff", "#9b6bff", "#3a2380"]);
    const cols = ["#ff8fd0", "#8ff3ff", "#ffe27a", "#b0ff9a", "#ffb0ff"];
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.85 + i * 0.42;
      const x = 150 + Math.cos(a) * 100,
        y = 150 + Math.sin(a) * 100;
      c.save();
      c.translate(x, y);
      c.rotate(a + Math.PI / 2);
      c.beginPath();
      c.moveTo(0, -46);
      c.lineTo(14, -10);
      c.lineTo(10, 10);
      c.lineTo(-10, 10);
      c.lineTo(-14, -10);
      c.closePath();
      c.fillStyle = cols[i];
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = "rgba(255,255,255,0.8)";
      c.stroke();
      c.restore();
    }
  });
  tex(scene, "station", 300, 300, (c) => {
    glow(c, 150, 150, 150, "rgba(255,220,140,0.35)");
    c.beginPath();
    c.ellipse(150, 160, 130, 46, 0, 0, Math.PI * 2);
    c.lineWidth = 22;
    c.strokeStyle = "#9aa6d6";
    c.stroke();
    c.lineWidth = 6;
    c.strokeStyle = "#e3e8ff";
    c.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      glow(c, 150 + Math.cos(a) * 130, 160 + Math.sin(a) * 46, 12, i % 2 ? "rgba(255,230,120,1)" : "rgba(120,240,255,1)");
    }
    ball(c, 150, 140, 62, ["#ffffff", "#c9d0f2", "#6a74a8"], (c) => {
      c.fillStyle = "#ffd34f";
      c.beginPath();
      c.roundRect(-30, -10, 60, 34, 8);
      c.fill();
      c.fillStyle = "#6a4a1a";
      for (let i = 0; i < 3; i++) c.fillRect(-24 + i * 18, -4, 10, 22);
    });
    c.strokeStyle = "#e3e8ff";
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(150, 78);
    c.lineTo(150, 40);
    c.stroke();
    glow(c, 150, 38, 16, "rgba(255,90,90,1)");
  });
  tex(scene, "ufo", 180, 110, (c) => {
    glow(c, 90, 90, 60, "rgba(150,255,200,0.5)");
    c.beginPath();
    c.ellipse(90, 46, 36, 30, 0, Math.PI, 0);
    c.fillStyle = "rgba(170,240,255,0.85)";
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#fff";
    c.stroke();
    // Little green pilot.
    c.fillStyle = "#7dff9a";
    blob(c, 90, 38, 15, 13);
    c.fillStyle = "#1b3a2a";
    blob(c, 84, 36, 3.5, 4.5);
    blob(c, 96, 36, 3.5, 4.5);
    c.beginPath();
    c.ellipse(90, 58, 80, 20, 0, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, 40, 0, 78);
    g.addColorStop(0, "#e6e9ff");
    g.addColorStop(1, "#7d84c9");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = "#4b5296";
    c.stroke();
    for (let i = 0; i < 5; i++) glow(c, 34 + i * 28, 62, 9, ["#ff6b6b", "#ffd34f", "#4dd6c4", "#8f7bff", "#ff8fd0"][i]);
  });
  tex(scene, "comet", 220, 60, (c) => {
    const g = c.createLinearGradient(0, 30, 190, 30);
    g.addColorStop(0, "rgba(140,220,255,0)");
    g.addColorStop(1, "rgba(200,240,255,0.9)");
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, 30);
    c.lineTo(190, 14);
    c.lineTo(190, 46);
    c.closePath();
    c.fill();
    glow(c, 190, 30, 30, "rgba(255,255,255,1)");
  });

  // ---------- blaster ----------
  tex(scene, "laser", 24, 70, (c) => {
    glow(c, 12, 35, 22, "rgba(255,255,255,0.6)");
    c.beginPath();
    c.roundRect(6, 4, 12, 62, 6);
    c.fillStyle = "#fff";
    c.fill();
  }, 2);
  const gems = [
    ["#ffe9f6", "#ff5fb0", "#a3216b"],
    ["#e9fffb", "#3fe0c5", "#127a6e"],
    ["#fff8d9", "#ffcc3d", "#b07a10"],
  ];
  gems.forEach(([l, m, d], k) =>
    tex(scene, "gem" + k, 60, 60, (c) => {
      glow(c, 30, 30, 30, m + "88");
      c.beginPath();
      c.moveTo(30, 6);
      c.lineTo(50, 24);
      c.lineTo(30, 54);
      c.lineTo(10, 24);
      c.closePath();
      c.fillStyle = m;
      c.fill();
      c.lineWidth = 3;
      c.strokeStyle = d;
      c.stroke();
      c.beginPath();
      c.moveTo(30, 6);
      c.lineTo(38, 24);
      c.lineTo(30, 54);
      c.lineTo(22, 24);
      c.closePath();
      c.fillStyle = l;
      c.globalAlpha = 0.7;
      c.fill();
      c.globalAlpha = 1;
    }),
  );
  tex(scene, "powerstar", 110, 110, (c) => {
    glow(c, 55, 55, 55, "rgba(255,255,255,0.7)");
    const g = c.createLinearGradient(10, 10, 100, 100);
    ["#ff5f8f", "#ffd34f", "#6bffb8", "#5ab4ff", "#b07bff"].forEach((col, i) => g.addColorStop(i / 4, col));
    star(c, 55, 57, 44, 20);
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#fff";
    c.stroke();
    c.fillStyle = "#2b1b4a";
    blob(c, 47, 54, 4, 6);
    blob(c, 63, 54, 4, 6);
  });
  tex(scene, "boss", 420, 420, (c) => {
    glow(c, 210, 210, 210, "rgba(255,120,90,0.35)");
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 170 + Math.sin(i * 2.7) * 14 + Math.cos(i * 1.3) * 8;
      c.lineTo(210 + Math.cos(a) * r, 210 + Math.sin(a) * r);
    }
    c.closePath();
    const g = c.createRadialGradient(160, 150, 20, 210, 210, 200);
    g.addColorStop(0, "#d9b3a1");
    g.addColorStop(0.6, "#9a5f58");
    g.addColorStop(1, "#4d2a3e");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 6;
    c.strokeStyle = "#4d2a3e";
    c.stroke();
    for (const [x, y, r] of [[120, 120, 26], [300, 140, 20], [290, 300, 30], [130, 310, 18], [210, 90, 12], [330, 220, 14]]) {
      c.fillStyle = "rgba(40,10,30,0.3)";
      blob(c, x, y, r, r);
      c.fillStyle = "rgba(255,255,255,0.08)";
      blob(c, x - r * 0.2, y - r * 0.2, r * 0.7, r * 0.7);
    }
    // Bushy eyebrows and a big grumpy-silly mouth.
    c.fillStyle = "#3a1f2e";
    c.save();
    c.translate(160, 140);
    c.rotate(0.25);
    c.beginPath();
    c.roundRect(-40, -10, 80, 20, 10);
    c.fill();
    c.restore();
    c.save();
    c.translate(260, 140);
    c.rotate(-0.25);
    c.beginPath();
    c.roundRect(-40, -10, 80, 20, 10);
    c.fill();
    c.restore();
    c.beginPath();
    c.ellipse(210, 270, 56, 34, 0, 0, Math.PI * 2);
    c.fillStyle = "#3a1f2e";
    c.fill();
    c.fillStyle = "#fff";
    c.fillRect(180, 238, 22, 18);
    c.fillRect(218, 238, 22, 18);
    c.fillStyle = "#ff7d9a";
    blob(c, 210, 290, 28, 12);
  });

  // ---------- ocean ----------
  tex(scene, "sub", 240, 160, (c) => {
    c.fillStyle = "#e0a52a";
    c.beginPath();
    c.roundRect(96, 10, 50, 40, 12);
    c.fill();
    c.fillStyle = "#9aa6d6";
    c.fillRect(112, 0, 8, 16);
    c.beginPath();
    c.ellipse(120, 88, 104, 58, 0, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, 30, 0, 146);
    g.addColorStop(0, "#ffe27a");
    g.addColorStop(1, "#f0a22a");
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = "#a86414";
    c.stroke();
    // Propeller.
    c.fillStyle = "#9aa6d6";
    blob(c, 12, 70, 10, 24);
    blob(c, 12, 106, 10, 24);
    // Portholes.
    for (const x of [86, 140]) {
      c.beginPath();
      c.arc(x, 84, 24, 0, Math.PI * 2);
      c.fillStyle = "#c8d0ff";
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = "#a86414";
      c.stroke();
      c.beginPath();
      c.arc(x, 84, 17, 0, Math.PI * 2);
      const w = c.createRadialGradient(x - 6, 78, 2, x, 84, 17);
      w.addColorStop(0, "#e8fbff");
      w.addColorStop(1, "#4aa3e6");
      c.fillStyle = w;
      c.fill();
    }
    glow(c, 222, 88, 26, "rgba(255,255,200,0.9)");
  });
  tex(scene, "claw", 80, 70, (c) => {
    c.lineWidth = 8;
    c.lineCap = "round";
    c.strokeStyle = "#c9d0f2";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(40, 18);
      c.quadraticCurveTo(40 + s * 34, 30, 40 + s * 18, 64);
      c.stroke();
    }
    c.beginPath();
    c.arc(40, 16, 14, 0, Math.PI * 2);
    c.fillStyle = "#ffd34f";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#a86414";
    c.stroke();
  });
  tex(scene, "bubble", 50, 50, (c) => {
    c.beginPath();
    c.arc(25, 25, 21, 0, Math.PI * 2);
    c.fillStyle = "rgba(200,240,255,0.18)";
    c.fill();
    c.lineWidth = 2.5;
    c.strokeStyle = "rgba(230,250,255,0.85)";
    c.stroke();
    c.beginPath();
    c.arc(18, 17, 6, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.fill();
  });
  const face = (c: C, x: number, y: number, s = 1) => {
    c.fillStyle = "#fff";
    blob(c, x, y, 9 * s, 10 * s);
    c.fillStyle = "#1d1433";
    blob(c, x + 2 * s, y + 1 * s, 5 * s, 6 * s);
    c.fillStyle = "#fff";
    blob(c, x, y - 2 * s, 2 * s, 2 * s);
  };
  // Round fish.
  tex(scene, "fish0", 140, 100, (c) => {
    c.fillStyle = "#ff8a3d";
    c.beginPath();
    c.moveTo(20, 50);
    c.lineTo(0, 22);
    c.lineTo(0, 78);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(72, 50, 54, 40, 0, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, 10, 0, 90);
    g.addColorStop(0, "#ffd27a");
    g.addColorStop(1, "#ff6b3d");
    c.fillStyle = g;
    c.fill();
    c.fillStyle = "rgba(255,255,255,0.85)";
    for (const x of [56, 76]) c.fillRect(x, 16, 9, 68);
    face(c, 104, 42, 1.4);
    c.lineWidth = 3;
    c.strokeStyle = "#7a2a10";
    c.beginPath();
    c.arc(112, 62, 7, 0.2, Math.PI - 0.2);
    c.stroke();
  });
  // Long blue fish.
  tex(scene, "fish1", 170, 80, (c) => {
    c.fillStyle = "#3fa0ff";
    c.beginPath();
    c.moveTo(26, 40);
    c.lineTo(0, 12);
    c.lineTo(8, 40);
    c.lineTo(0, 68);
    c.closePath();
    c.fill();
    c.beginPath();
    c.ellipse(92, 40, 72, 26, 0, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, 14, 0, 66);
    g.addColorStop(0, "#9ff3ff");
    g.addColorStop(1, "#2f6fe6");
    c.fillStyle = g;
    c.fill();
    c.fillStyle = "#ffe27a";
    c.beginPath();
    c.moveTo(70, 16);
    c.lineTo(100, 0);
    c.lineTo(110, 18);
    c.fill();
    face(c, 138, 34, 1.1);
  });
  // Pufferfish.
  tex(scene, "fish2", 130, 130, (c) => {
    c.strokeStyle = "#c98a1a";
    c.lineWidth = 4;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      c.beginPath();
      c.moveTo(65 + Math.cos(a) * 44, 65 + Math.sin(a) * 44);
      c.lineTo(65 + Math.cos(a) * 60, 65 + Math.sin(a) * 60);
      c.stroke();
    }
    ball(c, 65, 65, 48, ["#fff7b0", "#ffd84f", "#d69a1a"]);
    face(c, 50, 56, 1.3);
    face(c, 82, 56, 1.3);
    c.fillStyle = "#c2335f";
    blob(c, 66, 86, 9, 7);
  });
  // Jellyfish.
  tex(scene, "fish3", 120, 160, (c) => {
    glow(c, 60, 50, 60, "rgba(255,140,255,0.4)");
    c.strokeStyle = "rgba(255,170,240,0.9)";
    c.lineWidth = 5;
    c.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(24 + i * 18, 60);
      c.bezierCurveTo(14 + i * 18, 90, 34 + i * 18, 120, 22 + i * 18, 156);
      c.stroke();
    }
    c.beginPath();
    c.ellipse(60, 56, 50, 44, 0, Math.PI, 0);
    c.quadraticCurveTo(60, 74, 10, 56);
    const g = c.createLinearGradient(0, 12, 0, 70);
    g.addColorStop(0, "rgba(255,220,250,0.95)");
    g.addColorStop(1, "rgba(220,110,255,0.9)");
    c.fillStyle = g;
    c.fill();
    face(c, 46, 40);
    face(c, 74, 40);
  });
  // Octopus.
  tex(scene, "fish4", 140, 150, (c) => {
    c.strokeStyle = "#e0457a";
    c.lineWidth = 14;
    c.lineCap = "round";
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(34 + i * 18, 80);
      c.quadraticCurveTo(20 + i * 24, 124, 30 + i * 22 + (i % 2 ? 10 : -10), 142);
      c.stroke();
    }
    ball(c, 70, 62, 50, ["#ffb3cf", "#ff6b9a", "#b5294f"]);
    face(c, 54, 62, 1.5);
    face(c, 88, 62, 1.5);
    c.lineWidth = 4;
    c.strokeStyle = "#7a1030";
    c.beginPath();
    c.arc(71, 84, 8, 0.2, Math.PI - 0.2);
    c.stroke();
  });
  // Starfish.
  tex(scene, "fish5", 110, 110, (c) => {
    star(c, 55, 58, 50, 22);
    c.fillStyle = "#ff7a5c";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "#b5393a";
    c.stroke();
    c.fillStyle = "#ffd0b8";
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      blob(c, 55 + Math.cos(a) * 30, 58 + Math.sin(a) * 30, 4, 4);
    }
    face(c, 46, 54);
    face(c, 64, 54);
  });
  tex(scene, "seaweed", 60, 260, (c) => {
    c.fillStyle = "#2fbf7a";
    c.beginPath();
    c.moveTo(24, 260);
    for (let y = 260; y > 10; y -= 20) c.quadraticCurveTo(y % 40 ? 50 : 4, y - 10, 30, y - 20);
    c.lineTo(36, 0);
    for (let y = 0; y < 260; y += 20) c.quadraticCurveTo(y % 40 ? 56 : 14, y + 10, 40, y + 20);
    c.closePath();
    c.fill();
  });
  tex(scene, "coral", 160, 140, (c) => {
    c.strokeStyle = "#ff6fa8";
    c.lineCap = "round";
    const branch = (x: number, y: number, a: number, len: number, w: number) => {
      if (len < 14) {
        c.fillStyle = "#ffb0d0";
        blob(c, x, y, w, w);
        return;
      }
      const x2 = x + Math.cos(a) * len,
        y2 = y + Math.sin(a) * len;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
      branch(x2, y2, a - 0.45, len * 0.68, w * 0.75);
      branch(x2, y2, a + 0.45, len * 0.68, w * 0.75);
    };
    branch(80, 140, -Math.PI / 2, 52, 16);
  });
  tex(scene, "chest", 160, 130, (c) => {
    glow(c, 80, 70, 80, "rgba(255,220,120,0.5)");
    c.fillStyle = "#8a4b22";
    c.beginPath();
    c.roundRect(14, 56, 132, 68, 10);
    c.fill();
    c.beginPath();
    c.moveTo(14, 60);
    c.quadraticCurveTo(80, 0, 146, 60);
    c.closePath();
    c.fillStyle = "#a65f2c";
    c.fill();
    c.fillStyle = "#ffd34f";
    c.fillRect(70, 40, 20, 84);
    c.fillRect(14, 56, 132, 10);
    c.beginPath();
    c.arc(80, 74, 12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#5a2a10";
    c.fillRect(77, 72, 6, 12);
  });
  tex(scene, "rays", 400, 800, (c) => {
    for (let i = 0; i < 5; i++) {
      const x = 40 + i * 80;
      const g = c.createLinearGradient(0, 0, 0, 800);
      g.addColorStop(0, "rgba(220,250,255,0.35)");
      g.addColorStop(1, "rgba(220,250,255,0)");
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + 30, 0);
      c.lineTo(x + 90, 800);
      c.lineTo(x + 20, 800);
      c.closePath();
      c.fill();
    }
  }, 1);

  // ---------- nest ----------
  tex(scene, "tree", 420, 620, (c) => {
    c.fillStyle = "#7a4a2a";
    c.beginPath();
    c.moveTo(180, 620);
    c.quadraticCurveTo(196, 400, 170, 260);
    c.lineTo(250, 260);
    c.quadraticCurveTo(226, 420, 250, 620);
    c.closePath();
    c.fill();
    for (const [x, y, r, col] of [
      [210, 200, 150, "#2f9e52"],
      [100, 260, 100, "#36a85a"],
      [320, 260, 100, "#36a85a"],
      [150, 140, 100, "#4cc46b"],
      [280, 130, 110, "#4cc46b"],
      [210, 80, 90, "#6edb7f"],
    ] as const) {
      c.fillStyle = col;
      blob(c, x, y, r, r * 0.85);
    }
  });
  const fruitCols = [
    ["#ffb0c0", "#ff4f7a", "#9a1a3a"],
    ["#fff2a0", "#ffb52a", "#a8600a"],
    ["#d6c2ff", "#8f5bff", "#3a1f8a"],
  ];
  fruitCols.forEach((cols, k) =>
    tex(scene, "fruit" + k, 70, 80, (c) => {
      ball(c, 35, 46, 28, cols);
      c.strokeStyle = "#5a3a1a";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(35, 20);
      c.lineTo(38, 6);
      c.stroke();
      c.fillStyle = "#4cc46b";
      blob(c, 48, 12, 12, 6, -0.4);
    }),
  );
  tex(scene, "nest", 300, 120, (c) => {
    c.fillStyle = "#8a5a2a";
    c.beginPath();
    c.ellipse(150, 60, 140, 52, 0, 0, Math.PI);
    c.fill();
    c.strokeStyle = "#c58a4a";
    c.lineWidth = 6;
    c.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const x = 20 + ((i * 53) % 260);
      const y = 56 + ((i * 29) % 46);
      c.beginPath();
      c.moveTo(x - 30, y);
      c.quadraticCurveTo(x, y + 12 - (i % 3) * 8, x + 30, y - 4);
      c.stroke();
    }
  });

  // ---------- choir ----------
  tex(scene, "crystal", 120, 300, (c) => {
    c.beginPath();
    c.moveTo(60, 4);
    c.lineTo(108, 80);
    c.lineTo(96, 296);
    c.lineTo(24, 296);
    c.lineTo(12, 80);
    c.closePath();
    c.fillStyle = "rgba(255,255,255,0.92)";
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = "#ffffff";
    c.stroke();
    c.beginPath();
    c.moveTo(60, 4);
    c.lineTo(72, 80);
    c.lineTo(66, 296);
    c.lineTo(24, 296);
    c.lineTo(12, 80);
    c.closePath();
    c.fillStyle = "rgba(0,0,0,0.12)";
    c.fill();
    c.beginPath();
    c.moveTo(30, 100);
    c.lineTo(40, 100);
    c.lineTo(36, 230);
    c.lineTo(28, 230);
    c.closePath();
    c.fillStyle = "rgba(255,255,255,0.9)";
    c.fill();
  });
  tex(scene, "drum", 200, 120, (c) => {
    c.beginPath();
    c.ellipse(100, 70, 92, 44, 0, 0, Math.PI * 2);
    c.fillStyle = "rgba(0,0,0,0.25)";
    c.fill();
    c.beginPath();
    c.ellipse(100, 56, 90, 40, 0, 0, Math.PI * 2);
    c.fillStyle = "#ffffff";
    c.fill();
    c.beginPath();
    c.ellipse(100, 50, 74, 28, 0, 0, Math.PI * 2);
    c.fillStyle = "rgba(255,255,255,0.6)";
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = "rgba(0,0,0,0.15)";
    c.stroke();
  });
  tex(scene, "bigmoon", 260, 260, (c) => {
    glow(c, 130, 130, 130, "rgba(255,240,200,0.5)");
    ball(c, 130, 130, 92, ["#fffbe8", "#ffe7a8", "#d6a85a"], (c) => {
      c.fillStyle = "rgba(160,110,40,0.2)";
      blob(c, -30, -20, 18, 16);
      blob(c, 30, 30, 24, 20);
      blob(c, 34, -40, 10, 9);
    });
  });
}
