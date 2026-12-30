import { buildPatientFileName } from "./NewGameService.js";
import { assertProgressionAction, applyProgressionEffects, validateTechnicalProgression } from "./ProgressionSystem.js";

export async function confirmPatient(session, locationId, applyConfirmation = null) {
    if (locationId !== "office") throw new Error("Le patient doit être confirmé au QG.");
    if (!session?.directoryHandle || !session.gameState || !session.saveManager) {
        throw new Error("Le dossier de sauvegarde doit être disponible pour confirmer le patient.");
    }
    buildPatientFileName(session.gameState.getSnapshot(), session.fileHandle.name);
    // Appelé depuis le bouton de confirmation : la demande reste une action utilisateur.
    if (await session.directoryHandle.queryPermission({ mode: "readwrite" }) !== "granted"
        && await session.directoryHandle.requestPermission({ mode: "readwrite" }) !== "granted") {
        throw new Error("L'autorisation d'écriture du dossier est nécessaire.");
    }
    try {
        const before = session.gameState.getSnapshot();
        if (before.patient === null) {
            if (applyConfirmation) applyConfirmation();
            else {
                assertProgressionAction(before, "PATIENT", locationId);
                session.gameState.applyEvent({ id: "patient.confirm:PAT001", type: "patientConfirmed" }, state => {
                    state.patient = { id: "PAT001", difficulty: "intermediate" };
                    state.versions.scenario = { id: "PAT001", version: 6 };
                    state.world.discoveredLocationIds = [...new Set([
                        ...state.world.discoveredLocationIds, "reception", "office"
                    ])];
                    state.world.lastLocationId = "office";
                    applyProgressionEffects(state, "PATIENT");
                    validateTechnicalProgression(state, "PATIENT");
                });
            }
        } else if (before.patient.id !== "PAT001" || before.patient.difficulty !== "intermediate") {
            throw new Error("Un autre patient est déjà confirmé.");
        }
        const manager = session.saveManager;
        if (manager.getStatus().state === "error") await manager.retry();
        else await manager.flush();
        const current = manager.getFileHandle();
        const target = buildPatientFileName(session.gameState.getSnapshot(), current.name);
        if (target !== current.name) await manager.renameFile(session.directoryHandle, target);
        await manager.flush();
        return session.gameState.getSnapshot().patient;
    } finally {
        session.fileHandle = session.saveManager.getFileHandle();
        session.fileName = session.fileHandle.name;
        session.needsPatientRename = session.gameState.getSnapshot().patient !== null
            && buildPatientFileName(session.gameState.getSnapshot(), session.fileName) !== session.fileName;
    }
}
