import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { loadProjectModule } from "../helpers/modules.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

const root = new URL("../../", import.meta.url);
const data = Object.fromEntries(await Promise.all(Object.entries({
    patientCase: "data/patients/PAT001/case.json", patientInternal: "data/patients/PAT001/internal.json",
    encyclopedia: "data/encyclopedia/catalog.json", references: "data/references/catalog.json"
}).map(async ([key, path]) => [key, JSON.parse(await readFile(new URL(path, root), "utf8"))])));
const { ClinicalGameState, createClinicalInitialState, createClinicalSaveManager } = await loadProjectModule("assets/js/core/ClinicalGameState.js");
const { checkClinicalHypotheses, canEnterClinicalLocation, resolveClinicalResumeLocation } = await loadProjectModule("assets/js/systems/ClinicalProgressionSystem.js");
const { validateClinicalState } = await loadProjectModule("assets/js/core/clinicalStateValidation.js");
const { GameState, createInitialState, validateGameState, validateSavedState } = await loadProjectModule("assets/js/core/GameState.js");
const { SaveCodec } = await loadProjectModule("assets/js/systems/SaveCodec.js");
const { buildInitialFileName, buildPatientFileName } = await loadProjectModule("assets/js/systems/NewGameService.js");

const group = { className: "3A", name: "C1 Essai", memberCount: 3 };
const options = { gameId: "CLINICAL_TEST", createdAt: "2000-01-01T00:00:00.000Z" };
const validChoice = Object.keys(data.patientInternal.hypotheses).filter(id => data.patientInternal.hypotheses[id].acceptableInC1).sort();
function game() { return new ClinicalGameState(createClinicalInitialState(group, options), data); }
function entry(value) {
    value.dispatch("welcomeStart", { location: "reception" });
    value.dispatch("welcomeComplete", { location: "reception" });
    value.dispatch("confirmPatient", { location: "office" });
}
function c1(value) { entry(value); value.dispatch("enterC1"); }
function documents(value, reverse = false) {
    value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    for (const [resourceId, location] of reverse ? [["ANALYSIS_GUIDE", "laboratory"], ["ENCYCLOPEDIA", "library"]]
        : [["ENCYCLOPEDIA", "library"], ["ANALYSIS_GUIDE", "laboratory"]]) value.dispatch("read", { resourceId, location });
}
async function persisted(value = game()) {
    const directory = makeDirectory(), file = await directory.getFileHandle(buildInitialFileName(value.getSnapshot()), { create: true });
    const manager = createClinicalSaveManager(value, file, { isNew: true }); await manager.initialize();
    return { value, file, manager, directory };
}
async function resume(session) {
    await session.manager.flush(); session.manager.dispose();
    const state = await session.value.createCodec().decode(session.file.content);
    const value = new ClinicalGameState(state, data), manager = createClinicalSaveManager(value, session.file);
    await manager.initialize(); return { ...session, value, manager };
}

test("C1 : structure 0.3.0/1.1, aucune donnée clinique acquise ni décision au départ", () => {
    const value = game(), state = value.getSnapshot();
    assert.deepEqual(state.versions, { game: "0.3.0", saveFormat: "1.1", references: "1.0", scenario: { id: "C1_ENTRY", version: 1 } });
    assert.deepEqual(state.patientRecord, { manifestationIds: [], interviewTopicIds: [] });
    assert.deepEqual(state.decisions, { hypotheses: null }); assert.equal(state.patient, null);
    assert.equal(canEnterClinicalLocation(state, "office"), false);
    assert.throws(() => value.getResource("PAT001_DOSSIER"), /non acquise/);
    assert.deepEqual(value.getInterviewTopics(), []);
});

test("Entrée : accueil puis choix, dossier attribué sans contenu ; transition obligatoire", () => {
    const value = game();
    assert.throws(() => value.dispatch("confirmPatient", { location: "office" }), /indisponible/);
    entry(value);
    const state = value.getSnapshot();
    assert.equal(state.patient.id, "PAT001"); assert.equal(state.versions.scenario.version, 6);
    assert.deepEqual(state.acquisitions.resourceIds, ["PAT001_DOSSIER"]);
    assert.deepEqual(state.consultedResourceIds, []);
    assert.equal(value.getResource("PAT001_DOSSIER").readable, false);
    assert.equal(value.getResource("PAT001_DOSSIER", "ward").readable, false);
    assert.throws(() => value.getPatientRecord(), /chambre/);
    assert.throws(() => value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" }), /indisponible/);
    assert.equal(value.getSnapshot().progression.pendingTransition.toChapterId, "C1");
});

test("Première lecture physique : aucun contournement par QG ou inventaire, effets groupés", () => {
    const value = game(); c1(value); const before = value.getSnapshot();
    for (const location of [null, "office", "library"]) {
        assert.throws(() => value.dispatch("read", { resourceId: "PAT001_DOSSIER", location }), /indisponible/);
    }
    assert.deepEqual(value.getSnapshot(), before);
    value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    const state = value.getSnapshot();
    assert.equal(state.metadata.revision, before.metadata.revision + 1);
    assert.deepEqual(state.patientRecord.manifestationIds.sort(), ["SYM01", "SYM98"]);
    assert.equal(state.progression.objectiveId, "C1_DOCUMENTATION");
    assert.equal(value.getResource("PAT001_DOSSIER").readable, true);
    assert.equal(value.getSnapshot().world.lastLocationId, "ward");
    assert.equal(value.getPatientRecord().manifestations.SYM03, undefined);
});

test("Observer, mesurer et lire sont distincts, fixes et sans coût ni répétition", () => {
    const value = game(); c1(value);
    value.dispatch("observe", { location: "ward" }); value.dispatch("measure", { location: "ward" });
    assert.throws(() => value.getPatientRecord(), /chambre/);
    value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    const before = value.getSnapshot(), record = value.getPatientRecord();
    assert.equal(Object.keys(record.manifestations).length, 13);
    for (const [id, item] of Object.entries(record.manifestations)) assert.equal(item.value, data.patientCase.manifestations[id].value);
    value.dispatch("observe", { location: "ward" }); value.dispatch("measure", { location: "ward" });
    value.dispatch("read", { resourceId: "PAT001_DOSSIER" });
    assert.deepEqual(value.getSnapshot(), before);
    assert.equal(before.medicalTime.consumedHours, 0); assert.deepEqual(before.results, []);
});

test("Fixture négative : une valeur booléenne false acquise reste une information affichable", () => {
    const input = structuredClone(data);
    const id = Object.keys(input.patientCase.manifestations).find(key =>
        input.patientCase.manifestations[key].obtainedBy === "observe" && typeof input.patientCase.manifestations[key].value === "boolean");
    assert.ok(id); input.patientCase.manifestations[id].value = false;
    const value = new ClinicalGameState(createClinicalInitialState(group, options), input);
    c1(value); value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    value.dispatch("observe", { location: "ward" });
    assert.equal(value.getPatientRecord().manifestations[id].value, false);
});

test("Interrogatoire libre : raccordement validé, réponses acquises seulement, sujets sans signe ajouté", () => {
    const value = game(); c1(value);
    assert.throws(() => value.getInterviewAnswer("INT001"), /non consulté/);
    value.dispatch("interview", { location: "ward", topicId: "INT005" });
    value.dispatch("interview", { location: "ward", topicId: "INT004" });
    assert.deepEqual(value.getSnapshot().patientRecord.manifestationIds, []);
    value.dispatch("interview", { location: "ward", topicId: "INT001" });
    assert.deepEqual(value.getSnapshot().patientRecord.manifestationIds.sort(), ["SYM04", "SYM06", "SYM30"]);
    assert.equal(value.getInterviewAnswer("INT001"), data.patientCase.interview.INT001.answer);
    assert.equal(value.getInterviewTopics().find(topic => topic.id === "INT001").consulted, true);
    const state = value.getSnapshot(); value.dispatch("interview", { location: "ward", topicId: "INT001" });
    assert.deepEqual(value.getSnapshot(), state);
    assert.ok(!state.journal.some(item => item.text.includes(data.patientCase.interview.INT001.answer)));
});

test("Tous les modes et cinq sujets couvrent exactement les 18 manifestations, sans vérité exposée", () => {
    const value = game(); c1(value);
    value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    value.dispatch("observe", { location: "ward" }); value.dispatch("measure", { location: "ward" });
    for (const topicId of Object.keys(data.patientCase.interview).reverse()) value.dispatch("interview", { location: "ward", topicId });
    assert.deepEqual(value.getSnapshot().patientRecord.manifestationIds.sort(), Object.keys(data.patientCase.manifestations).sort());
    const record = value.getPatientRecord();
    assert.deepEqual(Object.keys(record).sort(), ["knownIncompatibilities", "manifestations", "profile"]);
    assert.equal(Object.hasOwn(record, "hypotheses"), false);
    record.profile.firstName = "Modifié"; assert.notEqual(value.getPatientRecord().profile.firstName, "Modifié");
});

test("Documentation : dossier préalable, deux ouvrages dans les deux ordres, sans ouvrir quarante fiches", () => {
    for (const reverse of [false, true]) {
        const value = game(); c1(value);
        assert.throws(() => value.dispatch("read", { resourceId: "ENCYCLOPEDIA", location: "library" }), /indisponible/);
        documents(value, reverse);
        assert.equal(value.getSnapshot().progression.objectiveId, "C1_HYPOTHESES");
        assert.deepEqual([...value.getSnapshot().consultedResourceIds].sort(), ["ANALYSIS_GUIDE", "ENCYCLOPEDIA", "PAT001_DOSSIER"]);
        const before = value.getSnapshot(); value.dispatch("read", { resourceId: "ENCYCLOPEDIA" });
        assert.deepEqual(value.getSnapshot(), before);
    }
});

test("Contrôle exhaustif des 9 880 triplets : seul le jeu de trois maladies recevables est accepté", () => {
    const ids = Object.keys(data.encyclopedia.diseases); let count = 0, accepted = 0;
    for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) for (let c = b + 1; c < ids.length; c++) {
        const choice = [ids[a], ids[b], ids[c]];
        const actual = checkClinicalHypotheses(data, choice);
        assert.equal(actual, JSON.stringify([...choice].sort()) === JSON.stringify(validChoice));
        count++; if (actual) accepted++;
    }
    assert.equal(count, 9880); assert.equal(accepted, 1);
    for (const choice of [null, [], [ids[0]], [ids[0], ids[0], ids[1]], [...validChoice, ids[4]], ["INCONNUE", ids[0], ids[1]]]) {
        assert.equal(checkClinicalHypotheses(data, choice), false);
    }
});

test("Refus global : état, révision et journal inchangés ; aucune information individuelle renvoyée", () => {
    const value = game(); c1(value); documents(value); const before = value.getSnapshot();
    const bad = Object.keys(data.encyclopedia.diseases).filter(id => !validChoice.includes(id)).slice(0, 3);
    const rejected = value.submitHypotheses(bad);
    assert.deepEqual(rejected, { accepted: false, applied: false, revision: before.metadata.revision });
    assert.deepEqual(value.getSnapshot(), before);
    assert.throws(() => value.dispatch("hypotheses", { diseaseIds: validChoice, location: "ward" }), /indisponible/);
    assert.deepEqual(value.getSnapshot(), before);
});

test("Choix définitif : interrogatoire facultatif, conclusion obligatoire et aucune modification rétroactive", () => {
    const value = game(); c1(value); documents(value);
    assert.deepEqual(value.getSnapshot().patientRecord.interviewTopicIds, []);
    assert.equal(value.submitHypotheses([...validChoice].reverse()).accepted, true);
    const before = value.getSnapshot();
    assert.equal(before.progression.objectiveId, "C1_CONCLUSION");
    assert.equal(before.progression.pendingDialogueId, "C1_CONCLUSION");
    assert.equal(value.submitHypotheses(validChoice).applied, false);
    assert.throws(() => value.submitHypotheses(["MAL40", "MAL39", "MAL38"]), /immuables/);
    assert.throws(() => value.applyEvent({ id: "forged", type: "test" }, state => { state.decisions.hypotheses = null; }), /immuables/);
    assert.throws(() => value.dispatch("interview", { location: "ward", topicId: "INT001" }), /indisponible/);
    assert.deepEqual(value.getSnapshot(), before);
});

test("Frontière C2 : C1 achevé, transition non acquittée, aucune fin technique ou médicale", () => {
    const value = game(); c1(value); documents(value); value.submitHypotheses(validChoice);
    value.dispatch("conclude", { location: "office" });
    const state = value.getSnapshot();
    assert.equal(state.metadata.status, "inProgress"); assert.equal(state.outcome, null);
    assert.deepEqual(state.progression.pendingTransition, { fromChapterId: "C1", toChapterId: "C2" });
    assert.equal(state.progression.objectiveId, null); assert.equal(state.progression.missionId, null);
    assert.ok(state.progression.completedChapterIds.includes("C1"));
    assert.throws(() => value.dispatch("enterC2"), /inconnu/);
    value.dispatch("conclude", { location: "office" }); assert.deepEqual(value.getSnapshot(), state);
});

test("Invariants : références, événements et ordre falsifiés sont refusés sans correction", () => {
    const value = game(); c1(value); documents(value); const state = value.getSnapshot();
    for (const mutate of [
        s => { s.patientRecord.manifestationIds.push("INCONNUE"); },
        s => { s.patientRecord.manifestationIds.push("SYM03"); },
        s => { s.appliedEventIds.push("inconnu"); },
        s => { s.appliedEventIds.reverse(); },
        s => { s.journal[0].text = "Altéré"; },
        s => { s.patientRecord.interviewTopicIds.push("INT001"); },
        s => { s.decisions.hypotheses = { diseaseIds: validChoice }; }
    ]) { const bad = structuredClone(state); mutate(bad); assert.throws(() => new ClinicalGameState(bad, data)); }
    assert.throws(() => value.applyEvent({ id: "forged", type: "test" }, s => { s.patientRecord.manifestationIds = []; }), /retirée/);
    assert.deepEqual(value.getSnapshot(), state);
});

test("Données incohérentes et mutation ultérieure de l'appelant n'altèrent pas le modèle", () => {
    const input = structuredClone(data); const value = new ClinicalGameState(createClinicalInitialState(group, options), input);
    input.patientCase.interview.INT001.answer = "Altéré";
    c1(value); value.dispatch("interview", { location: "ward", topicId: "INT001" });
    assert.notEqual(value.getInterviewAnswer("INT001"), "Altéré");
    const bad = structuredClone(data); bad.patientCase.manifestations.SYM06.obtainedBy = "observe";
    assert.throws(() => new ClinicalGameState(createClinicalInitialState(group, options), bad), /Données C1/);
});

test("Codec 1.1 : aller-retour du nouveau bloc, versions strictes et ancienne partie intacte", async () => {
    const value = game(); c1(value); documents(value); value.submitHypotheses(validChoice);
    const codec = value.createCodec(), snapshot = value.createSaveSnapshot();
    const content = await codec.encode(snapshot); assert.equal(JSON.parse(content).formatVersion, "1.1");
    assert.deepEqual(await codec.decode(content), snapshot);
    const legacy = new GameState(createInitialState(group, options));
    const oldContent = await new SaveCodec(validateSavedState).encode(legacy.createSaveSnapshot());
    await assert.rejects(codec.decode(oldContent), /Format/);
    await assert.rejects(new SaveCodec(validateSavedState).decode(content), /Format/);
    const incompatible = structuredClone(snapshot); incompatible.versions.game = "0.2.0";
    await assert.rejects(codec.encode(incompatible), /incompatibles/);
    assert.equal(legacy.getSnapshot().versions.game, "0.2.0");
});

test("Gestionnaire partagé : écriture, renommage PAT001 et reprise C1 sans réécriture", async () => {
    let session = await persisted(); entry(session.value); await session.manager.flush();
    const original = session.file.name, target = buildPatientFileName(session.value.getSnapshot(), original);
    await session.manager.renameFile(session.directory, target);
    session.file = session.manager.getFileHandle();
    assert.equal(session.directory.entries.has(original), false);
    const writes = session.file.writes, content = session.file.content;
    session = await resume(session);
    assert.equal(session.file.content, content); assert.equal(session.file.writes, writes);
    assert.equal(session.value.getSnapshot().progression.pendingTransition.toChapterId, "C1");
    session.manager.dispose();
});

test("Reprise après choix validé puis à la frontière C2 : obligations et choix conservés", async () => {
    let session = await persisted(); c1(session.value); documents(session.value); session.value.submitHypotheses(validChoice);
    session = await resume(session);
    assert.equal(session.value.getSnapshot().progression.pendingDialogueId, "C1_CONCLUSION");
    assert.equal(resolveClinicalResumeLocation(session.value.getSnapshot()), "office");
    assert.deepEqual(session.value.getSnapshot().decisions.hypotheses.diseaseIds, validChoice);
    session.value.dispatch("conclude", { location: "office" }); session = await resume(session);
    assert.equal(session.value.getSnapshot().metadata.status, "inProgress");
    assert.deepEqual(session.value.getSnapshot().progression.pendingTransition, { fromChapterId: "C1", toChapterId: "C2" });
    session.manager.dispose();
});

test("Dialogue d'accueil interrompu : reprise au début, sans accorder prématurément le QG", async () => {
    let session = await persisted();
    assert.equal(resolveClinicalResumeLocation(session.value.getSnapshot()), "reception");
    session.value.dispatch("welcomeStart", { location: "reception" });
    session = await resume(session);
    const state = session.value.getSnapshot();
    assert.equal(state.progression.pendingDialogueId, "WELCOME");
    assert.equal(resolveClinicalResumeLocation(state), "reception");
    assert.equal(canEnterClinicalLocation(state, "office"), false);
    session.value.dispatch("welcomeStart", { location: "reception" });
    assert.deepEqual(session.value.getSnapshot(), state);
    session.manager.dispose();
});

test("Documentation partielle et sujet interrogé : mêmes acquis au rechargement, sans tâche future active", async () => {
    let session = await persisted(); c1(session.value);
    session.value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    session.value.dispatch("interview", { topicId: "INT001", location: "ward" });
    session.value.dispatch("read", { resourceId: "ANALYSIS_GUIDE", location: "laboratory" });
    await session.manager.flush(); const writes = session.file.writes;
    session = await resume(session);
    assert.equal(session.value.getSnapshot().progression.objectiveId, "C1_DOCUMENTATION");
    assert.equal(resolveClinicalResumeLocation(session.value.getSnapshot()), "laboratory");
    assert.equal(session.value.getInterviewAnswer("INT001"), data.patientCase.interview.INT001.answer);
    assert.equal(session.file.writes, writes);
    session.value.dispatch("read", { resourceId: "ENCYCLOPEDIA", location: "library" });
    assert.equal(session.value.getSnapshot().progression.objectiveId, "C1_HYPOTHESES");
    await session.manager.flush(); session.manager.dispose();
});

test("Échec puis réessai : informations conservées, aucune seconde acquisition ou révision", async () => {
    const session = await persisted(); c1(session.value); await session.manager.flush();
    session.file.failNextWrite = true;
    session.value.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    await assert.rejects(session.manager.flush(), /Échec simulé/);
    const before = session.value.getSnapshot();
    session.value.dispatch("read", { resourceId: "PAT001_DOSSIER" }); await session.manager.retry();
    assert.deepEqual(session.value.getSnapshot(), before); assert.equal(session.manager.getStatus().state, "saved");
    session.manager.dispose();
});

test("Contrats d'injection : aucun validateur asynchrone ou refusant l'état n'est accepté", async () => {
    const state = createInitialState(group, options);
    assert.throws(() => new GameState(state, { validateState: () => false }), /validateur/);
    assert.throws(() => new GameState(state, { validateState: async () => {} }), /validateur/);
    assert.throws(() => validateGameState(state, { validateVersions: async () => {} }), /synchrone/);
    assert.throws(() => validateGameState(state, { validateDecisions: async () => {} }), /synchrone/);
    const codec = new SaveCodec(validateSavedState, { validateVersions: async () => {} });
    await assert.rejects(codec.encode(new GameState(state).createSaveSnapshot()), /synchrone/);
    const clinical = game(); validateClinicalState(clinical.getSnapshot(), data);
});
