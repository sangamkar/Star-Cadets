import type Phaser from "phaser";
import { audio } from "./audio";
import { load, reset, save } from "./storage";

/** Grown-up settings, reached by holding the gear for three seconds. */
export function openParents(game: Phaser.Game) {
  if (document.querySelector("dialog")) return;
  const d = document.createElement("dialog");
  document.body.append(d);
  d.addEventListener("close", () => {
    d.remove();
    save();
    audio.applySettings();
  });
  d.showModal();
  game.loop.sleep();
  d.addEventListener("close", () => game.loop.wake());

  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = "", parent: HTMLElement = d) => {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.append(e);
    return e;
  };
  const button = (name: string, fn: () => void, parent: HTMLElement = d) => {
    const b = el("button", name, parent);
    b.type = "button";
    b.onclick = fn;
    return b;
  };

  // A simple check that a grown-up is here.
  const words = ["seven", "three", "nine"];
  el("h2", "Grown-ups");
  const msg = el("p", "Tap seven, three, then nine.");
  const row = el("div");
  row.className = "keys";
  let n = 0;
  for (const v of [3, 9, 7, 4])
    button(
      String(v),
      () => {
        if (String(v) === String([7, 3, 9][n])) n++;
        else n = 0;
        if (n === 3) settings();
        else msg.textContent = "Tap " + words.join(", ") + ". " + n + " / 3";
      },
      row,
    );
  button("Back", () => d.close());

  function settings() {
    const s = load();
    d.replaceChildren();
    el("h2", "Grown-ups");

    const check = (title: string, value: boolean, fn: (v: boolean) => void) => {
      const label = el("label", title);
      const input = el("input", "", label);
      input.type = "checkbox";
      input.checked = value;
      input.onchange = () => {
        fn(input.checked);
        audio.applySettings();
      };
    };
    const range = (title: string, value: number, fn: (v: number) => void) => {
      const label = el("label", title);
      const input = el("input", "", label);
      input.type = "range";
      input.min = "0";
      input.max = "1";
      input.step = "0.05";
      input.value = String(value);
      input.oninput = () => {
        fn(Number(input.value));
        audio.applySettings();
      };
    };

    check("Sound off", s.mute, (v) => (s.mute = v));
    range("Music", s.music, (v) => (s.music = v));
    range("Effects", s.volume, (v) => (s.volume = v));
    const label = el("label", "Daily play");
    const sel = el("select", "", label);
    for (const v of [0, 10, 15, 20, 30]) {
      const o = el("option", v ? v + " minutes" : "No limit", sel);
      o.value = String(v);
    }
    sel.value = String(s.limit);
    sel.onchange = () => (s.limit = Number(sel.value));
    check("Reduced motion", s.reduced, (v) => (s.reduced = v));

    const mins = Math.floor(s.elapsed / 60000);
    el("p", "Played today: " + mins + " min · Flights: " + s.flights + " · Parts found: " + (s.owned.length - 3) + " of 6").className = "note";

    button("Refuel for today", () => {
      s.elapsed = 0;
      d.close();
    });
    button("Reset progress", () => {
      d.replaceChildren();
      el("p", "Erase all parts and progress on this device?");
      button("Keep progress", settings);
      button("Erase", () => {
        reset();
        d.close();
        location.reload();
      });
    });
    button("Done", () => d.close());
  }
}
