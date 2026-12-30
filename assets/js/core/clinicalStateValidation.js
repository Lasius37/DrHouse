import { validateGameState, hasExactKeys } from "./stateValidation.js";
import { CLINICAL_VERSIONS, INTERVIEW_MANIFESTATIONS } from "../config/clinicalScenario.js";
import { validateClinicalDomain } from "../systems/ClinicalProgressionSystem.js";

const prepared = new WeakSet();
const requireData = condition => { if (!condition) throw new Error("Données C1 absentes ou incompatibles."); };
function freeze(value) {
    if (value && typeof value === "object") { Object.values(value).forEach(freeze); Object.freeze(value); }
    return value;
}
export function prepareClinicalData(input) {
    if (prepared.has(input)) return input;
    const data = structuredClone(input);
    for (const key of ["patientCase", "patientInternal"]) {
        requireData(data?.[key]?.metadata?.patientId === "PAT001" && data[key].metadata.patientVersion === 6);
    }
    requireData(data.patientInternal.parameters?.requiredHypothesisCount === 3
        && Boolean(data.encyclopedia?.diseases) && Boolean(data.references?.manifestations));
    const truth = data.patientInternal.parameters.truth?.diseaseId;
    requireData(Boolean(truth) && Object.hasOwn(data.encyclopedia.diseases, truth)
        && data.patientInternal.hypotheses?.[truth]?.acceptableInC1 === true);
    requireData(Object.entries(data.patientInternal.hypotheses).every(([id, value]) =>
        Object.hasOwn(data.encyclopedia.diseases, id) && typeof value.acceptableInC1 === "boolean"));
    const records = data.patientCase.manifestations;
    requireData(Boolean(records) && Boolean(data.patientCase.interview));
    const references = { ...data.encyclopedia.manifestations, ...data.references.manifestations };
    requireData(Object.entries(records).every(([id, record]) => Object.hasOwn(references, id)
        && ["read", "observe", "measure", "interview"].includes(record.obtainedBy)));
    const topics = Object.keys(INTERVIEW_MANIFESTATIONS);
    requireData(Object.keys(data.patientCase.interview).length === topics.length
        && topics.every(id => Object.hasOwn(data.patientCase.interview, id)));
    const ids = Object.values(INTERVIEW_MANIFESTATIONS).flat();
    const interviewed = Object.keys(records).filter(id => records[id].obtainedBy === "interview");
    requireData(new Set(ids).size === ids.length && ids.length === interviewed.length && ids.every(id => interviewed.includes(id)));
    prepared.add(data); return freeze(data);
}

export function validateClinicalCompatibility(state) {
    if (!hasExactKeys(state?.versions, ["game", "saveFormat", "references", "scenario"])
        || Object.keys(CLINICAL_VERSIONS).some(key => state.versions[key] !== CLINICAL_VERSIONS[key])) {
        throw new Error("Versions de la partie incompatibles avec C1.");
    }
    const scenario = state.versions.scenario;
    if (!hasExactKeys(scenario, ["id", "version"])) throw new Error("Scénario C1 invalide.");
    const before = state.patient === null && scenario.id === "C1_ENTRY" && scenario.version === 1;
    const after = hasExactKeys(state.patient, ["id", "difficulty"]) && state.patient.id === "PAT001"
        && state.patient.difficulty === "intermediate" && scenario.id === "PAT001" && scenario.version === 6;
    if (!before && !after) throw new Error("Patient ou scénario C1 incompatible.");
}

export function validateClinicalState(state, data) {
    validateGameState(state, { extraKeys: ["patientRecord"], validateVersions: validateClinicalCompatibility,
        validateDecisions(value, requireCondition) {
            const list = (items, allowed) => Array.isArray(items) && new Set(items).size === items.length
                && items.every(id => typeof id === "string" && Object.hasOwn(allowed, id));
            requireCondition(hasExactKeys(value.patientRecord, ["manifestationIds", "interviewTopicIds"]), "dossier C1");
            requireCondition(list(value.patientRecord.manifestationIds, data.patientCase.manifestations)
                && list(value.patientRecord.interviewTopicIds, data.patientCase.interview), "références du dossier C1");
            requireCondition(hasExactKeys(value.decisions, ["hypotheses"]), "décisions C1");
            const choice = value.decisions.hypotheses;
            requireCondition(choice === null || (hasExactKeys(choice, ["diseaseIds"])
                && list(choice.diseaseIds, data.encyclopedia.diseases) && choice.diseaseIds.length === 3), "hypothèses C1");
            requireCondition(value.metadata.status === "inProgress" && value.outcome === null, "fin C1 non médicale");
        }
    });
    validateClinicalDomain(state, data);
}

export function validateClinicalSavedState(state, data) {
    validateClinicalState(state, data);
    if (state.metadata.savedAt === null) throw new Error("Instantané C1 non daté.");
}
