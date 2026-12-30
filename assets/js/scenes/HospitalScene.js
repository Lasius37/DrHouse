import { CLINICAL_ROOMS, OPPOSITE_SIDE, getArrivalPoint, getPortalGeometry, canTravelClinical, resolveClinicalRoom } from "../config/hospitalRooms.js";
import { CLINICAL_OBJECTIVES } from "../config/clinicalScenario.js";
import { isClinicalSession, confirmClinicalPatient, performClinicalProgression } from "../systems/ClinicalSessionService.js";
import { InteractionSystem } from "../systems/InteractionSystem.js";
import { DialoguePanel } from "../ui/DialoguePanel.js";
import { PatientSelectionPanel } from "../ui/PatientSelectionPanel.js";
import { confirmPatient } from "../systems/PatientConfirmationService.js";
import { findSaveDirectory } from "../systems/LoadGameService.js";
import { ProgressionPanel } from "../ui/ProgressionPanel.js";
import { canEnterLocation, discoverLocation, getCurrentObjective, performProgressionAction } from "../systems/ProgressionSystem.js";
import { persistProgression } from "../systems/ProgressionPersistence.js";
import { GameHud } from "../ui/GameHud.js";
import { CommonPanel } from "../ui/CommonPanel.js";
import { attachContextHelp } from "../ui/ContextHelp.js";
import { attachSessionExit } from "../ui/SessionExit.js";
import { attachArchiveAccess } from "../ui/ArchiveAccess.js";
import { getHelpText } from "../ui/interfaceContent.js";
import { applyComfortSettings, leaveSession, toggleFullscreen } from "../systems/SessionControls.js";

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
        label: "QG provisoire — pièce 2",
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
        this.ready = false;
        const session = this.registry.get("gameSession");
        const saveStatus = session?.saveManager.getStatus();
        if (!session || saveStatus.lastSavedRevision < 1
            || ["disposed", "uninitialized"].includes(saveStatus.state)
            || (saveStatus.state === "error" && !data.roomId)
            || session.gameState.getSnapshot().metadata.status !== "inProgress") {
            this.scene.start("MenuScene");
            return;
        }
        this.input.keyboard.enabled = true;
        this.input.keyboard.enableGlobalCapture();
        this.session = session;
        this.clinical = isClinicalSession(session);
        this.roomId = this.clinical ? resolveClinicalRoom(session.gameState.getSnapshot(), data.roomId) : data.roomId ?? "reception";
        this.room = this.clinical ? CLINICAL_ROOMS[this.roomId] : ROOMS[this.roomId];
        this.portals = this.clinical ? this.room.portals : [{ side: this.room.doorSide, destination: this.room.destination }];
        this.transitioning = false;
        this.lastInteractionFrame = null;
        this.controlsBlocked = false;
        this.dialogue = new DialoguePanel(document.getElementById("game-ui"));
        this.patientPanel = new PatientSelectionPanel(document.getElementById("game-ui"));
        this.progressionPanel = new ProgressionPanel(document.getElementById("game-ui"));
        this.hud = new GameHud(document.getElementById("game-ui"), session, this.roomId, action => this.handleHudAction(action));
        this.commonPanel = new CommonPanel(document.getElementById("game-ui"), session, {
            onComfortChange: () => this.updateComfort(),
            onReturn: () => this.returnToMenu(),
            onRetry: () => persistProgression(session), data: this.registry.get("gameData")
        });
        for (const panel of [this.dialogue, this.patientPanel, this.progressionPanel]) {
            attachContextHelp(panel.element, () => getHelpText(session.gameState.getSnapshot(), this.registry.get("gameData")));
            attachSessionExit(panel, () => this.returnToMenu(), () => persistProgression(session));
            attachArchiveAccess(panel, this.commonPanel);
        }
        this.updateComfort();
        this.events.once("shutdown", () => {
            this.dialogue.destroy();
            this.patientPanel.destroy();
            this.progressionPanel.destroy();
            this.commonPanel.destroy();
            this.hud.destroy();
            this.removeReleaseListeners?.();
        });
        this.cameras.main.setBackgroundColor("#1e293b");

        this.add.text(40, 136, `${this.room.label} • Flèches : déplacement • Espace / clic : interaction`, {
            fontSize: "16px",
            color: "#cbd5e1"
        });

        this.add.rectangle(640, 414, 1120, 500, this.room.color);

        // Corps statiques : les éléments bloquants ne peuvent pas être poussés.
        this.solids = this.physics.add.staticGroup();
        for (const [side, y] of [["top", 176], ["bottom", 652]]) {
            if (this.portals.some(portal => portal.side === side)) {
                this.addSolidRectangle(328, y, 496, 24, 0x64748b);
                this.addSolidRectangle(952, y, 496, 24, 0x64748b);
            } else this.addSolidRectangle(640, y, 1120, 24, 0x64748b);
        }
        for (const [side, x] of [["left", 92], ["right", 1188]]) {
            if (this.portals.some(portal => portal.side === side)) {
                this.addSolidRectangle(x, 269, 24, 162, 0x64748b);
                this.addSolidRectangle(x, 559, 24, 162, 0x64748b);
            } else this.addSolidRectangle(x, 414, 24, 452, 0x64748b);
        }

        this.addSolidRectangle(440, 380, 160, 90, 0x94a3b8);
        this.add.text(396, 370, this.clinical && this.roomId === "ward" ? "Lit" : "Mobilier", {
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
            80, 106, "Approchez du PNJ, puis utilisez Espace ou le clic gauche.",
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

        this.doorTargets = [];
        this.doorRecords = [];
        for (const portal of this.portals) {
            const [x, y, width, height] = getPortalGeometry(portal.side);
            const door = this.add.rectangle(x, y, width, height, 0x4ade80, 0.6);
            door.portal = portal;
            this.physics.add.existing(door, true);
            if (this.clinical) {
                this.physics.add.collider(this.player, door, null, () => !this.canUsePortal(portal), this);
                door.setInteractive({ useHandCursor: true });
                door.on("pointerdown", pointer => { if (pointer.leftButtonDown() && !this.canUsePortal(portal)) this.tryInteract(door); });
                this.doorTargets.push(door);
            }
            this.physics.add.overlap(this.player, door, () => {
                if (!this.clinical || this.canUsePortal(portal)) this.changeRoom(portal);
            }, null, this);
            const labelX = portal.side === "left" ? 200 : portal.side === "right" ? 1080 : 640;
            const labelY = portal.side === "top" ? 216 : portal.side === "bottom" ? 605 : 330;
            const label = this.clinical ? this.add.text(labelX, labelY, "", { fontSize: "14px", color: "#ffffff" }).setOrigin(0.5) : null;
            this.doorRecords.push({ portal, door, label });
        }
        this.updateDoors();

        this.cursors = this.input.keyboard.createCursorKeys();
        this.interactions = new InteractionSystem(this.player);
        if (data.roomId) {
            const entrySide = this.clinical && this.portals.some(portal => portal.side === data.entrySide) ? data.entrySide : this.room.entrySide;
            const spawn = this.clinical ? getArrivalPoint(entrySide) : this.room.spawn;
            this.player.body.reset(spawn.x, spawn.y);
            this.facing = spawn.facing;
            this.cameras.main.fadeIn(150);
        } else {
            this.facing = "down";
        }
        this.updateInteractionTarget();
        this.ready = true;
    }

    addSolidRectangle(x, y, width, height, color) {
        const rectangle = this.add.rectangle(x, y, width, height, color);
        this.physics.add.existing(rectangle, true);
        this.solids.add(rectangle);
        return rectangle;
    }

    canUsePortal(portal, state = this.session.gameState.getSnapshot()) {
        return this.clinical ? canTravelClinical(state, this.roomId, portal.destination) : canEnterLocation(state, portal.destination);
    }

    updateDoors() {
        if (!this.clinical) return;
        const state = this.session.gameState.getSnapshot();
        for (const { portal, door, label } of this.doorRecords) {
            const allowed = this.canUsePortal(portal, state);
            door.setFillStyle(allowed ? 0x4ade80 : 0xf59e0b, 0.7);
            label.setText(`${CLINICAL_ROOMS[portal.destination].label}${allowed ? "" : " — Fermé"}`);
        }
    }

    accessMessage(destination) {
        if (destination === "office") return "Terminez le dialogue d’accueil pour accéder au QG.";
        if (destination === "ward") return "Confirmez le patient au QG puis poursuivez la transition vers C1.";
        return "La première consultation du dossier en chambre est nécessaire pour accéder aux lieux documentaires.";
    }

    changeRoom(portal = null) {
        if (this.transitioning || this.dialogue.isOpen || this.patientPanel?.isOpen
            || this.progressionPanel?.isOpen || this.commonPanel?.isOpen || this.controlsBlocked) {
            return;
        }

        const selected = portal ?? { side: this.room.doorSide, destination: this.room.destination };
        if (this.session) {
            const state = this.session.gameState.getSnapshot();
            if (!this.canUsePortal(selected, state)) {
                this.interactionMessage.setText(this.clinical ? this.accessMessage(selected.destination)
                    : "Accès au QG fermé : terminez le dialogue d’accueil.");
                return;
            }
            if (state.progression.pendingTransition || state.progression.pendingDialogueId
                || this.session.saveManager.getStatus().state === "error") return;
            if (this.clinical) this.session.gameState.dispatch("discover", { location: selected.destination });
            else discoverLocation(this.session.gameState, selected.destination);
        }

        this.transitioning = true;
        this.player.body.setVelocity(0, 0);
        this.cameras.main.once("camerafadeoutcomplete", () => {
            // Le redémarrage nettoie les corps, collisions et objets de la pièce.
            // Le registre des données du jeu reste conservé.
            this.scene.restart(this.clinical ? { roomId: selected.destination, entrySide: OPPOSITE_SIDE[selected.side] }
                : { roomId: selected.destination });
        });
        this.cameras.main.fadeOut(150);
    }

    updateInteractionTarget() {
        this.updateDoors();
        const targets = [this.npc, ...(this.doorTargets ?? []).filter(door => !this.canUsePortal(door.portal))];
        this.interactionTarget = this.interactions.selectTarget(targets, this.facing);
        const inRange = this.interactionTarget === this.npc;
        this.npcIndicator.setAlpha(inRange ? 1 : 0.3);
        this.npcLabel.setAlpha(inRange ? 1 : 0.5);
        const name = this.clinical ? this.room.actor : "PNJ";
        this.npcLabel.setText(inRange ? `${name} • Espace / clic` : name);
        for (const door of this.doorTargets ?? []) door.setStrokeStyle(this.interactionTarget === door ? 2 : 0, 0xfef08a);
        this.npc.setStrokeStyle(inRange ? 2 : 0, 0xfef08a);
    }

    tryInteract(target) {
        // Espace et clic durant la même image ne déclenchent qu'une action.
        if (
            this.transitioning || this.dialogue.isOpen || this.patientPanel?.isOpen
            || this.progressionPanel?.isOpen || this.commonPanel?.isOpen || this.controlsBlocked ||
            this.lastInteractionFrame === this.game.loop.frame
        ) {
            return;
        }
        this.lastInteractionFrame = this.game.loop.frame;

        if (!this.interactions.isWithinRange(target)) {
            this.interactionMessage.setText("Rapprochez-vous");
            return;
        }

        if (this.clinical && target?.portal) {
            this.openCommonPanel("information", this.accessMessage(target.portal.destination));
            return;
        }
        if (this.roomId === "office" && this.session
            && (this.session.gameState.getSnapshot().patient === null || this.session.needsPatientRename)) {
            this.openPatientSelection();
        } else if (this.session) {
            const objective = this.currentObjective();
            if (objective?.lines && objective.location === this.roomId) this.openProgressionDialogue();
            else if (this.clinical) this.openCommonPanel("information", this.roomId === "ward"
                ? "La consultation du dossier et l’examen du patient ne sont pas encore disponibles dans ce prototype."
                : ["library", "laboratory"].includes(this.roomId)
                    ? "La consultation de cet ouvrage n’est pas encore disponible dans ce prototype."
                    : "Aucune nouvelle action ici. Suivez l’objectif courant.");
            else this.interactionMessage.setText("Aucune nouvelle action ici. Suivez l’objectif courant.");
        } else this.openDialogue();
    }

    suspendForInterface() {
        const keyCodes = {
            left: "ArrowLeft", right: "ArrowRight", up: "ArrowUp",
            down: "ArrowDown", space: "Space"
        };
        const heldKeys = Object.entries(this.cursors)
            .filter(([name, key]) => keyCodes[name] && key.isDown)
            .map(([name]) => keyCodes[name]);

        this.player.body.setVelocity(0, 0);
        this.input.keyboard.enabled = false;
        this.input.keyboard.disableGlobalCapture?.();
        this.input.keyboard.resetKeys();
        this.input.enabled = false;
        this.physics.world.pause();
        this.hud?.setLocked(true);
        return heldKeys;
    }

    updatePatientStatus() {
        this.hud?.refresh();
    }

    openPatientSelection() {
        const heldKeys = this.suspendForInterface();
        const profile = this.registry.get("gameData").patientCase.profile;
        this.patientPanel.open({
            label: `PAT001 — ${profile.firstName} ${profile.lastName}, ${profile.ageYears} ans`,
            heldKeys,
            onConfirm: async () => {
                if (!this.session.directoryHandle) {
                    if (typeof window.showDirectoryPicker !== "function") {
                        throw new Error("Le choix du dossier n'est pas disponible dans ce navigateur.");
                    }
                    const selected = await window.showDirectoryPicker({ mode: "readwrite" });
                    this.session.directoryHandle = await findSaveDirectory(selected, this.session.fileHandle);
                }
                return this.clinical ? confirmClinicalPatient(this.session, this.roomId) : confirmPatient(this.session, this.roomId);
            },
            isConfirmed: () => this.session.gameState.getSnapshot().patient !== null,
            onClose: keys => {
                this.updatePatientStatus();
                this.updateObjectiveStatus();
                this.interactionMessage.setText(this.session.gameState.getSnapshot().patient === null
                    ? "Choix du patient annulé."
                    : "PAT001 confirmé. Sauvegarde vérifiée et renommée.");
                this.waitForControlsRelease(keys);
            }
        });
    }

    updateObjectiveStatus() {
        this.hud?.refresh();
    }

    updateComfort() {
        applyComfortSettings(this.session, this.sound, document.getElementById("game-ui"));
        this.hud.refresh();
    }

    returnToMenu() {
        return leaveSession(this.session, () => {
            this.registry.remove("gameSession");
            this.scene.start("MenuScene");
        });
    }

    async handleHudAction(action) {
        if (action === "hud-focus") { this.input.keyboard.resetKeys(); return; }
        if (this.transitioning || this.controlsBlocked || this.dialogue.isOpen || this.patientPanel.isOpen
            || this.progressionPanel.isOpen || this.commonPanel.isOpen) return;
        if (action === "fullscreen") {
            try { await toggleFullscreen(document.getElementById("game")); }
            catch {
                if (!this.hasInterfaceOpen() && !this.transitioning) this.openCommonPanel("information",
                    "Le plein écran est indisponible ou a été refusé. Vous pouvez continuer dans la fenêtre actuelle.");
            }
        } else if (["help", "settings", "objectives", "journal", "inventory"].includes(action)) this.openCommonPanel(action);
    }

    openCommonPanel(view, message = null) {
        if (this.hasInterfaceOpen()) return;
        const heldKeys = this.suspendForInterface();
        this.commonPanel.open(view, heldKeys, keys => this.waitForControlsRelease(keys), message);
    }

    hasInterfaceOpen() {
        return this.dialogue?.isOpen || this.patientPanel?.isOpen || this.progressionPanel?.isOpen || this.commonPanel?.isOpen;
    }

    currentObjective() {
        const state = this.session.gameState.getSnapshot();
        return this.clinical ? CLINICAL_OBJECTIVES[state.progression.objectiveId] : getCurrentObjective(state);
    }

    openProgressionDialogue() {
        const state = this.session.gameState.getSnapshot();
        const objective = this.currentObjective();
        const id = state.progression.objectiveId;
        if (this.clinical) {
            if (id === "WELCOME") performClinicalProgression(this.session, "BEGIN_WELCOME", this.roomId);
        } else performProgressionAction(this.session.gameState, `BEGIN_${id}`, this.roomId);
        this.openProgressionAction(this.clinical ? id === "C1_CONCLUSION" ? "Dr Maison" : "Dialogue d’accueil"
            : "Dialogue technique", objective.lines, id);
    }

    openProgressionAction(title, lines, action = null, onClosed = null) {
        const heldKeys = this.suspendForInterface();
        this.progressionPanel.openAction({ title, lines, heldKeys,
            onConfirm: () => persistProgression(this.session, action, this.roomId),
            onClose: keys => {
                onClosed?.();
                if (this.session.gameState.getSnapshot().metadata.status === "completed") {
                    this.scene.start("ConsultationScene");
                    return;
                }
                this.updateObjectiveStatus();
                this.waitForControlsRelease(keys);
            }
        });
    }

    resumeObligation() {
        const state = this.session.gameState.getSnapshot();
        if (this.session.saveManager.getStatus().state === "error") {
            this.openProgressionAction("Sauvegarde interrompue", ["La progression est conservée en mémoire. Réessayez avant de poursuivre."]);
            return true;
        }
        if (this.session.needsPatientRename) {
            this.openPatientSelection();
            return true;
        }
        if (this.clinical && state.progression.pendingTransition?.toChapterId === "C2") {
            const heldKeys = this.suspendForInterface();
            this.progressionPanel.openAction({ title: "C1 achevé — suite indisponible",
                lines: ["C2 n’est pas encore disponible dans ce prototype. Vous pouvez consulter les archives ou revenir au menu."],
                heldKeys, onConfirm: async () => {}, onClose: () => {} });
            this.progressionPanel.blocked = true;
            this.progressionPanel.previousButton.hidden = true;
            this.progressionPanel.nextButton.hidden = true;
            this.progressionPanel.progress.textContent = "";
            return true;
        }
        if (this.clinical && state.progression.pendingTransition?.toChapterId === "C1") {
            this.openProgressionAction("Entrer dans C1", ["PAT001 est confirmé. Vous allez commencer la première investigation.",
                "La première consultation du dossier se fait en chambre."], "TRANSITION");
            return true;
        }
        if (state.progression.pendingTransition) {
            this.openProgressionAction("Accueil technique achevé", [
                "La séquence d’accueil est terminée.",
                "Prochaine séquence : vérification technique. Continuer ouvre cette séquence d’essai, distincte des chapitres de l’enquête."
            ], "TRANSITION");
            return true;
        }
        if (state.progression.pendingDialogueId) {
            this.openProgressionDialogue();
            return true;
        }
        const objectiveId = state.progression.objectiveId;
        if (objectiveId && this.session.announcedObjectiveId !== objectiveId) {
            this.openProgressionAction("Objectif actuel", [this.currentObjective().text], null,
                () => { this.session.announcedObjectiveId = objectiveId; });
            return true;
        }
        return false;
    }

    openDialogue() {
        const heldKeys = this.suspendForInterface();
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
            this.input.keyboard.enableGlobalCapture?.();
            this.input.enabled = true;
            this.physics.world.resume();
            this.controlsBlocked = false;
            this.hud?.setLocked(false);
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
        if (this.ready === false || this.transitioning || this.dialogue.isOpen
            || this.patientPanel?.isOpen || this.progressionPanel?.isOpen || this.commonPanel?.isOpen || this.controlsBlocked) {
            return;
        }
        if (this.session && this.resumeObligation()) return;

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
        this.hud?.updatePosition(this.player.x, this.player.y);
        if (Phaser.Input.Keyboard.JustDown(this.cursors.space)) {
            this.tryInteract(this.interactionTarget);
        }
    }
}
