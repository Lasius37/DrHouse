// Opérations du banc d'essai uniquement ; ce module n'est pas le format du jeu.
export class NameCollisionError extends Error {}

export async function assertNameAvailable(directory, name) {
    try {
        await directory.getFileHandle(name);
    } catch (error) {
        if (error.name === "NotFoundError") return;
        if (error.name !== "TypeMismatchError") throw error;
    }
    throw new NameCollisionError(`Nom déjà présent : ${name}`);
}

export async function readText(handle) {
    return (await handle.getFile()).text();
}

export async function writeAndVerify(handle, content) {
    const stream = await handle.createWritable();
    try {
        await stream.write(content);
        await stream.close();
    } catch (error) {
        try { await stream.abort(); } catch { /* L'erreur initiale reste prioritaire. */ }
        throw error;
    }
    if (await readText(handle) !== content) {
        throw new Error("La relecture ne correspond pas au contenu écrit.");
    }
}

export async function createNewFile(directory, name, content) {
    await assertNameAvailable(directory, name);
    const handle = await directory.getFileHandle(name, { create: true });
    await writeAndVerify(handle, content);
    return handle;
}

export async function copyVerifyAndRemove(directory, oldName, newName, content) {
    const original = await directory.getFileHandle(oldName);
    if (await readText(original) !== content) {
        throw new Error("Le fichier provisoire a changé : renommage interrompu.");
    }
    const replacement = await createNewFile(directory, newName, content);
    // Relire les deux fichiers juste avant de retirer le provisoire.
    if (await readText(original) !== content || await readText(replacement) !== content) {
        throw new Error("Vérification du renommage échouée : provisoire conservé.");
    }
    await directory.removeEntry(oldName);
    try {
        await directory.getFileHandle(oldName);
    } catch (error) {
        if (error.name === "NotFoundError") return replacement;
        throw error;
    }
    throw new Error("La copie est vérifiée mais le provisoire est encore présent.");
}

export function parseTestFile(content) {
    const data = JSON.parse(content);
    if (
        data?.kind !== "drmaison-save-access-test" ||
        typeof data.id !== "string" ||
        typeof data.createdAt !== "string" ||
        ![1, 2].includes(data.revision) ||
        ![null, "PAT001"].includes(data.patientId)
    ) {
        throw new Error("Ce fichier n'est pas une sauvegarde fictive de D04.01.");
    }
    return data;
}
