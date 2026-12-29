import assert from "node:assert/strict";
import test from "node:test";
import { EventEmitter, getEventListeners } from "node:events";
import { loadProjectModule } from "../helpers/modules.mjs";
import { Element, installDom } from "../helpers/dom.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

installDom();
globalThis.Phaser = { Scene: class {} };
const { prepareNewGame } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { confirmPatient } = await loadProjectModule("assets/js/systems/PatientConfirmationService.js");
const { performProgressionAction: act } = await loadProjectModule("assets/js/systems/ProgressionSystem.js");
const { inspectSaveFile, prepareLoadedSession } = await loadProjectModule("assets/js/systems/LoadGameService.js");
const { ConsultationPanel } = await loadProjectModule("assets/js/ui/ConsultationPanel.js");
const { ConsultationScene } = await loadProjectModule("assets/js/scenes/ConsultationScene.js");

async function create(finish = true) {
    const s = await prepareNewGame({ className: "3A", name: "Fin <b>factice</b>", memberCount: 3 }, makeDirectory(),
        { createdAt: "2000-01-01T00:00:00.000Z" });
    await s.saveManager.initialize();
    act(s.gameState, "BEGIN_WELCOME", "reception"); act(s.gameState, "WELCOME", "reception");
    await confirmPatient(s, "office"); act(s.gameState, "TRANSITION");
    act(s.gameState, "BEGIN_NOTE", "reception"); act(s.gameState, "NOTE", "reception");
    act(s.gameState, "BEGIN_CONCLUDE", "office");
    if (finish) act(s.gameState, "CONCLUDE", "office");
    await s.saveManager.flush();
    return s;
}

test("Fin confirmée : bilan technique, archives et aide seuls ; aucun bouton d'aventure", async () => {
    const s = await create(), container = new Element();
    const panel = new ConsultationPanel(container, s, () => {});
    assert.match(panel.element.textContent, /lecture seule/);
    assert.match(panel.element.textContent, /Aucun verdict médical/);
    assert.match(panel.element.textContent, /Fin <b>factice<\/b>/);
    assert.equal(panel.element.querySelectorAll("b").length, 0);
    assert.deepEqual(panel.element.querySelectorAll("button").map(button => button.textContent),
        ["Journal", "Inventaire", "? Aide", "Retour au menu"]);
    const before = s.gameState.getSnapshot();
    panel.openView("settings"); assert.equal(panel.archives.isOpen, false);
    assert.deepEqual(s.gameState.getSnapshot(), before);
    panel.destroy(); s.saveManager.dispose();
});

test("Dernière écriture non confirmée : écran de consultation refusé", async () => {
    const s = await create(false);
    assert.throws(() => new ConsultationPanel(new Element(), s, () => {}), /dernière sauvegarde/);
    act(s.gameState, "CONCLUDE", "office");
    assert.throws(() => new ConsultationPanel(new Element(), s, () => {}), /dernière sauvegarde/);
    await s.saveManager.flush();
    const panel = new ConsultationPanel(new Element(), s, () => {});
    panel.destroy(); s.saveManager.dispose();
});

test("Fichier terminé rechargé : lecture d'une note non lue sans permission, mutation ni écriture", async () => {
    let s = await create(); await s.saveManager.flush(); s.saveManager.dispose();
    const file = s.fileHandle, content = file.content, writes = file.writes;
    file.requestPermission = async () => { throw new Error("Écriture interdite"); };
    file.queryPermission = async () => { throw new Error("Aucune permission nécessaire"); };
    file.createWritable = async () => { throw new Error("Aucun flux attendu"); };
    s = await prepareLoadedSession(await inspectSaveFile(file));
    const before = s.gameState.getSnapshot();
    assert.deepEqual(before.consultedResourceIds, []);
    const panel = new ConsultationPanel(new Element(), s, () => {});
    panel.openView("inventory");
    const opener = panel.archives.body.querySelectorAll("button").find(button => button.textContent === "Lire la ressource");
    await panel.archives.openResource("D04_TEST_NOTE", opener);
    assert.match(panel.archives.body.textContent, /lecture est facultative/);
    panel.archives.close(); panel.openView("journal");
    assert.match(panel.archives.body.textContent, /Parcours technique terminé/);
    panel.archives.close(); panel.openView("help"); panel.archives.close();
    assert.deepEqual(s.gameState.getSnapshot(), before);
    assert.equal(file.content, content); assert.equal(file.writes, writes);
    panel.destroy(); s.saveManager.dispose();
});

test("Archives de fin : une modale à la fois, fermeture et focus rétabli, sortie unique", async () => {
    const s = await create(), container = new Element(); let returns = 0;
    const panel = new ConsultationPanel(container, s, () => { returns++; });
    const listeners = getEventListeners(window, "keydown").length;
    panel.openView("journal"); panel.openView("inventory");
    assert.equal(panel.archives.title.textContent, "Journal");
    panel.returnButton.click(); assert.equal(returns, 0);
    const escape = new Event("keydown", { cancelable: true }); escape.code = "Escape"; window.dispatchEvent(escape);
    assert.equal(panel.archives.isOpen, false); assert.equal(panel.buttons.get("journal").focused, true);
    assert.equal(getEventListeners(window, "keydown").length, listeners);
    panel.returnButton.click(); panel.returnButton.click();
    assert.equal(returns, 1);
    panel.destroy(); s.saveManager.dispose();
});

test("Scène : garde de lecture seule, désactivation du clavier, sortie et nettoyage sans sauvegarde", async () => {
    const session = await create(), container = new Element();
    document.getElementById = () => container;
    const invalid = new ConsultationScene(); let destination;
    invalid.registry = new Map(); invalid.scene = { start(name) { destination = name; } };
    invalid.create(); assert.equal(destination, "MenuScene");
    const scene = new ConsultationScene();
    const registry = new Map([["gameSession", session]]); registry.remove = key => registry.delete(key);
    let captures = true;
    Object.assign(scene, { registry, sound: {}, events: new EventEmitter(),
        input: { keyboard: { enabled: true, disableGlobalCapture() { captures = false; } } },
        scene: { start(name) { destination = name; } } });
    const writes = session.fileHandle.writes;
    scene.create();
    assert.equal(scene.input.keyboard.enabled, false); assert.equal(captures, false);
    scene.panel.openView("inventory"); scene.panel.archives.close();
    scene.panel.returnButton.click();
    assert.equal(destination, "MenuScene"); assert.equal(registry.has("gameSession"), false);
    assert.equal(session.saveManager.getStatus().state, "disposed"); assert.equal(session.fileHandle.writes, writes);
    scene.events.emit("shutdown");
    assert.equal(scene.panel.element.removed, true); assert.equal(scene.panel.archives.element.removed, true);
});
