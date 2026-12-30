import { getHelpText, getObjectiveContent } from "./interfaceContent.js";
import { attachContextHelp } from "./ContextHelp.js";
import { getComfortSettings } from "../systems/SessionControls.js";
import { renderInventory, renderJournal, renderResource } from "./ArchiveViews.js";
import { getAcquiredResource, consultResource } from "../systems/ResourceSystem.js";
import { persistProgression } from "../systems/ProgressionPersistence.js";

const node = (tag, text) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
};

export class CommonPanel {
    constructor(container, session, { onComfortChange, onReturn, onRetry, data = null }) {
        this.session = session;
        this.onComfortChange = onComfortChange;
        this.onReturn = onReturn;
        this.onRetry = onRetry;
        this.element = node("dialog");
        this.element.className = "game-dialogue common-panel";
        this.element.setAttribute("aria-labelledby", "common-panel-title");
        this.title = node("h2");
        this.title.id = "common-panel-title";
        this.closeButton = node("button", "Fermer ×");
        this.closeButton.type = "button";
        this.closeButton.className = "common-close";
        this.closeButton.addEventListener("click", () => this.close());
        this.body = node("div");
        this.message = node("p");
        this.message.setAttribute("role", "status");
        this.element.append(this.title, this.closeButton, this.body, this.message);
        this.data = data;
        this.help = attachContextHelp(this.element, () => getHelpText(session.gameState.getSnapshot(), this.data));
        container.append(this.element);
        this.element.addEventListener("cancel", event => { event.preventDefault(); this.close(); });
        this.onKeyDown = event => {
            this.heldKeys.add(event.code);
            event.stopImmediatePropagation();
            if (event.code === "Escape") { event.preventDefault(); if (!this.busy && this.viewStack?.length) this.back(); else this.close(); }
            else if (event.repeat && ["Enter", "Space"].includes(event.code)) event.preventDefault();
        };
        this.onKeyUp = event => { this.heldKeys.delete(event.code); event.stopImmediatePropagation(); };
        this.onBlur = () => this.heldKeys.clear();
    }

    get isOpen() { return this.element.open; }

    open(view, heldKeys, onClose, message = null) {
        if (this.isOpen) return;
        this.busy = false;
        this.viewStack = [];
        this.retryButton = null;
        this.refreshArchive = null;
        this.onClose = onClose;
        this.heldKeys = new Set(heldKeys);
        this.body.replaceChildren();
        this.message.textContent = "";
        this.help.reset();
        this.closeButton.disabled = false;
        if (view === "inventory" || view === "journal") {
            this.title.textContent = view === "inventory" ? "Inventaire" : "Journal";
            const render = view === "inventory" ? renderInventory : renderJournal;
            this.refreshArchive = render(this.body, this.session.gameState.getSnapshot(), (id, opener) => this.openResource(id, opener));
        } else if (view === "settings") this.renderSettings();
        else if (view === "objectives") this.renderObjectives();
        else {
            this.title.textContent = view === "help" ? "Aide contextuelle" : "Information";
            this.body.append(node("p", message ?? getHelpText(this.session.gameState.getSnapshot(), this.data)));
        }
        this.element.showModal();
        this.closeButton.focus();
        window.addEventListener("keydown", this.onKeyDown, { capture: true });
        window.addEventListener("keyup", this.onKeyUp, { capture: true });
        window.addEventListener("blur", this.onBlur);
    }

    renderObjectives() {
        this.title.textContent = "Objectifs";
        const content = getObjectiveContent(this.session.gameState.getSnapshot());
        if (content.mission) this.body.append(node("h3", content.mission));
        for (const text of content.completed) this.body.append(node("p", `Accompli : ${text}`));
        this.body.append(node("p", `Actuel : ${content.text}`));
    }

    async openResource(id, opener) {
        if (this.busy) return;
        const resource = getAcquiredResource(this.session.gameState.getSnapshot(), id);
        if (resource.type === "clinicalPending") throw new Error("Cette interface de consultation n’est pas encore disponible.");
        this.viewStack.push({ title: this.title.textContent, nodes: [...this.body.children], opener,
            scrollers: [this.element, this.body, ...this.body.querySelectorAll("div")].map(element => [element, element.scrollTop]) });
        this.body.replaceChildren();
        this.title.textContent = resource.title;
        this.message.textContent = "";
        renderResource(this.body, resource, () => this.back());
        this.retryButton = node("button", "Réessayer la sauvegarde");
        this.retryButton.type = "button"; this.retryButton.hidden = true;
        this.retryButton.addEventListener("click", () => this.run(() => persistProgression(this.session)));
        this.body.append(this.retryButton);
        this.element.scrollTop = 0;
        this.body.querySelector("button").focus();
        await this.run(async () => {
            if (consultResource(this.session.gameState, id).applied) await persistProgression(this.session);
        });
    }

    back() {
        if (this.busy || !this.viewStack.length) return;
        const previous = this.viewStack.pop();
        this.title.textContent = previous.title;
        this.body.replaceChildren(...previous.nodes);
        this.refreshArchive?.(this.session.gameState.getSnapshot());
        for (const [element, scrollTop] of previous.scrollers) element.scrollTop = scrollTop;
        previous.opener?.focus({ preventScroll: true });
        this.retryButton = null;
        this.message.textContent = "";
    }

    renderSettings() {
        this.title.textContent = "Paramètres";
        const volumeLabel = node("label", "Volume du jeu ");
        const volumeValue = node("output");
        const volume = node("input");
        volume.type = "range"; volume.min = "0"; volume.max = "100"; volume.step = "1";
        volume.setAttribute("aria-label", "Volume du jeu");
        volumeLabel.append(volume, volumeValue);
        const muteLabel = node("label");
        const mute = node("input"); mute.type = "checkbox";
        muteLabel.append(mute, node("span", " Couper le son du jeu"));
        const sizeLabel = node("label", "Taille des textes ");
        const size = node("select");
        for (const value of [1, 1.25, 1.5]) {
            const option = node("option", `${value * 100} %`); option.value = String(value); size.append(option);
        }
        sizeLabel.append(size);
        const sync = () => {
            const settings = getComfortSettings(this.session);
            volume.value = String(Math.round(settings.volume * 100));
            volumeValue.textContent = `${volume.value} %`;
            mute.checked = settings.muted;
            size.value = String(settings.textScale);
        };
        volume.addEventListener("input", () => {
            getComfortSettings(this.session).volume = Math.max(0, Math.min(1, Number(volume.value) / 100));
            sync(); this.onComfortChange();
        });
        mute.addEventListener("change", () => { getComfortSettings(this.session).muted = mute.checked; this.onComfortChange(); });
        size.addEventListener("change", () => {
            if (["1", "1.25", "1.5"].includes(size.value)) getComfortSettings(this.session).textScale = Number(size.value);
            this.onComfortChange();
        });
        const controls = node("details");
        controls.append(node("summary", "Rappel des commandes"), node("p",
            "Flèches : déplacement. Espace ou clic près du PNJ : interaction. Continuer : avancer un dialogue. Échap : fermer une consultation ou les paramètres. Une obligation demande Continuer."));
        const actions = node("div"); actions.className = "dialogue-actions";
        const button = (text, onClick) => {
            const element = node("button", text); element.type = "button";
            element.addEventListener("click", onClick); actions.append(element); return element;
        };
        button("Réinitialiser les réglages", () => {
            this.session.comfort = { volume: 0.7, muted: false, textScale: 1 };
            sync(); this.onComfortChange();
        });
        this.retryButton = button("Réessayer la sauvegarde", () => this.run(() => this.onRetry()));
        this.retryButton.hidden = true;
        button("Retour au menu", () => this.run(() => this.onReturn()));
        this.body.append(volumeLabel, muteLabel, sizeLabel,
            node("p", "Ces réglages restent dans cette session et ne sont pas inscrits dans la sauvegarde."),
            controls, actions);
        sync();
    }

    async run(action) {
        if (this.busy) return;
        this.busy = true;
        this.closeButton.disabled = true;
        for (const button of this.body.querySelectorAll("button")) button.disabled = true;
        this.message.textContent = "Opération en cours…";
        try { await action(); this.message.textContent = ""; if (this.retryButton) this.retryButton.hidden = true; }
        catch (error) {
            this.message.textContent = this.session.saveManager.getStatus().state === "error"
                ? "La sauvegarde n’est pas confirmée. Réessayez ; la partie reste ouverte et conservée en mémoire."
                : "Cette action n’a pas pu aboutir. Vous pouvez réessayer ou fermer cette fenêtre.";
            if (this.retryButton) this.retryButton.hidden = this.session.saveManager.getStatus().state !== "error";
            console.error("Commande commune interrompue.", error);
        } finally {
            this.busy = false;
            this.closeButton.disabled = false;
            for (const button of this.body.querySelectorAll("button")) button.disabled = false;
        }
    }

    close() {
        if (!this.isOpen || this.busy) return;
        this.removeListeners();
        this.element.close();
        this.viewStack = [];
        this.onClose(new Set(this.heldKeys));
    }

    removeListeners() {
        window.removeEventListener("keydown", this.onKeyDown, { capture: true });
        window.removeEventListener("keyup", this.onKeyUp, { capture: true });
        window.removeEventListener("blur", this.onBlur);
    }

    destroy() { this.removeListeners(); this.element.remove(); }
}
