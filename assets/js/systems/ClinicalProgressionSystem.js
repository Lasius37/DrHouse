import { CLINICAL_VERSIONS, CLINICAL_OBJECTIVES, CLINICAL_RESOURCES,
    INTERVIEW_MANIFESTATIONS, initialClinicalProgression } from "../config/clinicalScenario.js";

const add = (list, ...ids) => { for (const id of ids) if (!list.includes(id)) list.push(id); };
const requireAction = condition => { if (!condition) throw new Error("Action indisponible dans la progression C1."); };
const complete = (state, id) => add(state.progression.completedObjectiveIds, id);
function objective(state, id) {
    state.progression.objectiveId = id;
    state.progression.missionId = id ? CLINICAL_OBJECTIVES[id].mission : null;
}
function record(state, id, text, resourceIds = []) {
    state.journal.push({ id, chapterId: state.progression.chapterId, text, resourceIds });
}
function at(state, location) {
    add(state.world.discoveredLocationIds, location);
    state.world.lastLocationId = location;
}

export function initialClinicalDomain() {
    return { versions: { ...CLINICAL_VERSIONS, scenario: { id: "C1_ENTRY", version: 1 } },
        patient: null, progression: initialClinicalProgression(),
        world: { discoveredLocationIds: [], lastLocationId: null },
        acquisitions: { rightIds: [], resourceIds: [], clueIds: [], itemIds: [], sampleTypeIds: [] },
        patientRecord: { manifestationIds: [], interviewTopicIds: [] },
        consultedResourceIds: [], decisions: { hypotheses: null }, journal: [],
        metadata: { status: "inProgress" }, results: [], medicalTime: { consumedHours: 0, frozenHours: null }, outcome: null };
}

export function canEnterClinicalLocation(state, location) {
    if (state.metadata.status !== "inProgress") return false;
    if (location === "reception") return true;
    if (location === "office") return state.acquisitions.rightIds.includes("ACCESS_QG");
    if (state.progression.chapterId !== "C1") return false;
    if (location === "ward") return state.acquisitions.rightIds.includes("ACCESS_WARD");
    return ["library", "laboratory"].includes(location) && state.acquisitions.rightIds.includes("RESEARCH_C1");
}

export function resolveClinicalResumeLocation(state) {
    const required = state.progression.pendingDialogueId === "WELCOME" ? "reception"
        : state.progression.pendingDialogueId === "C1_CONCLUSION" ? "office" : null;
    if (required && canEnterClinicalLocation(state, required)) return required;
    const last = state.world.lastLocationId;
    if (state.world.discoveredLocationIds.includes(last) && canEnterClinicalLocation(state, last)) return last;
    return canEnterClinicalLocation(state, "office") ? "office" : "reception";
}

export function checkClinicalHypotheses(data, diseaseIds) {
    const internal = data.patientInternal;
    return Array.isArray(diseaseIds) && diseaseIds.length === internal.parameters.requiredHypothesisCount
        && new Set(diseaseIds).size === diseaseIds.length
        && diseaseIds.every(id => typeof id === "string" && Object.hasOwn(data.encyclopedia.diseases, id)
            && internal.hypotheses[id]?.acceptableInC1 === true)
        && diseaseIds.includes(internal.parameters.truth.diseaseId);
}

export class HypothesesRejectedError extends Error {
    constructor() { super("Ces trois hypothèses ne peuvent pas être validées. Réexaminez votre sélection."); this.name = "HypothesesRejectedError"; }
}

export function clinicalEventId(action, { resourceId, topicId, location } = {}) {
    const ids = { welcomeStart: "entry:welcome:start", welcomeComplete: "entry:welcome:complete",
        confirmPatient: "patient.confirm:PAT001", enterC1: "transition:P:C1", observe: "patient:observe",
        measure: "patient:measure", hypotheses: "decision:C1:hypotheses", conclude: "dialogue:C1:complete" };
    if (Object.hasOwn(ids, action)) return ids[action];
    if (action === "read" && Object.hasOwn(CLINICAL_RESOURCES, resourceId)) return `resource.read:${resourceId}`;
    if (action === "interview" && Object.hasOwn(INTERVIEW_MANIFESTATIONS, topicId)) return `interview:${topicId}`;
    if (action === "discover" && ["reception", "office", "ward", "library", "laboratory"].includes(location)) return `location:${location}`;
    throw new Error("Événement C1 inconnu.");
}

// Réducteur commun à l'action réelle et au contrôle de sa trace enregistrée.
export function applyClinicalEvent(state, id, data, { location = null, diseaseIds = null } = {}, replay = false) {
    const p = state.progression;
    const setLocation = required => {
        requireAction(replay || location === required);
        requireAction(canEnterClinicalLocation(state, required));
        at(state, required);
    };
    const freeC1 = () => requireAction(p.chapterId === "C1" && !p.pendingTransition
        && !p.pendingDialogueId && state.decisions.hypotheses === null);
    const acquire = mode => add(state.patientRecord.manifestationIds,
        ...Object.keys(data.patientCase.manifestations).filter(key => data.patientCase.manifestations[key].obtainedBy === mode));
    if (id.startsWith("location:")) {
        requireAction(!p.pendingDialogueId && !p.pendingTransition);
        const destination = id.slice(9);
        requireAction(!state.world.discoveredLocationIds.includes(destination));
        setLocation(destination); return;
    }
    if (id === "entry:welcome:start") {
        requireAction(p.objectiveId === "WELCOME" && p.pendingDialogueId === null);
        setLocation("reception"); p.pendingDialogueId = "WELCOME"; return;
    }
    if (id === "entry:welcome:complete") {
        requireAction(p.objectiveId === "WELCOME" && p.pendingDialogueId === "WELCOME");
        setLocation("reception"); p.pendingDialogueId = null;
        complete(state, "WELCOME"); add(p.completedMissionIds, "P_WELCOME");
        add(state.acquisitions.rightIds, "ACCESS_QG"); objective(state, "PATIENT");
        record(state, id, "Dialogue d’accueil terminé ; accès au QG acquis."); return;
    }
    if (id === "patient.confirm:PAT001") {
        requireAction(p.objectiveId === "PATIENT" && !p.pendingDialogueId && state.patient === null);
        setLocation("office"); state.patient = { id: "PAT001", difficulty: "intermediate" };
        state.versions.scenario = { id: "PAT001", version: 6 };
        add(state.acquisitions.resourceIds, "PAT001_DOSSIER"); add(state.acquisitions.rightIds, "ACCESS_WARD");
        complete(state, "PATIENT"); add(p.completedMissionIds, "P_PATIENT"); add(p.completedChapterIds, "P");
        objective(state, null); p.pendingTransition = { fromChapterId: "P", toChapterId: "C1" };
        record(state, id, "Cas PAT001 confirmé ; dossier attribué, première consultation en chambre.", ["PAT001_DOSSIER"]); return;
    }
    if (id === "transition:P:C1") {
        requireAction(p.pendingTransition?.fromChapterId === "P" && p.pendingTransition.toChapterId === "C1");
        p.pendingTransition = null; p.chapterId = "C1"; objective(state, "C1_DOSSIER");
        record(state, id, "Début de C1 — première investigation."); return;
    }
    if (id.startsWith("resource.read:")) {
        freeC1();
        const resourceId = id.slice(14), resource = CLINICAL_RESOURCES[resourceId];
        requireAction(Boolean(resource) && !state.consultedResourceIds.includes(resourceId));
        setLocation(resource.location);
        if (resourceId === "PAT001_DOSSIER") {
            requireAction(p.objectiveId === "C1_DOSSIER" && state.acquisitions.resourceIds.includes(resourceId));
            acquire("read"); complete(state, "C1_DOSSIER"); add(p.completedMissionIds, "C1_RECORD");
            add(state.acquisitions.rightIds, "RESEARCH_C1"); objective(state, "C1_DOCUMENTATION");
        } else {
            requireAction(p.objectiveId === "C1_DOCUMENTATION"); add(state.acquisitions.resourceIds, resourceId);
        }
        add(state.consultedResourceIds, resourceId);
        if (["ENCYCLOPEDIA", "ANALYSIS_GUIDE"].every(key => state.consultedResourceIds.includes(key))) {
            complete(state, "C1_DOCUMENTATION"); add(p.completedMissionIds, "C1_RESEARCH"); objective(state, "C1_HYPOTHESES");
        }
        record(state, id, `Première consultation : ${resource.title}.`, [resourceId]); return;
    }
    if (["patient:observe", "patient:measure"].includes(id)) {
        freeC1(); setLocation("ward"); const mode = id === "patient:observe" ? "observe" : "measure";
        acquire(mode); record(state, id, mode === "observe" ? "Observations du patient recueillies." : "Mesures fixes du patient recueillies.", ["PAT001_DOSSIER"]); return;
    }
    if (id.startsWith("interview:")) {
        freeC1(); setLocation("ward"); const topic = id.slice(10);
        requireAction(Object.hasOwn(INTERVIEW_MANIFESTATIONS, topic) && Object.hasOwn(data.patientCase.interview, topic));
        add(state.patientRecord.interviewTopicIds, topic); add(state.patientRecord.manifestationIds, ...INTERVIEW_MANIFESTATIONS[topic]);
        record(state, id, `Sujet abordé : ${data.patientCase.interview[topic].question}`, ["PAT001_DOSSIER"]); return;
    }
    if (id === "decision:C1:hypotheses") {
        freeC1(); requireAction(p.objectiveId === "C1_HYPOTHESES"); setLocation("office");
        if (!checkClinicalHypotheses(data, diseaseIds)) throw new HypothesesRejectedError();
        state.decisions.hypotheses = { diseaseIds: [...diseaseIds].sort() };
        complete(state, "C1_HYPOTHESES"); objective(state, "C1_CONCLUSION"); p.pendingDialogueId = "C1_CONCLUSION";
        record(state, id, `Hypothèses validées : ${state.decisions.hypotheses.diseaseIds.map(key => data.encyclopedia.diseases[key].name).join(" ; ")}.`); return;
    }
    if (id === "dialogue:C1:complete") {
        requireAction(p.objectiveId === "C1_CONCLUSION" && p.pendingDialogueId === "C1_CONCLUSION"); setLocation("office");
        p.pendingDialogueId = null; complete(state, "C1_CONCLUSION"); add(p.completedMissionIds, "C1_REASONING");
        add(p.completedChapterIds, "C1"); objective(state, null);
        p.pendingTransition = { fromChapterId: "C1", toChapterId: "C2" };
        record(state, id, "C1 achevé. Suite vers C2 en attente ; archives disponibles."); return;
    }
    throw new Error("Événement C1 inconnu.");
}

export function validateClinicalDomain(state, data) {
    const expected = initialClinicalDomain();
    for (const id of state.appliedEventIds) applyClinicalEvent(expected, id, data,
        { diseaseIds: state.decisions.hypotheses?.diseaseIds ?? null }, true);
    const normalize = value => Array.isArray(value) ? value.map(normalize)
        : value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(key => [key, normalize(value[key])])) : value;
    for (const key of Object.keys(expected)) {
        const actual = key === "metadata" ? { status: state.metadata.status } : state[key];
        if (JSON.stringify(normalize(actual)) !== JSON.stringify(normalize(expected[key]))) {
            throw new Error(`État C1 incohérent : ${key}.`);
        }
    }
}
