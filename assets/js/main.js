import { APP_CONFIG } from "./config/appConfig.js";

// Point d'entrée de l'application

console.info(`${APP_CONFIG.name} — v${APP_CONFIG.version}`);

// Vérification du chargement de Phaser

console.info(`Phaser — v${Phaser.VERSION}`);
