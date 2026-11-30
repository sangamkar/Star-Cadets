import Phaser from "phaser";
import { loadPack } from "./core/familyPack";
import { DPR, screenSize, watchResize } from "./core/view";
import { Boot } from "./scenes/Boot";
import { Launch } from "./scenes/Launch";
import { Space } from "./scenes/Space";
import { Moon } from "./scenes/Moon";
import { Garage } from "./scenes/Garage";
import { Rest } from "./scenes/Rest";
import { StarMap } from "./scenes/Map";
import { Blaster } from "./scenes/Blaster";
import { Ocean } from "./scenes/Ocean";
import { Nest } from "./scenes/Nest";
import { Choir } from "./scenes/Choir";
import { UI } from "./scenes/UI";

void loadPack().then(async () => {
  const { w, h } = screenSize();
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: "#0b0d2a",
    banner: false,
    audio: { noAudio: true },
    // One canvas pixel per device pixel: crisp on Retina screens.
    scale: { mode: Phaser.Scale.NONE, width: Math.round(w * DPR), height: Math.round(h * DPR), zoom: 1 / DPR },
    render: { antialias: true, powerPreference: "high-performance" },
    input: { activePointers: 3 },
    scene: [Boot, Launch, StarMap, Space, Moon, Garage, Blaster, Ocean, Nest, Choir, Rest, UI],
  });
  watchResize(game);
  if (import.meta.env.MODE === "test") (await import("./testApi")).install(game);
});
