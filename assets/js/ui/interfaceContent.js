import { TECHNICAL_SCENARIO as SCENARIO } from "../config/technicalScenario.js";
import { CLINICAL_OBJECTIVES, CLINICAL_MISSIONS } from "../config/clinicalScenario.js";
export const isClinicalState = state => Object.hasOwn(state, "patientRecord");

export function getHelpText(state, data = null) {
    if (isClinicalState(state)) {
        if (state.progression.pendingTransition?.toChapterId === "C2") return "C2 n’est pas encore disponible dans ce prototype. Les archives et le retour au menu restent accessibles.";
        if (state.progression.pendingTransition) return "Continuer ouvre C1. Le dossier sera consulté physiquement en chambre avant ses accès ultérieurs.";
        if (state.progression.objectiveId === "C1_HYPOTHESES" && data?.patientCase?.hints?.AID001) return data.patientCase.hints.AID001.text;
        if (state.progression.chapterId === "C1") return "Suivez l’objectif courant. Les passages autorisés changent de pièce ; une porte fermée explique sa condition d’accès. Les interfaces de consultation sont en cours de construction.";
        return "Approchez du personnage et utilisez Espace ou le clic. Le choix du patient se confirme au QG.";
    }
    if (state.progression.pendingTransition) return "Une séquence est terminée. Continuer confirme le passage à la suivante ; aucune étape de travail papier n’est demandée pour cet essai.";
    return SCENARIO.objectives[state.progression.objectiveId]?.help
        ?? "Cette partie d’essai est terminée. Sa consultation ne modifie pas les acquis.";
}

export function getObjectiveContent(state) {
    const p = state.progression;
    const objectives = isClinicalState(state) ? CLINICAL_OBJECTIVES : SCENARIO.objectives;
    const missions = isClinicalState(state) ? CLINICAL_MISSIONS : SCENARIO.missions;
    const objective = objectives[p.objectiveId];
    return {
        text: objective?.text ?? (p.pendingTransition ? "Séquence terminée — transition à confirmer." : "Parcours technique terminé."),
        mission: missions[p.missionId] ?? null,
        completed: p.completedObjectiveIds.filter(id => objectives[id]?.mission === p.missionId)
            .map(id => objectives[id].text)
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
