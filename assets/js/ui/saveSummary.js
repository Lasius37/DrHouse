export function renderSaveSummary(container, summary) {
    container.replaceChildren();
    const rows = [
        ["Fichier", summary.fileName], ["Groupe", summary.groupName],
        ["Classe", summary.className], ["Effectif", summary.memberCount],
        ["Patient", summary.patientId ?? "Non attribué"],
        ["Difficulté", summary.difficulty === null ? "À confirmer" : "Intermédiaire"],
        ["Chapitre", summary.chapterId === "P" ? "Prologue" : summary.chapterId],
        ["Dernière sauvegarde", new Date(summary.savedAt).toLocaleString("fr-FR")],
        ["Statut", summary.status === "completed" ? "Terminée" : "En cours"],
        ["Validité", "Fichier vérifié, compatible avec cette version"]
    ];
    for (const [label, value] of rows) {
        const term = document.createElement("dt");
        term.textContent = label;
        const description = document.createElement("dd");
        description.textContent = String(value);
        container.append(term, description);
    }
}
