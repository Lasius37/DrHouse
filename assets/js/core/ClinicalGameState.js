import { GameState, createInitialState } from "./GameState.js";
import { prepareClinicalData, validateClinicalState, validateClinicalSavedState, validateClinicalCompatibility } from "./clinicalStateValidation.js";
import { initialClinicalDomain, clinicalEventId, applyClinicalEvent, HypothesesRejectedError,
    canEnterClinicalLocation } from "../systems/ClinicalProgressionSystem.js";
import { CLINICAL_SAVE_CONFIG, CLINICAL_RESOURCES } from "../config/clinicalScenario.js";
import { SaveCodec } from "../systems/SaveCodec.js";
import { SaveManager } from "../systems/SaveManager.js";

export function createClinicalInitialState(group, options = {}) {
    const base = createInitialState(group, options);
    const { metadata, ...domain } = initialClinicalDomain();
    return { ...base, ...domain, metadata: { ...base.metadata, ...metadata } };
}

export function createClinicalCodec(inputData) {
    const data = prepareClinicalData(inputData);
    return new SaveCodec(value => validateClinicalSavedState(value, data),
        { configuration: CLINICAL_SAVE_CONFIG, validateVersions: validateClinicalCompatibility });
}

export class ClinicalGameState extends GameState {
    #data;
    constructor(state, inputData) {
        const data = prepareClinicalData(inputData);
        super(state, { validateState: value => validateClinicalState(value, data),
            validateSnapshot: value => validateClinicalSavedState(value, data) });
        this.#data = data;
    }

    dispatch(action, options = {}) {
        const id = clinicalEventId(action, options), before = this.getSnapshot();
        if (before.appliedEventIds.includes(id)) {
            if (action === "hypotheses" && JSON.stringify([...(options.diseaseIds ?? [])].sort())
                !== JSON.stringify(before.decisions.hypotheses.diseaseIds)) throw new Error("Les hypothèses validées sont immuables.");
            return { applied: false, revision: before.metadata.revision, listenerErrors: [] };
        }
        return this.applyEvent({ id, type: "clinicalAction" }, state => applyClinicalEvent(state, id, this.#data, options));
    }

    submitHypotheses(diseaseIds, location = "office") {
        try { return { accepted: true, ...this.dispatch("hypotheses", { diseaseIds, location }) }; }
        catch (error) {
            if (!(error instanceof HypothesesRejectedError)) throw error;
            return { accepted: false, applied: false, revision: this.getSnapshot().metadata.revision };
        }
    }

    getResource(id, location = null) {
        const state = this.getSnapshot(), definition = CLINICAL_RESOURCES[id];
        if (!Object.hasOwn(CLINICAL_RESOURCES, id) || !state.acquisitions.resourceIds.includes(id)) throw new Error("Ressource C1 non acquise.");
        const read = state.consultedResourceIds.includes(id);
        const physical = !state.progression.pendingDialogueId && !state.progression.pendingTransition
            && definition.location === location && canEnterClinicalLocation(state, location);
        return { id, ...definition, readable: read || physical, consulted: read };
    }

    getPatientRecord() {
        const state = this.getSnapshot();
        if (!state.consultedResourceIds.includes("PAT001_DOSSIER")) throw new Error("Consultez d’abord le dossier en chambre.");
        const references = { ...this.#data.encyclopedia.manifestations, ...this.#data.references.manifestations };
        return structuredClone({ profile: this.#data.patientCase.profile,
            knownIncompatibilities: Object.values(this.#data.patientCase.incompatibilities).filter(value => value.known).map(value => value.dossierText),
            manifestations: Object.fromEntries(state.patientRecord.manifestationIds.map(id => [id, {
                ...references[id], ...this.#data.patientCase.manifestations[id]
            }])) });
    }

    getInterviewTopics() {
        const state = this.getSnapshot();
        if (state.patient === null || state.progression.chapterId !== "C1") return [];
        return Object.entries(this.#data.patientCase.interview).map(([id, value]) => ({ id,
            question: value.question, consulted: state.patientRecord.interviewTopicIds.includes(id) }));
    }

    getInterviewAnswer(id) {
        if (!this.getSnapshot().patientRecord.interviewTopicIds.includes(id)) throw new Error("Sujet non consulté.");
        return this.#data.patientCase.interview[id].answer;
    }

    createCodec() {
        return createClinicalCodec(this.#data);
    }
}

export function createClinicalSaveManager(game, fileHandle, options = {}) {
    if (!(game instanceof ClinicalGameState)) throw new Error("Un état C1 est requis.");
    return new SaveManager(game, fileHandle, { ...options, codec: game.createCodec() });
}
