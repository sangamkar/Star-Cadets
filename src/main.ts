import Phaser from "phaser";
import { Academy } from "./scenes/Academy";
import { loadPack, prepareArt } from "./core/familyPack";
void loadPack()
  .then(prepareArt)
  .then(
    () =>
      new Phaser.Game({
        type: Phaser.CANVAS,
        parent: "game",
        backgroundColor: "#11132e",
        banner: false,
        audio: { noAudio: true },
        scale: { mode: Phaser.Scale.RESIZE, width: "100%", height: "100%" },
        scene: Academy,
      }),
  );
