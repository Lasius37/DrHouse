import { SAVE_FORMAT_CONFIG } from "./saveFormatConfig.js";

export const CLINICAL_VERSIONS = Object.freeze({ game: "0.3.0", saveFormat: "1.1", references: "1.0" });
export const CLINICAL_SAVE_CONFIG = Object.freeze({ ...SAVE_FORMAT_CONFIG, formatVersion: "1.1" });
export const INTERVIEW_MANIFESTATIONS = Object.freeze({
    INT001: Object.freeze(["SYM04", "SYM06", "SYM30"]), INT002: Object.freeze(["SYM05"]),
    INT003: Object.freeze(["SYM03"]), INT004: Object.freeze([]), INT005: Object.freeze([])
});
export const CLINICAL_RESOURCES = Object.freeze({
    PAT001_DOSSIER: Object.freeze({ title: "Dossier du patient", location: "ward", category: "medicalFile" }),
    ENCYCLOPEDIA: Object.freeze({ title: "Encyclopédie médicale", location: "library", category: "medicalBooks" }),
    ANALYSIS_GUIDE: Object.freeze({ title: "Guide des analyses", location: "laboratory", category: "medicalBooks" })
});
export const CLINICAL_OBJECTIVES = Object.freeze({
    WELCOME: Object.freeze({ chapter: "P", mission: "P_WELCOME", location: "reception", text: "Terminer le dialogue d’accueil." }),
    PATIENT: Object.freeze({ chapter: "P", mission: "P_PATIENT", location: "office", text: "Confirmer PAT001 au QG." }),
    C1_DOSSIER: Object.freeze({ chapter: "C1", mission: "C1_RECORD", location: "ward", text: "Consulter le dossier en chambre." }),
    C1_DOCUMENTATION: Object.freeze({ chapter: "C1", mission: "C1_RESEARCH", text: "Consulter les ouvrages de référence." }),
    C1_HYPOTHESES: Object.freeze({ chapter: "C1", mission: "C1_REASONING", location: "office", text: "Valider trois hypothèses au QG." }),
    C1_CONCLUSION: Object.freeze({ chapter: "C1", mission: "C1_REASONING", location: "office", text: "Écouter la conclusion de Dr Maison." })
});

export function initialClinicalProgression() {
    return { chapterId: "P", missionId: "P_WELCOME", objectiveId: "WELCOME",
        completedChapterIds: [], completedMissionIds: [], completedObjectiveIds: [],
        pendingTransition: null, pendingDialogueId: null };
}
