import { MainMenuPanel } from "../ui/MainMenuPanel.js";
import { prepareClinicalGame, inspectClinicalSaveFile } from "../systems/ClinicalSessionService.js";

export class MenuScene extends Phaser.Scene {
    constructor() {
        super("MenuScene");
    }

    create() {
        this.cameras.main.setBackgroundColor("#1e293b");
        this.input.keyboard.enabled = false;
        this.input.keyboard.disableGlobalCapture();
        this.menu = new MainMenuPanel(document.getElementById("game-ui"), session => {
            this.registry.set("gameSession", session);
            const completed = session.gameState.getSnapshot().metadata.status === "completed";
            this.scene.start(completed ? "ConsultationScene" : "HospitalScene", {
                roomId: session.resumeLocationId
            });
        }, { prepareNewGame: (group, directory) => prepareClinicalGame(group, directory, this.registry.get("gameData")),
            inspectSaveFile: file => inspectClinicalSaveFile(file, this.registry.get("gameData")) });
        this.events.once("shutdown", () => this.menu.destroy());
    }
}
