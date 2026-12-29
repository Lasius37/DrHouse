import assert from "node:assert/strict";
import test from "node:test";
import { getEventListeners } from "node:events";
import { readFile } from "node:fs/promises";
import { loadProjectModule } from "../helpers/modules.mjs";
import { Element, installDom } from "../helpers/dom.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

installDom();
const { prepareNewGame } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { GameHud } = await loadProjectModule("assets/js/ui/GameHud.js");
const { CommonPanel } = await loadProjectModule("assets/js/ui/CommonPanel.js");
const { DialoguePanel } = await loadProjectModule("assets/js/ui/DialoguePanel.js");
const { attachContextHelp } = await loadProjectModule("assets/js/ui/ContextHelp.js");
const { attachSessionExit } = await loadProjectModule("assets/js/ui/SessionExit.js");
const { getHelpText, getObjectiveContent, getSavePresentation } = await loadProjectModule("assets/js/ui/interfaceContent.js");
const { applyComfortSettings, getComfortSettings, leaveSession, toggleFullscreen } = await loadProjectModule("assets/js/systems/SessionControls.js");
const { performProgressionAction: act } = await loadProjectModule("assets/js/systems/ProgressionSystem.js");
const { persistProgression } = await loadProjectModule("assets/js/systems/ProgressionPersistence.js");

async function create(control = {}) {
    const session = await prepareNewGame({ className: "3A", name: "HUD", memberCount: 3 }, makeDirectory(control),
        { createdAt: "2000-01-01T00:00:00.000Z" });
    await session.saveManager.initialize();
    return session;
}

test("HUD : objectif seul, commandes indisponibles explicites, icônes locales et nettoyage des abonnements", async () => {
    const s = await create(); const container = new Element();
    const before = getEventListeners(document, "fullscreenchange").length;
    const hud = new GameHud(container, s, "reception", () => {});
    assert.equal(hud.objective.textContent, "Terminer le dialogue d’accueil.");
    assert.doesNotMatch(hud.objective.textContent, /PAT001|mission|note|%/);
    assert.equal(hud.buttons.get("journal").disabled, false);
    assert.equal(hud.buttons.get("inventory").getAttribute("aria-label"), "Inventaire");
    assert.equal(hud.buttons.get("help").disabled, false);
    assert.doesNotMatch(hud.map.textContent, /QG/);
    hud.updatePosition(640, 414);
    assert.equal(hud.position.style.left, "50%");
    const icons = new Set(container.querySelectorAll("img").map(image => image.src));
    assert.equal(icons.size, 9);
    for (const url of icons) assert.match(await readFile(new URL(url), "utf8"), /^<svg/);
    const text = hud.objective.textContent;
    hud.destroy();
    act(s.gameState, "BEGIN_WELCOME", "reception"); act(s.gameState, "WELCOME", "reception");
    assert.equal(hud.objective.textContent, text);
    assert.equal(getEventListeners(document, "fullscreenchange").length, before);
    await s.saveManager.flush(); s.saveManager.dispose();
});

test("Objectifs et aide : mission actuelle uniquement, aucune aide future ni historique ajouté", async () => {
    const s = await create();
    const before = s.gameState.getSnapshot();
    assert.match(getHelpText(before), /Approchez/);
    const current = getObjectiveContent(before);
    assert.equal(current.mission, "Prise en main");
    assert.deepEqual(current.completed, []);
    const fake = structuredClone(before);
    fake.progression.missionId = "TEST_ACQUISITION";
    fake.progression.objectiveId = "CONCLUDE";
    fake.progression.completedObjectiveIds = ["WELCOME", "PATIENT", "NOTE"];
    assert.deepEqual(getObjectiveContent(fake).completed, ["Récupérer la note d’essai auprès du PNJ de l’accueil."]);
    const panel = new CommonPanel(new Element(), s, {});
    for (let index = 0; index < 3; index++) {
        panel.open("help", [], () => {});
        assert.doesNotMatch(panel.body.textContent, /note d’essai|PAT001/);
        panel.close();
    }
    assert.deepEqual(s.gameState.getSnapshot(), before);
    panel.destroy(); s.saveManager.dispose();
});

test("Sauvegarde : indicateur passif de l'écriture puis de l'erreur, date de dernière réussite conservée", async () => {
    const control = {}, s = await create(control);
    const hud = new GameHud(new Element(), s, "reception", () => {});
    let release, started;
    const gate = new Promise(resolve => { release = resolve; });
    const entered = new Promise(resolve => { started = resolve; });
    const savedAt = s.saveManager.getStatus().lastSavedAt;
    control.beforeClose = async () => { started(); await gate; };
    act(s.gameState, "BEGIN_WELCOME", "reception");
    await entered;
    assert.equal(hud.save.dataset.state, "saving");
    assert.equal(s.saveManager.getStatus().lastSavedAt, savedAt);
    assert.equal(hud.saveText.textContent, "Sauvegarde en cours");
    release(); await s.saveManager.flush();
    assert.equal(hud.save.dataset.state, "saved");
    control.beforeClose = null; s.fileHandle.failNextWrite = true;
    act(s.gameState, "WELCOME", "reception");
    await assert.rejects(s.saveManager.flush(), /Échec simulé/);
    assert.equal(hud.save.dataset.state, "error");
    assert.match(hud.save.title, /Dernière réussite/);
    assert.equal(getSavePresentation({ state: "dirty", lastSavedAt: null }).label, "Changements non enregistrés");
    await persistProgression(s);
    assert.equal(hud.save.dataset.state, "saved");
    hud.destroy(); s.saveManager.dispose();
});

test("Confort : volume, coupure, textes et réinitialisation restent hors sauvegarde", async () => {
    const s = await create(), sound = {}, container = new Element();
    const state = s.gameState.getSnapshot(), writes = s.fileHandle.writes;
    const panel = new CommonPanel(container, s, { onComfortChange: () => applyComfortSettings(s, sound, container) });
    panel.open("settings", [], () => {});
    const range = panel.body.querySelectorAll("input").find(input => input.type === "range");
    const mute = panel.body.querySelectorAll("input").find(input => input.type === "checkbox");
    const size = panel.body.querySelector("select");
    assert.equal(range.value, "70");
    range.value = "20"; range.dispatchEvent(new Event("input"));
    mute.checked = true; mute.dispatchEvent(new Event("change"));
    size.value = "1.5"; size.dispatchEvent(new Event("change"));
    assert.equal(sound.volume, 0.2); assert.equal(sound.mute, true);
    assert.equal(container.style["--game-text-scale"], "1.5");
    panel.body.querySelectorAll("button").find(button => button.textContent.includes("Réinitialiser")).click();
    assert.deepEqual(getComfortSettings(s), { volume: 0.7, muted: false, textScale: 1 });
    assert.deepEqual(s.gameState.getSnapshot(), state);
    assert.equal(s.fileHandle.writes, writes);
    panel.close(); panel.destroy(); s.saveManager.dispose();
});

test("Aide dans un dialogue obligatoire : même modale, aucune réplique avancée par le bouton", async () => {
    const s = await create(), container = new Element();
    const panel = new DialoguePanel(container);
    attachContextHelp(panel.element, () => getHelpText(s.gameState.getSnapshot()));
    panel.open(["Une réplique", "Une autre réplique"], [], () => {});
    await Promise.resolve();
    const help = panel.element.querySelectorAll("button").find(button => button.textContent === "? Aide");
    const before = s.gameState.getSnapshot();
    const event = { code: "Space", target: help, stopImmediatePropagation() {}, preventDefault() { this.prevented = true; } };
    panel.onKeyDown(event);
    assert.equal(event.prevented, undefined);
    assert.equal(panel.index, 0);
    help.click();
    assert.equal(panel.element.querySelector("aside").hidden, false);
    assert.equal(container.querySelectorAll("dialog").length, 1);
    help.click();
    assert.equal(panel.element.querySelector("aside").hidden, true);
    assert.deepEqual(s.gameState.getSnapshot(), before);
    panel.destroy(); s.saveManager.dispose();
});

test("Retour menu : attendre le flux existant, double demande ignorée et aucune écriture supplémentaire", async () => {
    const control = {}, s = await create(control);
    let release, entered, returned = 0;
    const gate = new Promise(resolve => { release = resolve; });
    const writing = new Promise(resolve => { entered = resolve; });
    control.beforeClose = async () => { entered(); await gate; };
    act(s.gameState, "BEGIN_WELCOME", "reception");
    await writing;
    const writes = s.fileHandle.writes;
    const leaving = leaveSession(s, () => { returned++; });
    assert.equal(await leaveSession(s, () => { returned++; }), false);
    assert.equal(returned, 0);
    release(); await leaving;
    assert.equal(returned, 1);
    assert.equal(s.fileHandle.writes, writes);
    assert.equal(s.saveManager.getStatus().state, "disposed");
});

test("Retour menu en échec : mémoire conservée, aucun abandon ; réessai explicite avant sortie", async () => {
    const s = await create(); let returned = false;
    s.fileHandle.failNextWrite = true;
    act(s.gameState, "BEGIN_WELCOME", "reception");
    await assert.rejects(s.saveManager.flush());
    const state = s.gameState.getSnapshot();
    await assert.rejects(leaveSession(s, () => { returned = true; }));
    assert.equal(returned, false);
    assert.deepEqual(s.gameState.getSnapshot(), state);
    assert.equal(s.saveManager.getStatus().state, "error");
    await persistProgression(s);
    await leaveSession(s, () => { returned = true; });
    assert.equal(returned, true);
});

test("Sortie pendant une obligation : échec puis réessai sans terminer le dialogue", async () => {
    const s = await create(), panel = new DialoguePanel(new Element());
    act(s.gameState, "BEGIN_WELCOME", "reception");
    await s.saveManager.flush();
    s.fileHandle.failNextWrite = true;
    // Événement technique indépendant pour éprouver une erreur pendant l'obligation.
    s.gameState.applyEvent({ id: "fixture:pending", type: "fixture" }, () => {});
    await assert.rejects(s.saveManager.flush());
    const before = s.gameState.getSnapshot();
    let leaving, retrying, returned = false;
    attachSessionExit(panel, () => { leaving = leaveSession(s, () => { returned = true; }); return leaving; },
        () => { retrying = persistProgression(s); return retrying; });
    panel.open(["Dialogue non terminé"], [], () => {});
    await Promise.resolve();
    const back = panel.element.querySelectorAll("button").find(button => button.textContent === "Retour au menu");
    const retry = panel.element.querySelectorAll("button").find(button => button.textContent === "Réessayer la sauvegarde");
    const originalError = console.error; console.error = () => {};
    try {
        back.click();
        panel.move(1);
        assert.equal(panel.isOpen, true);
        await assert.rejects(leaving);
        await new Promise(resolve => setImmediate(resolve));
        assert.equal(returned, false); assert.equal(retry.hidden, false);
        retry.click(); await retrying;
        await new Promise(resolve => setImmediate(resolve));
        back.click(); await leaving;
        assert.equal(returned, true);
        assert.deepEqual(s.gameState.getSnapshot(), before);
        assert.equal(s.gameState.getSnapshot().progression.pendingDialogueId, "WELCOME");
    } finally { console.error = originalError; panel.destroy(); }
});

test("HUD au clavier : activation native conservée, Espace ne parvient pas au monde", async () => {
    const s = await create(); let focus = 0;
    const hud = new GameHud(new Element(), s, "reception", id => { if (id === "hud-focus") focus++; });
    hud.element.dispatchEvent(new Event("focusin"));
    const event = new Event("keydown", { cancelable: true }); event.code = "Space";
    hud.element.dispatchEvent(event);
    assert.equal(event.defaultPrevented, false);
    assert.equal(event.cancelBubble, true);
    const repeated = new Event("keydown", { cancelable: true }); repeated.code = "Space"; repeated.repeat = true;
    hud.element.dispatchEvent(repeated);
    assert.equal(repeated.defaultPrevented, true);
    assert.equal(focus, 1);
    hud.destroy(); s.saveManager.dispose();
});

test("Plein écran : entrée, sortie et refus explicites sans modification de partie", async () => {
    let entered = 0, exited = 0;
    const doc = { fullscreenElement: null, async exitFullscreen() { exited++; } };
    await toggleFullscreen({ async requestFullscreen() { entered++; } }, doc);
    doc.fullscreenElement = {};
    await toggleFullscreen({}, doc);
    assert.equal(entered, 1); assert.equal(exited, 1);
    doc.fullscreenElement = null;
    await assert.rejects(toggleFullscreen({}, doc), /indisponible/);
    await assert.rejects(toggleFullscreen({ async requestFullscreen() { throw new Error("Refus"); } }, doc), /Refus/);
});

test("Scène : objectif notifié une fois en session et modale commune suspendant puis relâchant les commandes", async () => {
    globalThis.Phaser = { Scene: class {} };
    const { HospitalScene } = await loadProjectModule("assets/js/scenes/HospitalScene.js");
    const s = await create(), scene = new HospitalScene();
    let acknowledge, paused = false, notices = 0, captures = true;
    Object.assign(scene, { session: s, roomId: "reception", game: { loop: { frame: 1 } },
        dialogue: { isOpen: false }, patientPanel: { isOpen: false }, progressionPanel: { isOpen: false },
        openProgressionAction(title, lines, action, onClosed) { notices++; acknowledge = onClosed; },
        player: { body: { setVelocity() {} } },
        cursors: { left: { isDown: true } },
        input: { keyboard: { resetKeys() {}, disableGlobalCapture() { captures = false; }, enableGlobalCapture() { captures = true; } } },
        physics: { world: { pause() { paused = true; }, resume() { paused = false; } } },
        hud: { setLocked() {} }, interactionMessage: { setText() {} }
    });
    assert.equal(scene.resumeObligation(), true);
    assert.equal(notices, 1); acknowledge();
    assert.equal(scene.resumeObligation(), false);
    assert.equal(Object.hasOwn(s.gameState.getSnapshot(), "announcedObjectiveId"), false);
    const listenerCount = getEventListeners(window, "keyup").length;
    scene.commonPanel = new CommonPanel(new Element(), s, {});
    scene.openCommonPanel("help");
    assert.equal(paused, true); assert.equal(captures, false);
    scene.commonPanel.close();
    assert.equal(paused, true);
    const event = new Event("keyup"); event.code = "ArrowLeft"; window.dispatchEvent(event);
    assert.equal(paused, false); assert.equal(captures, true);
    assert.equal(getEventListeners(window, "keyup").length, listenerCount);
    scene.commonPanel.destroy(); s.saveManager.dispose();
});
