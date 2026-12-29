export const RESOURCE_CATALOG = Object.freeze({
    D04_TEST_NOTE: Object.freeze({ id: "D04_TEST_NOTE", title: "Note d’essai",
        category: "scientificDocuments", type: "text", version: 1,
        paragraphs: Object.freeze(["Cette note factice sert à vérifier l’acquisition et la consultation des ressources.",
            "Elle ne contient aucune donnée médicale. Sa lecture est facultative dans ce parcours technique."]) })
});

export const INVENTORY_CATEGORIES = Object.freeze([
    ["medicalFile", "Dossier médical"], ["medicalBooks", "Livres médicaux"], ["clues", "Indices"],
    ["scientificDocuments", "Documents scientifiques"], ["equipment", "Matériel"], ["access", "Accès"]
].map(Object.freeze));

export function consultationEntry(id) {
    const resource = RESOURCE_CATALOG[id];
    if (!resource) throw new Error("Ressource inconnue.");
    return { id: `READ:${id}`, chapterId: "D04_TEST", text: `Première consultation : ${resource.title}.`, resourceIds: [id] };
}
