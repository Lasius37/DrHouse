import { GameState, validateSavedState } from "../core/GameState.js";
import { SAVE_FORMAT_CONFIG as CONFIG } from "../config/saveFormatConfig.js";
import { SaveCodec } from "./SaveCodec.js";
import { SaveManager } from "./SaveManager.js";
import { buildPatientFileName } from "./NewGameService.js";
import { validateTechnicalProgression, canEnterLocation, getCurrentObjective } from "./ProgressionSystem.js";

const previews = new WeakMap();

export class SavePreviewChangedError extends Error {
    constructor() {
        super("Le fichier a changé depuis sa vérification. Choisissez-le à nouveau.");
        this.name = "SavePreviewChangedError";
    }
}

export class SaveAccessDeniedError extends Error {
    constructor(cause) {
        super("L'autorisation d'écriture est nécessaire pour reprendre cette partie.", { cause });
        this.name = "SaveAccessDeniedError";
    }
}

async function readFileText(handle) {
    if (handle?.kind !== "file" || typeof handle.name !== "string"
        || !handle.name.toLowerCase().endsWith(".drmaison")) {
        throw new Error("Choisissez un fichier de partie .drmaison.");
    }
    const file = await handle.getFile();
    if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > CONFIG.maxFileBytes) {
        throw new Error("Le fichier de partie est vide ou trop volumineux.");
    }
    return file.text();
}

function resumeLocation(state) {
    if (state.progression.pendingDialogueId) {
        const required = getCurrentObjective(state).location;
        if (canEnterLocation(state, required)) return required;
    }
    const location = state.world.lastLocationId;
    return ["reception", "office"].includes(location)
        && state.world.discoveredLocationIds.includes(location)
        && canEnterLocation(state, location) ? location : "reception";
}

function validatePrototypeProgression(state) {
    validateTechnicalProgression(state);
}

export async function inspectSaveFile(fileHandle, profile = null) {
    const content = await readFileText(fileHandle);
    const state = await (profile ? profile.createCodec() : new SaveCodec(validateSavedState)).decode(content);
    if (!profile) validatePrototypeProgression(state);
    const targetName = buildPatientFileName(state, fileHandle.name);
    if (state.patient === null && targetName === fileHandle.name) {
        throw new Error("Le nom du fichier ne correspond pas à un patient non attribué.");
    }
    const summary = Object.freeze({
        fileName: fileHandle.name,
        groupName: state.group.name,
        className: state.group.className,
        memberCount: state.group.memberCount,
        patientId: state.patient?.id ?? null,
        difficulty: state.patient?.difficulty ?? null,
        chapterId: state.progression.chapterId,
        savedAt: state.metadata.savedAt,
        status: state.metadata.status,
        patientRenamePending: state.patient !== null && targetName !== fileHandle.name
    });
    const preview = Object.freeze({ summary });
    previews.set(preview, { fileHandle, state, content, profile });
    return preview;
}

export async function prepareLoadedSession(preview) {
    const inspected = previews.get(preview);
    if (!inspected) throw new Error("Le fichier doit être vérifié avant reprise.");
    const { fileHandle, state, content, profile } = inspected;
    if (state.metadata.status === "inProgress") {
        try {
            // Appel depuis le bouton Reprendre, avant toute lecture asynchrone.
            if (typeof fileHandle.requestPermission !== "function"
                || await fileHandle.requestPermission({ mode: "readwrite" }) !== "granted") {
                throw new Error("Autorisation refusée.");
            }
        } catch (error) { throw new SaveAccessDeniedError(error); }
    }
    if (await readFileText(fileHandle) !== content) throw new SavePreviewChangedError();
    const gameState = profile ? profile.createGameState(state) : new GameState(state);
    const saveManager = profile ? profile.createSaveManager(gameState, fileHandle) : new SaveManager(gameState, fileHandle);
    try { await saveManager.initialize(); }
    catch (error) { saveManager.dispose(); throw error; }
    return {
        gameState, saveManager, fileHandle, fileName: fileHandle.name,
        directoryHandle: null,
        resumeLocationId: profile ? profile.resolveLocation(state) : resumeLocation(state),
        needsPatientRename: preview.summary.patientRenamePending
    };
}

export async function findSaveDirectory(selectedDirectory, fileHandle) {
    if (selectedDirectory?.kind !== "directory") throw new Error("Choisissez le dossier de sauvegarde.");
    const candidates = [selectedDirectory];
    for (const path of [["Sauvegardes"], ["Dr Maison", "Sauvegardes"]]) {
        try {
            let directory = selectedDirectory;
            for (const name of path) directory = await directory.getDirectoryHandle(name);
            candidates.push(directory);
        } catch (error) {
            if (!["NotFoundError", "TypeMismatchError"].includes(error.name)) throw error;
        }
    }
    for (const directory of candidates) {
        try {
            const candidate = await directory.getFileHandle(fileHandle.name);
            if (await candidate.isSameEntry(fileHandle)) return directory;
        } catch (error) {
            if (!["NotFoundError", "TypeMismatchError"].includes(error.name)) throw error;
        }
    }
    throw new Error("Le dossier choisi ne contient pas le fichier de cette partie.");
}
