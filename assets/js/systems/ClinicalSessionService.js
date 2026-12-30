import { ClinicalGameState, createClinicalInitialState, createClinicalSaveManager, createClinicalCodec } from "../core/ClinicalGameState.js";
import { prepareClinicalData } from "../core/clinicalStateValidation.js";
import { resolveClinicalResumeLocation } from "./ClinicalProgressionSystem.js";
import { prepareNewGame } from "./NewGameService.js";
import { inspectSaveFile } from "./LoadGameService.js";
import { confirmPatient } from "./PatientConfirmationService.js";

export const isClinicalSession = session => session?.gameState instanceof ClinicalGameState;

export function prepareClinicalGame(group, directory, inputData, options = {}) {
    const data = prepareClinicalData(inputData);
    return prepareNewGame(group, directory, options, {
        createGameState: (value, settings) => new ClinicalGameState(createClinicalInitialState(value, settings), data),
        createSaveManager: createClinicalSaveManager
    });
}

export function inspectClinicalSaveFile(fileHandle, inputData) {
    const data = prepareClinicalData(inputData);
    return inspectSaveFile(fileHandle, { createCodec: () => createClinicalCodec(data),
        createGameState: state => new ClinicalGameState(state, data), createSaveManager: createClinicalSaveManager,
        resolveLocation: resolveClinicalResumeLocation });
}

export function confirmClinicalPatient(session, location) {
    if (!isClinicalSession(session)) throw new Error("Une session C1 est requise.");
    return confirmPatient(session, location, () => session.gameState.dispatch("confirmPatient", { location }));
}

export function performClinicalProgression(session, action, location) {
    const commands = { BEGIN_WELCOME: "welcomeStart", WELCOME: "welcomeComplete", C1_CONCLUSION: "conclude" };
    if (action === "TRANSITION") return session.gameState.dispatch("enterC1");
    if (Object.hasOwn(commands, action)) return session.gameState.dispatch(commands[action], { location });
    throw new Error("Action d’interface C1 indisponible.");
}
