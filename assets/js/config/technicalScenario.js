// Parcours de vérification du socle ; aucun contenu clinique.
export const TECHNICAL_VERSIONS = Object.freeze({ game: "0.2.0" });
export const TECHNICAL_SCENARIO = Object.freeze({
    objectives: Object.freeze({
        WELCOME: Object.freeze({ chapter: "P", mission: "P_WELCOME", location: "reception",
            text: "Terminer le dialogue d’accueil.",
            help: "Approchez du PNJ avant d’interagir. Espace ou le clic ouvre l’échange ; Continuer fait avancer les répliques.",
            lines: Object.freeze(["Bienvenue dans le parcours technique de Dr Maison.",
                "Ce parcours vérifie les objectifs et la sauvegarde. Il ne constitue pas une enquête médicale.",
                "Terminez cet échange pour obtenir l’accès au QG."]) }),
        PATIENT: Object.freeze({ chapter: "P", mission: "P_PATIENT", location: "office",
            text: "Confirmer PAT001 au QG.",
            help: "Un passage autorisé permet de changer de pièce. Au QG, la fiche demande une sélection puis une confirmation explicite ; ce choix est définitif." }),
        NOTE: Object.freeze({ chapter: "D04_TEST", mission: "TEST_ACQUISITION", location: "reception",
            text: "Récupérer la note d’essai auprès du PNJ de l’accueil.",
            help: "L’objectif indique le lieu de l’interaction attendue. Une acquisition validée est conservée ; répéter l’action ne la duplique pas.",
            lines: Object.freeze(["Note d’essai : cette ressource sert uniquement à vérifier l’acquisition et sa sauvegarde.",
                "Continuer ajoute la note à vos acquis, une seule fois."]) }),
        CONCLUDE: Object.freeze({ chapter: "D04_TEST", mission: "TEST_ACQUISITION", location: "office",
            text: "Terminer le dialogue technique au QG.",
            help: "Terminez chaque réplique de l’échange. Le dernier bouton attend la vérification de la sauvegarde ; en cas d’erreur, utilisez Réessayer.",
            lines: Object.freeze(["La note d’essai a été acquise. Le parcours technique arrive à son terme.",
                "Continuer termine cette partie d’essai et ouvre sa consultation. Aucun verdict médical n’est produit."]) })
    }),
    missions: Object.freeze({ P_WELCOME: "Prise en main", P_PATIENT: "Attribution du cas", TEST_ACQUISITION: "Acquisition d’essai" }),
    note: Object.freeze({ id: "D04_TEST_NOTE", text: "Note factice de vérification du socle de progression." }),
    effects: Object.freeze({
        WELCOME: Object.freeze({ nextObjective: "PATIENT", completedMission: "P_WELCOME",
            right: "ACCESS_QG", location: "reception", journalId: "WELCOME_DONE",
            journalText: "Dialogue d’accueil terminé ; accès au QG acquis." }),
        PATIENT: Object.freeze({ nextObjective: null, completedMission: "P_PATIENT", completedChapter: "P",
            transitionTo: "D04_TEST", journalId: "PAT001_CONFIRMED",
            journalText: "Cas PAT001 confirmé au QG — difficulté intermédiaire." }),
        TRANSITION: Object.freeze({ chapter: "D04_TEST", nextObjective: "NOTE", journalId: "TEST_ENTERED",
            journalText: "Début de la séquence de vérification technique." }),
        NOTE: Object.freeze({ nextObjective: "CONCLUDE", resource: "D04_TEST_NOTE", location: "reception",
            journalId: "NOTE_ACQUIRED", journalText: "Note d’essai acquise à l’accueil." }),
        CONCLUDE: Object.freeze({ nextObjective: null, completedMission: "TEST_ACQUISITION",
            completedChapter: "D04_TEST", location: "office", completed: true,
            journalId: "TECHNICAL_END", journalText: "Parcours technique terminé, sans verdict médical." })
    })
});

export function initialProgression() {
    return { chapterId: "P", missionId: "P_WELCOME", objectiveId: "WELCOME",
        completedChapterIds: [], completedMissionIds: [], completedObjectiveIds: [],
        pendingTransition: null, pendingDialogueId: null };
}
