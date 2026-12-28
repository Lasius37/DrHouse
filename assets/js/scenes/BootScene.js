import { loadGameData } from "../core/DataLoader.js";

// Scène d'initialisation du jeu

export class BootScene extends Phaser.Scene {

    constructor() {
        super("BootScene");
    }

    create() {
        console.info("BootScene : create");

        this.add.text(40, 40, "Dr Maison", {
            fontSize: "32px",
            color: "#ffffff"
        });

        const status = this.add.text(40, 100, "Chargement des données…", {
            fontSize: "20px",
            color: "#ffffff",
            wordWrap: { width: 1200 }
        });

        this.initializeData(status);
    }

    async initializeData(status) {
        try {
            const data = await loadGameData();

            // Le registre Phaser conserve les données entre les scènes.
            this.registry.set("gameData", data);
            status.setText("Données chargées — PAT001 v6 prêt.");
            console.info("Données du jeu chargées : PAT001 v6.");
            this.scene.start("HospitalScene");
        } catch (error) {
            status.setColor("#fca5a5");
            status.setText(`Impossible de démarrer le jeu.\n${error.message}`);
            console.error("Échec du chargement des données du jeu.", error);
        }
    }

}

