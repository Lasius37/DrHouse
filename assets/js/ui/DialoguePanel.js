// Dialogue HTML modal : contenu instantané, progression explicite.
export class DialoguePanel {
    constructor(container) {
        this.element = document.createElement("dialog");
        this.element.className = "game-dialogue";
        this.element.setAttribute("aria-labelledby", "dialogue-title");
        this.element.setAttribute("aria-describedby", "dialogue-line");

        const title = document.createElement("h2");
        title.id = "dialogue-title";
        title.textContent = "PNJ — Dialogue du prototype";
        this.line = document.createElement("p");
        this.line.id = "dialogue-line";
        this.line.setAttribute("aria-live", "polite");
        this.progress = document.createElement("p");
        this.progress.className = "dialogue-progress";
        const actions = document.createElement("div");
        actions.className = "dialogue-actions";
        this.previousButton = document.createElement("button");
        this.previousButton.type = "button";
        this.previousButton.textContent = "Précédent";
        this.nextButton = document.createElement("button");
        this.nextButton.type = "button";
        this.nextButton.textContent = "Continuer";
        actions.append(this.previousButton, this.nextButton);
        this.element.append(title, this.line, this.progress, actions);
        container.append(this.element);

        this.previousButton.addEventListener("click", () => this.move(-1));
        this.nextButton.addEventListener("click", () => this.move(1));
        this.element.addEventListener("cancel", event => event.preventDefault());

        this.onKeyDown = event => {
            this.heldKeys.add(event.code);
            // Le clavier du dialogue ne doit pas parvenir au monde Phaser.
            event.stopImmediatePropagation();
            // Les boutons d'aide et Précédent gardent leur activation native.
            if (event.code === "Space" && event.target?.closest?.("button")
                && event.target !== this.nextButton) {
                if (event.repeat) event.preventDefault();
                return;
            }
            if (event.code === "Space") {
                event.preventDefault();
                if (!event.repeat) {
                    this.move(1);
                }
            } else if (event.code === "Escape" || event.repeat) {
                event.preventDefault();
            }
        };
        this.onKeyUp = event => {
            this.heldKeys.delete(event.code);
            event.stopImmediatePropagation();
        };
        this.onBlur = () => this.heldKeys.clear();
    }

    get isOpen() {
        return this.element.open;
    }

    open(lines, heldKeys, onClose) {
        if (this.isOpen) {
            return;
        }
        this.lines = lines;
        this.index = 0;
        this.heldKeys = new Set(heldKeys);
        this.onClose = onClose;
        this.render();
        this.element.showModal();
        this.nextButton.focus();
        window.addEventListener("keydown", this.onKeyDown, { capture: true });
        window.addEventListener("keyup", this.onKeyUp, { capture: true });
        window.addEventListener("blur", this.onBlur);
        this.lockForFrame();
    }

    lockForFrame() {
        this.actionLocked = true;
        this.unlockRequest = requestAnimationFrame(() => {
            this.actionLocked = false;
        });
    }

    move(step) {
        if (!this.isOpen || this.actionLocked || this.busy) {
            return;
        }
        if (this.index + step < 0) {
            return;
        }
        this.lockForFrame();
        if (this.index + step >= this.lines.length) {
            this.removeKeyboardListeners();
            this.element.close();
            this.onClose(new Set(this.heldKeys));
            return;
        }
        this.index += step;
        this.render();
    }

    render() {
        this.line.textContent = this.lines[this.index];
        this.progress.textContent = `Réplique ${this.index + 1} sur ${this.lines.length}`;
        this.previousButton.disabled = this.index === 0;
        this.nextButton.textContent = this.index === this.lines.length - 1
            ? "Terminer le dialogue" : "Continuer";
    }

    removeKeyboardListeners() {
        window.removeEventListener("keydown", this.onKeyDown, { capture: true });
        window.removeEventListener("keyup", this.onKeyUp, { capture: true });
        window.removeEventListener("blur", this.onBlur);
    }

    destroy() {
        cancelAnimationFrame(this.unlockRequest);
        this.removeKeyboardListeners();
        this.element.remove();
    }
}
