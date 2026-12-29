import { TECHNICAL_SCENARIO as SCENARIO } from "../config/technicalScenario.js";

export function getHelpText(state) {
    if (state.progression.pendingTransition) return "Une séquence est terminée. Continuer confirme le passage à la suivante ; aucune étape de travail papier n’est demandée pour cet essai.";
    return SCENARIO.objectives[state.progression.objectiveId]?.help
        ?? "Cette partie d’essai est terminée. Sa consultation ne modifie pas les acquis.";
}

export function getObjectiveContent(state) {
    const p = state.progression;
    const objective = SCENARIO.objectives[p.objectiveId];
    return {
        text: objective?.text ?? (p.pendingTransition ? "Séquence terminée — transition à confirmer." : "Parcours technique terminé."),
        mission: SCENARIO.missions[p.missionId] ?? null,
        completed: p.completedObjectiveIds.filter(id => SCENARIO.objectives[id]?.mission === p.missionId)
            .map(id => SCENARIO.objectives[id].text)
    };
}

export function getSavePresentation(status) {
    const labels = { saved: "Sauvegarde confirmée", saving: "Sauvegarde en cours",
        dirty: "Changements non enregistrés", error: "Erreur de sauvegarde",
        readOnly: "Lecture seule", uninitialized: "Sauvegarde non initialisée", disposed: "Partie fermée" };
    const date = status.lastSavedAt ? new Date(status.lastSavedAt).toLocaleString("fr-FR") : "aucune";
    const label = labels[status.state] ?? "État de sauvegarde inconnu";
    return { label, title: `${label}. Dernière réussite : ${date}.` };
}
