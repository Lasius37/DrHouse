import { DialoguePanel } from "./DialoguePanel.js";

// Le dernier bouton attend la sauvegarde ; une erreur garde la modale ouverte.
export class ProgressionPanel extends DialoguePanel {
    constructor(container) {
        super(container);
        this.element.querySelector("h2").id = "progression-title";
        this.line.id = "progression-line";
        this.element.setAttribute("aria-labelledby", "progression-title");
        this.element.setAttribute("aria-describedby", "progression-line");
        this.error = document.createElement("p");
        this.error.setAttribute("role", "status");
        this.element.append(this.error);
    }

    openAction({ title, lines, heldKeys, onConfirm, onClose }) {
        this.element.querySelector("h2").textContent = title;
        this.onConfirm = onConfirm;
        this.busy = false;
        this.committing = false;
        this.blocked = false;
        this.previousButton.hidden = false;
        this.nextButton.hidden = false;
        this.error.textContent = "";
        super.open(lines, heldKeys, onClose);
    }

    render() {
        super.render();
        if (this.index === this.lines.length - 1) this.nextButton.textContent = "Continuer";
    }

    async move(step) {
        if (!this.isOpen || this.actionLocked || this.busy || this.blocked || (this.committing && step < 0)) return;
        if (this.index + step < this.lines.length) { super.move(step); return; }
        this.busy = true;
        this.committing = true;
        this.nextButton.disabled = true;
        this.previousButton.disabled = true;
        this.error.textContent = "Vérification de la sauvegarde…";
        try {
            await this.onConfirm();
            if (!this.isOpen) return;
            this.removeKeyboardListeners();
            this.element.close();
            this.onClose(new Set(this.heldKeys));
        } catch (error) {
            this.error.textContent = "La sauvegarde n’a pas pu être confirmée. Les acquis sont conservés en mémoire. Réessayez.";
            this.nextButton.textContent = "Réessayer la sauvegarde";
            console.error("Progression : sauvegarde interrompue.", error);
        } finally {
            this.busy = false;
            this.nextButton.disabled = false;
            if (this.isOpen) this.lockForFrame();
        }
    }
}
