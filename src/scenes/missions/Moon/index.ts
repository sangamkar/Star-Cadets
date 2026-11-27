import type { Academy } from "../../Academy";
import { box, oval, label, path, star, type C } from "../../../ui/art";
function part(c: C, x: number, y: number, s: number, i: number) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  if (i === 0) oval(c, 0, 0, 11, 11, "#6ce1cc");
  else if (i === 1) path(c, "M0 -14 L14 11 -14 11Z", "#ffbc75");
  else star(c, 0, 0, 15, "#e6a6ed");
  c.restore();
}
export function rover(a: Academy) {
  const { c, mid, h, t } = a;
  const y = h * 0.48,
    w = Math.min(460, a.w - 28),
    drive = a.wonAt ? Math.min(1, (a.clock - a.wonAt) / 1400) : 0;
  c.save();
  c.translate(mid + drive * drive * a.w, y);
  for (let i = 0; i < 4; i++) {
    oval(c, (i - 1.5) * w * 0.21, 39, 20, 20, "#171a31");
    oval(c, (i - 1.5) * w * 0.21, 39, 11, 11, "#838199");
  }
  box(c, -w / 2, -36, w, 66, 20, "#827aaf", "#c4bcdf");
  box(c, -w / 2 + 10, -26, w - 20, 44, 11, "#363754");
  a.items.concat(a.wonAt ? a.answer : -1).forEach((v, i, arr) => {
    const x = ((i - (arr.length - 1) / 2) * (w - 38)) / arr.length;
    if (v < 0) label(c, "?", x, -3, 25, "#fff2ba");
    else part(c, x, -4, Math.min(1, (w - 38) / arr.length / 32), v);
  });
  c.restore();
  if (a.wonAt) return;
  for (let i = 0; i < 3; i++) {
    const w = Math.min(115, (a.w - 42) / 3),
      x = mid + (i - 1) * (w + 9) - w / 2,
      y = h * 0.69;
    a.button("part" + i, "", x, y, w, 86, () =>
      i === a.answer
        ? a.win()
        : a.miss("Follow the shapes from the beginning. Which one comes next?"),
    );
    part(c, x + w / 2, y + 43, 1.6 + Math.sin(t) * 0.04, i);
    if (a.misses >= 2 && i === (a.answer + 1) % 3) {
      a.hits.pop();
      box(c, x, y, w, 86, 20, "#11132eaa");
    }
  }
}
