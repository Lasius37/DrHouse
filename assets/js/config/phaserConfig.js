import { BootScene } from "../scenes/BootScene.js";
import { HospitalScene } from "../scenes/HospitalScene.js";
import { MenuScene } from "../scenes/MenuScene.js";
import { ConsultationScene } from "../scenes/ConsultationScene.js";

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

    physics: {
        default: "arcade",
        arcade: {
            gravity: { x: 0, y: 0 },
            debug: false
        }
    },

    scene: [BootScene, MenuScene, HospitalScene, ConsultationScene]
};
