import {
    NameCollisionError, assertNameAvailable, readText, writeAndVerify,
    createNewFile, copyVerifyAndRemove, parseTestFile
} from "./save-access-files.js";

const buttons = Object.fromEntries(
    ["create", "update", "rename", "read"].map(id => [id, document.getElementById(id)])
);
const results = document.getElementById("results");
const canCreate = window.isSecureContext && typeof window.showDirectoryPicker === "function";
const canRead = window.isSecureContext && typeof window.showOpenFilePicker === "function";
let session = null;
let busy = false;
let hasResults = false;

document.getElementById("capabilities").textContent =
    `Contexte sécurisé : ${window.isSecureContext ? "oui" : "non"}. ` +
    `Choix de dossier externe : ${canCreate ? "disponible" : "indisponible"}. ` +
    `Choix de fichier externe : ${canRead ? "disponible" : "indisponible"}.`;

function log(message) {
    if (!hasResults) results.textContent = "";
    hasResults = true;
    results.textContent += `${message}\n`;
}

function refreshButtons() {
    buttons.create.disabled = busy || !canCreate || session !== null;
    buttons.update.disabled = busy || session?.phase !== "created";
    buttons.rename.disabled = busy || session?.phase !== "updated";
    buttons.read.disabled = busy || !canRead;
}

async function run(action) {
    if (busy) return;
    busy = true;
    refreshButtons();
    try {
        await action();
    } catch (error) {
        log(error.name === "AbortError" ? "Opération annulée." : `ÉCHEC : ${error.name} — ${error.message}`);
        log("Aucune réussite n’est déclarée pour cette opération. Les fichiers d’essai éventuels sont conservés.");
    } finally {
        busy = false;
        refreshButtons();
    }
}

buttons.create.addEventListener("click", () => run(async () => {
    // L'appel au sélecteur reste dans l'action explicite de l'utilisateur.
    const selected = await window.showDirectoryPicker({ mode: "readwrite" });
    const id = crypto.randomUUID();
    const folderName = `DrMaison_D04_Test_${id}`;
    await assertNameAvailable(selected, folderName);
    const testRoot = await selected.getDirectoryHandle(folderName, { create: true });
    const gameFolder = await testRoot.getDirectoryHandle("Dr Maison", { create: true });
    const directory = await gameFolder.getDirectoryHandle("Sauvegardes", { create: true });
    const createdAt = new Date().toISOString();
    const stamp = createdAt.replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "_");
    const suffix = `Groupe_${stamp}_${id.slice(0, 8)}.drmaison`;
    const name = `D04_Debut_${suffix}`;
    const data = { kind: "drmaison-save-access-test", id, createdAt, revision: 1, patientId: null };
    const content = JSON.stringify(data, null, 2) + "\n";
    const handle = await createNewFile(directory, name, content);
    session = { directory, handle, name, suffix, data, content, phase: "created" };
    log(`Création et relecture réussies : ${folderName}/Dr Maison/Sauvegardes/${name}`);
}));

buttons.update.addEventListener("click", () => run(async () => {
    if (await readText(session.handle) !== session.content) {
        throw new Error("Le fichier d’essai a changé ; écriture interrompue.");
    }
    const data = { ...session.data, revision: 2 };
    const content = JSON.stringify(data, null, 2) + "\n";
    await writeAndVerify(session.handle, content);
    Object.assign(session, { data, content, phase: "updated" });
    log("Révision 2 écrite, flux fermé et contenu relu à l’identique.");
}));

buttons.rename.addEventListener("click", () => run(async () => {
    try {
        await createNewFile(session.directory, session.name, "CONTENU À NE PAS ÉCRIRE");
        throw new Error("La collision de nom n’a pas été refusée.");
    } catch (error) {
        if (!(error instanceof NameCollisionError)) throw error;
    }
    if (await readText(session.handle) !== session.content) {
        throw new Error("Le contenu initial n’est plus identique après le test de collision.");
    }
    log("Collision de nom refusée ; contenu existant conservé.");

    const newName = `D04_PAT001_${session.suffix}`;
    // Le test du renommage conserve les octets et la date de création.
    // Il ne simule pas encore l'attribution d'un patient dans GameState.
    const handle = await copyVerifyAndRemove(session.directory, session.name, newName, session.content);
    Object.assign(session, { handle, name: newName, phase: "renamed" });
    log(`Renommage par copie vérifiée puis retrait du provisoire réussi : ${newName}`);
    log("Fermez le navigateur puis revenez pour relire ce fichier avec le dernier bouton.");
}));

buttons.read.addEventListener("click", () => run(async () => {
    const [handle] = await window.showOpenFilePicker({
        multiple: false,
        types: [{ description: "Fichier fictif Dr Maison", accept: { "application/json": [".drmaison"] } }]
    });
    const data = parseTestFile(await readText(handle));
    log(`Relecture seule réussie : ${handle.name}, révision ${data.revision}, création ${data.createdAt}, identifiant ${data.id}.`);
}));

if (!canCreate) log("Ce navigateur ne permet pas cet essai d’écriture externe. Aucun mode de secours n’est utilisé.");
refreshButtons();
