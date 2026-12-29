import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "../helpers/modules.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

const { prepareNewGame } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { confirmPatient } = await loadProjectModule("assets/js/systems/PatientConfirmationService.js");
const { performProgressionAction: act, canEnterLocation, discoverLocation, validateTechnicalProgression } =
    await loadProjectModule("assets/js/systems/ProgressionSystem.js");
const { persistProgression } = await loadProjectModule("assets/js/systems/ProgressionPersistence.js");
const { inspectSaveFile, prepareLoadedSession } = await loadProjectModule("assets/js/systems/LoadGameService.js");
const { SaveCodec } = await loadProjectModule("assets/js/systems/SaveCodec.js");
const { validateSavedState } = await loadProjectModule("assets/js/core/GameState.js");

async function create() {
    const session = await prepareNewGame({ className: "3A", name: "Essai", memberCount: 3 }, makeDirectory(),
        { createdAt: "2000-01-01T00:00:00.000Z" });
    await session.saveManager.initialize();
    return session;
}
function welcome(session) {
    act(session.gameState, "BEGIN_WELCOME", "reception");
    act(session.gameState, "WELCOME", "reception");
}
async function assigned() {
    const session = await create();
    welcome(session);
    await confirmPatient(session, "office");
    return session;
}
async function reopen(session) {
    await session.saveManager.flush();
    session.saveManager.dispose();
    return prepareLoadedSession(await inspectSaveFile(session.fileHandle));
}

test("Objectif initial unique ; accès QG et actions futures refusés sans effet", async () => {
    const s = await create();
    const before = s.gameState.getSnapshot();
    assert.equal(before.progression.objectiveId, "WELCOME");
    assert.equal(canEnterLocation(before, "office"), false);
    assert.throws(() => discoverLocation(s.gameState, "office"), /inaccessible/);
    for (const [action, location] of [["NOTE", "reception"], ["BEGIN_CONCLUDE", "office"], ["TRANSITION", "office"]]) {
        assert.throws(() => act(s.gameState, action, location));
    }
    await assert.rejects(confirmPatient(s, "office"), /indisponible/);
    assert.deepEqual(s.gameState.getSnapshot(), before);
    s.saveManager.dispose();
});

test("Dialogue terminé : droit, journal et prochain objectif dans une seule révision", async () => {
    const s = await create();
    act(s.gameState, "BEGIN_WELCOME", "reception");
    assert.throws(() => act(s.gameState, "WELCOME", "office"), /indisponible/);
    const revision = s.gameState.getSnapshot().metadata.revision;
    act(s.gameState, "WELCOME", "reception");
    const state = s.gameState.getSnapshot();
    assert.equal(state.metadata.revision, revision + 1);
    assert.equal(state.progression.objectiveId, "PATIENT");
    assert.deepEqual(state.progression.completedMissionIds, ["P_WELCOME"]);
    assert.equal(canEnterLocation(state, "office"), true);
    assert.equal(state.journal.length, 1);
    act(s.gameState, "WELCOME", "reception");
    assert.deepEqual(s.gameState.getSnapshot(), state);
    await s.saveManager.flush(); s.saveManager.dispose();
});

test("Découverte d'un lieu autorisé : une seule acquisition, sans sauvegarde à chaque passage", async () => {
    const s = await create(); welcome(s);
    discoverLocation(s.gameState, "office");
    const before = s.gameState.getSnapshot();
    discoverLocation(s.gameState, "office");
    assert.deepEqual(s.gameState.getSnapshot(), before);
    assert.equal(before.world.lastLocationId, "office");
    await s.saveManager.flush(); s.saveManager.dispose();
});

test("Dialogue interrompu : reprise au début, aucun droit prématuré, aucune réécriture", async () => {
    let s = await create();
    act(s.gameState, "BEGIN_WELCOME", "reception");
    s = await reopen(s);
    const content = s.fileHandle.content, writes = s.fileHandle.writes;
    assert.equal(s.gameState.getSnapshot().progression.pendingDialogueId, "WELCOME");
    assert.equal(canEnterLocation(s.gameState.getSnapshot(), "office"), false);
    act(s.gameState, "BEGIN_WELCOME", "reception");
    assert.equal(s.fileHandle.writes, writes);
    assert.equal(s.fileHandle.content, content);
    await persistProgression(s, "WELCOME", "reception");
    assert.equal(s.gameState.getSnapshot().journal.length, 1);
    s.saveManager.dispose();
});

test("Patient confirmé : transition durable obligatoire avant toute acquisition", async () => {
    let s = await assigned();
    assert.deepEqual(s.gameState.getSnapshot().progression.pendingTransition,
        { fromChapterId: "P", toChapterId: "D04_TEST" });
    assert.throws(() => act(s.gameState, "BEGIN_NOTE", "reception"), /indisponible/);
    s = await reopen(s);
    assert.equal(s.gameState.getSnapshot().progression.objectiveId, null);
    const content = s.fileHandle.content;
    assert.equal(s.fileHandle.content, content);
    await persistProgression(s, "TRANSITION", "office");
    const state = s.gameState.getSnapshot();
    assert.equal(state.progression.objectiveId, "NOTE");
    assert.equal(state.progression.chapterId, "D04_TEST");
    act(s.gameState, "TRANSITION", "office");
    assert.deepEqual(s.gameState.getSnapshot(), state);
    s = await reopen(s);
    assert.equal(s.gameState.getSnapshot().progression.pendingTransition, null);
    s.saveManager.dispose();
});

test("Acquisition : note unique, journal lié et aucune consultation inventée", async () => {
    let s = await assigned();
    act(s.gameState, "TRANSITION");
    act(s.gameState, "BEGIN_NOTE", "reception");
    await persistProgression(s, "NOTE", "reception");
    const before = s.gameState.getSnapshot();
    assert.deepEqual(before.acquisitions.resourceIds, ["D04_TEST_NOTE"]);
    assert.deepEqual(before.consultedResourceIds, []);
    assert.deepEqual(before.journal.at(-1).resourceIds, ["D04_TEST_NOTE"]);
    s = await reopen(s);
    act(s.gameState, "BEGIN_NOTE", "reception");
    act(s.gameState, "NOTE", "reception");
    assert.deepEqual(s.gameState.getSnapshot(), { ...before, metadata: s.gameState.getSnapshot().metadata });
    assert.equal(s.gameState.getSnapshot().progression.objectiveId, "CONCLUDE");
    s.saveManager.dispose();
});

test("Échec d'écriture puis réessai : même objectif acquis, même journal et même révision", async () => {
    const s = await create();
    act(s.gameState, "BEGIN_WELCOME", "reception");
    await s.saveManager.flush();
    s.fileHandle.failNextWrite = true;
    await assert.rejects(persistProgression(s, "WELCOME", "reception"), /Échec simulé/);
    const state = s.gameState.getSnapshot();
    assert.equal(s.saveManager.getStatus().state, "error");
    await persistProgression(s, "WELCOME", "reception");
    assert.deepEqual(s.gameState.getSnapshot(), state);
    assert.equal(s.saveManager.getStatus().state, "saved");
    s.saveManager.dispose();
});

test("Fin : écriture confirmée avant consultation ; reprise sans écriture ni verdict médical", async () => {
    let s = await assigned();
    act(s.gameState, "TRANSITION");
    act(s.gameState, "BEGIN_NOTE", "reception");
    act(s.gameState, "NOTE", "reception");
    act(s.gameState, "BEGIN_CONCLUDE", "office");
    s = await reopen(s);
    assert.equal(s.resumeLocationId, "office");
    await persistProgression(s, "CONCLUDE", "office");
    const state = s.gameState.getSnapshot();
    assert.equal(s.saveManager.getStatus().state, "readOnly");
    assert.deepEqual(state.outcome, { kind: "technicalCompletion" });
    assert.deepEqual(state.results, []);
    assert.equal(state.medicalTime.consumedHours, 0);
    const writes = s.fileHandle.writes, content = s.fileHandle.content;
    s = await reopen(s);
    assert.equal(s.fileHandle.writes, writes);
    assert.equal(s.fileHandle.content, content);
    assert.equal(s.saveManager.getStatus().state, "readOnly");
    s.saveManager.dispose();
});

test("Dernière écriture en échec : réessai de la même fin avant passage en lecture seule", async () => {
    const s = await assigned();
    act(s.gameState, "TRANSITION");
    act(s.gameState, "BEGIN_NOTE", "reception");
    act(s.gameState, "NOTE", "reception");
    act(s.gameState, "BEGIN_CONCLUDE", "office");
    await s.saveManager.flush();
    s.fileHandle.failNextWrite = true;
    await assert.rejects(persistProgression(s, "CONCLUDE", "office"), /Échec simulé/);
    const state = s.gameState.getSnapshot();
    assert.equal(state.metadata.status, "completed");
    assert.equal(s.saveManager.getStatus().state, "error");
    await persistProgression(s, "CONCLUDE", "office");
    assert.deepEqual(s.gameState.getSnapshot(), state);
    assert.equal(s.saveManager.getStatus().state, "readOnly");
    s.saveManager.dispose();
});

test("Contrôle du catalogue : droits, objectifs, journal et événements contradictoires refusés", async () => {
    const s = await assigned();
    const state = s.gameState.getSnapshot();
    for (const mutate of [
        value => { value.progression.objectiveId = "INCONNU"; },
        value => { value.acquisitions.rightIds = []; },
        value => { value.appliedEventIds.push("progress:NOTE"); },
        value => { value.journal = []; },
        value => { value.progression.pendingDialogueId = "CONCLUDE"; }
    ]) {
        const bad = structuredClone(state); mutate(bad);
        assert.throws(() => validateTechnicalProgression(bad), /progression/);
    }
    s.saveManager.dispose();
});

test("Version précédente : refus explicite sans écriture ni conversion", async () => {
    const s = await create();
    const state = s.gameState.createSaveSnapshot();
    state.versions.game = "0.1.0";
    const codec = new SaveCodec(validateSavedState);
    await assert.rejects(codec.encode(state), /incompatibles/);
    // Produire une ancienne enveloppe avec l'API native pour vérifier le chemin de lecture.
    const envelope = JSON.parse(s.fileHandle.content);
    const { SAVE_FORMAT_CONFIG: config } = await loadProjectModule("assets/js/config/saveFormatConfig.js");
    const key = await crypto.subtle.importKey("raw", Buffer.from(config.keyBase64, "base64"), "AES-GCM", false, ["encrypt"]);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const header = [envelope.format, envelope.formatVersion, envelope.cipher, envelope.keyId];
    const payload = await crypto.subtle.encrypt({ name: "AES-GCM", iv,
        additionalData: new TextEncoder().encode(JSON.stringify(header)), tagLength: 128 },
        key, new TextEncoder().encode(JSON.stringify(state)));
    envelope.iv = Buffer.from(iv).toString("base64");
    envelope.payload = Buffer.from(payload).toString("base64");
    s.fileHandle.content = JSON.stringify(envelope);
    const content = s.fileHandle.content, writes = s.fileHandle.writes;
    await assert.rejects(inspectSaveFile(s.fileHandle), /incompatibles/);
    assert.equal(s.fileHandle.content, content);
    assert.equal(s.fileHandle.writes, writes);
    s.saveManager.dispose();
});

test("Modale : double validation bloquée ; échec conservé puis fermeture après sauvegarde seulement", async () => {
    const { ProgressionPanel } = await loadProjectModule("assets/js/ui/ProgressionPanel.js");
    const panel = Object.create(ProgressionPanel.prototype);
    let release, calls = 0, closed = 0;
    const gate = new Promise(resolve => { release = resolve; });
    Object.assign(panel, {
        element: { open: true, close() { this.open = false; } },
        actionLocked: false, busy: false, committing: false,
        index: 0, lines: ["Dernière réplique"], heldKeys: new Set(),
        error: {}, nextButton: {}, previousButton: {},
        removeKeyboardListeners() {}, lockForFrame() {}, onClose() { closed++; },
        async onConfirm() { calls++; await gate; throw new Error("Échec simulé"); }
    });
    const originalError = console.error;
    console.error = () => {};
    try {
        const pending = panel.move(1);
        await panel.move(1);
        assert.equal(calls, 1);
        assert.equal(panel.isOpen, true);
        assert.equal(closed, 0);
        release(); await pending;
        assert.equal(panel.isOpen, true);
        assert.match(panel.error.textContent, /Réessayez/);
        await panel.move(-1);
        assert.equal(panel.index, 0);
        panel.onConfirm = async () => { calls++; };
        await panel.move(1);
        assert.equal(calls, 2);
        assert.equal(closed, 1);
        assert.equal(panel.isOpen, false);
    } finally { console.error = originalError; }
});

test("Scène : porte verrouillée puis accessible ; obligations reprises avant exploration", async () => {
    globalThis.Phaser = { Scene: class {} };
    const { HospitalScene } = await loadProjectModule("assets/js/scenes/HospitalScene.js");
    const scene = new HospitalScene();
    const session = await create();
    let fades = 0, message;
    Object.assign(scene, { session, roomId: "reception", room: { destination: "office" },
        dialogue: { isOpen: false }, patientPanel: { isOpen: false }, progressionPanel: { isOpen: false },
        interactionMessage: { setText(text) { message = text; } },
        player: { body: { setVelocity() {} } },
        cameras: { main: { once() {}, fadeOut() { fades++; } } },
        openProgressionAction(title, lines, action) { this.obligation = { title, lines, action }; },
        openProgressionDialogue() { this.obligation = { dialogue: true }; }
    });
    scene.changeRoom();
    assert.equal(fades, 0);
    assert.match(message, /fermé/);
    act(session.gameState, "BEGIN_WELCOME", "reception");
    assert.equal(scene.resumeObligation(), true);
    assert.deepEqual(scene.obligation, { dialogue: true });
    act(session.gameState, "WELCOME", "reception");
    scene.changeRoom(); scene.changeRoom();
    assert.equal(fades, 1);
    assert.equal(session.gameState.getSnapshot().world.lastLocationId, "office");
    await session.saveManager.flush();
    await confirmPatient(session, "office");
    assert.equal(scene.resumeObligation(), true);
    assert.equal(scene.obligation.action, "TRANSITION");
    session.saveManager.dispose();
});
