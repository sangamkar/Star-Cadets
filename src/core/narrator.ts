import generated from "../content/voice.json";
const library: Record<string, string> = generated;
import type { Save } from "./storage";
import { pack, asset } from "./familyPack";
let clip: HTMLAudioElement | undefined;
export function silence() {
  clip?.pause();
  window.speechSynthesis?.cancel();
}
export function speak(s: Save, id: string, line: string) {
  silence();
  if (s.mute) return;
  function voice() {
    const voices = (window.speechSynthesis?.getVoices() || []).filter(
      (v) => v.localService,
    );
    const v =
      voices.find((v) => v.name === s.voice) ||
      voices.find((v) => v.lang.startsWith("en")) ||
      voices[0];
    if (!v) {
      const file =
        library[line] ||
        (id === "launch" ? library["Three, two, one, liftoff!"] : undefined);
      if (file) {
        clip = new Audio("./voice/" + file);
        clip.volume = s.volume;
        clip.playbackRate = s.rate;
        void clip.play().catch(() => {});
      }
      return;
    }
    const u = new SpeechSynthesisUtterance(line);
    u.voice = v;
    u.rate = s.rate;
    u.volume = s.volume;
    speechSynthesis.speak(u);
  }
  const path = asset(pack.lines?.[id]);
  if (path) {
    clip = new Audio(path);
    clip.volume = s.volume;
    void clip.play().catch(voice);
  } else voice();
}
