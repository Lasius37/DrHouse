// Tests de logique avec un DOM et une scène simulés, sans rendu ni moteur physique.
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const encode = source => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;

async function moduleUrl(path, imports = {}) {
    let source = await readFile(new URL(path, root), "utf8");
    source = source.replaceAll("import.meta.url", JSON.stringify(new URL(path, root).href));
    for (const [specifier, url] of Object.entries(imports)) {
        source = source.replaceAll(specifier, url);
    }
    return encode(source);
}

class Element extends EventTarget {
    constructor() {
        super();
        this.open = false;
        this.children = [];
    }
    setAttribute() {}
    append(...children) { this.children.push(...children); }
    showModal() { this.open = true; }
    close() { this.open = false; }
    focus() {}
    remove() { this.removed = true; }
}

globalThis.window = new EventTarget();
globalThis.document = { createElement: () => new Element() };
let frames = new Map();
let nextFrameId = 0;
globalThis.requestAnimationFrame = callback => {
    frames.set(++nextFrameId, callback);
    return nextFrameId;
};
globalThis.cancelAnimationFrame = id => frames.delete(id);

function renderFrame() {
    const callbacks = [...frames.values()];
    frames.clear();
    for (const callback of callbacks) callback();
}

function sendKey(type, code, repeat = false) {
    const event = new Event(type, { cancelable: true });
    Object.assign(event, { code, repeat });
    window.dispatchEvent(event);
    return event;
}

let spacePressed = false;
globalThis.Phaser = {
    Scene: class {},
    Input: { Keyboard: { JustDown() {
        const pressed = spacePressed;
        spacePressed = false;
        return pressed;
    } } }
};

const interactionUrl = await moduleUrl("assets/js/systems/InteractionSystem.js");
const dialogueUrl = await moduleUrl("assets/js/ui/DialoguePanel.js");
const { InteractionSystem } = await import(interactionUrl);
const { DialoguePanel } = await import(dialogueUrl);
const { HospitalScene } = await import(await moduleUrl("assets/js/scenes/HospitalScene.js", {
    "../systems/InteractionSystem.js": interactionUrl,
    "../ui/DialoguePanel.js": dialogueUrl
}));

function makeScene() {
    const scene = new HospitalScene();
    scene.transitioning = false;
    scene.controlsBlocked = false;
    scene.lastInteractionFrame = null;
    scene.game = { loop: { frame: 1 } };
    scene.player = { x: 0, y: 0, body: {
        vx: 0, vy: 0,
        setVelocity(x, y) { this.vx = x; this.vy = y; },
        setVelocityX(x) { this.vx = x; },
        setVelocityY(y) { this.vy = y; }
    } };
    scene.cursors = Object.fromEntries(
        ["left", "right", "up", "down", "space"].map(key => [key, { isDown: false }])
    );
    scene.dialogue = new DialoguePanel(new Element());
    scene.messages = [];
    scene.interactionMessage = { setText: text => scene.messages.push(text) };
    scene.npc = { x: 80, y: 0, setStrokeStyle() {} };
    scene.npcLabel = { setAlpha() {}, setText() {} };
    scene.npcIndicator = { setAlpha() {} };
    scene.interactions = new InteractionSystem(scene.player);
    scene.input = { enabled: true, keyboard: { enabled: true, resetKeys() {
        for (const key of Object.values(scene.cursors)) key.isDown = false;
    } } };
    scene.physics = { world: {
        paused: false,
        pause() { this.paused = true; },
        resume() { this.paused = false; }
    } };
    scene.facing = "right";
    return scene;
}

test("Flèches : 16 combinaisons, vitesse constante, aucune diagonale et arrêt", () => {
    const scene = makeScene();
    for (let mask = 0; mask < 16; mask++) {
        ["left", "right", "up", "down"].forEach((key, index) => {
            scene.cursors[key].isDown = Boolean(mask & (1 << index));
        });
        scene.update();
        const { vx, vy } = scene.player.body;
        assert.ok(vx === 0 || vy === 0);
        assert.ok([0, 220].includes(Math.hypot(vx, vy)));
        const x = Number(scene.cursors.right.isDown) - Number(scene.cursors.left.isDown);
        const y = Number(scene.cursors.down.isDown) - Number(scene.cursors.up.isDown);
        assert.equal(vx, x * 220);
        assert.equal(vy, x ? 0 : y * 220);
    }
    for (const key of Object.values(scene.cursors)) key.isDown = false;
    scene.update();
    assert.equal(scene.player.body.vx, 0);
    assert.equal(scene.player.body.vy, 0);
    scene.dialogue.destroy();
});

test("Cibles : portée inclusive, priorité devant puis distance, quatre orientations", () => {
    const system = new InteractionSystem({ x: 0, y: 0 });
    const front = { x: 80, y: 0 }, behind = { x: -20, y: 0 }, nearer = { x: 40, y: 0 };
    assert.equal(system.selectTarget([behind, front], "right"), front);
    assert.equal(system.selectTarget([front, nearer], "right"), nearer);
    assert.equal(system.selectTarget([behind], "right"), behind);
    assert.equal(system.selectTarget([{ x: 97, y: 0 }], "right"), null);
    assert.equal(system.isWithinRange({ x: 96, y: 0 }), true);
    assert.equal(system.isWithinRange({ x: 96.01, y: 0 }), false);
    for (const [facing, point] of [["left", { x: -80, y: 0 }],
        ["up", { x: 0, y: -80 }], ["down", { x: 0, y: 80 }]]) {
        assert.equal(system.selectTarget([point], facing), point);
    }
});

test("Interaction : refus à distance, suspension, reprise et aucune réouverture immédiate", () => {
    const scene = makeScene();
    scene.npc.x = 200;
    scene.tryInteract(scene.npc);
    assert.equal(scene.messages.at(-1), "Rapprochez-vous");
    assert.equal(scene.dialogue.isOpen, false);
    scene.game.loop.frame++;
    scene.npc.x = 80;
    scene.cursors.space.isDown = true;
    scene.tryInteract(scene.npc);
    assert.equal(scene.dialogue.isOpen, true);
    assert.equal(scene.physics.world.paused, true);
    assert.equal(scene.input.enabled, false);
    scene.tryInteract(scene.npc);
    assert.equal(scene.dialogue.index, 0);
    for (let line = 0; line < 3; line++) {
        renderFrame();
        scene.dialogue.move(1);
    }
    assert.equal(scene.controlsBlocked, true);
    sendKey("keyup", "Space");
    assert.equal(scene.controlsBlocked, false);
    assert.equal(scene.input.enabled, true);
    assert.equal(scene.physics.world.paused, false);
    scene.tryInteract(scene.npc);
    assert.equal(scene.dialogue.isOpen, false);
    scene.dialogue.destroy();
});

test("Dialogue : retour, appui maintenu, double entrée, Échap et fermeture explicite", () => {
    const panel = new DialoguePanel(new Element());
    let closes = 0;
    panel.open(["première", "deuxième", "troisième"], [], () => closes++);
    renderFrame();
    sendKey("keydown", "Space", true);
    assert.equal(panel.index, 0);
    sendKey("keydown", "Space");
    panel.nextButton.dispatchEvent(new Event("click"));
    assert.equal(panel.index, 1);
    sendKey("keyup", "Space");
    renderFrame();
    panel.move(-1);
    assert.equal(panel.index, 0);
    assert.equal(panel.previousButton.disabled, true);
    sendKey("keydown", "Escape");
    sendKey("keyup", "Escape");
    const cancel = new Event("cancel", { cancelable: true });
    panel.element.dispatchEvent(cancel);
    assert.equal(cancel.defaultPrevented, true);
    assert.equal(panel.isOpen, true);
    for (let line = 0; line < 3; line++) { renderFrame(); panel.move(1); }
    assert.equal(closes, 1);
    assert.equal(panel.isOpen, false);
    panel.destroy();
});

test("Relâchement : toutes les touches, perte de focus et nettoyage des écouteurs", () => {
    const scene = makeScene();
    scene.physics.world.pause();
    scene.waitForControlsRelease(new Set(["Space", "ArrowRight"]));
    sendKey("keyup", "Space");
    assert.equal(scene.controlsBlocked, true);
    sendKey("keyup", "ArrowRight");
    assert.equal(scene.controlsBlocked, false);
    scene.physics.world.pause();
    scene.waitForControlsRelease(new Set(["Space"]));
    window.dispatchEvent(new Event("blur"));
    assert.equal(scene.controlsBlocked, false);
    scene.dialogue.open(["test"], [], () => {});
    scene.dialogue.destroy();
    for (const type of ["keydown", "keyup", "blur"]) {
        assert.equal(getEventListeners(window, type).length, 0);
    }
});

test("Transitions : bloquées pendant le dialogue, puis uniques pendant le fondu", () => {
    const scene = makeScene();
    let restart, afterFade, fades = 0;
    scene.room = { destination: "office" };
    scene.scene = { restart: data => { restart = data; } };
    scene.cameras = { main: {
        once(event, callback) { afterFade = callback; },
        fadeOut() { fades++; }
    } };
    scene.dialogue.open(["test"], [], () => {});
    scene.changeRoom();
    assert.equal(fades, 0);
    scene.dialogue.destroy();
    scene.dialogue = { isOpen: false };
    scene.changeRoom(); scene.changeRoom();
    assert.equal(fades, 1);
    assert.equal(restart, undefined);
    afterFade();
    assert.deepEqual(restart, { roomId: "office" });
});

test("Démarrage : données réelles chargées avant la scène, erreur HTTP bloquante", async () => {
    const loaderUrl = await moduleUrl("assets/js/core/DataLoader.js");
    const { BootScene } = await import(await moduleUrl("assets/js/scenes/BootScene.js", {
        "../core/DataLoader.js": loaderUrl
    }));
    const originalFetch = globalThis.fetch;
    const originalInfo = console.info;
    const originalError = console.error;
    try {
        const files = [];
        globalThis.fetch = async url => {
            files.push(url.pathname);
            return { ok: true, json: async () => JSON.parse(await readFile(url, "utf8")) };
        };
        console.info = () => {};
        console.error = () => {};
        const scene = new BootScene();
        scene.registry = new Map();
        let starts = 0;
        scene.scene = { start(name) {
            assert.equal(name, "HospitalScene");
            assert.equal(scene.registry.get("gameData").patientCase.metadata.patientVersion, 6);
            starts++;
        } };
        const status = { setText() {}, setColor() {} };
        await scene.initializeData(status);
        assert.equal(starts, 1);
        assert.equal(files.length, 5);
        assert.ok(files.every(path => !path.includes("/tests/")));
        globalThis.fetch = async () => ({ ok: false, status: 404 });
        await scene.initializeData(status);
        assert.equal(starts, 1);
    } finally {
        globalThis.fetch = originalFetch;
        console.info = originalInfo;
        console.error = originalError;
    }
});
