import { performProgressionAction } from "./ProgressionSystem.js";
import { buildPatientFileName } from "./NewGameService.js";
import { isClinicalSession, performClinicalProgression } from "./ClinicalSessionService.js";

export async function persistProgression(session, action = null, location = null) {
    const manager = session.saveManager;
    // Un réessai vient du bouton : il peut renouveler l'autorisation native.
    if (manager.getStatus().state === "error") {
        const directory = session.directoryHandle;
        if (directory && await directory.queryPermission({ mode: "readwrite" }) !== "granted"
            && await directory.requestPermission({ mode: "readwrite" }) !== "granted") {
            throw new Error("Autorisation du dossier refusée.");
        }
        const handle = manager.getFileHandle();
        if (await handle.requestPermission({ mode: "readwrite" }) !== "granted") {
            throw new Error("Autorisation d’écriture refusée.");
        }
    }
    if (action) {
        if (isClinicalSession(session)) performClinicalProgression(session, action, location);
        else performProgressionAction(session.gameState, action, location);
    }
    try {
        if (manager.getStatus().state === "error") await manager.retry();
        else await manager.flush();
    } finally {
        session.fileHandle = manager.getFileHandle();
        session.fileName = session.fileHandle.name;
        session.needsPatientRename = session.gameState.getSnapshot().patient !== null
            && buildPatientFileName(session.gameState.getSnapshot(), session.fileName) !== session.fileName;
    }
}
