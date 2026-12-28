import { InteractionSystem } from "../systems/InteractionSystem.js";
import { DialoguePanel } from "../ui/DialoguePanel.js";

// Prototype d'exploration : déplacements, collisions et interactions.
const PLAYER_SPEED = 220;
const ROOMS = {
    reception: {
        label: "Accueil — pièce 1",
        color: 0x334155,
        doorSide: "right",
        destination: "office",
        spawn: { x: 1120, y: 406, facing: "left" }
    },
    office: {
        label: "Bureau — pièce 2",
        color: 0x374151,
        doorSide: "left",
        destination: "reception",
        spawn: { x: 160, y: 406, facing: "right" }
    }
};

export class HospitalScene extends Phaser.Scene {
    constructor() {
        super("HospitalScene");
    }

    create(data = {}) {
        this.roomId = data.roomId ?? "reception";
        this.room = ROOMS[this.roomId];
        this.transitioning = false;
        this.lastInteractionFrame = null;
        this.controlsBlocked = false;
        this.dialogue = new DialoguePanel(document.getElementById("game-ui"));
        this.events.once("shutdown", () => {
            this.dialogue.destroy();
            this.removeReleaseListeners?.();
        });
        this.cameras.main.setBackgroundColor("#1e293b");

        this.add.text(40, 24, "Dr Maison — Prototype d’exploration", {
            fontSize: "28px",
            color: "#ffffff"
        });
        this.add.text(40, 66, "Données chargées — PAT001 v6 prêt.", {
            fontSize: "18px",
            color: "#86efac"
        });
        this.add.text(40, 104, "Flèches : se déplacer • Graphismes provisoires", {
            fontSize: "18px",
            color: "#cbd5e1"
        });
        this.add.text(40, 136, `${this.room.label} • Passage vert : changer de pièce`, {
            fontSize: "16px",
            color: "#cbd5e1"
        });

        this.add.rectangle(640, 414, 1120, 500, this.room.color);

        // Corps statiques : les éléments bloquants ne peuvent pas être poussés.
        this.solids = this.physics.add.staticGroup();
        this.addSolidRectangle(640, 176, 1120, 24, 0x64748b);
        this.addSolidRectangle(640, 652, 1120, 24, 0x64748b);
        for (const [side, x] of [["left", 92], ["right", 1188]]) {
            if (side === this.room.doorSide) {
                // Ouverture entre y=350 et y=478, assez large pour l'avatar.
                this.addSolidRectangle(x, 269, 24, 162, 0x64748b);
                this.addSolidRectangle(x, 559, 24, 162, 0x64748b);
            } else {
                this.addSolidRectangle(x, 414, 24, 452, 0x64748b);
            }
        }

        this.addSolidRectangle(440, 380, 160, 90, 0x94a3b8);
        this.add.text(396, 370, "Mobilier", {
            fontSize: "18px",
            color: "#0f172a"
        });
        this.npc = this.addSolidRectangle(880, 410, 36, 48, 0xfb923c);
        this.npcLabel = this.add.text(854, 446, "PNJ", {
            fontSize: "18px",
            color: "#ffffff"
        });
        this.npcIndicator = this.add.text(880, 364, "!", {
            fontSize: "22px",
            color: "#fef08a"
        }).setOrigin(0.5);
        this.npc.setInteractive({ useHandCursor: true });
        this.npc.on("pointerdown", pointer => {
            if (pointer.leftButtonDown()) {
                this.tryInteract(this.npc);
            }
        });

        this.interactionMessage = this.add.text(
            80, 684, "Approchez du PNJ, puis utilisez Espace ou le clic gauche.",
            { fontSize: "17px", color: "#e2e8f0", wordWrap: { width: 1120 } }
        );

        // Le rectangle représente provisoirement l'avatar vu de dessus.
        this.player = this.add.rectangle(640, 414, 32, 44, 0x38bdf8);
        this.player.setStrokeStyle(2, 0xe0f2fe);
        this.physics.add.existing(this.player);
        this.player.body.setSize(24, 28);
        this.player.body.setOffset(4, 16);

        // Limite technique pour garder l'avatar visible dans cette étape.
        this.physics.world.setBounds(80, 164, 1120, 500);
        this.player.body.setCollideWorldBounds(true);
        this.physics.add.collider(this.player, this.solids);

        const doorX = this.room.doorSide === "right" ? 1180 : 100;
        this.door = this.add.rectangle(doorX, 414, 40, 100, 0x4ade80, 0.6);
        this.physics.add.existing(this.door, true);
        // Une porte accessible est un déclencheur, pas un obstacle.
        this.physics.add.overlap(this.player, this.door, this.changeRoom, null, this);

        this.cursors = this.input.keyboard.createCursorKeys();
        this.interactions = new InteractionSystem(this.player);
        if (data.roomId) {
            const spawn = this.room.spawn;
            this.player.body.reset(spawn.x, spawn.y);
            this.facing = spawn.facing;
            this.cameras.main.fadeIn(150);
        } else {
            this.facing = "down";
        }
        this.updateInteractionTarget();
    }

    addSolidRectangle(x, y, width, height, color) {
        const rectangle = this.add.rectangle(x, y, width, height, color);
        this.physics.add.existing(rectangle, true);
        this.solids.add(rectangle);
        return rectangle;
    }

    changeRoom() {
        if (this.transitioning || this.dialogue.isOpen || this.controlsBlocked) {
            return;
        }

        this.transitioning = true;
        this.player.body.setVelocity(0, 0);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            // Le redémarrage nettoie les corps, collisions et objets de la pièce.
            // Le registre des données du jeu reste conservé.
            this.scene.restart({ roomId: this.room.destination });
        });
        this.cameras.main.fadeOut(150);
    }

    updateInteractionTarget() {
        this.interactionTarget = this.interactions.selectTarget([this.npc], this.facing);
        const inRange = this.interactionTarget === this.npc;
        this.npcIndicator.setAlpha(inRange ? 1 : 0.3);
        this.npcLabel.setAlpha(inRange ? 1 : 0.5);
        this.npcLabel.setText(inRange ? "PNJ • Espace / clic" : "PNJ");
        this.npc.setStrokeStyle(inRange ? 2 : 0, 0xfef08a);
    }

    tryInteract(target) {
        // Espace et clic durant la même image ne déclenchent qu'une action.
        if (
            this.transitioning || this.dialogue.isOpen || this.controlsBlocked ||
            this.lastInteractionFrame === this.game.loop.frame
        ) {
            return;
        }
        this.lastInteractionFrame = this.game.loop.frame;

        if (!this.interactions.isWithinRange(target)) {
            this.interactionMessage.setText("Rapprochez-vous");
            return;
        }

        this.openDialogue();
    }

    openDialogue() {
        const keyCodes = {
            left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp",
            down: "ArrowDown", space: "Space"
        };
        const heldKeys = Object.entries(this.cursors)
            .filter(([name, key]) => keyCodes[name] && key.isDown)
            .map(([name]) => keyCodes[name]);

        this.player.body.setVelocity(0, 0);
        this.input.keyboard.enabled = false;
        this.input.keyboard.resetKeys();
        this.input.enabled = false;
        this.physics.world.pause();
        this.dialogue.open([
            "Bienvenue dans le prototype d’exploration de Dr Maison.",
            "Pendant ce dialogue, l’avatar reste immobile. Vous pouvez avancer avec Espace ou Continuer.",
            "Terminez le dialogue pour reprendre l’exploration au même endroit."
        ], heldKeys, remainingKeys => {
            this.interactionMessage.setText("Dialogue terminé. Vous pouvez reprendre l’exploration.");
            this.waitForControlsRelease(remainingKeys);
        });
    }

    waitForControlsRelease(heldKeys) {
        this.controlsBlocked = true;
        const onKeyDown = event => {
            heldKeys.add(event.code);
            event.preventDefault();
            event.stopImmediatePropagation();
        };
        const onKeyUp = event => {
            heldKeys.delete(event.code);
            event.stopImmediatePropagation();
            if (heldKeys.size === 0) {
                resume();
            }
        };
        // Une touche relâchée dans un autre onglet ne doit pas bloquer la reprise.
        const onBlur = () => resume();
        this.removeReleaseListeners = () => {
            window.removeEventListener("keydown", onKeyDown, { capture: true });
            window.removeEventListener("keyup", onKeyUp, { capture: true });
            window.removeEventListener("blur", onBlur);
        };
        const resume = () => {
            this.removeReleaseListeners();
            this.input.keyboard.resetKeys();
            this.input.keyboard.enabled = true;
            this.input.enabled = true;
            this.physics.world.resume();
            this.controlsBlocked = false;
            this.lastInteractionFrame = this.game.loop.frame;
        };

        if (heldKeys.size === 0) {
            resume();
        } else {
            this.interactionMessage.setText("Relâchez les touches pour reprendre l’exploration.");
            window.addEventListener("keydown", onKeyDown, { capture: true });
            window.addEventListener("keyup", onKeyUp, { capture: true });
            window.addEventListener("blur", onBlur);
        }
    }

    update() {
        if (this.transitioning || this.dialogue.isOpen || this.controlsBlocked) {
            return;
        }

        const horizontal = Number(this.cursors.right.isDown)
            - Number(this.cursors.left.isDown);
        const vertical = Number(this.cursors.down.isDown)
            - Number(this.cursors.up.isDown);

        this.player.body.setVelocity(0, 0);

        // Quatre directions : priorité horizontale si deux axes sont pressés.
        if (horizontal !== 0) {
            this.player.body.setVelocityX(horizontal * PLAYER_SPEED);
            this.facing = horizontal > 0 ? "right" : "left";
        } else if (vertical !== 0) {
            this.player.body.setVelocityY(vertical * PLAYER_SPEED);
            this.facing = vertical > 0 ? "down" : "up";
        }

        this.updateInteractionTarget();
        if (Phaser.Input.Keyboard.JustDown(this.cursors.space)) {
            this.tryInteract(this.interactionTarget);
        }
    }
}
