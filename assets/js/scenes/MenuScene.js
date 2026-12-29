import { MainMenuPanel } from "../ui/MainMenuPanel.js";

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
        });
        this.events.once("shutdown", () => this.menu.destroy());
    }
}
