import type { Academy } from "../../Academy";
import { box, label, path, type C } from "../../../ui/art";
function module(
  c: C,
  x: number,
  y: number,
  angle: number,
  mirror: boolean,
  port: boolean,
) {
  c.save();
  c.translate(x, y);
  c.rotate((angle * Math.PI) / 2);
  c.scale(mirror ? -1 : 1, 1);
  path(
    c,
    "M-31 -32 L-9 -32 -9 -15 27 -15 27 7 12 7 12 30 -31 30Z",
    port ? "#171e39" : "#ffbb76",
    port ? "#77dfd4" : "#ffe0a2",
  );
  if (!port) {
    box(c, -22, -8, 26, 15, 4, "#875a6d");
    box(c, -19, -5, 7, 7, 2, "#96ffdc");
  }
  c.restore();
}
export function cargo(a: Academy) {
  const { c, mid, h } = a,
    y = h * 0.47,
    f = a.wonAt ? Math.min(1, (a.clock - a.wonAt) / 650) : 0;
  box(c, mid + 24, y - 60, 112, 120, 21, "#565781", "#99a0bd");
  for (let i = 0; i < a.round + (a.wonAt ? 1 : 0); i++) {
    box(c, mid + 22 + i * 21, y + 57, 19, 12, 4, "#6ac3cf");
    box(c, mid + 26 + i * 21, y + 60, 5, 4, 2, "#e2ffbc");
  }
  module(c, mid + 80, y, a.answer, a.targetMirror, true);
  module(c, mid - 74 + 154 * f, y, a.angle, a.mirrored, false);
  if (a.wonAt) return;
  const ids =
    a.s.skills.spatial.level >= 3 ? ["turn", "flip", "dock"] : ["turn", "dock"];
  ids.forEach((id, i) => {
    const w = Math.min(128, (a.w - 38) / ids.length),
      x = mid + (i - (ids.length - 1) / 2) * (w + 8) - w / 2;
    a.button(
      id,
      id === "turn" ? "↻" : id === "flip" ? "⇋" : "Dock",
      x,
      h * 0.69,
      w,
      84,
      () => {
        if (id === "turn") a.angle = (a.angle + 1) % 4;
        else if (id === "flip") a.mirrored = !a.mirrored;
        else if (a.angle === a.answer && a.mirrored === a.targetMirror) a.win();
        else {
          a.miss("Look for the short corner. Turn your cargo to match.");
          if (a.misses >= 2) {
            a.mirrored = a.targetMirror;
            a.angle = (a.answer + 3) % 4;
          }
        }
      },
      id === "dock",
    );
  });
  if (a.misses >= 2) label(c, "↻", mid - 74, y + 66, 31, "#ffe198");
}
