import type { Academy } from "../../Academy";
import { ship, box, label, oval, palette } from "../../../ui/art";
export function fuelBoard(a: Academy) {
  const { c, mid, h, t } = a;
  const y = h * 0.46;
  const frac = a.wonAt ? Math.min(1, (a.clock - a.wonAt) / 1400) : 0;
  ship(c, mid - 79, y - frac * h * 0.5, 0.85, palette[a.s.ship], t, a.s.badges);
  const wobble =
    a.motion && a.hintAt ? Math.max(0, 1 - (a.clock - a.hintAt) / 650) : 0;
  const x = mid - 20 + Math.sin(wobble * 22) * wobble * 8;
  if (wobble > 0)
    box(
      c,
      x + 82 + (1 - wobble) * 40,
      y - 24 - Math.sin(wobble * Math.PI) * 60,
      16,
      28,
      5,
      palette[2],
    );
  box(c, x, y - 66, 96, 125, 24, "#353758", "#a6b2dc");
  box(
    c,
    x + 10,
    y + 46 - (98 * a.filled) / a.goal,
    76,
    Math.max(3, (98 * a.filled) / a.goal),
    8,
    "#69d8c7",
  );
  label(c, "" + a.goal, x + 48, y - 19, 43);
  for (let i = 0; i < a.goal; i++)
    oval(
      c,
      x + 15 + (i % 5) * 16,
      y + 15 + Math.floor(i / 5) * 16,
      5,
      5,
      i < a.filled ? "#fff1b3" : "#9294ba",
    );
  if (a.start)
    label(c, a.start + " + " + (a.filled - a.start), mid, y + 89, 23);
  if (a.wonAt) return;
  for (let i = 1; i <= 3; i++) {
    const w = Math.min(126, (a.w - 40) / 3),
      bx = mid + (i - 2) * (w + 7) - w / 2,
      by = h * 0.69;
    a.button("cell" + i, "", bx, by, w, 86, () => {
      if (a.filled + i > a.goal) a.miss("Boop! Try a smaller fuel cell.");
      else {
        a.filled += i;
        if (a.filled === a.goal) a.win();
        else
          a.say(
            "fuel.count",
            a.filled +
              " in the tank. We need " +
              (a.goal - a.filled) +
              " more.",
          );
      }
    });
    for (let j = 0; j < i; j++)
      box(
        c,
        bx + w / 2 + (j - (i - 1) / 2) * 19 - 7,
        by + 19,
        14,
        28,
        5,
        palette[i],
      );
    label(c, "" + i, bx + w / 2, by + 65, 19);
    if (a.misses >= 2 && i > a.goal - a.filled) a.hits.pop();
  }
}
