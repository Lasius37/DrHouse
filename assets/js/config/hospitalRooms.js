import { canEnterClinicalLocation, resolveClinicalResumeLocation } from "../systems/ClinicalProgressionSystem.js";

const portal = (side, destination) => Object.freeze({ side, destination });
const room = (label, color, actor, entrySide, portals) => Object.freeze({ label, color, actor, entrySide,
    portals: Object.freeze(portals) });
export const CLINICAL_ROOMS = Object.freeze({
    reception: room("Accueil", 0x334155, "Accueil", "right", [portal("right", "office")]),
    office: room("QG", 0x374151, "Dr Maison", "left", [portal("left", "reception"), portal("right", "ward"),
        portal("top", "library"), portal("bottom", "laboratory")]),
    ward: room("Chambre de PAT001", 0x3f4f46, "Patient", "left", [portal("left", "office")]),
    library: room("Bibliothèque", 0x4c4055, "Ouvrages", "bottom", [portal("bottom", "office")]),
    laboratory: room("Laboratoire — documentation", 0x3d4c59, "Documentation", "top", [portal("top", "office")])
});
export const OPPOSITE_SIDE = Object.freeze({ left: "right", right: "left", top: "bottom", bottom: "top" });
export function getArrivalPoint(side) {
    const points = { left: { x: 160, y: 406, facing: "right" }, right: { x: 1120, y: 406, facing: "left" },
        top: { x: 640, y: 240, facing: "down" }, bottom: { x: 640, y: 588, facing: "up" } };
    if (!Object.hasOwn(points, side)) throw new Error("Point d’arrivée inconnu.");
    return points[side];
}
export function getPortalGeometry(side) {
    const geometry = { left: [100, 414, 40, 100], right: [1180, 414, 40, 100],
        top: [640, 184, 100, 40], bottom: [640, 644, 100, 40] };
    if (!Object.hasOwn(geometry, side)) throw new Error("Passage inconnu.");
    return geometry[side];
}
export function canTravelClinical(state, from, destination) {
    return Object.hasOwn(CLINICAL_ROOMS, from) && CLINICAL_ROOMS[from].portals.some(value => value.destination === destination)
        && !state.progression.pendingDialogueId && !state.progression.pendingTransition
        && canEnterClinicalLocation(state, from)
        && canEnterClinicalLocation(state, destination);
}
export function resolveClinicalRoom(state, requested) {
    if (state.progression.pendingDialogueId || state.progression.pendingTransition) return resolveClinicalResumeLocation(state);
    if (Object.hasOwn(CLINICAL_ROOMS, requested) && canEnterClinicalLocation(state, requested)
        && (requested === "reception" || state.world.discoveredLocationIds.includes(requested))) return requested;
    return resolveClinicalResumeLocation(state);
}
