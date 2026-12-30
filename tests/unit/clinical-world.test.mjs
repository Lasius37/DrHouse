import assert from "node:assert/strict";
import test from "node:test";
import { EventEmitter, getEventListeners } from "node:events";
import { readFile } from "node:fs/promises";
import { loadProjectModule } from "../helpers/modules.mjs";
import { Element, installDom } from "../helpers/dom.mjs";
import { makeDirectory } from "../helpers/file-system.mjs";

installDom();
globalThis.Phaser = { Scene: class {}, Input: { Keyboard: { JustDown() { return false; } } } };
const root = new URL("../../", import.meta.url);
const data = Object.fromEntries(await Promise.all(Object.entries({ patientCase: "data/patients/PAT001/case.json",
    patientInternal: "data/patients/PAT001/internal.json", encyclopedia: "data/encyclopedia/catalog.json",
    references: "data/references/catalog.json" }).map(async ([name, path]) => [name, JSON.parse(await readFile(new URL(path, root), "utf8"))])));
const { prepareClinicalGame, confirmClinicalPatient, inspectClinicalSaveFile } = await loadProjectModule("assets/js/systems/ClinicalSessionService.js");
const { prepareLoadedSession } = await loadProjectModule("assets/js/systems/LoadGameService.js");
const { prepareNewGame } = await loadProjectModule("assets/js/systems/NewGameService.js");
const { CLINICAL_ROOMS, OPPOSITE_SIDE, getArrivalPoint, getPortalGeometry, canTravelClinical, resolveClinicalRoom } = await loadProjectModule("assets/js/config/hospitalRooms.js");
const { HospitalScene } = await loadProjectModule("assets/js/scenes/HospitalScene.js");
const { MenuScene } = await loadProjectModule("assets/js/scenes/MenuScene.js");
const { APP_CONFIG } = await loadProjectModule("assets/js/config/appConfig.js");

async function create(phase = "entry") {
    const session = await prepareClinicalGame({ className: "3A", name: "Lieux", memberCount: 3 }, makeDirectory(), data,
        { createdAt: "2000-01-01T00:00:00.000Z" });
    await session.saveManager.initialize();
    if (phase !== "entry") {
        session.gameState.dispatch("welcomeStart", { location: "reception" });
        session.gameState.dispatch("welcomeComplete", { location: "reception" });
        session.gameState.dispatch("discover", { location: "office" });
    }
    if (["c1", "research"].includes(phase)) {
        await confirmClinicalPatient(session, "office"); session.gameState.dispatch("enterC1");
        session.gameState.dispatch("discover", { location: "ward" });
    }
    if (phase === "research") session.gameState.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    await session.saveManager.flush(); return session;
}

function shape(x, y, width = 0, height = 0, text = "") {
    const value = new EventEmitter(); Object.assign(value, { x, y, width, height, text });
    for (const name of ["setStrokeStyle", "setOrigin", "setAlpha", "setInteractive"]) value[name] = () => value;
    value.setText = text => { value.text = text; return value; };
    value.setFillStyle = color => { value.color = color; return value; };
    return value;
}
function attachBody(value) {
    value.body = { setSize() {}, setOffset() {}, setCollideWorldBounds() {}, setVelocity() {}, setVelocityX() {}, setVelocityY() {},
        reset(x, y) { value.x = x; value.y = y; } };
}
function registry(session) {
    const value = new Map([["gameSession", session], ["gameData", data]]); value.remove = key => value.delete(key); return value;
}
function sceneFor(session, roomId, entrySide = undefined) {
    const container = new Element(); document.getElementById = () => container;
    const scene = new HospitalScene(), objects = [], colliders = [], overlaps = [];
    const cursors = Object.fromEntries(["left", "right", "up", "down", "space"].map(key => [key, { isDown: false }]));
    const camera = new EventEmitter(); camera.setBackgroundColor = () => {}; camera.fadeIn = () => {};
    camera.fadeOut = () => { scene.fades = (scene.fades ?? 0) + 1; };
    Object.assign(scene, { registry: registry(session), sound: {}, game: { loop: { frame: 1 } }, events: new EventEmitter(),
        add: { rectangle(x, y, width, height) { const value = shape(x, y, width, height); objects.push(value); return value; },
            text(x, y, text) { const value = shape(x, y, 0, 0, text); objects.push(value); return value; } },
        physics: { add: { staticGroup: () => ({ add() {} }), existing: attachBody,
            collider(...args) { colliders.push(args); }, overlap(...args) { overlaps.push(args); } },
            world: { setBounds() {}, pause() { scene.paused = true; }, resume() { scene.paused = false; } } },
        cameras: { main: camera }, input: { enabled: true, keyboard: { enabled: true,
            enableGlobalCapture() {}, disableGlobalCapture() {}, resetKeys() { for (const value of Object.values(cursors)) value.isDown = false; }, createCursorKeys: () => cursors } },
        scene: { start(name) { scene.destination = name; }, restart(args) { scene.restartArgs = args; } }
    });
    scene.create({ roomId, entrySide }); return { scene, objects, colliders, overlaps, container };
}
function shutdown(scene) { scene.events.emit("shutdown"); }

test("Menu visible : création C1 0.3.0/1.1, sauvegarde confirmée avant HospitalScene", async () => {
    window.isSecureContext = true; const directory = makeDirectory();
    window.showDirectoryPicker = async () => directory;
    const container = new Element(); document.getElementById = () => container;
    const scene = new MenuScene(); let destination;
    Object.assign(scene, { registry: registry(undefined), events: new EventEmitter(),
        cameras: { main: { setBackgroundColor() {} } }, input: { keyboard: { disableGlobalCapture() {} } },
        scene: { start(name) { destination = name; } } });
    scene.create();
    const form = scene.menu.form;
    form.elements.className.value = "3A"; form.elements.groupName.value = "Essai"; form.elements.memberCount.value = "3";
    await scene.menu.create();
    const session = scene.registry.get("gameSession");
    assert.equal(APP_CONFIG.version, "0.3.0"); assert.equal(destination, "HospitalScene");
    assert.equal(session.gameState.getSnapshot().versions.game, "0.3.0");
    assert.equal(JSON.parse(session.fileHandle.content).formatVersion, "1.1");
    assert.equal(session.saveManager.getStatus().state, "saved");
    scene.events.emit("shutdown"); session.saveManager.dispose();
});

test("Confirmation réelle du contrôleur : PAT001, dossier fermé, nom et date conservés", async () => {
    const s = await create("qg"), name = s.fileName, created = s.gameState.getSnapshot().metadata.createdAt;
    await confirmClinicalPatient(s, "office");
    assert.equal(s.directoryHandle.entries.has(name), false); assert.ok(s.fileName.includes("_PAT001_"));
    assert.equal(s.gameState.getSnapshot().metadata.createdAt, created);
    assert.deepEqual(s.gameState.getSnapshot().acquisitions.resourceIds, ["PAT001_DOSSIER"]);
    assert.deepEqual(s.gameState.getSnapshot().consultedResourceIds, []);
    const state = s.gameState.getSnapshot(); await confirmClinicalPatient(s, "office");
    assert.deepEqual(s.gameState.getSnapshot(), state); s.saveManager.dispose();
});

test("Chargement C1 : résumé puis reprise sans réécriture, ancien 0.2.0 refusé intact", async () => {
    const s = await create("c1"); s.saveManager.dispose();
    const content = s.fileHandle.content, writes = s.fileHandle.writes;
    const preview = await inspectClinicalSaveFile(s.fileHandle, data);
    assert.equal(preview.summary.patientId, "PAT001");
    const loaded = await prepareLoadedSession(preview);
    assert.equal(loaded.resumeLocationId, "ward"); assert.equal(loaded.gameState.getSnapshot().versions.game, "0.3.0");
    assert.equal(s.fileHandle.content, content); assert.equal(s.fileHandle.writes, writes); loaded.saveManager.dispose();
    const old = await prepareNewGame({ className: "3A", name: "Ancienne", memberCount: 3 }, makeDirectory());
    await old.saveManager.initialize(); const original = old.fileHandle.content;
    await assert.rejects(inspectClinicalSaveFile(old.fileHandle, data), /Format/);
    assert.equal(old.fileHandle.content, original); old.saveManager.dispose();
});

test("Plan : cinq lieux et passages réciproques, points d'arrivée hors des déclencheurs", () => {
    assert.equal(Object.keys(CLINICAL_ROOMS).length, 5);
    for (const [id, room] of Object.entries(CLINICAL_ROOMS)) for (const portal of room.portals) {
        const side = OPPOSITE_SIDE[portal.side];
        assert.ok(CLINICAL_ROOMS[portal.destination].portals.some(value => value.side === side && value.destination === id));
        const point = getArrivalPoint(side), [x, y, width, height] = getPortalGeometry(side);
        assert.ok(Math.abs(point.x - x) > width / 2 + 12 || Math.abs(point.y - y) > height / 2 + 14);
    }
});

test("Accès : QG après accueil, chambre après confirmation et transition, ouvrages après dossier", async () => {
    const entry = await create(); assert.equal(canTravelClinical(entry.gameState.getSnapshot(), "reception", "office"), false);
    entry.saveManager.dispose();
    const qg = await create("qg"); assert.equal(canTravelClinical(qg.gameState.getSnapshot(), "reception", "office"), true);
    assert.equal(canTravelClinical(qg.gameState.getSnapshot(), "office", "ward"), false); qg.saveManager.dispose();
    const c1 = await create("c1"), state = c1.gameState.getSnapshot();
    assert.equal(canTravelClinical(state, "office", "ward"), true);
    assert.equal(canTravelClinical(state, "office", "library"), false);
    assert.equal(canTravelClinical(state, "ward", "library"), false);
    assert.equal(resolveClinicalRoom(state, "library"), "ward");
    c1.gameState.dispatch("read", { resourceId: "PAT001_DOSSIER", location: "ward" });
    assert.equal(canTravelClinical(c1.gameState.getSnapshot(), "office", "library"), true);
    assert.equal(canTravelClinical(c1.gameState.getSnapshot(), "office", "laboratory"), true);
    await c1.saveManager.flush(); c1.saveManager.dispose();
});

test("Création de la scène QG : quatre ouvertures et portes physiques verrouillées", async () => {
    const s = await create("c1"), { scene, objects, colliders } = sceneFor(s, "office");
    assert.equal(scene.ready, true); assert.equal(scene.doorRecords.length, 4);
    assert.equal(objects.filter(object => object.y === 176 && object.height === 24).length, 2);
    const library = scene.doorRecords.find(row => row.portal.destination === "library");
    const collision = colliders.find(args => args[1] === library.door);
    assert.equal(collision[3](), true); assert.equal(library.door.color, 0xf59e0b);
    const before = s.gameState.getSnapshot();
    scene.player.body.reset(library.door.x, library.door.y + 60); scene.tryInteract(library.door);
    assert.equal(scene.commonPanel.isOpen, true); assert.match(scene.commonPanel.body.textContent, /dossier en chambre/);
    assert.deepEqual(s.gameState.getSnapshot(), before);
    scene.commonPanel.close(); shutdown(scene); s.saveManager.dispose();
});

test("Passage autorisé : une transition, découverte sauvegardée et entrée opposée", async () => {
    const s = await create("c1"), { scene } = sceneFor(s, "office");
    const portal = CLINICAL_ROOMS.office.portals.find(value => value.destination === "ward");
    scene.changeRoom(portal); scene.changeRoom(portal);
    assert.equal(scene.fades, 1); scene.cameras.main.emit("camerafadeoutcomplete");
    assert.deepEqual(scene.restartArgs, { roomId: "ward", entrySide: "left" });
    shutdown(scene);
    const { scene: ward } = sceneFor(s, "ward", "left");
    assert.deepEqual({ x: ward.player.x, y: ward.player.y, facing: ward.facing }, getArrivalPoint("left"));
    const state = s.gameState.getSnapshot(); ward.player.body.reset(ward.npc.x - 60, ward.npc.y);
    ward.tryInteract(ward.npc); assert.match(ward.commonPanel.body.textContent, /pas encore disponibles/);
    assert.deepEqual(s.gameState.getSnapshot(), state);
    ward.commonPanel.close(); shutdown(ward); await s.saveManager.flush(); s.saveManager.dispose();
});

test("État acquis en fixture : accès et reprise bibliothèque/laboratoire, sans analyse ou faux ouvrage lu", async () => {
    const s = await create("research");
    for (const id of ["library", "laboratory"]) {
        s.gameState.dispatch("discover", { location: id }); await s.saveManager.flush();
        const { scene } = sceneFor(s, id);
        assert.ok(scene.hud.map.textContent.includes(id === "library" ? "Bibliothèque" : "Labo"));
        scene.player.body.reset(scene.npc.x - 60, scene.npc.y); const before = s.gameState.getSnapshot();
        scene.tryInteract(scene.npc); assert.match(scene.commonPanel.body.textContent, /pas encore disponible/);
        assert.deepEqual(s.gameState.getSnapshot(), before);
        scene.commonPanel.close(); shutdown(scene);
    }
    assert.deepEqual(s.gameState.getSnapshot().acquisitions.resourceIds, ["PAT001_DOSSIER"]);
    assert.deepEqual(s.gameState.getSnapshot().results, []); s.saveManager.dispose();
});

test("Nettoyage : aucun écouteur de HUD ou de fenêtre conservé après une scène clinique", async () => {
    const s = await create("c1");
    const keys = getEventListeners(window, "keydown").length, fullscreen = getEventListeners(document, "fullscreenchange").length;
    const { scene } = sceneFor(s, "ward");
    scene.openCommonPanel("inventory");
    assert.match(scene.commonPanel.body.textContent, /pas encore disponible/);
    assert.equal(scene.commonPanel.body.querySelectorAll("button").some(button => button.textContent.includes("Lire")), false);
    shutdown(scene);
    assert.equal(getEventListeners(window, "keydown").length, keys);
    assert.equal(getEventListeners(document, "fullscreenchange").length, fullscreen); s.saveManager.dispose();
});

test("Frontière C2 : obligation non validable au clavier, archives et sortie restent présents", async () => {
    const s = await create("research");
    for (const [resourceId, location] of [["ENCYCLOPEDIA", "library"], ["ANALYSIS_GUIDE", "laboratory"]]) s.gameState.dispatch("read", { resourceId, location });
    const ids = Object.keys(data.patientInternal.hypotheses).filter(id => data.patientInternal.hypotheses[id].acceptableInC1);
    s.gameState.submitHypotheses(ids); s.gameState.dispatch("conclude", { location: "office" });
    await s.saveManager.flush(); const { scene } = sceneFor(s, "office");
    assert.equal(scene.resumeObligation(), true); assert.equal(scene.progressionPanel.blocked, true);
    await Promise.resolve(); await scene.progressionPanel.move(1);
    assert.equal(scene.progressionPanel.isOpen, true); assert.equal(scene.progressionPanel.nextButton.hidden, true);
    assert.ok(scene.progressionPanel.element.querySelectorAll("button").some(button => button.textContent === "Retour au menu"));
    assert.equal(s.gameState.getSnapshot().metadata.status, "inProgress"); shutdown(scene); s.saveManager.dispose();
});
