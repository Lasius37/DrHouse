import assert from "node:assert/strict";
import test from "node:test";
import { getEventListeners } from "node:events";
import { loadProjectModule } from "../helpers/modules.mjs";
import { Element, installDom } from "../helpers/dom.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

installDom();
const { prepareNewGame } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { confirmPatient } = await loadProjectModule("assets/js/systems/PatientConfirmationService.js");
const { performProgressionAction: act, validateTechnicalProgression } = await loadProjectModule("assets/js/systems/ProgressionSystem.js");
const { getAcquiredResource, getInventoryItems, consultResource } = await loadProjectModule("assets/js/systems/ResourceSystem.js");
const { inspectSaveFile, prepareLoadedSession } = await loadProjectModule("assets/js/systems/LoadGameService.js");
const { persistProgression } = await loadProjectModule("assets/js/systems/ProgressionPersistence.js");
const { CommonPanel } = await loadProjectModule("assets/js/ui/CommonPanel.js");
const { DialoguePanel } = await loadProjectModule("assets/js/ui/DialoguePanel.js");
const { attachArchiveAccess } = await loadProjectModule("assets/js/ui/ArchiveAccess.js");
const { GameHud } = await loadProjectModule("assets/js/ui/GameHud.js");

async function create(withNote = true) {
    const s = await prepareNewGame({ className: "3A", name: "Archives", memberCount: 3 }, makeDirectory(),
        { createdAt: "2000-01-01T00:00:00.000Z" });
    await s.saveManager.initialize();
    if (withNote) {
        act(s.gameState, "BEGIN_WELCOME", "reception"); act(s.gameState, "WELCOME", "reception");
        await confirmPatient(s, "office"); act(s.gameState, "TRANSITION");
        act(s.gameState, "BEGIN_NOTE", "reception"); act(s.gameState, "NOTE", "reception");
        await s.saveManager.flush();
    }
    return s;
}
const buttons = element => element.querySelectorAll("button");

test("Inventaire : vide explicite, catégories acquises seulement, accès informatif et aucune fiche future", async () => {
    const s = await create(false), panel = new CommonPanel(new Element(), s, {});
    panel.open("inventory", [], () => {});
    assert.match(panel.body.textContent, /Aucun élément acquis/);
    assert.deepEqual(getInventoryItems(s.gameState.getSnapshot()), []);
    assert.throws(() => getAcquiredResource(s.gameState.getSnapshot(), "D04_TEST_NOTE"), /pas acquise/);
    assert.throws(() => consultResource(s.gameState, "D04_TEST_NOTE"), /pas acquise/);
    panel.close();
    act(s.gameState, "BEGIN_WELCOME", "reception"); act(s.gameState, "WELCOME", "reception");
    panel.open("inventory", [], () => {});
    assert.match(panel.body.textContent, /Accès au QG/);
    assert.doesNotMatch(panel.body.textContent, /Documents scientifiques|Dossier médical|Note d’essai/);
    panel.close(); panel.destroy(); await s.saveManager.flush(); s.saveManager.dispose();
});

test("Première ouverture : une révision, une consultation et une entrée, sans accomplir l'objectif", async () => {
    const s = await create(), before = s.gameState.getSnapshot();
    assert.equal(consultResource(s.gameState, "D04_TEST_NOTE").applied, true);
    const after = s.gameState.getSnapshot();
    assert.equal(after.metadata.revision, before.metadata.revision + 1);
    assert.deepEqual(after.consultedResourceIds, ["D04_TEST_NOTE"]);
    assert.equal(after.journal.at(-1).id, "READ:D04_TEST_NOTE");
    assert.deepEqual(after.progression, before.progression);
    validateTechnicalProgression(after);
    await s.saveManager.flush(); const writes = s.fileHandle.writes;
    assert.equal(consultResource(s.gameState, "D04_TEST_NOTE").applied, false);
    assert.deepEqual(s.gameState.getSnapshot(), after);
    assert.equal(s.fileHandle.writes, writes);
    s.saveManager.dispose();
});

test("Consultation puis fin et rechargement : journal accepté, aucune répétition d'effet", async () => {
    let s = await create();
    consultResource(s.gameState, "D04_TEST_NOTE");
    act(s.gameState, "BEGIN_CONCLUDE", "office"); act(s.gameState, "CONCLUDE", "office");
    await s.saveManager.flush(); s.saveManager.dispose();
    const writes = s.fileHandle.writes;
    s = await prepareLoadedSession(await inspectSaveFile(s.fileHandle));
    assert.equal(s.gameState.getSnapshot().journal.filter(entry => entry.id.startsWith("READ:")).length, 1);
    const before = s.gameState.getSnapshot();
    assert.equal(consultResource(s.gameState, "D04_TEST_NOTE").applied, false);
    assert.deepEqual(s.gameState.getSnapshot(), before);
    assert.equal(s.fileHandle.writes, writes);
    s.saveManager.dispose();
});

test("Lecteur depuis le journal : même entrée, rubrique et défilement au retour ; journal actualisé", async () => {
    const s = await create(), panel = new CommonPanel(new Element(), s, {});
    panel.open("journal", [], () => {});
    assert.doesNotMatch(panel.body.textContent, /C1|C2|C3/);
    const original = panel.body.children[0];
    const list = panel.body.querySelectorAll("div").find(element => element.className === "archive-list");
    list.scrollTop = 137; panel.element.scrollTop = 42; panel.body.scrollTop = 80;
    const opener = buttons(panel.body).find(button => button.textContent === "Lire : Note d’essai");
    await panel.openResource("D04_TEST_NOTE", opener);
    assert.equal(panel.title.textContent, "Note d’essai");
    assert.match(panel.body.textContent, /lecture est facultative/);
    assert.equal(panel.viewStack.length, 1);
    const escape = new Event("keydown", { cancelable: true }); escape.code = "Escape"; window.dispatchEvent(escape);
    assert.equal(panel.isOpen, true); assert.equal(panel.title.textContent, "Journal");
    assert.equal(panel.body.children[0], original);
    assert.equal(list.scrollTop, 137); assert.equal(panel.element.scrollTop, 42);
    assert.equal(panel.body.scrollTop, 80); assert.equal(opener.focused, true);
    assert.match(panel.body.textContent, /Première consultation/);
    panel.close(); panel.destroy(); s.saveManager.dispose();
});

test("Inventaire et journal partagent le lecteur : plusieurs ouvertures, une seule écriture logique", async () => {
    const s = await create(), panel = new CommonPanel(new Element(), s, {});
    panel.open("inventory", [], () => {});
    assert.match(panel.body.textContent, /Note d’essai/);
    const opener = buttons(panel.body).find(button => button.textContent === "Lire la ressource");
    await panel.openResource("D04_TEST_NOTE", opener); panel.back(); panel.close();
    const state = s.gameState.getSnapshot(), writes = s.fileHandle.writes;
    panel.open("journal", [], () => {});
    await panel.openResource("D04_TEST_NOTE", buttons(panel.body).find(button => button.textContent.startsWith("Lire :")));
    assert.equal(s.fileHandle.writes, writes);
    assert.deepEqual(s.gameState.getSnapshot(), state);
    panel.close(); assert.deepEqual(panel.viewStack, []); panel.destroy(); s.saveManager.dispose();
});

test("Échec de sauvegarde d'une lecture : texte visible, consultation en mémoire et réessai sans doublon", async () => {
    const s = await create(), panel = new CommonPanel(new Element(), s, {});
    panel.open("inventory", [], () => {}); s.fileHandle.failNextWrite = true;
    const originalError = console.error; console.error = () => {};
    try { await panel.openResource("D04_TEST_NOTE", buttons(panel.body)[0]); }
    finally { console.error = originalError; }
    assert.equal(s.saveManager.getStatus().state, "error");
    assert.match(panel.body.textContent, /Cette note factice/);
    assert.equal(panel.retryButton.hidden, false);
    const state = s.gameState.getSnapshot();
    await panel.run(() => persistProgression(s));
    assert.equal(s.saveManager.getStatus().state, "saved");
    assert.deepEqual(s.gameState.getSnapshot(), state);
    panel.close(); panel.destroy(); s.saveManager.dispose();
});

test("Partie terminée non lue : consultation du document en lecture seule, sans permission ni écriture", async () => {
    const s = await create(); act(s.gameState, "BEGIN_CONCLUDE", "office"); act(s.gameState, "CONCLUDE", "office");
    await s.saveManager.flush();
    const before = s.gameState.getSnapshot(), writes = s.fileHandle.writes;
    s.fileHandle.requestPermission = async () => { throw new Error("Aucune autorisation"); };
    const panel = new CommonPanel(new Element(), s, {}); panel.open("inventory", [], () => {});
    await panel.openResource("D04_TEST_NOTE", buttons(panel.body)[0]);
    assert.deepEqual(s.gameState.getSnapshot(), before); assert.equal(s.fileHandle.writes, writes);
    assert.deepEqual(before.consultedResourceIds, []);
    panel.close(); panel.destroy(); s.saveManager.dispose();
});

test("Archives dans une obligation : une fenêtre visible, même réplique et écouteurs rétablis", async () => {
    const s = await create(), container = new Element();
    const dialogue = new DialoguePanel(container), common = new CommonPanel(container, s, {});
    attachArchiveAccess(dialogue, common);
    dialogue.open(["Première", "Deuxième", "Dernière"], [], () => { throw new Error("Ne pas terminer"); });
    await Promise.resolve(); dialogue.move(1); await Promise.resolve();
    const before = s.gameState.getSnapshot(), listeners = getEventListeners(window, "keydown").length;
    buttons(dialogue.element).find(button => button.textContent === "Inventaire").click();
    assert.equal(dialogue.isOpen, false); assert.equal(common.isOpen, true);
    common.close();
    assert.equal(dialogue.isOpen, true); assert.equal(common.isOpen, false); assert.equal(dialogue.index, 1);
    assert.equal(getEventListeners(window, "keydown").length, listeners);
    assert.deepEqual(s.gameState.getSnapshot(), before);
    dialogue.destroy(); common.destroy(); s.saveManager.dispose();
});

test("Validation : consultation forgée ou journal placé avant acquisition refusés", async () => {
    const s = await create(); consultResource(s.gameState, "D04_TEST_NOTE");
    const state = s.gameState.getSnapshot();
    for (const mutate of [
        value => { value.consultedResourceIds = []; },
        value => { value.appliedEventIds = value.appliedEventIds.filter(id => !id.startsWith("resource.read:")); },
        value => { value.journal.unshift(value.journal.pop()); },
        value => { value.journal.at(-1).resourceIds = []; }
    ]) { const bad = structuredClone(state); mutate(bad); assert.throws(() => validateTechnicalProgression(bad), /consultations/); }
    await s.saveManager.flush(); s.saveManager.dispose();
});

test("Notification d'acquisition transitoire, absente à la reprise et nettoyée à la sortie", async () => {
    const s = await create(false), hud = new GameHud(new Element(), s, "reception", () => {});
    act(s.gameState, "BEGIN_WELCOME", "reception"); act(s.gameState, "WELCOME", "reception");
    await confirmPatient(s, "office"); act(s.gameState, "TRANSITION");
    act(s.gameState, "BEGIN_NOTE", "reception"); act(s.gameState, "NOTE", "reception");
    assert.equal(hud.notice.hidden, false);
    const loadedHud = new GameHud(new Element(), s, "reception", () => {});
    assert.equal(loadedHud.notice.hidden, true);
    hud.destroy(); loadedHud.destroy(); await s.saveManager.flush(); s.saveManager.dispose();
});
