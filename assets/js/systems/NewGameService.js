import { GameState, createInitialState } from "../core/GameState.js";
import { SaveManager } from "./SaveManager.js";

export function sanitizeFilePart(value) {
    const cleaned = value.normalize("NFKC")
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
        .replace(/\p{Surrogate}/gu, "")
        .replace(/\s+/g, "")
        .replace(/^\.+|\.+$/g, "");
    let result = "";
    for (const character of cleaned) {
        if (result.length + character.length > 60) break;
        result += character;
    }
    result = result.replace(/\.+$/g, "");
    if (!result) throw new Error("La classe et le groupe doivent permettre de former un nom de fichier.");
    return result;
}

export function normalizeGroup(group) {
    if (typeof group?.className !== "string" || typeof group?.name !== "string"
        || !group.className.trim() || !group.name.trim()
        || !Number.isSafeInteger(group.memberCount) || group.memberCount < 1) {
        throw new Error("Renseignez une classe, un nom de groupe et un effectif entier positif.");
    }
    const normalized = {
        className: group.className.trim(), name: group.name.trim(), memberCount: group.memberCount
    };
    sanitizeFilePart(normalized.className);
    sanitizeFilePart(normalized.name);
    return normalized;
}

export function buildInitialFileName(state, collisionIndex = 0) {
    const date = new Date(state.metadata.createdAt);
    const pad = number => String(number).padStart(2, "0");
    const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_`
        + `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
    const suffix = collisionIndex === 0 ? "" : `_${pad(collisionIndex + 1)}`;
    return `${sanitizeFilePart(state.group.className)}_Debut_`
        + `${sanitizeFilePart(state.group.name)}_${stamp}${suffix}.drmaison`;
}

export function buildPatientFileName(state, originalName) {
    const classPart = sanitizeFilePart(state.group.className);
    const prefix = `${classPart}_Debut_`;
    const confirmedPrefix = `${classPart}_PAT001_`;
    if (originalName.startsWith(confirmedPrefix)) return originalName;
    if (!originalName.startsWith(prefix)) throw new Error("Le nom provisoire de la sauvegarde est inattendu.");
    return confirmedPrefix + originalName.slice(prefix.length);
}

async function nameExists(directory, name) {
    try {
        await directory.getFileHandle(name);
        return true;
    } catch (error) {
        if (error.name === "NotFoundError") return false;
        if (error.name === "TypeMismatchError") return true;
        throw error;
    }
}

export async function prepareNewGame(group, selectedDirectory, options = {}, factories = {}) {
    const normalized = normalizeGroup(group);
    if (selectedDirectory?.kind !== "directory") throw new Error("Choisissez un dossier de sauvegarde.");
    const gameState = factories.createGameState ? factories.createGameState(normalized, options)
        : new GameState(createInitialState(normalized, options));
    const state = gameState.getSnapshot();
    const gameDirectory = await selectedDirectory.getDirectoryHandle("Dr Maison", { create: true });
    const directoryHandle = await gameDirectory.getDirectoryHandle("Sauvegardes", { create: true });

    for (let index = 0; index < 100; index++) {
        const fileName = buildInitialFileName(state, index);
        if (await nameExists(directoryHandle, fileName)
            || await nameExists(directoryHandle, buildPatientFileName(state, fileName))) continue;
        const fileHandle = await directoryHandle.getFileHandle(fileName, { create: true });
        const saveManager = factories.createSaveManager ? factories.createSaveManager(gameState, fileHandle, { isNew: true })
            : new SaveManager(gameState, fileHandle, { isNew: true });
        // L'appelant doit attendre initialize() avant tout démarrage.
        return { gameState, saveManager, directoryHandle, fileHandle, fileName };
    }
    throw new Error("Trop de fichiers portent ce nom. Choisissez un autre groupe ou dossier.");
}
