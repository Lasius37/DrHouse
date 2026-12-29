export class PatientSelectionPanel {
    constructor(container) {
        this.element = document.createElement("dialog");
        this.element.className = "game-dialogue";
        this.element.setAttribute("aria-labelledby", "patient-title");
        this.element.innerHTML = `
            <form>
                <h2 id="patient-title">Confirmer le patient au QG</h2>
                <p>Sélectionnez le cas proposé. Le choix du patient et de la difficulté
                    est définitif ; pour en changer, il faudra commencer une nouvelle partie.</p>
                <label class="patient-choice">
                    <input type="radio" name="patient" value="PAT001" required>
                    <span data-role="patient-name"></span>
                </label>
                <p>Difficulté : intermédiaire.</p>
                <p data-role="message" role="status" aria-live="polite"></p>
                <div class="dialogue-actions">
                    <button type="button" data-action="cancel">Annuler</button>
                    <button type="submit" data-action="confirm" disabled>Confirmer PAT001</button>
                </div>
            </form>`;
        container.append(this.element);
        this.radio = this.element.querySelector("input");
        this.confirmButton = this.element.querySelector('[data-action="confirm"]');
        this.cancelButton = this.element.querySelector('[data-action="cancel"]');
        this.message = this.element.querySelector('[data-role="message"]');
        this.radio.addEventListener("change", () => this.refresh());
        this.cancelButton.addEventListener("click", () => this.cancel());
        this.element.querySelector("form").addEventListener("submit", event => {
            event.preventDefault();
            this.submit();
        });
        this.element.addEventListener("cancel", event => { event.preventDefault(); this.cancel(); });
        this.onKeyDown = event => {
            this.heldKeys.add(event.code);
            event.stopImmediatePropagation();
            if ((event.code === "Escape" && (this.locked || this.busy))
                || (event.repeat && ["Space", "Enter"].includes(event.code))) event.preventDefault();
        };
        this.onKeyUp = event => { this.heldKeys.delete(event.code); event.stopImmediatePropagation(); };
        this.onBlur = () => this.heldKeys.clear();
    }

    get isOpen() { return this.element.open; }

    open({ label, heldKeys, onConfirm, onClose, isConfirmed }) {
        if (this.isOpen) return;
        this.onConfirm = onConfirm;
        this.onClose = onClose;
        this.isConfirmed = isConfirmed;
        this.heldKeys = new Set(heldKeys);
        this.busy = false;
        this.locked = isConfirmed();
        this.radio.checked = this.locked;
        this.message.textContent = "";
        this.element.querySelector('[data-role="patient-name"]').textContent = label;
        this.refresh();
        this.element.showModal();
        (this.locked ? this.confirmButton : this.radio).focus();
        window.addEventListener("keydown", this.onKeyDown, { capture: true });
        window.addEventListener("keyup", this.onKeyUp, { capture: true });
        window.addEventListener("blur", this.onBlur);
    }

    refresh() {
        this.radio.disabled = this.busy || this.locked;
        this.cancelButton.disabled = this.busy || this.locked;
        this.confirmButton.disabled = this.busy || !this.radio.checked;
        this.confirmButton.textContent = this.locked ? "Réessayer la sauvegarde" : "Confirmer PAT001";
    }

    async submit() {
        if (this.busy || !this.radio.checked || !this.isOpen) return;
        this.busy = true;
        this.refresh();
        this.message.textContent = "Confirmation et vérification de la sauvegarde…";
        try {
            await this.onConfirm();
            this.finish();
        } catch (error) {
            this.locked = this.isConfirmed();
            this.message.textContent = error.name === "SaveNameCollisionError" ? error.message
                : this.locked
                    ? "Le choix est conservé. La sauvegarde ou son renommage reste à terminer. Réessayez."
                    : "L’autorisation ou la sauvegarde n’a pas pu être confirmée. Réessayez ou annulez.";
            console.error("Confirmation du patient interrompue.", error);
        } finally { this.busy = false; this.refresh(); }
    }

    cancel() {
        if (!this.isOpen || this.busy || this.locked) return;
        this.finish();
    }

    finish() {
        this.removeListeners();
        this.element.close();
        this.onClose(new Set(this.heldKeys));
    }

    removeListeners() {
        window.removeEventListener("keydown", this.onKeyDown, { capture: true });
        window.removeEventListener("keyup", this.onKeyUp, { capture: true });
        window.removeEventListener("blur", this.onBlur);
    }

    destroy() {
        this.removeListeners();
        this.element.remove();
    }
}
