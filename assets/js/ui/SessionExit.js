// Sortie volontaire disponible même pendant une obligation, sans l'acquitter.
export function attachSessionExit(panel, onReturn, onRetry) {
    const actions = document.createElement("div");
    actions.className = "dialogue-actions session-exit";
    const message = document.createElement("p");
    message.setAttribute("role", "status");
    const back = document.createElement("button");
    back.type = "button"; back.textContent = "Retour au menu";
    const retry = document.createElement("button");
    retry.type = "button"; retry.textContent = "Réessayer la sauvegarde"; retry.hidden = true;
    actions.append(back, retry);
    panel.element.append(message, actions);
    const run = async action => {
        if (panel.busy) return;
        panel.busy = true;
        const controls = ["button", "input", "select"].flatMap(tag => [...panel.element.querySelectorAll(tag)])
            .filter(element => element.className !== "context-help-button")
            .map(element => [element, element.disabled]);
        for (const [element] of controls) element.disabled = true;
        message.textContent = "Attente de la sauvegarde en cours…";
        try { await action(); message.textContent = ""; retry.hidden = true; }
        catch (error) {
            message.textContent = "La sauvegarde n’est pas confirmée. La partie reste ouverte ; réessayez avant de quitter.";
            retry.hidden = false;
            console.error("Retour au menu interrompu.", error);
        } finally {
            panel.busy = false;
            for (const [element, disabled] of controls) element.disabled = disabled;
        }
    };
    back.addEventListener("click", () => run(onReturn));
    retry.addEventListener("click", () => run(onRetry));
}
