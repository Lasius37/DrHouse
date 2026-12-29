import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "../helpers/modules.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

const { prepareNewGame, normalizeGroup, buildInitialFileName, sanitizeFilePart } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { MainMenuPanel } = await loadProjectModule("assets/js/ui/MainMenuPanel.js");
const { SaveCodec } = await loadProjectModule("assets/js/systems/SaveCodec.js");
const { validateSavedState } = await loadProjectModule("assets/js/core/GameState.js");
const options = { gameId: "TEST_CREATION", createdAt: "2000-01-01T10:20:30.000Z" };
const group = { className: "3A", name: "Les Fourmis", memberCount: 3 };

function makePanel() {
    const panel = Object.create(MainMenuPanel.prototype);
    Object.assign(panel, {
        busy: false, pendingSession: null, started: false, destroyed: false, supported: true,
        message: { textContent: "" },
        form: {
            reportValidity: () => true,
            elements: { className: { value: "3A" }, groupName: { value: "Les Fourmis" }, memberCount: { value: "3" } }
        },
        refresh() {}, renderLoadPreview() {}, showView(view) { this.view = view; },
        onStart(session) { this.receivedSession = session; }
    });
    return panel;
}

test("Préparation : groupe normalisé, fichier Debut vide et aucun démarrage avant initialisation", async () => {
    const root = makeDirectory();
    const session = await prepareNewGame({ ...group, name: " Les / Fourmis " }, root, options);
    assert.match(session.fileName, /^3A_Debut_LesFourmis_\d{8}_\d{6}\.drmaison$/);
    assert.equal(session.gameState.getSnapshot().group.name, "Les / Fourmis");
    assert.equal(session.gameState.getSnapshot().patient, null);
    assert.equal(session.fileHandle.content, "");
    assert.equal(session.saveManager.getStatus().lastSavedRevision, 0);
    await session.saveManager.initialize();
    const saved = await new SaveCodec(validateSavedState).decode(session.fileHandle.content);
    assert.equal(saved.metadata.revision, 1);
    assert.equal(saved.patient, null);
    assert.equal(saved.versions.scenario.id, "PROTO_D04");
    assert.equal(session.saveManager.getStatus().state, "saved");
    session.saveManager.dispose();
});

test("Collision : suffixe distinct, contenu préexistant conservé", async () => {
    const root = makeDirectory();
    const first = await prepareNewGame(group, root, options);
    first.fileHandle.content = "CONTENU À CONSERVER";
    const second = await prepareNewGame(group, root, options);
    assert.equal(second.fileName, first.fileName.replace(".drmaison", "_02.drmaison"));
    assert.equal(first.fileHandle.content, "CONTENU À CONSERVER");
    assert.equal(second.fileHandle.content, "");
    first.saveManager.cancelCreation(); second.saveManager.cancelCreation();
});

test("Groupe invalide : refus avant toute création de dossier", async () => {
    for (const invalid of [
        { ...group, name: " " }, { ...group, className: "///" },
        { ...group, memberCount: 0 }, { ...group, memberCount: true },
        { ...group, memberCount: 1.5 }
    ]) {
        const root = makeDirectory();
        await assert.rejects(prepareNewGame(invalid, root, options));
        assert.equal(root.entries.size, 0);
    }
    assert.deepEqual(normalizeGroup({ ...group, className: " 3A " }), group);
});

test("Nom de fichier : date initiale stable et caractères de chemin retirés", async () => {
    const session = await prepareNewGame(group, makeDirectory(), options);
    const state = session.gameState.getSnapshot();
    const name = buildInitialFileName(state);
    state.metadata.savedAt = "2026-01-01T00:00:00.000Z";
    state.metadata.revision = 42;
    assert.equal(buildInitialFileName(state), name);
    assert.equal(sanitizeFilePart("😀".repeat(31)), "😀".repeat(30));
    assert.equal(sanitizeFilePart("é".repeat(80)).length, 60);
    session.saveManager.cancelCreation();
});

test("Menu : double validation bloquée et exploration après sauvegarde confirmée seulement", async () => {
    const originalWindow = globalThis.window;
    let release, entered, calls = 0;
    const gate = new Promise(resolve => { release = resolve; });
    const closed = new Promise(resolve => { entered = resolve; });
    const root = makeDirectory({ beforeClose: async () => { entered(); await gate; } });
    globalThis.window = { showDirectoryPicker: async () => { calls++; return root; } };
    const panel = makePanel();
    try {
        const pending = panel.create();
        await panel.create();
        await closed;
        assert.equal(calls, 1);
        assert.equal(panel.started, false);
        assert.equal(panel.receivedSession, undefined);
        release();
        await pending;
        assert.equal(panel.started, true);
        assert.equal(panel.receivedSession.saveManager.getStatus().state, "saved");
        panel.back();
        assert.equal(panel.pendingSession, panel.receivedSession);
        panel.pendingSession.saveManager.dispose();
    } finally { release(); globalThis.window = originalWindow; }
});

test("Menu : annulation du sélecteur conserve le formulaire et ne crée rien", async () => {
    const originalWindow = globalThis.window;
    globalThis.window = { showDirectoryPicker: async () => { throw new DOMException("Annulé", "AbortError"); } };
    try {
        const panel = makePanel();
        await panel.create();
        assert.equal(panel.pendingSession, null);
        assert.equal(panel.form.elements.groupName.value, "Les Fourmis");
        assert.equal(panel.started, false);
        assert.match(panel.message.textContent, /annulé/);
    } finally { globalThis.window = originalWindow; }
});

test("Menu : échec initial puis réessai, même groupe et même fichier", async () => {
    const originalWindow = globalThis.window, originalError = console.error;
    const root = makeDirectory({ onNewFile: file => { file.failNextWrite = true; } });
    globalThis.window = { showDirectoryPicker: async () => root };
    console.error = () => {};
    try {
        const panel = makePanel();
        await panel.create();
        const session = panel.pendingSession;
        assert.equal(panel.started, false);
        assert.equal(session.saveManager.getStatus().state, "error");
        await panel.retryCreation();
        assert.equal(panel.receivedSession, session);
        assert.equal(panel.started, true);
        assert.equal(session.gameState.getSnapshot().metadata.revision, 1);
        session.saveManager.dispose();
    } finally { globalThis.window = originalWindow; console.error = originalError; }
});

test("Menu : retour après échec abandonne seulement la création, sans suppression", async () => {
    const originalWindow = globalThis.window, originalError = console.error;
    const root = makeDirectory({ onNewFile: file => { file.failNextWrite = true; } });
    globalThis.window = { showDirectoryPicker: async () => root };
    console.error = () => {};
    try {
        const panel = makePanel();
        await panel.create();
        const session = panel.pendingSession;
        panel.back();
        assert.equal(panel.pendingSession, null);
        assert.equal(panel.view, "home");
        assert.equal(session.saveManager.getStatus().state, "disposed");
        assert.equal(session.directoryHandle.entries.has(session.fileName), true);
        assert.match(panel.message.textContent, /conservé/);
    } finally { globalThis.window = originalWindow; console.error = originalError; }
});

test("Menu : navigateur incompatible ou formulaire invalide, aucun sélecteur", async () => {
    const originalWindow = globalThis.window;
    let calls = 0;
    globalThis.window = { showDirectoryPicker: async () => { calls++; return makeDirectory(); } };
    try {
        const panel = makePanel();
        panel.supported = false;
        await panel.create();
        panel.supported = true;
        panel.form.reportValidity = () => false;
        await panel.create();
        panel.form.reportValidity = () => true;
        panel.form.elements.groupName.value = " ";
        await panel.create();
        assert.equal(calls, 0);
        assert.equal(panel.started, false);
    } finally { globalThis.window = originalWindow; }
});

test("Annulation : impossible après première sauvegarde confirmée", async () => {
    const session = await prepareNewGame(group, makeDirectory(), options);
    await session.saveManager.initialize();
    assert.throws(() => session.saveManager.cancelCreation(), /Seule une création/);
    assert.equal(session.saveManager.getStatus().state, "saved");
    session.saveManager.dispose();
});

test("Garde d'exploration : une session absente ou non confirmée revient au menu", async () => {
    const originalPhaser = globalThis.Phaser;
    globalThis.Phaser = { Scene: class {} };
    try {
        const { HospitalScene } = await loadProjectModule("assets/js/scenes/HospitalScene.js");
        for (const session of [undefined, {
            saveManager: { getStatus: () => ({ lastSavedRevision: 0, state: "error" }) },
            gameState: { getSnapshot: () => ({ metadata: { status: "inProgress" } }) }
        }]) {
            const scene = new HospitalScene();
            scene.registry = new Map([["gameSession", session]]);
            let destination;
            scene.scene = { start: name => { destination = name; } };
            scene.create();
            assert.equal(destination, "MenuScene");
        }
    } finally { globalThis.Phaser = originalPhaser; }
});
