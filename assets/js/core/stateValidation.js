import { TECHNICAL_VERSIONS } from "../config/technicalScenario.js";
import { SAVE_FORMAT_CONFIG as CONFIG } from "../config/saveFormatConfig.js";

export function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function hasExactKeys(object, keys) {
    return isObject(object) && Object.keys(object).length === keys.length
        && keys.every(key => Object.hasOwn(object, key));
}

function requireCondition(condition, message) {
    if (!condition) throw new Error(`État de partie invalide : ${message}.`);
}

function requireSynchronousValidation(validator, ...arguments_) {
    requireCondition(typeof validator === "function", "validateur absent");
    const result = validator(...arguments_);
    if (result === false || result?.then) {
        Promise.resolve(result).catch(() => {});
        throw new Error("Le validateur doit être synchrone et accepter l’état.");
    }
}

function isText(value) {
    return typeof value === "string" && value.trim().length > 0;
}

function isDate(value) {
    if (typeof value !== "string") return false;
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value;
}

function isIdList(value) {
    return Array.isArray(value) && value.every(isText) && new Set(value).size === value.length;
}

export function createInitialVersions() {
    return {
        game: TECHNICAL_VERSIONS.game,
        saveFormat: CONFIG.formatVersion,
        references: CONFIG.referencesVersion,
        scenario: { id: "PROTO_D04", version: 2 }
    };
}

export function validateCompatibility(state) {
    if (!isObject(state)
        || !hasExactKeys(state.versions, ["game", "saveFormat", "references", "scenario"])) {
        throw new Error("Versions de la partie absentes ou invalides.");
    }
    const versions = state.versions;
    if (versions.game !== TECHNICAL_VERSIONS.game
        || versions.saveFormat !== CONFIG.formatVersion
        || versions.references !== CONFIG.referencesVersion) {
        throw new Error("Versions de la partie incompatibles avec ce jeu.");
    }
    if (!hasExactKeys(versions.scenario, ["id", "version"])) {
        throw new Error("Version du scénario invalide.");
    }
    const beforePatient = versions.scenario.id === "PROTO_D04"
        && versions.scenario.version === 2 && state.patient === null;
    const withPatient = versions.scenario.id === "PAT001"
        && versions.scenario.version === 6
        && hasExactKeys(state.patient, ["id", "difficulty"])
        && state.patient.id === "PAT001" && state.patient.difficulty === "intermediate";
    if (!beforePatient && !withPatient) throw new Error("Patient ou scénario incompatible.");
}

export function assertJsonData(state) {
    const ancestors = new Set();
    function check(value) {
        if (value === null || typeof value === "string" || typeof value === "boolean") return;
        if (typeof value === "number" && Number.isFinite(value)) return;
        if (typeof value !== "object" || ancestors.has(value)
            || Object.getOwnPropertySymbols(value).length > 0) {
            throw new Error("La partie contient une valeur non sérialisable en JSON.");
        }
        const prototype = Object.getPrototypeOf(value);
        if (typeof value.toJSON === "function"
            || (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null)) {
            throw new Error("La partie contient une valeur non sérialisable en JSON.");
        }
        ancestors.add(value);
        for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
            if (descriptor.get || descriptor.set) {
                throw new Error("La partie contient une propriété calculée non sérialisable en JSON.");
            }
        }
        for (const item of Array.isArray(value) ? value : Object.values(value)) check(item);
        ancestors.delete(value);
    }
    check(state);
}

export function validateGameState(state, { extraKeys = [], validateVersions = validateCompatibility, validateDecisions = null } = {}) {
    assertJsonData(state);
    requireCondition(hasExactKeys(state, [
        "metadata", "versions", "group", "patient", "progression", "world",
        "acquisitions", "consultedResourceIds", "journal", "appliedEventIds",
        "decisions", "results", "medicalTime", "outcome", ...extraKeys
    ]), "blocs racine manquants ou inconnus");
    requireSynchronousValidation(validateVersions, state);

    const meta = state.metadata;
    requireCondition(hasExactKeys(meta, ["gameId", "createdAt", "revision", "status", "savedAt"]), "métadonnées");
    requireCondition(isText(meta.gameId) && isDate(meta.createdAt), "identité ou date de création");
    requireCondition(Number.isSafeInteger(meta.revision) && meta.revision > 0, "révision");
    requireCondition(["inProgress", "completed"].includes(meta.status), "statut");
    requireCondition(meta.savedAt === null || (isDate(meta.savedAt)
        && Date.parse(meta.savedAt) >= Date.parse(meta.createdAt)), "date de sauvegarde");

    const group = state.group;
    requireCondition(hasExactKeys(group, ["className", "name", "memberCount"]), "groupe");
    requireCondition(isText(group.className) && isText(group.name)
        && Number.isSafeInteger(group.memberCount) && group.memberCount > 0, "identité du groupe");

    const progression = state.progression;
    requireCondition(hasExactKeys(progression, [
        "chapterId", "missionId", "objectiveId", "completedChapterIds", "completedMissionIds",
        "completedObjectiveIds", "pendingTransition", "pendingDialogueId"
    ]), "progression");
    requireCondition(isText(progression.chapterId), "chapitre");
    for (const key of ["missionId", "objectiveId", "pendingDialogueId"]) {
        requireCondition(progression[key] === null || isText(progression[key]), key);
    }
    for (const key of ["completedChapterIds", "completedMissionIds", "completedObjectiveIds"]) {
        requireCondition(isIdList(progression[key]), key);
    }
    requireCondition(progression.objectiveId === null || progression.missionId !== null,
        "objectif sans mission");
    requireCondition(progression.objectiveId === null
        || !progression.completedObjectiveIds.includes(progression.objectiveId), "objectif actif déjà accompli");
    requireCondition(progression.missionId === null
        || !progression.completedMissionIds.includes(progression.missionId), "mission active déjà accomplie");
    const transition = progression.pendingTransition;
    requireCondition(transition === null || (hasExactKeys(transition, ["fromChapterId", "toChapterId"])
        && isText(transition.fromChapterId) && isText(transition.toChapterId)
        && transition.fromChapterId !== transition.toChapterId
        && transition.fromChapterId === progression.chapterId
        && progression.completedChapterIds.includes(transition.fromChapterId)), "transition de chapitre");
    requireCondition(!progression.completedChapterIds.includes(progression.chapterId)
        || transition !== null || meta.status === "completed", "chapitre accompli encore actif");

    requireCondition(hasExactKeys(state.world, ["discoveredLocationIds", "lastLocationId"]), "monde");
    requireCondition(isIdList(state.world.discoveredLocationIds), "lieux découverts");
    requireCondition(state.world.lastLocationId === null
        || (isText(state.world.lastLocationId)
        && state.world.discoveredLocationIds.includes(state.world.lastLocationId)), "dernier lieu non découvert");

    const acquisitions = state.acquisitions;
    const acquisitionKeys = ["rightIds", "resourceIds", "clueIds", "itemIds", "sampleTypeIds"];
    requireCondition(hasExactKeys(acquisitions, acquisitionKeys), "acquisitions");
    for (const key of acquisitionKeys) requireCondition(isIdList(acquisitions[key]), key);
    requireCondition(isIdList(state.consultedResourceIds)
        && state.consultedResourceIds.every(id => acquisitions.resourceIds.includes(id)), "ressource consultée non acquise");
    requireCondition(isIdList(state.appliedEventIds), "événements appliqués");
    requireCondition(Array.isArray(state.journal), "journal");
    const entryIds = new Set();
    for (const entry of state.journal) {
        requireCondition(hasExactKeys(entry, ["id", "chapterId", "text", "resourceIds"])
            && isText(entry.id) && isText(entry.chapterId) && isText(entry.text)
            && isIdList(entry.resourceIds)
            && entry.resourceIds.every(id => acquisitions.resourceIds.includes(id))
            && !entryIds.has(entry.id), "entrée de journal");
        entryIds.add(entry.id);
    }

    // Les mécaniques médicales ne font pas partie du prototype D04.
    if (validateDecisions) requireSynchronousValidation(validateDecisions, state, requireCondition);
    else requireCondition(hasExactKeys(state.decisions, []), "décisions métier non prises en charge");
    requireCondition(Array.isArray(state.results) && state.results.length === 0, "résultats métier non pris en charge");
    requireCondition(hasExactKeys(state.medicalTime, ["consumedHours", "frozenHours"])
        && state.medicalTime.consumedHours === 0 && state.medicalTime.frozenHours === null, "temps du prototype");
    if (meta.status === "completed") {
        requireCondition(hasExactKeys(state.outcome, ["kind"])
            && state.outcome.kind === "technicalCompletion", "fin technique");
        requireCondition(progression.missionId === null && progression.objectiveId === null
            && transition === null && progression.pendingDialogueId === null, "obligation restante après la fin");
    } else {
        requireCondition(state.outcome === null, "bilan prématuré");
    }
}

export function validateSavedState(state, options = {}) {
    validateGameState(state, options);
    requireCondition(state.metadata.savedAt !== null, "instantané de sauvegarde non daté");
}
