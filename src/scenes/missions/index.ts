import type { Academy } from "../Academy";
import { fuelBoard } from "./Earth";
import { rover } from "./Moon";
import { cargo } from "./Mars";
import { fuel, pattern, dock } from "../../learning/generators";
export const missions: Record<
  number,
  { draw: (a: Academy) => void; initialize: (a: Academy) => void }
> = {
  1: {
    draw: fuelBoard,
    initialize(a) {
      const level = a.s.skills.counting.level;
      a.skillKey = level >= 3 ? "addition" : "counting";
      const p = fuel(
        a.skillKey === "addition"
          ? Math.max(3, a.s.skills.addition.level)
          : level,
        a.random,
      );
      a.goal = p.target;
      a.start = p.start;
      a.filled = p.start;
      if (a.start) {
        a.say("combine", "Join two fuel tanks to reach " + a.goal + ".");
        return;
      }
      a.say(
        "fuel",
        "Fill the tank to " +
          a.goal +
          ". Tap or drag a fuel cell into the tank.",
      );
    },
  },
  2: {
    draw: rover,
    initialize(a) {
      a.skillKey = "patterns";
      const p = pattern(a.s.skills.patterns.level, a.random);
      a.items = p.items;
      a.answer = p.answer;
      a.say(
        "pattern",
        "Repair the rover. Tap the shape that goes in the empty space.",
      );
    },
  },
  3: {
    draw: cargo,
    initialize(a) {
      a.skillKey = "spatial";
      const p = dock(a.s.skills.spatial.level, a.random);
      a.answer = p.angle;
      a.angle = 0;
      a.targetMirror = p.mirror;
      a.mirrored = false;
      a.say(
        "dock",
        "Turn the orange cargo until it fits the dark hole. Then tap Dock.",
      );
    },
  },
};
