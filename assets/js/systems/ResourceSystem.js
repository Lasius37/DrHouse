import { RESOURCE_CATALOG, consultationEntry } from "../config/resources.js";
import { validateTechnicalProgression } from "./ProgressionSystem.js";
import { CLINICAL_RESOURCES } from "../config/clinicalScenario.js";

export function getAcquiredResource(state, id) {
    if (Object.hasOwn(state, "patientRecord")) {
        if (!Object.hasOwn(CLINICAL_RESOURCES, id) || !state.acquisitions.resourceIds.includes(id)) throw new Error("Cette ressource n’est pas acquise.");
        return { id, ...CLINICAL_RESOURCES[id], type: "clinicalPending", description: "La consultation de ce document n’est pas encore disponible dans ce prototype." };
    }
    if (!state.acquisitions.resourceIds.includes(id) || !RESOURCE_CATALOG[id]) {
        throw new Error("Cette ressource n’est pas acquise.");
    }
    return RESOURCE_CATALOG[id];
}

export function getInventoryItems(state) {
    const items = state.acquisitions.resourceIds.map(id => getAcquiredResource(state, id));
    if (state.acquisitions.rightIds.includes("ACCESS_QG")) items.push({
        id: "ACCESS_QG", title: "Accès au QG", category: "access", type: "right",
        description: "Droit d’accès obtenu à l’accueil. Les passages autorisés restent accessibles."
    });
    for (const [id, title] of [["ACCESS_WARD", "Accès à la chambre"], ["RESEARCH_C1", "Accès aux lieux documentaires"]]) {
        if (state.acquisitions.rightIds.includes(id)) items.push({ id, title, category: "access", type: "right", description: "Droit d’accès acquis." });
    }
    return items;
}

export function consultResource(gameState, id) {
    const state = gameState.getSnapshot();
    getAcquiredResource(state, id);
    if (state.metadata.status === "completed" || state.consultedResourceIds.includes(id)) return { applied: false };
    if (Object.hasOwn(state, "patientRecord")) throw new Error("La première ouverture doit se faire dans le lieu prévu.");
    validateTechnicalProgression(state);
    return gameState.applyEvent({ id: `resource.read:${id}`, type: "resourceConsulted" }, next => {
        next.consultedResourceIds.push(id);
        next.journal.push(consultationEntry(id));
    });
}
