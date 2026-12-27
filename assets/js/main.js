import { APP_CONFIG } from "./config/appConfig.js";
import { PHASER_CONFIG } from "./config/phaserConfig.js";

// Point d'entrée de l'application

console.info(`${APP_CONFIG.name} — v${APP_CONFIG.version}`);
console.info(`Phaser — v${Phaser.VERSION}`);

// Création du moteur graphique

const game = new Phaser.Game(PHASER_CONFIG);
