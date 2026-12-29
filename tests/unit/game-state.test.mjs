import assert from "node:assert/strict";
import test from "node:test";
import { loadProjectModule } from "../helpers/modules.mjs";

const { GameState, createInitialState, validateGameState, validateSavedState } = await loadProjectModule("assets/js/core/GameState.js");
const { EventBus } = await loadProjectModule("assets/js/core/EventBus.js");
const { SaveCodec } = await loadProjectModule("assets/js/systems/SaveCodec.js");

function initial() {
    return createInitialState({ className: "3A", name: "Groupe fictif", memberCount: 3 }, {
        gameId: "TEST_PARTIE", createdAt: "2026-01-01T00:00:00.000Z"
    });
}

test("Création : état sans patient, structures complètes et copies indépendantes", () => {
    const input = initial();
    const game = new GameState(input);
    assert.equal(game.getSnapshot().patient, null);
    assert.equal(game.getSnapshot().versions.scenario.id, "PROTO_D04");
    input.group.name = "MODIFIÉ";
    const copy = game.getSnapshot();
    copy.group.name = "AUTRE";
    assert.equal(game.getSnapshot().group.name, "Groupe fictif");
    validateGameState(game.getSnapshot());
});

test("Validation : types, versions, références internes et informations inconnues", () => {
    for (const mutate of [
        s => { delete s.world; },
        s => { s.settings = {}; },
        s => { s.group.firstNames = ["Prénom"]; },
        s => { s.group.memberCount = true; },
        s => { s.metadata.revision = 0; },
        s => { s.metadata.createdAt = "2026-99-99"; },
        s => { s.versions.references = "autre"; },
        s => { s.appliedEventIds = ["x", "x"]; },
        s => { s.consultedResourceIds = ["INCONNUE"]; },
        s => { s.world.lastLocationId = "INCONNU"; },
        s => { s.progression.missionId = null; s.progression.objectiveId = "O1"; },
        s => { s.progression.missionId = "M1"; s.progression.objectiveId = "O1";
            s.progression.completedObjectiveIds = ["O1"]; },
        s => { s.results = [{ fictitious: true }]; },
        s => { s.medicalTime.consumedHours = 1; },
        s => { s.metadata.status = "completed"; },
        s => { s.group.name = new Date(); }
    ]) {
        const state = initial();
        mutate(state);
        assert.throws(() => validateGameState(state));
    }
});

test("Un événement regroupe acquisition, consultation et journal en une révision", () => {
    const game = new GameState(initial());
    const notices = [];
    game.subscribe(notice => notices.push(notice));
    const result = game.applyEvent({ id: "resource:TECH_DOC", type: "resourceConsulted" }, state => {
        state.acquisitions.resourceIds.push("TECH_DOC");
        state.consultedResourceIds.push("TECH_DOC");
        state.journal.push({ id: "J1", chapterId: "P", text: "Document technique consulté.", resourceIds: ["TECH_DOC"] });
    });
    assert.equal(result.applied, true);
    assert.equal(result.revision, 2);
    assert.deepEqual(notices, [{ id: "resource:TECH_DOC", type: "resourceConsulted", revision: 2 }]);
    assert.deepEqual(game.getSnapshot().consultedResourceIds, ["TECH_DOC"]);
});

test("Événement répété : aucun effet, aucune révision et aucune notification supplémentaire", () => {
    const game = new GameState(initial());
    let notices = 0;
    game.subscribe(() => { notices++; });
    const event = { id: "right:TECH", type: "rightGranted" };
    game.applyEvent(event, state => { state.acquisitions.rightIds.push("TECH"); });
    const before = game.getSnapshot();
    const result = game.applyEvent(event, () => { throw new Error("Ne doit pas être exécuté"); });
    assert.equal(result.applied, false);
    assert.equal(notices, 1);
    assert.deepEqual(game.getSnapshot(), before);
    const restored = new GameState(before);
    assert.equal(restored.applyEvent(event, () => {}).applied, false);
});

test("Échec du producteur ou état invalide : aucune modification partielle", () => {
    const game = new GameState(initial());
    let notices = 0;
    game.subscribe(() => { notices++; });
    const before = game.getSnapshot();
    assert.throws(() => game.applyEvent({ id: "a", type: "test" }, state => {
        state.acquisitions.rightIds.push("PARTIEL");
        throw new Error("Refus");
    }));
    assert.throws(() => game.applyEvent({ id: "b", type: "test" }, state => {
        state.world.lastLocationId = "NON_DÉCOUVERT";
    }));
    assert.deepEqual(game.getSnapshot(), before);
    assert.equal(notices, 0);
});

test("Référence gardée par le producteur : aucun accès à l'état interne après validation", () => {
    const game = new GameState(initial());
    let reference;
    game.applyEvent({ id: "a", type: "test" }, state => {
        reference = state;
        state.acquisitions.rightIds.push("TECH");
    });
    reference.acquisitions.rightIds.push("PARASITE");
    assert.deepEqual(game.getSnapshot().acquisitions.rightIds, ["TECH"]);
});

test("Identité, révision, nom du groupe et patient confirmé restent protégés", () => {
    for (const mutate of [
        s => { s.metadata.gameId = "AUTRE"; },
        s => { s.metadata.revision++; },
        s => { s.metadata.savedAt = "2026-01-01T00:01:00.000Z"; },
        s => { s.group.name = "AUTRE"; },
        s => { s.appliedEventIds.push("AUTRE"); }
    ]) {
        const game = new GameState(initial());
        assert.throws(() => game.applyEvent({ id: "a", type: "test" }, mutate));
        assert.equal(game.getSnapshot().metadata.revision, 1);
    }
    const game = new GameState(initial());
    game.applyEvent({ id: "patient:PAT001", type: "patientConfirmed" }, state => {
        state.patient = { id: "PAT001", difficulty: "intermediate" };
        state.versions.scenario = { id: "PAT001", version: 6 };
    });
    assert.throws(() => game.applyEvent({ id: "change", type: "test" }, state => {
        state.patient = null;
        state.versions.scenario = { id: "PROTO_D04", version: 1 };
    }), /immuable/);
});

test("Les acquisitions et le journal définitifs ne peuvent pas être retirés", () => {
    const state = initial();
    state.acquisitions.resourceIds = ["DOC"];
    state.consultedResourceIds = ["DOC"];
    state.journal = [{ id: "J1", chapterId: "P", text: "Acquis", resourceIds: ["DOC"] }];
    for (const mutate of [
        s => { s.consultedResourceIds = []; },
        s => { s.acquisitions.resourceIds = []; s.consultedResourceIds = []; s.journal = []; },
        s => { s.journal[0].text = "RÉÉCRIT"; }
    ]) {
        const game = new GameState(state);
        assert.throws(() => game.applyEvent({ id: "a", type: "test" }, mutate));
        assert.deepEqual(game.getSnapshot(), state);
    }
});

test("Réentrance : refus pendant la modification, erreurs d'écouteurs isolées après validation", () => {
    const game = new GameState(initial());
    assert.throws(() => game.applyEvent({ id: "a", type: "test" }, () => {
        game.applyEvent({ id: "b", type: "test" }, () => {});
    }), /déjà en cours/);
    assert.equal(game.getSnapshot().metadata.revision, 1);
    game.subscribe(() => { game.applyEvent({ id: "nested", type: "test" }, () => {}); });
    let observed = 0;
    const unsubscribe = game.subscribe(() => { observed++; });
    const result = game.applyEvent({ id: "c", type: "test" }, () => {});
    assert.equal(result.listenerErrors.length, 1);
    assert.equal(result.revision, 2);
    assert.equal(observed, 1);
    unsubscribe();
    game.applyEvent({ id: "d", type: "test" }, () => {});
    assert.equal(observed, 1);
});

test("Modification asynchrone refusée sans état partiel", async () => {
    const game = new GameState(initial());
    assert.throws(() => game.applyEvent({ id: "a", type: "test" }, async state => {
        state.acquisitions.rightIds.push("AVANT");
        await Promise.resolve();
        state.acquisitions.rightIds.push("APRÈS");
    }), /synchrone/);
    await Promise.resolve();
    assert.deepEqual(game.getSnapshot(), initial());
});

test("Fin technique : lecture seule et aucune obligation restante", () => {
    const game = new GameState(initial());
    game.applyEvent({ id: "end", type: "technicalCompletion" }, state => {
        state.progression.missionId = null;
        state.progression.objectiveId = null;
        state.metadata.status = "completed";
        state.outcome = { kind: "technicalCompletion" };
    });
    assert.throws(() => game.applyEvent({ id: "after", type: "test" }, () => {}), /lecture seule/);
    assert.equal(game.getSnapshot().metadata.revision, 2);
});

test("Instantané chiffré : daté sans modifier la partie, relu avec le validateur complet", async () => {
    const game = new GameState(initial());
    const snapshot = game.createSaveSnapshot("2026-01-01T00:01:00.000Z");
    assert.equal(game.getSnapshot().metadata.savedAt, null);
    assert.equal(game.getSnapshot().metadata.revision, 1);
    const codec = new SaveCodec(validateSavedState);
    await assert.rejects(codec.encode(initial()), /non daté/);
    assert.throws(() => game.createSaveSnapshot(null), /non daté/);
    const decoded = await codec.decode(await codec.encode(snapshot));
    assert.deepEqual(decoded, snapshot);
    assert.deepEqual(new GameState(decoded).getSnapshot(), snapshot);
});

test("EventBus : désabonnement, exception isolée et écouteur asynchrone signalé", () => {
    const bus = new EventBus();
    assert.throws(() => bus.on("", () => {}));
    let calls = 0;
    bus.on("test", () => { throw new Error("Écouteur en erreur"); });
    bus.on("test", async () => {});
    const unsubscribe = bus.on("test", () => { calls++; });
    assert.equal(bus.emit("test", null).length, 2);
    assert.equal(calls, 1);
    unsubscribe();
    bus.emit("test", null);
    assert.equal(calls, 1);
});
