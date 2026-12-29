import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "../helpers/modules.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

const { prepareNewGame } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { inspectSaveFile, prepareLoadedSession, findSaveDirectory } = await loadProjectModule("assets/js/systems/LoadGameService.js");
const { confirmPatient } = await loadProjectModule("assets/js/systems/PatientConfirmationService.js");
const { performProgressionAction } = await loadProjectModule("assets/js/systems/ProgressionSystem.js");
const { MainMenuPanel } = await loadProjectModule("assets/js/ui/MainMenuPanel.js");
const { SAVE_FORMAT_CONFIG: CONFIG } = await loadProjectModule("assets/js/config/saveFormatConfig.js");

async function saved({ confirmed = false, completed = false, mutate = null } = {}) {
    const root = makeDirectory();
    const session = await prepareNewGame({ className: "3A", name: "Démo", memberCount: 3 }, root, {
        gameId: "TEST_CHARGEMENT", createdAt: "2000-01-01T10:20:30.000Z"
    });
    await session.saveManager.initialize();
    if (confirmed || completed) {
        performProgressionAction(session.gameState, "BEGIN_WELCOME", "reception");
        performProgressionAction(session.gameState, "WELCOME", "reception");
        await confirmPatient(session, "office");
    }
    if (mutate) session.gameState.applyEvent({ id: "fixture", type: "fixturePrepared" }, mutate);
    if (completed) {
        performProgressionAction(session.gameState, "TRANSITION");
        performProgressionAction(session.gameState, "BEGIN_NOTE", "reception");
        performProgressionAction(session.gameState, "NOTE", "reception");
        performProgressionAction(session.gameState, "BEGIN_CONCLUDE", "office");
        performProgressionAction(session.gameState, "CONCLUDE", "office");
    }
    await session.saveManager.flush();
    session.saveManager.dispose();
    return { root, session, file: session.fileHandle };
}

test("Inspection : résumé immuable sans écriture ni demande de permission", async () => {
    const { file } = await saved({ confirmed: true });
    const content = file.content, writes = file.writes;
    file.requestPermission = async () => { throw new Error("Aucune demande pendant l'inspection"); };
    file.queryPermission = async () => { throw new Error("Aucune demande d'écriture pendant l'inspection"); };
    const preview = await inspectSaveFile(file);
    assert.equal(preview.summary.patientId, "PAT001");
    assert.equal(preview.summary.groupName, "Démo");
    assert.equal(preview.summary.status, "inProgress");
    assert.equal(Object.isFrozen(preview), true);
    assert.equal(Object.isFrozen(preview.summary), true);
    assert.equal(file.content, content);
    assert.equal(file.writes, writes);
    await assert.rejects(prepareLoadedSession({ summary: preview.summary }), /vérifié/);
});

test("Reprise : permission explicite, même état, point d'arrivée QG et aucune réécriture", async () => {
    const { file } = await saved({ confirmed: true });
    const original = file.content, writes = file.writes;
    let requests = 0;
    file.requestPermission = async options => { requests++; assert.equal(options.mode, "readwrite"); return "granted"; };
    const preview = await inspectSaveFile(file);
    const session = await prepareLoadedSession(preview);
    assert.equal(requests, 1);
    assert.equal(session.resumeLocationId, "office");
    assert.equal(session.gameState.getSnapshot().patient.id, "PAT001");
    assert.equal(session.gameState.getSnapshot().journal.length, 2);
    assert.equal(session.gameState.getSnapshot().metadata.revision, 4);
    assert.equal(session.directoryHandle, null);
    assert.equal(file.content, original);
    assert.equal(file.writes, writes);
    session.saveManager.dispose();
});

test("Autorisation refusée : partie non démarrée et fichier intact", async () => {
    const { file } = await saved();
    const preview = await inspectSaveFile(file);
    const original = file.content, writes = file.writes;
    file.permission = "denied";
    await assert.rejects(prepareLoadedSession(preview), { name: "SaveAccessDeniedError" });
    assert.equal(file.content, original);
    assert.equal(file.writes, writes);
});

test("Fichier changé après récapitulatif : refus avant toute écriture", async () => {
    const { file } = await saved();
    const preview = await inspectSaveFile(file);
    file.content += " ";
    const changed = file.content, writes = file.writes;
    await assert.rejects(prepareLoadedSession(preview), { name: "SavePreviewChangedError" });
    assert.equal(file.content, changed);
    assert.equal(file.writes, writes);
});

test("Fichiers corrompus, anciens, incompatibles ou trop grands : refus sans modification", async () => {
    const { file } = await saved();
    const original = file.content, writes = file.writes;
    const envelope = JSON.parse(original);
    envelope.formatVersion = "autre";
    for (const invalid of ["{", '{"kind":"drmaison-save-access-test"}', JSON.stringify(envelope)]) {
        file.content = invalid;
        await assert.rejects(inspectSaveFile(file));
        assert.equal(file.content, invalid);
        assert.equal(file.writes, writes);
    }
    let textRead = false;
    file.getFile = async () => ({ size: CONFIG.maxFileBytes + 1, text: async () => { textRead = true; return original; } });
    await assert.rejects(inspectSaveFile(file), /volumineux/);
    assert.equal(textRead, false);
});

test("Partie terminée : consultation sans permission d'écriture, sans flux et sans mutation", async () => {
    const { file } = await saved({ completed: true });
    const content = file.content, writes = file.writes;
    file.permission = "denied";
    file.requestPermission = async () => { throw new Error("Aucune demande d'écriture"); };
    file.queryPermission = async () => { throw new Error("Aucune requête d'écriture"); };
    const preview = await inspectSaveFile(file);
    assert.equal(preview.summary.status, "completed");
    const session = await prepareLoadedSession(preview);
    assert.equal(session.saveManager.getStatus().state, "readOnly");
    assert.throws(() => session.gameState.applyEvent({ id: "after", type: "test" }, () => {}), /lecture seule/);
    assert.equal(file.content, content);
    assert.equal(file.writes, writes);
    session.saveManager.dispose();
});

test("Lieu inconnu : accueil autorisé sans réécriture de l'état enregistré", async () => {
    const { file } = await saved({ mutate: state => {
        state.world.discoveredLocationIds = ["ANCIEN_LIEU"];
        state.world.lastLocationId = "ANCIEN_LIEU";
    } });
    const content = file.content, writes = file.writes;
    const session = await prepareLoadedSession(await inspectSaveFile(file));
    assert.equal(session.resumeLocationId, "reception");
    assert.equal(session.gameState.getSnapshot().world.lastLocationId, "ANCIEN_LIEU");
    assert.equal(file.content, content);
    assert.equal(file.writes, writes);
    session.saveManager.dispose();
});

test("Obligation non prise en charge : refus plutôt que contournement silencieux", async () => {
    const { file } = await saved({ mutate: state => { state.progression.pendingDialogueId = "FUTUR_DIALOGUE"; } });
    const content = file.content;
    await assert.rejects(inspectSaveFile(file), /progression/);
    assert.equal(file.content, content);
});

test("Recherche du dossier : racine ou dossier final, identité exigée, aucune création", async () => {
    const { root, session, file } = await saved();
    const count = session.directoryHandle.entries.size;
    assert.equal(await findSaveDirectory(root, file), session.directoryHandle);
    assert.equal(await findSaveDirectory(session.directoryHandle, file), session.directoryHandle);
    const other = makeDirectory();
    const copy = await other.getFileHandle(file.name, { create: true });
    copy.content = file.content;
    await assert.rejects(findSaveDirectory(other, file), /ne contient pas/);
    assert.equal(other.entries.size, 1);
    assert.equal(session.directoryHandle.entries.size, count);
});

test("Debut rechargé : confirmation au QG après sélection du bon dossier", async () => {
    const { root, file } = await saved();
    const session = await prepareLoadedSession(await inspectSaveFile(file));
    assert.equal(session.resumeLocationId, "reception");
    session.directoryHandle = await findSaveDirectory(root, file);
    performProgressionAction(session.gameState, "BEGIN_WELCOME", "reception");
    performProgressionAction(session.gameState, "WELCOME", "reception");
    await confirmPatient(session, "office");
    assert.equal(session.gameState.getSnapshot().patient.id, "PAT001");
    assert.ok(session.fileName.includes("_PAT001_"));
    assert.equal(session.directoryHandle.entries.has(file.name), false);
    session.saveManager.dispose();
});

function makePanel() {
    const panel = Object.create(MainMenuPanel.prototype);
    Object.assign(panel, {
        busy: false, started: false, destroyed: false, pendingSession: null,
        loadPreview: null, loadSupported: true, message: { textContent: "" },
        refresh() {}, renderLoadPreview() {}, showView(view) { this.view = view; },
        onStart(session) { this.receivedSession = session; }
    });
    return panel;
}

test("Menu : récapitulatif avant reprise, annulation du changement conserve la sélection", async () => {
    const { file } = await saved({ confirmed: true });
    const originalWindow = globalThis.window;
    globalThis.window = { showOpenFilePicker: async () => [file] };
    try {
        const panel = makePanel();
        await panel.chooseLoad();
        assert.equal(panel.started, false);
        assert.equal(panel.receivedSession, undefined);
        const preview = panel.loadPreview;
        globalThis.window.showOpenFilePicker = async () => { throw new DOMException("Annulé", "AbortError"); };
        await panel.chooseLoad();
        assert.equal(panel.loadPreview, preview);
        await panel.resumeLoaded();
        assert.equal(panel.started, true);
        assert.equal(panel.receivedSession.resumeLocationId, "office");
        panel.receivedSession.saveManager.dispose();
    } finally { globalThis.window = originalWindow; }
});

test("Menu : refus de permission conserve le résumé, annulation revient sans écriture", async () => {
    const { file } = await saved();
    const panel = makePanel();
    panel.loadPreview = await inspectSaveFile(file);
    file.permission = "denied";
    const content = file.content, writes = file.writes;
    await panel.resumeLoaded();
    assert.equal(panel.started, false);
    assert.ok(panel.loadPreview);
    assert.match(panel.message.textContent, /autorisation/i);
    panel.back();
    assert.equal(panel.view, "home");
    assert.equal(panel.loadPreview, null);
    assert.equal(file.content, content);
    assert.equal(file.writes, writes);
});
