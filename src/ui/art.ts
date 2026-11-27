import { drawing } from "../core/familyPack";
export type C = CanvasRenderingContext2D;
export const palette = [
  "#ad9bff",
  "#ff9567",
  "#5fe2cd",
  "#ff90ac",
  "#ffcf68",
  "#79b9fa",
];
export function box(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 2;
    c.stroke();
  }
}
export function oval(
  c: C,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string,
) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, 7);
  c.fillStyle = fill;
  c.fill();
}
export function path(c: C, d: string, fill: string, stroke?: string) {
  const p = new Path2D(d);
  c.fillStyle = fill;
  c.fill(p);
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = 3;
    c.lineJoin = "round";
    c.stroke(p);
  }
}
export function label(
  c: C,
  t: string,
  x: number,
  y: number,
  size: number,
  color = "#f9f4ff",
  weight = 750,
  align: CanvasTextAlign = "center",
) {
  c.font =
    weight +
    " " +
    size +
    'px ui-rounded, "Trebuchet MS", system-ui, sans-serif';
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(t, x, y);
}
export function star(c: C, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  path(
    c,
    "M0 -1 Q.14 -.15 1 0 Q.14 .15 0 1 Q-.14 .15 -1 0 Q-.14 -.15 0 -1",
    color,
  );
  c.restore();
}
export function ship(
  c: C,
  x: number,
  y: number,
  k: number,
  color: string,
  t: number,
  badges: readonly string[] = [],
) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.rotate(0.48);
  if (badges.includes("Earth")) {
    for (let i = 1; i <= 5; i++)
      star(c, Math.sin(t * 2 + i) * i * 2, 50 + i * 7, 4 - i * 0.4, "#ffcf80");
  }
  if (badges.includes("Moon"))
    path(c, "M-12 3 L-42 22 -43 37 -12 22 M12 3 L42 22 43 37 12 22", "#73e2d7");
  path(c, "M-14 25 Q-18 47 0 67 Q18 46 13 25", "#ff855c");
  oval(c, 0, 38, 6, 10 + Math.sin(t) * 3, "#ffdc7d");
  path(
    c,
    "M-12 0 Q-35 8 -33 39 L-11 27 M13 0 Q36 8 34 39 L11 27",
    color,
    "#30264f",
  );
  path(
    c,
    "M0 -49 Q-30 -26 -17 26 Q0 36 17 26 Q31 -25 0 -49",
    "#f1eafc",
    "#382d61",
  );
  path(c, "M0 -48 Q-9 -40 -15 -28 Q0 -20 15 -28 Q9 -41 0 -48", color);
  oval(c, 0, -4, 12, 13, "#9b92c7");
  oval(c, 0, -5, 9, 10, "#28365b");
  oval(c, -3, -8, 4, 3, "#93f4ec");
  if (badges.includes("Mars")) star(c, 0, 16, 7, "#9c6fc2");
  box(c, -14, 25, 28, 8, 3, "#51436b");
  c.restore();
}
export function cadet(
  c: C,
  x: number,
  y: number,
  k: number,
  col: string,
  suit: number,
  t: number,
) {
  c.save();
  c.translate(x, y + Math.sin(t) * 3 * k);
  c.scale(k, k);
  c.rotate(-0.09);
  box(c, -31, -1, 56, 57, 12, "#675a96");
  box(c, -23, 13, 48, 51, 16, "#ebe5ff", "#493e67");
  box(c, -23, 52, 18, 20, 8, "#bcb0db");
  box(c, 5, 52, 19, 20, 8, "#bcb0db");
  box(c, -29, 66, 24, 10, 5, col);
  box(c, 4, 66, 24, 10, 5, col);
  box(c, -34, 16, 15, 33, 8, "#d5cce8");
  c.save();
  c.rotate(0.43 + Math.sin(t) * 0.07);
  box(c, 23, -4, 15, 31, 7, "#eee8ff");
  oval(c, 30, -4, 9, 9, col);
  c.restore();
  box(c, -13, 28, 26, 16, 5, "#514c7d");
  label(c, ["✦", "≋", "●", "◆"][suit], 0, 36, 15, col);
  oval(c, 0, -15, 44, 41, "#423560");
  oval(c, 0, -18, 43, 39, col);
  oval(c, -2, -20, 39, 35, "#e9e4ff");
  oval(c, 2, -16, 34, 27, "#837aa7");
  const g = c.createLinearGradient(0, -40, 0, 10);
  g.addColorStop(0, "#454073");
  g.addColorStop(1, "#15283f");
  box(c, -29, -39, 63, 45, 20, g);
  oval(c, -16, -29, 8, 3, "#9698db");
  const blink = t % 4 > 0.16 ? 5 : 1;
  oval(c, -6, -16, 3, blink, "#a9fff2");
  oval(c, 17, -16, 3, blink, "#a9fff2");
  path(c, "M2 -7 Q6 -3 10 -8 Q7 1 2 -7", "#abfff3");
  box(c, -45, -23, 9, 23, 4, col);
  c.restore();
}
export const worlds = [
  "Sun",
  "Earth",
  "Moon",
  "Mars",
  "Jupiter",
  "Saturn",
  "Neptune",
];
export function planet(
  c: C,
  x: number,
  y: number,
  r: number,
  id: number,
  t = 0,
) {
  const custom = drawing("planet." + worlds[id].toLowerCase());
  if (custom) {
    c.drawImage(custom, x - r, y - r, r * 2, r * 2);
    return;
  }
  const colors = [
    ["#ffea8d", "#f68c45"],
    ["#74e5d8", "#287aa8"],
    ["#e8e2ff", "#9380bf"],
    ["#ffbb88", "#c35867"],
    ["#ffdbad", "#ad7999"],
    ["#f5ceac", "#af83b8"],
    ["#8bd8f2", "#5d72c4"],
  ][id];
  c.save();
  c.translate(x, y);
  c.rotate(-0.22 + 0.025 * Math.sin(t));
  if (id === 5) {
    c.beginPath();
    c.ellipse(0, 0, r * 1.5, r * 0.33, 0, 0, 7);
    c.strokeStyle = "#b4a0c7";
    c.lineWidth = r * 0.12;
    c.stroke();
  }
  const g = c.createRadialGradient(
    -r * 0.42,
    -r * 0.55,
    1,
    r * 0.2,
    r * 0.3,
    r * 1.5,
  );
  g.addColorStop(0, colors[0]);
  g.addColorStop(1, colors[1]);
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fillStyle = g;
  c.fill();
  c.clip();
  c.scale(r / 50, r / 50);
  if (id === 1) {
    path(
      c,
      "M-53 -27 Q-32 -44 -11 -36 L-5 -27 -15 -17 -12 -7 -23 0 -28 -10 -44 -13Z M1 -42 L31 -44 52 -18 34 -18 27 -8 10 -12 2 -24Z M-17 1 Q4 -1 7 11 L-1 25 -10 40 -18 28 -21 14Z",
      "#a3edb7",
    );
  } else if (id === 2 || id === 3) {
    for (const [a, b, z] of [
      [-19, -20, 9],
      [18, 13, 11],
      [-11, 30, 6],
      [30, -28, 6],
      [-41, 5, 5],
    ]) {
      oval(c, a, b, z, z * 0.78, "#50426936");
      oval(c, a + 1, b + 2, z * 0.82, z * 0.54, "#fff2de32");
    }
  } else {
    for (let i = -2; i < 3; i++)
      box(c, -60 + i * 4, i * 16, 110 - i * 5, 5 + (i % 2), 3, "#ffefd344");
  }
  c.restore();
}
export function emblem(
  c: C,
  i: number,
  x: number,
  y: number,
  r: number,
  t: number,
) {
  c.save();
  c.translate(x, y);
  c.scale(r / 50, r / 50);
  const col = palette[i % 6];
  oval(c, 0, 0, 48, 48, col + "22");
  for (const [a, b, z] of [
    [-33, -19, 4],
    [32, 20, 3],
    [22, -34, 3],
  ])
    star(c, a, b, z, "#fff2cb");
  if (i === 0) {
    c.rotate(0.6);
    path(c, "M-10 6 L-8 -48 4 -23 12 -45 17 9", "#ffa16a");
    oval(c, 4, 12, 17, 17, "#ffcf72");
    oval(c, 1, 8, 9, 7, "#fff2be");
  }
  if (i === 1) {
    path(
      c,
      "M0 -35 L9 -12 31 -12 15 3 21 28 0 15 -22 28 -16 3 -32 -12 -10 -13Z",
      "#fbcd78",
      "#e19c67",
    );
    oval(c, -7, -1, 2, 3, "#694574");
    oval(c, 7, -1, 2, 3, "#694574");
  }
  if (i === 2) ship(c, 0, 0, 0.68, palette[1], t);
  if (i === 3) {
    path(
      c,
      "M-40 -13 L-11 -10 0 -30 12 -10 40 -13 25 4 9 9 0 24 -10 9 -26 3Z",
      "#77d7e4",
      "#538cab",
    );
    star(c, 0, -2, 11, "#fff0a6");
  }
  if (i === 4) cadet(c, 0, 0, 0.62, palette[2], 0, t);
  if (i === 5) planet(c, 0, 0, 29, 2);
  if (i === 6) {
    path(
      c,
      "M-17 26 Q-38 8 -12 -16 L-13 -2 Q4 -18 6 -38 Q15 -27 15 -11 L24 -22 Q38 11 17 26Z",
      "#ff8b72",
    );
    path(c, "M-6 25 Q-13 9 2 1 L4 -12 Q23 11 9 25Z", "#ffdc85");
  }
  if (i === 7) planet(c, 0, 0, 25, 5);
  c.restore();
}
