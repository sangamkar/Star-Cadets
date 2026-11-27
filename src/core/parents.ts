import type { Academy } from "../scenes/Academy";
import { fresh, save } from "./storage";
import { silence } from "./narrator";
export function openParents(a: Academy) {
  if (document.querySelector("dialog")) return;
  silence();
  const d = document.createElement("dialog");
  document.body.append(d);
  d.addEventListener("close", () => {
    d.remove();
    a.lastInput = a.time.now;
    save(a.s);
  });
  d.showModal();
  function element<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    text: string,
    parent: HTMLElement = d,
  ) {
    const e = document.createElement(tag);
    e.textContent = text;
    parent.append(e);
    return e;
  }
  function button(name: string, fn: () => void) {
    element("button", name).onclick = fn;
  }
  function settings() {
    d.replaceChildren();
    element("h2", "Parent flight deck");
    function choice(
      title: string,
      values: string[],
      current: string,
      fn: (v: string) => void,
    ) {
      const row = element("label", title);
      const sel = element("select", "", row);
      for (const value of values) {
        const o = element("option", value, sel);
        o.value = value;
      }
      sel.value = current;
      sel.onchange = () => fn(sel.value);
    }
    choice(
      "Daily minutes",
      ["Off", "10", "15", "20", "30"],
      a.s.limit ? String(a.s.limit) : "Off",
      (v) => (a.s.limit = Number(v) || 0),
    );
    for (const key of ["volume", "music", "rate"] as const) {
      const row = element(
        "label",
        {
          volume: "Sound volume",
          music: "Ambient music",
          rate: "Narration speed",
        }[key],
      );
      const input = element("input", "", row);
      input.type = "range";
      input.min = key === "rate" ? "0.6" : "0";
      input.max = key === "rate" ? "1.3" : "1";
      input.step = ".05";
      input.value = String(a.s[key]);
      input.oninput = () => (a.s[key] = Number(input.value));
    }
    choice(
      "Voice",
      [
        "Device voice",
        ...(window.speechSynthesis?.getVoices() || [])
          .filter((v) => v.localService)
          .map((v) => v.name),
      ],
      a.s.voice || "Device voice",
      (v) => (a.s.voice = v === "Device voice" ? "" : v),
    );
    const row = element("label", "Cadet name"),
      name = element("input", "", row);
    name.maxLength = 24;
    name.value = a.s.name;
    name.onchange = () => {
      a.s.name = name.value.trim() || "Cadet Nova";
    };
    choice(
      "Reduced motion",
      ["Off", "On"],
      a.s.reduced ? "On" : "Off",
      (v) => (a.s.reduced = v === "On"),
    );
    element("h3", "Learning log");
    for (const [name, s] of Object.entries(a.s.skills))
      element(
        "p",
        name +
          " · Level " +
          s.level +
          " · " +
          (s.recent.length
            ? Math.round(
                (100 * s.recent.filter(Boolean).length) / s.recent.length,
              ) + "% recent accuracy"
            : "No rounds yet"),
      );
    button("Refuel for today", () => {
      a.s.elapsed = 0;
      d.close();
      a.go(a.s.ready ? "hub" : "name");
    });
    button("Reset progress", () => {
      d.replaceChildren();
      element("p", "Erase this cadet and all local stars?");
      button("Keep progress", settings);
      button("Erase progress", () => {
        a.s = fresh();
        a.selected = -1;
        d.close();
        a.go("name");
      });
    });
    button("Done", () => d.close());
  }
  element("h2", "Grown-ups");
  const msg = element("p", "Tap seven, three, then nine.");
  let n = 0;
  for (const v of [3, 9, 7])
    button(String(v), () => {
      if (v === [7, 3, 9][n]) n++;
      else n = 0;
      if (n === 3) settings();
      else msg.textContent = "Tap seven, three, then nine.  " + n + " / 3";
    });
  button("Back", () => d.close());
}
