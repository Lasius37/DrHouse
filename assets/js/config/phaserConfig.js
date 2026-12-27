import { BootScene } from "../scenes/BootScene.js";

// Configuration du moteur graphique

export const PHASER_CONFIG = {
    type: Phaser.AUTO,
    parent: "game-world",

    width: 1280,
    height: 720,

    backgroundColor: "#1e293b",

    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },

    scene: [BootScene]
};
