// Masquer l'obligation sans la valider, puis rétablir exactement son état.
export function attachArchiveAccess(panel, commonPanel) {
    const actions = document.createElement("div"); actions.className = "dialogue-actions";
    for (const [view, label] of [["journal", "Journal"], ["inventory", "Inventaire"]]) {
        const button = document.createElement("button"); button.type = "button"; button.textContent = label;
        button.addEventListener("click", () => {
            if (panel.busy || !panel.isOpen || commonPanel.isOpen) return;
            const scrollTop = panel.element.scrollTop;
            panel.removeKeyboardListeners?.();
            panel.removeListeners?.();
            panel.element.close();
            commonPanel.open(view, panel.heldKeys, keys => {
                panel.heldKeys = new Set(keys);
                panel.element.showModal();
                window.addEventListener("keydown", panel.onKeyDown, { capture: true });
                window.addEventListener("keyup", panel.onKeyUp, { capture: true });
                window.addEventListener("blur", panel.onBlur);
                button.focus({ preventScroll: true });
                panel.element.scrollTop = scrollTop;
            });
        });
        actions.append(button);
    }
    panel.element.append(actions);
}
