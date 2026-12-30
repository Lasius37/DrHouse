import { EventBus } from "./EventBus.js";
import { initialProgression } from "../config/technicalScenario.js";
import {
    createInitialVersions, hasExactKeys, validateGameState, validateSavedState
} from "./stateValidation.js";

export { validateGameState, validateSavedState } from "./stateValidation.js";

function assertValidation(validator, state) {
    const result = validator(state);
    if (result === false || result?.then) {
        Promise.resolve(result).catch(() => {});
        throw new Error("Le validateur d’état doit être synchrone et accepter l’état.");
    }
}

export function createInitialState(group, options = {}) {
    const state = {
        metadata: {
            gameId: options.gameId ?? crypto.randomUUID(),
            createdAt: options.createdAt ?? new Date().toISOString(),
            revision: 1, status: "inProgress", savedAt: null
        },
        versions: createInitialVersions(),
        group: structuredClone(group),
        patient: null,
        progression: initialProgression(),
        world: { discoveredLocationIds: [], lastLocationId: null },
        acquisitions: { rightIds: [], resourceIds: [], clueIds: [], itemIds: [], sampleTypeIds: [] },
        consultedResourceIds: [], journal: [], appliedEventIds: [],
        decisions: {}, results: [], medicalTime: { consumedHours: 0, frozenHours: null },
        outcome: null
    };
    validateGameState(state);
    return state;
}

function preserveIdentity(before, after) {
    for (const key of ["gameId", "createdAt", "revision", "savedAt"]) {
        if (after.metadata?.[key] !== before.metadata[key]) {
            throw new Error(`Modification interdite des métadonnées : ${key}.`);
        }
    }
    if (after.group?.name !== before.group.name) {
        throw new Error("Le nom du groupe est immuable.");
    }
    if (before.patient !== null && (after.patient?.id !== before.patient.id
        || after.patient?.difficulty !== before.patient.difficulty
        || after.versions?.scenario?.id !== before.versions.scenario.id
        || after.versions?.scenario?.version !== before.versions.scenario.version)) {
        throw new Error("Le patient confirmé est immuable.");
    }
    if (JSON.stringify(after.appliedEventIds) !== JSON.stringify(before.appliedEventIds)) {
        throw new Error("Les événements appliqués sont gérés par GameState.");
    }
    const lists = [
        [before.consultedResourceIds, after.consultedResourceIds],
        [before.world.discoveredLocationIds, after.world?.discoveredLocationIds],
        ...["completedChapterIds", "completedMissionIds", "completedObjectiveIds"]
            .map(key => [before.progression[key], after.progression?.[key]]),
        ...Object.keys(before.acquisitions).map(key => [before.acquisitions[key], after.acquisitions?.[key]])
    ];
    if (before.patientRecord) for (const key of ["manifestationIds", "interviewTopicIds"]) {
        lists.push([before.patientRecord[key], after.patientRecord?.[key]]);
    }
    if (before.decisions.hypotheses && JSON.stringify(before.decisions.hypotheses) !== JSON.stringify(after.decisions?.hypotheses)) {
        throw new Error("Les hypothèses validées sont immuables.");
    }
    for (const [previous, next] of lists) {
        if (!Array.isArray(next) || !previous.every(id => next.includes(id))) {
            throw new Error("Une acquisition ou progression définitive ne peut pas être retirée.");
        }
    }
    if (!Array.isArray(after.journal) || after.journal.length < before.journal.length
        || before.journal.some((entry, index) => {
            const next = after.journal[index];
            return entry.id !== next?.id || entry.chapterId !== next?.chapterId
                || entry.text !== next?.text || JSON.stringify(entry.resourceIds) !== JSON.stringify(next?.resourceIds);
        })) {
        throw new Error("Le journal définitif ne peut pas être réécrit.");
    }
}

export class GameState {
    #state;
    #applying = false;
    #events = new EventBus();
    #validateState;
    #validateSnapshot;

    constructor(state, { validateState = validateGameState, validateSnapshot = validateSavedState } = {}) {
        if (typeof validateState !== "function" || typeof validateSnapshot !== "function") throw new Error("Contrat d’état invalide.");
        this.#validateState = validateState;
        this.#validateSnapshot = validateSnapshot;
        assertValidation(this.#validateState, state);
        this.#state = structuredClone(state);
    }

    getSnapshot() {
        return structuredClone(this.#state);
    }

    subscribe(listener) {
        return this.#events.on("stateChanged", listener);
    }

    applyEvent(event, updateState) {
        if (this.#applying) throw new Error("Une modification de partie est déjà en cours.");
        if (this.#state.metadata.status === "completed") {
            throw new Error("La partie terminée est en lecture seule.");
        }
        if (!hasExactKeys(event, ["id", "type"])
            || typeof event.id !== "string" || !event.id.trim()
            || typeof event.type !== "string" || !event.type.trim()
            || typeof updateState !== "function") {
            throw new Error("Événement définitif invalide.");
        }
        const { id, type } = event;
        if (this.#state.appliedEventIds.includes(id)) {
            return { applied: false, revision: this.#state.metadata.revision, listenerErrors: [] };
        }
        this.#applying = true;
        try {
            const candidate = this.getSnapshot();
            const result = updateState(candidate);
            if (result?.then) {
                // Une promesse rejetée ne doit pas produire d'erreur globale non gérée.
                Promise.resolve(result).catch(() => {});
                throw new Error("La modification de l'état doit être synchrone.");
            }
            preserveIdentity(this.#state, candidate);
            candidate.metadata.revision++;
            candidate.appliedEventIds.push(id);
            assertValidation(this.#validateState, candidate);
            // Une copie détache l'état interne de toute référence gardée par le producteur.
            this.#state = structuredClone(candidate);
            const revision = this.#state.metadata.revision;
            const listenerErrors = this.#events.emit("stateChanged", Object.freeze({ id, type, revision }));
            return { applied: true, revision, listenerErrors };
        } finally {
            this.#applying = false;
        }
    }

    createSaveSnapshot(savedAt = new Date().toISOString()) {
        const snapshot = this.getSnapshot();
        snapshot.metadata.savedAt = savedAt;
        assertValidation(this.#validateSnapshot, snapshot);
        return snapshot;
    }
}
