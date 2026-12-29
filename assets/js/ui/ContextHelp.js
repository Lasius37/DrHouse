// Aide intégrée à la modale active : aucune seconde fenêtre ni événement de partie.
export function attachContextHelp(element, getText) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "context-help-button";
    button.textContent = "? Aide";
    button.setAttribute("aria-expanded", "false");
    const content = document.createElement("aside");
    content.className = "context-help-content";
    content.hidden = true;
    content.setAttribute("aria-label", "Aide contextuelle");
    button.addEventListener("click", () => {
        content.hidden = !content.hidden;
        button.setAttribute("aria-expanded", String(!content.hidden));
        if (!content.hidden) content.textContent = getText();
    });
    element.append(button, content);
    const reset = () => { content.hidden = true; button.setAttribute("aria-expanded", "false"); };
    element.addEventListener("close", reset);
    return { reset };
}
