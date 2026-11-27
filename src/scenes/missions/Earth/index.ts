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
  if (a.start) {
    label(
      c,
      a.start + " + " + (a.wonAt ? a.goal - a.start : "?") + " = " + a.goal,
      mid,
      y + 89,
      23,
    );
    if (a.wonAt) return;
    const needed = a.goal - a.start;
    const amounts = [
      needed,
      needed === 1 ? 2 : needed - 1,
      needed <= 8 ? needed + 2 : 6,
    ];
    for (let i = 0; i < 3; i++) {
      const amount = amounts[(i + a.round) % 3],
        w = Math.min(126, (a.w - 40) / 3),
        x = mid + (i - 1) * (w + 7) - w / 2,
        by = h * 0.69;
      a.button("tank" + amount, "", x, by, w, 86, () => {
        if (amount === needed) {
          a.filled = a.goal;
          a.win();
        } else a.miss("Boop! Try a smaller fuel cell.");
      });
      box(c, x + w / 2 - 24, by + 10, 48, 43, 9, "#234a59", "#8ce1cd");
      for (let n = 0; n < amount; n++)
        oval(
          c,
          x + w / 2 - 15 + (n % 4) * 10,
          by + 20 + Math.floor(n / 4) * 9,
          3,
          3,
          "#ffda90",
        );
      label(c, String(amount), x + w / 2, by + 68, 20);
      if (a.misses >= 2 && i === (4 - (a.round % 3)) % 3) {
        a.hits.pop();
        box(c, x, by, w, 86, 18, "#11132eaa");
      }
    }
    return;
  }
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
