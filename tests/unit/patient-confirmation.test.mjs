import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "../helpers/modules.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

const { prepareNewGame, buildPatientFileName } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { confirmPatient } = await loadProjectModule("assets/js/systems/PatientConfirmationService.js");
const { SaveCodec } = await loadProjectModule("assets/js/systems/SaveCodec.js");
const { validateSavedState } = await loadProjectModule("assets/js/core/GameState.js");
const { PatientSelectionPanel } = await loadProjectModule("assets/js/ui/PatientSelectionPanel.js");
const { performProgressionAction } = await loadProjectModule("assets/js/systems/ProgressionSystem.js");
const group = { className: "3A_Debut_X", name: "Debut Fourmis", memberCount: 3 };
const options = { createdAt: "2000-01-01T10:20:30.000Z", gameId: "TEST_PATIENT" };

async function sessionFor(control = {}) {
    const root = makeDirectory(control);
    const session = await prepareNewGame(group, root, options);
    await session.saveManager.initialize();
    performProgressionAction(session.gameState, "BEGIN_WELCOME", "reception");
    performProgressionAction(session.gameState, "WELCOME", "reception");
    await session.saveManager.flush();
    return session;
}

test("Confirmation : PAT001 v6 verrouillé, copie vérifiée puis retrait, date et nom conservés", async () => {
    const session = await sessionFor();
    const originalName = session.fileName;
    const createdAt = session.gameState.getSnapshot().metadata.createdAt;
    await confirmPatient(session, "office");
    assert.equal(session.fileName, "3A_Debut_X_PAT001_" + originalName.slice("3A_Debut_X_Debut_".length));
    assert.equal(session.directoryHandle.entries.has(originalName), false);
    const saved = await new SaveCodec(validateSavedState).decode(session.fileHandle.content);
    assert.deepEqual(saved.patient, { id: "PAT001", difficulty: "intermediate" });
    assert.deepEqual(saved.versions.scenario, { id: "PAT001", version: 6 });
    assert.equal(saved.metadata.createdAt, createdAt);
    assert.equal(saved.world.lastLocationId, "office");
    assert.equal(saved.metadata.revision, 4);
    assert.equal(saved.journal.length, 2);
    const content = session.fileHandle.content;
    await confirmPatient(session, "office");
    assert.equal(session.gameState.getSnapshot().metadata.revision, 4);
    assert.equal(session.fileHandle.content, content);
    session.saveManager.dispose();
});

test("La création évite aussi un nom PAT001 déjà présent", async () => {
    const root = makeDirectory();
    const first = await prepareNewGame(group, root, options);
    const targetName = buildPatientFileName(first.gameState.getSnapshot(), first.fileName);
    first.directoryHandle.entries.set(targetName, { kind: "file", name: targetName, content: "AUTRE" });
    // Supprimer uniquement l'entrée simulée Debut afin d'isoler le conflit PAT001.
    first.directoryHandle.entries.delete(first.fileName);
    const next = await prepareNewGame(group, root, options);
    assert.match(next.fileName, /_02\.drmaison$/);
    assert.equal(first.directoryHandle.entries.get(targetName).content, "AUTRE");
    first.saveManager.cancelCreation(); next.saveManager.cancelCreation();
});

test("Hors QG ou permission refusée : aucun choix enregistré", async () => {
    const control = {};
    const session = await sessionFor(control);
    await assert.rejects(confirmPatient(session, "reception"), /QG/);
    control.directoryPermission = "denied";
    await assert.rejects(confirmPatient(session, "office"), /autorisation/);
    assert.equal(session.gameState.getSnapshot().patient, null);
    assert.equal(session.gameState.getSnapshot().metadata.revision, 3);
    session.saveManager.dispose();
});

test("Collision tardive : aucun écrasement et réessai sans second événement", async () => {
    const session = await sessionFor();
    const targetName = buildPatientFileName(session.gameState.getSnapshot(), session.fileName);
    const other = { kind: "file", name: targetName, content: "À CONSERVER" };
    session.directoryHandle.entries.set(targetName, other);
    await assert.rejects(confirmPatient(session, "office"), { name: "SaveNameCollisionError" });
    assert.equal(other.content, "À CONSERVER");
    assert.equal(session.gameState.getSnapshot().patient.id, "PAT001");
    assert.equal(session.directoryHandle.entries.has(session.fileName), true);
    // Résolution du conflit exclusivement dans le système de fichiers simulé.
    session.directoryHandle.entries.delete(targetName);
    await confirmPatient(session, "office");
    assert.equal(session.gameState.getSnapshot().metadata.revision, 4);
    assert.equal(session.gameState.getSnapshot().journal.length, 2);
    assert.equal(session.fileName, targetName);
    session.saveManager.dispose();
});

test("Copie échouée : provisoire conservé et reprise de la cible propre à la tentative", async () => {
    const control = { onNewFile: file => {
        if (file.name.includes("_PAT001_")) file.failNextWrite = true;
    } };
    const session = await sessionFor(control);
    const original = session.fileName;
    await assert.rejects(confirmPatient(session, "office"), /Échec simulé/);
    assert.equal(session.directoryHandle.entries.has(original), true);
    await confirmPatient(session, "office");
    assert.equal(session.directoryHandle.entries.has(original), false);
    assert.equal(session.gameState.getSnapshot().metadata.revision, 4);
    session.saveManager.dispose();
});

test("Retrait refusé : deux fichiers conservés, cible valide active et nettoyage au réessai", async () => {
    const control = { failRemove: true };
    const session = await sessionFor(control);
    const original = session.fileName;
    await assert.rejects(confirmPatient(session, "office"), { name: "NotAllowedError" });
    assert.equal(session.directoryHandle.entries.size, 2);
    assert.ok(session.fileName.includes("_PAT001_"));
    assert.equal(session.fileHandle.writes, 1);
    assert.throws(() => session.saveManager.dispose(), /Impossible de fermer/);
    control.failRemove = false;
    await confirmPatient(session, "office");
    assert.equal(session.directoryHandle.entries.has(original), false);
    assert.equal(session.directoryHandle.entries.size, 1);
    assert.equal(session.fileHandle.writes, 1);
    assert.equal(session.gameState.getSnapshot().metadata.revision, 4);
    session.saveManager.dispose();
});

test("Un dossier différent avec une copie homonyme n'autorise pas de suppression", async () => {
    const session = await sessionFor();
    const other = makeDirectory();
    const foreign = await other.getFileHandle(session.fileName, { create: true });
    foreign.content = session.fileHandle.content;
    await assert.rejects(session.saveManager.renameFile(other, "autre.drmaison"), /conservé/);
    assert.equal(other.entries.size, 1);
    assert.equal(session.directoryHandle.entries.has(session.fileName), true);
});

test("Une révision arrivée pendant la copie est écrite uniquement après changement de cible", async () => {
    const control = {};
    const session = await sessionFor(control);
    let release, entered;
    const gate = new Promise(resolve => { release = resolve; });
    const copying = new Promise(resolve => { entered = resolve; });
    control.beforeClose = async handle => {
        if (handle.name.includes("_PAT001_")) { entered(); await gate; }
    };
    const pending = confirmPatient(session, "office");
    await copying;
    session.gameState.applyEvent({ id: "right:TECH", type: "rightGranted" }, state => {
        state.acquisitions.rightIds.push("TECH");
    });
    release();
    await pending;
    const saved = await new SaveCodec(validateSavedState).decode(session.fileHandle.content);
    assert.equal(saved.metadata.revision, 5);
    assert.deepEqual(saved.acquisitions.rightIds, ["ACCESS_QG", "TECH"]);
    assert.equal(session.saveManager.getStatus().state, "saved");
    session.saveManager.dispose();
});

function makePanel(confirm, isConfirmed) {
    const panel = Object.create(PatientSelectionPanel.prototype);
    Object.assign(panel, {
        element: { open: true, close() { this.open = false; } },
        radio: { checked: true }, confirmButton: {}, cancelButton: {},
        message: { textContent: "" }, heldKeys: new Set(), busy: false, locked: false,
        onConfirm: confirm, isConfirmed, onClose() { this.closed = true; },
        onKeyDown() {}, onKeyUp() {}, onBlur() {}
    });
    return panel;
}

test("Provisoire modifié pendant la copie : contenu externe conservé, copie valide disponible", async () => {
    const control = {};
    const session = await sessionFor(control);
    const original = session.fileHandle, originalName = session.fileName;
    control.beforeClose = async handle => {
        if (handle.name.includes("_PAT001_")) original.content = "VERSION EXTERNE";
    };
    await assert.rejects(confirmPatient(session, "office"), /provisoire a changé/);
    assert.equal(original.content, "VERSION EXTERNE");
    assert.equal(session.directoryHandle.entries.size, 2);
    await assert.rejects(confirmPatient(session, "office"), /provisoire a changé/);
    assert.ok(session.fileName.includes("_PAT001_"));
    const copy = await new SaveCodec(validateSavedState).decode(session.fileHandle.content);
    assert.equal(copy.patient.id, "PAT001");
    // Simuler le déplacement du fichier externe hors du dossier, sans toucher au disque.
    session.directoryHandle.entries.delete(originalName);
    await confirmPatient(session, "office");
    assert.equal(session.gameState.getSnapshot().metadata.revision, 4);
    session.saveManager.dispose();
});

test("Vérification de copie interrompue : réutiliser seulement la copie propre à la tentative", async () => {
    let glitch = true;
    const control = { onNewFile: file => {
        if (!file.name.includes("_PAT001_")) return;
        const getFile = file.getFile.bind(file);
        file.getFile = async () => {
            if (glitch && file.content !== "") { glitch = false; return new Blob(["INCORRECT"]); }
            return getFile();
        };
    } };
    const session = await sessionFor(control);
    const originalName = session.fileName;
    await assert.rejects(confirmPatient(session, "office"), /copie de sauvegarde/);
    assert.equal(session.directoryHandle.entries.has(originalName), true);
    await confirmPatient(session, "office");
    assert.equal(session.fileHandle.writes, 1);
    assert.equal(session.directoryHandle.entries.has(originalName), false);
    session.saveManager.dispose();
});

test("Interface : annulation avant confirmation, verrou après choix et réessai explicite", async () => {
    const originalWindow = globalThis.window, originalError = console.error;
    globalThis.window = new EventTarget();
    console.error = () => {};
    try {
        const cancel = makePanel(async () => {}, () => false);
        cancel.cancel();
        assert.equal(cancel.isOpen, false);
        let confirmed = false;
        const panel = makePanel(async () => { confirmed = true; throw new Error("Échec simulé"); }, () => confirmed);
        await panel.submit();
        assert.equal(panel.locked, true);
        assert.equal(panel.cancelButton.disabled, true);
        panel.cancel();
        assert.equal(panel.isOpen, true);
        panel.onConfirm = async () => {};
        await panel.submit();
        assert.equal(panel.isOpen, false);
        assert.equal(panel.closed, true);
    } finally { globalThis.window = originalWindow; console.error = originalError; }
});
