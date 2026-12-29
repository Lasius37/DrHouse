import { CommonPanel } from "./CommonPanel.js";

const node = (tag, text) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
};

// Écran de fin : uniquement des vues de consultation, aucun contrôleur d'aventure.
export class ConsultationPanel {
    constructor(container, session, onReturn) {
        const state = session.gameState.getSnapshot();
        if (state.metadata.status !== "completed" || state.outcome?.kind !== "technicalCompletion"
            || session.saveManager.getStatus().state !== "readOnly") {
            throw new Error("La dernière sauvegarde doit être confirmée avant la consultation de fin.");
        }
        this.leaving = false;
        this.element = node("section");
        this.element.className = "main-menu consultation-screen";
        const card = node("div"); card.className = "menu-card";
        card.append(node("h1", "Partie terminée"),
            node("p", "Consultation en lecture seule. Aucune modification ni sauvegarde supplémentaire."),
            node("p", `${state.group.name} — ${state.group.className} — ${state.group.memberCount} membres`),
            node("p", state.patient === null ? "Aucun patient attribué." : `${state.patient.id} — difficulté intermédiaire.`),
            node("h2", "Bilan du prototype"),
            node("p", "Le parcours technique est terminé. Aucun verdict médical n’a été calculé."));
        const savedAt = session.saveManager.getStatus().lastSavedAt;
        if (savedAt) card.append(node("p", `Dernière sauvegarde confirmée : ${new Date(savedAt).toLocaleString("fr-FR")}.`));
        const actions = node("div"); actions.className = "menu-actions";
        this.buttons = new Map();
        for (const [view, label] of [["journal", "Journal"], ["inventory", "Inventaire"], ["help", "? Aide"]]) {
            const button = node("button", label); button.type = "button";
            button.addEventListener("click", () => this.openView(view));
            actions.append(button); this.buttons.set(view, button);
        }
        this.returnButton = node("button", "Retour au menu"); this.returnButton.type = "button";
        this.returnButton.addEventListener("click", () => {
            if (this.leaving || this.archives.isOpen) return;
            this.leaving = true;
            this.returnButton.disabled = true;
            onReturn();
        });
        actions.append(this.returnButton); card.append(actions); this.element.append(card);
        container.append(this.element);
        this.archives = new CommonPanel(container, session, {});
        this.buttons.get("journal").focus();
    }

    openView(view) {
        if (this.leaving || this.archives.isOpen || !this.buttons.has(view)) return;
        this.archives.open(view, [], () => this.buttons.get(view).focus({ preventScroll: true }));
    }

    destroy() { this.archives.destroy(); this.element.remove(); }
}
