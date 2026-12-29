import { ConsultationPanel } from "../ui/ConsultationPanel.js";
import { applyComfortSettings } from "../systems/SessionControls.js";

export class ConsultationScene extends Phaser.Scene {
    constructor() { super("ConsultationScene"); }

    create() {
        const session = this.registry.get("gameSession");
        if (!session || session.gameState.getSnapshot().metadata.status !== "completed"
            || session.saveManager.getStatus().state !== "readOnly") {
            this.scene.start("MenuScene");
            return;
        }
        this.input.keyboard.enabled = false;
        this.input.keyboard.disableGlobalCapture();
        applyComfortSettings(session, this.sound, document.getElementById("game-ui"));
        this.panel = new ConsultationPanel(document.getElementById("game-ui"), session, () => {
            session.saveManager.dispose();
            this.registry.remove("gameSession");
            this.scene.start("MenuScene");
        });
        this.events.once("shutdown", () => this.panel.destroy());
    }
}
