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
    }

}

