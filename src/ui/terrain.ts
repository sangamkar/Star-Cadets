import { oval, star, box, type C } from "./art";
export function terrain(c: C, w: number, h: number, id: number, t: number) {
  const colors = [
    [],
    ["#35576e", "#25405b", "#20314e"],
    ["#51476a", "#3c3455", "#2d2946"],
    ["#8b5567", "#66445d", "#432f4d"],
  ][id];
  c.save();
  for (let layer = 0; layer < 3; layer++) {
    const y = h * (0.6 + layer * 0.11);
    c.beginPath();
    c.moveTo(0, h);
    for (let i = 0; i <= 64; i++) {
      const x = (w * i) / 64;
      const ridge =
        Math.sin(i * 0.13 + layer * 2) * 13 +
        Math.cos(i * 0.37 + id) * 7 +
        Math.sin(i * 0.67) * 3;
      c.lineTo(x, y + ridge);
    }
    c.lineTo(w, h);
    c.closePath();
    c.fillStyle = colors[layer];
    c.fill();
  }
  for (let i = 0; i < 17; i++) {
    const x = (i * 157.7) % w,
      y = h * (0.65 + ((i * 0.093) % 0.31));
    oval(c, x, y, 5 + (i % 12), 1 + (i % 3), "#edc4df16");
  }
  if (id === 1) {
    for (const s of [-1, 1]) {
      const x = w * 0.5 + s * Math.min(w * 0.39, 285);
      box(c, x, h * 0.45, 6, h * 0.18, 2, "#586781");
      for (let k = 0; k < 4; k++)
        box(c, x - 5, h * 0.47 + k * h * 0.04, 16, 3, 1, "#b5b1bd");
      star(c, x + 3, h * 0.45, 4 + Math.sin(t), "#ffbf8a");
    }
  }
  c.restore();
}
