import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "../helpers/modules.mjs";

const { GameState, createInitialState, validateSavedState } = await loadProjectModule("assets/js/core/GameState.js");
const { SaveCodec } = await loadProjectModule("assets/js/systems/SaveCodec.js");
const { SaveManager } = await loadProjectModule("assets/js/systems/SaveManager.js");
const clock = () => "2026-01-02T00:00:00.000Z";

function makeGame() {
    return new GameState(createInitialState({ className: "3A", name: "Groupe fictif", memberCount: 3 }, {
        gameId: "TEST_PARTIE", createdAt: "2026-01-01T00:00:00.000Z"
    }));
}

function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return { promise, resolve };
}

function makeFile(content = "") {
    return {
        kind: "file", name: "TEST.drmaison", content, permission: "granted",
        writeCalls: 0, active: 0, maxActive: 0, permissionQueries: 0,
        async queryPermission(options) {
            assert.deepEqual(options, { mode: "readwrite" });
            this.permissionQueries++;
            return this.permission;
        },
        async getFile() {
            if (this.failNextRead) {
                this.failNextRead = false;
                throw new Error("Relecture interrompue");
            }
            return new Blob([this.content], { type: "application/json" });
        },
        async createWritable(options) {
            assert.equal(options.mode, "exclusive");
            if (this.permission !== "granted") throw new DOMException("Refus", "NotAllowedError");
            assert.equal(this.active, 0, "Aucun flux simultané");
            this.active++;
            this.maxActive = Math.max(this.maxActive, this.active);
            this.writeCalls++;
            let pending, finished = false;
            const file = this;
            return {
                async write(text) {
                    if (file.failNextWrite) {
                        file.failNextWrite = false;
                        throw new Error("Écriture interrompue");
                    }
                    pending = text;
                },
                async close() {
                    if (file.beforeClose) await file.beforeClose();
                    file.content = pending;
                    if (file.corruptAfterClose) file.content = "CONTENU INCORRECT";
                    finished = true;
                    file.active--;
                    if (file.failReadAfterClose) {
                        file.failReadAfterClose = false;
                        file.failNextRead = true;
                    }
                },
                async abort() {
                    if (!finished) { finished = true; file.active--; }
                }
            };
        }
    };
}

function acquire(game, id) {
    return game.applyEvent({ id: `right:${id}`, type: "rightGranted" }, state => {
        state.acquisitions.rightIds.push(id);
    });
}

test("Initialisation : aucun succès avant fermeture et relecture", { timeout: 5000 }, async () => {
    const game = makeGame(), file = makeFile();
    const entered = deferred(), release = deferred();
    file.beforeClose = async () => { entered.resolve(); await release.promise; };
    const manager = new SaveManager(game, file, { isNew: true, clock });
    const initialized = manager.initialize();
    await entered.promise;
    try {
        assert.equal(manager.getStatus().state, "saving");
        assert.equal(manager.getStatus().lastSavedRevision, 0);
        assert.equal(manager.getStatus().lastSavedAt, null);
        assert.throws(() => manager.dispose(), /Impossible de fermer/);
    } finally { release.resolve(); }
    await initialized;
    assert.equal(manager.getStatus().state, "saved");
    assert.equal(manager.getStatus().lastSavedRevision, 1);
    assert.equal(manager.getStatus().lastSavedAt, clock());
    assert.equal(game.getSnapshot().metadata.savedAt, null);
    const loaded = await new SaveCodec(validateSavedState).decode(file.content);
    assert.equal(loaded.metadata.revision, 1);
    manager.dispose();
});

test("Événements rapprochés : flux unique et révision récente sauvegardée", { timeout: 5000 }, async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    const entered = deferred(), release = deferred();
    file.beforeClose = async () => { entered.resolve(); await release.promise; };
    acquire(game, "A");
    await entered.promise;
    acquire(game, "B"); acquire(game, "C");
    assert.equal(manager.getStatus().lastSavedRevision, 1);
    release.resolve();
    await manager.flush();
    const loaded = await new SaveCodec(validateSavedState).decode(file.content);
    assert.deepEqual(loaded.acquisitions.rightIds, ["A", "B", "C"]);
    assert.equal(loaded.metadata.revision, 4);
    assert.equal(file.maxActive, 1);
    assert.equal(file.writeCalls, 3);
    assert.equal(manager.getStatus().isDirty, false);
    manager.dispose();
});

test("Échec puis réessai : mémoire intacte, dernière réussite conservée, aucun événement rejoué", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    const original = file.content;
    file.failNextWrite = true;
    acquire(game, "A");
    await assert.rejects(manager.flush(), /Écriture interrompue/);
    assert.equal(file.content, original);
    assert.equal(manager.getStatus().state, "error");
    assert.equal(manager.getStatus().lastSavedRevision, 1);
    acquire(game, "B");
    const attempts = file.writeCalls;
    await assert.rejects(manager.flush());
    assert.equal(file.writeCalls, attempts);
    assert.throws(() => manager.dispose(), /non enregistrés/);
    await manager.retry();
    assert.equal(game.getSnapshot().metadata.revision, 3);
    assert.deepEqual(game.getSnapshot().appliedEventIds, ["right:A", "right:B"]);
    assert.equal(manager.getStatus().lastSavedRevision, 3);
    assert.equal(manager.getStatus().state, "saved");
    manager.dispose();
});

test("Relecture échouée après fermeture : aucune fausse réussite, réessai du contenu propre à la session", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    file.failReadAfterClose = true;
    acquire(game, "A");
    await assert.rejects(manager.flush(), /Relecture interrompue/);
    assert.equal(manager.getStatus().lastSavedRevision, 1);
    assert.equal(manager.getStatus().isDirty, true);
    await manager.retry();
    assert.equal(manager.getStatus().lastSavedRevision, 2);
    assert.equal(game.getSnapshot().metadata.revision, 2);
    manager.dispose();
});

test("Modification externe : refus avant toute nouvelle écriture", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    file.content = "CONTENU EXTERNE À PRÉSERVER";
    const writes = file.writeCalls;
    acquire(game, "A");
    await assert.rejects(manager.flush(), /en dehors de cette session/);
    await assert.rejects(manager.retry(), /en dehors de cette session/);
    assert.equal(file.writeCalls, writes);
    assert.equal(file.content, "CONTENU EXTERNE À PRÉSERVER");
});

test("Nouveau fichier non vide ou permission refusée : aucune écriture", async () => {
    for (const [content, permission] of [["EXISTANT", "granted"], ["", "denied"]]) {
        const file = makeFile(content);
        file.permission = permission;
        const manager = new SaveManager(makeGame(), file, { isNew: true, clock });
        await assert.rejects(manager.initialize());
        assert.equal(file.writeCalls, 0);
        assert.equal(file.content, content);
        manager.dispose();
    }
});

test("Partie existante : contrôle d'identité sans réécriture à l'attachement", async () => {
    const game = makeGame();
    const snapshot = game.createSaveSnapshot(clock());
    const content = await new SaveCodec(validateSavedState).encode(snapshot);
    const file = makeFile(content);
    const reordered = Object.fromEntries(Object.entries(snapshot).reverse());
    const manager = new SaveManager(new GameState(reordered), file, { clock });
    await manager.initialize();
    assert.equal(file.writeCalls, 0);
    assert.equal(manager.getStatus().state, "saved");
    manager.dispose();
    const wrong = new SaveManager(makeGame(), file, { clock });
    await assert.rejects(wrong.initialize(), /ne correspond pas/);
    assert.equal(file.writeCalls, 0);
    wrong.dispose();
});

test("Partie terminée chargée : lecture seule, sans demande d'écriture", async () => {
    const game = makeGame();
    game.applyEvent({ id: "end", type: "technicalCompletion" }, state => {
        state.progression.missionId = null;
        state.progression.objectiveId = null;
        state.metadata.status = "completed";
        state.outcome = { kind: "technicalCompletion" };
    });
    const snapshot = game.createSaveSnapshot(clock());
    const file = makeFile(await new SaveCodec(validateSavedState).encode(snapshot));
    file.permission = "denied";
    const manager = new SaveManager(new GameState(snapshot), file, { clock });
    await manager.initialize();
    assert.equal(manager.getStatus().state, "readOnly");
    assert.equal(file.permissionQueries, 0);
    assert.equal(file.writeCalls, 0);
    await assert.rejects(manager.retry(), /indisponible/);
    manager.dispose();
});

test("Fin de partie : dernière écriture confirmée avant lecture seule", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    game.applyEvent({ id: "end", type: "technicalCompletion" }, state => {
        state.progression.missionId = null;
        state.progression.objectiveId = null;
        state.metadata.status = "completed";
        state.outcome = { kind: "technicalCompletion" };
    });
    await manager.flush();
    assert.equal(manager.getStatus().state, "readOnly");
    assert.equal(manager.getStatus().lastSavedRevision, 2);
    assert.equal(file.writeCalls, 2);
    manager.dispose();
});

test("Attente de sortie : pas de nouvelle écriture ; fermeture retire l'abonnement", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    await manager.flush(); await manager.flush();
    assert.equal(file.writeCalls, 1);
    manager.dispose();
    manager.dispose();
    assert.throws(() => manager.subscribe(() => {}), /fermé/);
    acquire(game, "APRÈS_FERMETURE");
    await Promise.resolve();
    assert.equal(file.writeCalls, 1);
    await assert.rejects(manager.flush(), /fermé/);
});

test("Permission retirée en cours de session : erreur sans nouveau flux, reprise après accord", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    file.permission = "prompt";
    acquire(game, "A");
    await assert.rejects(manager.flush(), /autorisation/);
    assert.equal(file.writeCalls, 1);
    assert.equal(manager.getStatus().lastSavedRevision, 1);
    file.permission = "granted";
    await manager.retry();
    assert.equal(manager.getStatus().lastSavedRevision, 2);
    assert.equal(game.getSnapshot().metadata.revision, 2);
    manager.dispose();
});

test("Contenu incorrect après fermeture : dernière réussite conservée et aucun écrasement automatique", async () => {
    const game = makeGame(), file = makeFile();
    const manager = new SaveManager(game, file, { isNew: true, clock });
    await manager.initialize();
    file.corruptAfterClose = true;
    acquire(game, "A");
    await assert.rejects(manager.flush(), /relecture ne correspond/);
    assert.equal(manager.getStatus().lastSavedRevision, 1);
    assert.equal(manager.getStatus().isDirty, true);
    const writes = file.writeCalls;
    await assert.rejects(manager.retry(), /en dehors de cette session/);
    assert.equal(file.writeCalls, writes);
    assert.equal(file.content, "CONTENU INCORRECT");
});
