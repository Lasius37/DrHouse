import { getObjectiveContent, getSavePresentation, isClinicalState } from "./interfaceContent.js";

const COMMANDS = [
    ["fullscreen", "fullscreen", "Plein écran"], ["settings", "gear", "Paramètres"],
    ["hospital", "hospital", "Hôpital — navigation rapide indisponible dans ce prototype", true],
    ["travel", "signpost", "Aller vers — indisponible dans ce prototype", true],
    ["objectives", "list-check", "Objectifs"],
    ["journal", "journal-text", "Journal"],
    ["inventory", "backpack", "Inventaire"],
    ["help", "question-circle", "Aide contextuelle"]
];

export class GameHud {
    constructor(container, session, location, onAction) {
        this.session = session;
        this.location = location;
        this.locked = false;
        this.lastPosition = [640, 414];
        this.element = document.createElement("section");
        this.element.className = "game-hud";
        this.element.setAttribute("aria-label", "Commandes du jeu");
        this.element.addEventListener("focusin", () => onAction("hud-focus"));
        for (const type of ["keydown", "keyup"]) this.element.addEventListener(type, event => {
            if (["Space", "Enter"].includes(event.code)) {
                event.stopPropagation();
                if (event.repeat) event.preventDefault();
            }
        });
        this.objective = document.createElement("div");
        this.objective.className = "hud-objective";
        this.objective.setAttribute("aria-live", "polite");
        const technical = document.createElement("div");
        technical.className = "hud-technical";
        const actions = document.createElement("nav");
        actions.className = "hud-actions";
        actions.setAttribute("aria-label", "Actions communes");
        this.buttons = new Map();
        for (const [id, icon, label, unavailable] of COMMANDS) {
            const button = document.createElement("button");
            button.type = "button";
            button.title = label;
            button.setAttribute("aria-label", label);
            button.dataset.unavailable = unavailable ? "true" : "false";
            const image = document.createElement("img");
            image.src = new URL(`../../vendor/bootstrap-icons/${icon}.svg`, import.meta.url).href;
            image.alt = "";
            button.append(image);
            button.addEventListener("click", () => { if (!button.disabled) onAction(id); });
            (id === "fullscreen" || id === "settings" ? technical : actions).append(button);
            this.buttons.set(id, button);
        }
        this.save = document.createElement("span");
        this.save.className = "hud-save";
        this.save.setAttribute("role", "status");
        const icon = document.createElement("img");
        icon.src = new URL("../../vendor/bootstrap-icons/floppy.svg", import.meta.url).href;
        icon.alt = "";
        this.saveText = document.createElement("span");
        this.saveText.className = "visually-hidden";
        this.save.append(icon, this.saveText);
        technical.append(this.save);
        this.map = document.createElement("aside");
        this.map.className = "hud-map";
        this.map.setAttribute("aria-label", "Mini-carte passive — rez-de-chaussée technique");
        this.element.append(this.objective, technical, this.map, actions);
        this.notice = document.createElement("p"); this.notice.className = "hud-notice";
        this.notice.setAttribute("role", "status"); this.notice.hidden = true;
        this.element.append(this.notice);
        container.append(this.element);
        this.unsubscribeState = session.gameState.subscribe(event => {
            this.refresh();
            if (event.id === "progress:NOTE") {
                clearTimeout(this.noticeTimer);
                this.notice.textContent = "Ressource acquise : note d’essai.";
                this.notice.hidden = false;
                this.noticeTimer = setTimeout(() => { this.notice.hidden = true; }, 4000);
                this.noticeTimer.unref?.();
            }
        });
        this.unsubscribeSave = session.saveManager.subscribe(() => this.refresh());
        this.onFullscreen = () => this.refresh();
        document.addEventListener("fullscreenchange", this.onFullscreen);
        this.refresh();
    }

    refresh() {
        const state = this.session.gameState.getSnapshot();
        const text = getObjectiveContent(state).text;
        if (this.objective.textContent !== text) this.objective.textContent = text;
        const status = this.session.saveManager.getStatus();
        const save = getSavePresentation(status);
        this.save.dataset.state = status.state;
        this.save.title = save.title;
        if (this.saveText.textContent !== save.label) this.saveText.textContent = save.label;
        for (const button of this.buttons.values()) button.disabled = this.locked || button.dataset.unavailable === "true";
        const fullscreen = Boolean(document.fullscreenElement);
        this.buttons.get("fullscreen").setAttribute("aria-pressed", String(fullscreen));
        this.buttons.get("fullscreen").title = fullscreen ? "Quitter le plein écran" : "Passer en plein écran";
        // Seuls les lieux connus et le lieu courant sont représentés, sans itinéraire.
        this.map.replaceChildren();
        const label = document.createElement("span");
        label.textContent = "Rez-de-chaussée technique";
        this.map.append(label);
        const locations = [["reception", "Accueil"], ["office", "QG"]];
        if (isClinicalState(state)) locations.push(["ward", "Chambre"], ["library", "Bibliothèque"], ["laboratory", "Labo"]);
        for (const [id, name] of locations) {
            if (id !== this.location && !state.world.discoveredLocationIds.includes(id)) continue;
            const room = document.createElement("div");
            room.className = "hud-map-room";
            room.textContent = name;
            if (id === this.location) {
                this.position = document.createElement("span");
                this.position.className = "hud-map-position";
                this.position.setAttribute("aria-label", "Votre position");
                room.append(this.position);
            }
            this.map.append(room);
        }
        this.updatePosition(...this.lastPosition);
    }

    updatePosition(x, y) {
        this.lastPosition = [x, y];
        if (!this.position) return;
        this.position.style.left = `${Math.max(3, Math.min(97, (x - 80) / 1120 * 100))}%`;
        this.position.style.top = `${Math.max(3, Math.min(97, (y - 164) / 500 * 100))}%`;
    }

    setLocked(locked) { this.locked = locked; this.refresh(); }

    destroy() {
        clearTimeout(this.noticeTimer);
        this.unsubscribeState();
        this.unsubscribeSave();
        document.removeEventListener("fullscreenchange", this.onFullscreen);
        this.element.remove();
    }
}
