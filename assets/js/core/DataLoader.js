// Adresse du dossier data, calculée depuis ce module.
const DATA_ROOT = new URL("../../../data/", import.meta.url);

const DATA_FILES = {
    encyclopedia: "encyclopedia/catalog.json",
    references: "references/catalog.json",
    simulation: "references/simulation.json",
    patientCase: "patients/PAT001/case.json",
    patientInternal: "patients/PAT001/internal.json"
};

export async function loadJson(relativePath) {
    const url = new URL(relativePath, DATA_ROOT);

    let response;

    try {
        response = await fetch(url);
    } catch (error) {
        throw new Error(
            `Accès au fichier impossible : ${relativePath}.`,
            { cause: error }
        );
    }

    if (!response.ok) {
        throw new Error(
            `Chargement impossible : ${relativePath} ` +
            `(HTTP ${response.status}).`
        );
    }

    let document;

    try {
        document = await response.json();
    } catch (error) {
        throw new Error(
            `Contenu JSON invalide : ${relativePath}.`,
            { cause: error }
        );
    }

    if (
        document === null ||
        typeof document !== "object" ||
        Array.isArray(document)
    ) {
        throw new Error(
            `Structure JSON invalide : ${relativePath}.`
        );
    }

    if (document.metadata?.schemaVersion !== "1.0") {
        throw new Error(
            `Version de données incompatible : ${relativePath}.`
        );
    }

    return document;
}

export async function loadGameData() {
    const entries = await Promise.all(
        Object.entries(DATA_FILES).map(async ([name, path]) => {
            const document = await loadJson(path);
            return [name, document];
        })
    );

    const data = Object.fromEntries(entries);

    for (const name of ["patientCase", "patientInternal"]) {
        const metadata = data[name].metadata;

        if (
            metadata.patientId !== "PAT001" ||
            metadata.patientVersion !== 6
        ) {
            throw new Error(
                `Cas patient incompatible : ${DATA_FILES[name]}.`
            );
        }
    }

    return data;
}
