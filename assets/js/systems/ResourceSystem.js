import { RESOURCE_CATALOG, consultationEntry } from "../config/resources.js";
import { validateTechnicalProgression } from "./ProgressionSystem.js";

export function getAcquiredResource(state, id) {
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
    return items;
}

export function consultResource(gameState, id) {
    const state = gameState.getSnapshot();
    getAcquiredResource(state, id);
    if (state.metadata.status === "completed" || state.consultedResourceIds.includes(id)) return { applied: false };
    validateTechnicalProgression(state);
    return gameState.applyEvent({ id: `resource.read:${id}`, type: "resourceConsulted" }, next => {
        next.consultedResourceIds.push(id);
        next.journal.push(consultationEntry(id));
    });
}
