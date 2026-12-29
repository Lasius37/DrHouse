import { TECHNICAL_SCENARIO as SCENARIO, initialProgression } from "../config/technicalScenario.js";
import { consultationEntry } from "../config/resources.js";

function normalized(value) {
    if (Array.isArray(value)) return value.map(normalized);
    if (value !== null && typeof value === "object") {
        return Object.fromEntries(Object.keys(value).sort().map(key => [key, normalized(value[key])]));
    }
    return value;
}
const same = (a, b) => JSON.stringify(normalized(a)) === JSON.stringify(normalized(b));
const add = (list, id) => { if (!list.includes(id)) list.push(id); };
const eventId = action => action === "PATIENT" ? "patient.confirm:PAT001" : `progress:${action}`;

export function canEnterLocation(state, location) {
    return state.metadata.status === "inProgress" && (location === "reception"
        || (location === "office" && state.acquisitions.rightIds.includes("ACCESS_QG")));
}

function setObjective(state, id) {
    state.progression.objectiveId = id;
    state.progression.missionId = id === null ? null : SCENARIO.objectives[id].mission;
}

function record(state, id, text, resourceIds = []) {
    state.journal.push({ id, chapterId: state.progression.chapterId, text, resourceIds });
}

// Mutation pure, appelée dans l'unique transaction GameState de l'action.
export function applyProgressionEffects(state, action) {
    const p = state.progression;
    if (action.startsWith("BEGIN_")) {
        p.pendingDialogueId = action.slice(6);
        const location = SCENARIO.objectives[p.pendingDialogueId].location;
        add(state.world.discoveredLocationIds, location);
        state.world.lastLocationId = location;
        return;
    }
    const effect = SCENARIO.effects[action];
    if (!effect) throw new Error("Action de progression inconnue.");
    p.pendingDialogueId = null;
    if (action !== "TRANSITION") add(p.completedObjectiveIds, action);
    if (effect.chapter) { p.chapterId = effect.chapter; p.pendingTransition = null; }
    if (effect.completedMission) add(p.completedMissionIds, effect.completedMission);
    if (effect.completedChapter) add(p.completedChapterIds, effect.completedChapter);
    if (effect.right) add(state.acquisitions.rightIds, effect.right);
    if (effect.resource) add(state.acquisitions.resourceIds, effect.resource);
    if (effect.location) {
        add(state.world.discoveredLocationIds, effect.location);
        state.world.lastLocationId = effect.location;
    }
    setObjective(state, effect.nextObjective);
    if (effect.transitionTo) p.pendingTransition = { fromChapterId: p.chapterId, toChapterId: effect.transitionTo };
    if (effect.completed) {
        state.metadata.status = "completed";
        state.outcome = { kind: "technicalCompletion" };
    }
    record(state, effect.journalId, effect.journalText, effect.resource ? [effect.resource] : []);
}

export function assertProgressionAction(state, action, location) {
    validateTechnicalProgression(state);
    if (state.metadata.status !== "inProgress") throw new Error("Partie en lecture seule.");
    if (action === "TRANSITION") {
        if (!state.progression.pendingTransition) throw new Error("Aucune transition en attente.");
        return;
    }
    const objective = action.replace(/^BEGIN_/, "");
    if (!SCENARIO.objectives[objective] || state.progression.pendingTransition
        || state.progression.objectiveId !== objective
        || SCENARIO.objectives[objective].location !== location
        || !canEnterLocation(state, location)) throw new Error("Action indisponible pour l’objectif courant.");
    if (objective !== "PATIENT" && !action.startsWith("BEGIN_")
        && state.progression.pendingDialogueId !== objective) throw new Error("Dialogue obligatoire non commencé.");
}

export function performProgressionAction(gameState, action, location) {
    const before = gameState.getSnapshot();
    const id = eventId(action);
    // Une action acquise ne rejoue jamais ses conséquences, même après reprise.
    if (before.appliedEventIds.includes(id)) return { applied: false, revision: before.metadata.revision };
    if (action === "PATIENT") throw new Error("Utiliser la confirmation explicite du patient.");
    assertProgressionAction(before, action, location);
    return gameState.applyEvent({ id, type: "progressionValidated" }, state => {
        applyProgressionEffects(state, action);
        validateTechnicalProgression(state, action);
    });
}

export function discoverLocation(gameState, location) {
    const before = gameState.getSnapshot();
    if (!canEnterLocation(before, location) || before.progression.pendingTransition
        || before.progression.pendingDialogueId) throw new Error("Lieu actuellement inaccessible.");
    if (before.world.discoveredLocationIds.includes(location)) return;
    gameState.applyEvent({ id: `location:${location}`, type: "locationDiscovered" }, state => {
        add(state.world.discoveredLocationIds, location);
        state.world.lastLocationId = location;
    });
}

// Contrôle du parcours enregistré, sans reconstruire ni corriger la sauvegarde.
export function validateTechnicalProgression(state, pendingAction = null) {
    const completed = state.progression.completedObjectiveIds;
    const sequence = ["WELCOME", "PATIENT", "NOTE", "CONCLUDE"];
    if (!same(completed, sequence.slice(0, completed.length)) || completed.length > 4) {
        throw new Error("progression technique incohérente : ordre des objectifs.");
    }
    const expected = { progression: initialProgression(), acquisitions: { rightIds: [], resourceIds: [] },
        world: { discoveredLocationIds: [], lastLocationId: null }, journal: [],
        metadata: { status: "inProgress" }, outcome: null };
    for (const action of completed) {
        if (action === "NOTE") applyProgressionEffects(expected, "TRANSITION");
        applyProgressionEffects(expected, action);
    }
    const transitioned = completed.length === 2 && state.progression.pendingTransition === null;
    if (transitioned) applyProgressionEffects(expected, "TRANSITION");
    const dialogue = state.progression.pendingDialogueId;
    if (dialogue !== null) {
        if (!["WELCOME", "NOTE", "CONCLUDE"].includes(dialogue)
            || expected.progression.objectiveId !== dialogue || expected.progression.pendingTransition) {
            throw new Error("progression technique incohérente : dialogue.");
        }
        expected.progression.pendingDialogueId = dialogue;
    }
    const ids = [...state.appliedEventIds, ...(pendingAction ? [eventId(pendingAction)] : [])];
    const requiredIds = completed.flatMap(action => action === "PATIENT"
        ? [eventId(action)] : [eventId(`BEGIN_${action}`), eventId(action)]);
    if (completed.length > 2 || transitioned) requiredIds.push(eventId("TRANSITION"));
    if (dialogue) requiredIds.push(eventId(`BEGIN_${dialogue}`));
    const progressIds = ids.filter(id => id.startsWith("progress:") || id === eventId("PATIENT"));
    const readEntries = state.journal.filter(entry => entry.id.startsWith("READ:"));
    const reads = state.consultedResourceIds;
    const readIndex = state.journal.findIndex(entry => entry.id === "READ:D04_TEST_NOTE");
    const acquiredIndex = state.journal.findIndex(entry => entry.id === "NOTE_ACQUIRED");
    const endIndex = state.journal.findIndex(entry => entry.id === "TECHNICAL_END");
    if (reads.some(id => id !== "D04_TEST_NOTE" || !state.acquisitions.resourceIds.includes(id))
        || !same(readEntries, reads.map(consultationEntry))
        || reads.some(id => !ids.includes(`resource.read:${id}`))
        || ids.filter(id => id.startsWith("resource.read:")).some(id => !reads.includes(id.slice(14)))
        || (readIndex >= 0 && (readIndex <= acquiredIndex || (endIndex >= 0 && readIndex > endIndex)))) {
        throw new Error("progression technique incohérente : consultations.");
    }
    if (!same(state.progression, expected.progression)
        || !same(state.acquisitions.rightIds, expected.acquisitions.rightIds)
        || !same(state.acquisitions.resourceIds, expected.acquisitions.resourceIds)
        || ["clueIds", "itemIds", "sampleTypeIds"].some(key => state.acquisitions[key].length)
        || Boolean(state.patient) !== completed.includes("PATIENT")
        || state.metadata.status !== expected.metadata.status
        || !same(state.outcome, expected.outcome)
        || !same(state.journal.filter(entry => !entry.id.startsWith("READ:")), expected.journal)
        || requiredIds.some(id => !ids.includes(id))
        || progressIds.some(id => !requiredIds.includes(id))
        || (completed.length > 0 && !state.world.discoveredLocationIds.includes("reception"))
        || (completed.includes("PATIENT") && !state.world.discoveredLocationIds.includes("office"))) {
        throw new Error("progression technique incohérente : état ou événements.");
    }
}

export function getCurrentObjective(state) {
    return SCENARIO.objectives[state.progression.objectiveId] ?? null;
}
