// Vérification fonctionnelle du format avec Web Crypto, sans fichier sur disque.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const encodeModule = source => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const appUrl = encodeModule(await readFile(new URL("assets/js/config/appConfig.js", root), "utf8"));
const configUrl = encodeModule(await readFile(new URL("assets/js/config/saveFormatConfig.js", root), "utf8"));
const { APP_CONFIG } = await import(appUrl);
const { SAVE_FORMAT_CONFIG: CONFIG } = await import(configUrl);
const source = (await readFile(new URL("assets/js/systems/SaveCodec.js", root), "utf8"))
    .replace("../config/appConfig.js", appUrl)
    .replace("../config/saveFormatConfig.js", configUrl);
const { SaveCodec } = await import(encodeModule(source));

function fixture() {
    // Fixture du codec uniquement : le schéma métier complet viendra avec GameState.
    return {
        versions: {
            game: APP_CONFIG.version, saveFormat: "1.0", references: "1.0",
            scenario: { id: "PROTO_D04", version: 1 }
        },
        patient: null,
        metadata: { revision: 1, status: "inProgress" },
        group: { className: "3A", name: "Équipe fictive — Démo 🏥", memberCount: 3 }
    };
}

function validateFixture(state) {
    if (typeof state.group?.name !== "string" || !Number.isInteger(state.metadata?.revision)) {
        throw new Error("Fixture métier invalide.");
    }
}

test("Aller-retour UTF-8 et nouvelle instance du codec, sans mutation de l'état", async () => {
    const state = fixture();
    const before = structuredClone(state);
    const file = await new SaveCodec(validateFixture).encode(state);
    assert.deepEqual(await new SaveCodec(validateFixture).decode(file), state);
    assert.deepEqual(state, before);
    assert.ok(!file.includes(state.group.name));
});

test("Chaque écriture produit un IV de 12 octets renouvelé", async () => {
    const codec = new SaveCodec(validateFixture);
    const first = JSON.parse(await codec.encode(fixture()));
    const second = JSON.parse(await codec.encode(fixture()));
    assert.equal(Buffer.from(first.iv, "base64").length, 12);
    assert.notEqual(first.iv, second.iv);
    assert.notEqual(first.payload, second.payload);
});

test("Interopérabilité avec l'API native AES-GCM et en-tête authentifié", async () => {
    const state = fixture();
    const envelope = JSON.parse(await new SaveCodec(validateFixture).encode(state));
    const key = await crypto.subtle.importKey("raw", Buffer.from(CONFIG.keyBase64, "base64"),
        "AES-GCM", false, ["decrypt"]);
    const header = [envelope.format, envelope.formatVersion, envelope.cipher, envelope.keyId];
    const plain = await crypto.subtle.decrypt({
        name: "AES-GCM", iv: Buffer.from(envelope.iv, "base64"), tagLength: 128,
        additionalData: new TextEncoder().encode(JSON.stringify(header))
    }, key, Buffer.from(envelope.payload, "base64"));
    assert.deepEqual(JSON.parse(new TextDecoder().decode(plain)), state);
});

test("Corruption d'un octet du contenu ou de l'IV : refus sans état retourné", async () => {
    const codec = new SaveCodec(validateFixture);
    const serialized = await codec.encode(fixture());
    for (const field of ["payload", "iv"]) {
        const envelope = JSON.parse(serialized);
        const bytes = Buffer.from(envelope[field], "base64");
        bytes[0] ^= 1;
        envelope[field] = bytes.toString("base64");
        await assert.rejects(codec.decode(JSON.stringify(envelope)), /corrompu/);
    }
});

test("Enveloppe stricte, base64, tailles et ancien fichier d'essai refusés", async () => {
    const codec = new SaveCodec(validateFixture);
    const serialized = await codec.encode(fixture());
    for (const mutate of [
        e => { e.cipher = "AUTRE"; },
        e => { e.keyId = "inconnue"; },
        e => { e.extra = true; },
        e => { delete e.iv; },
        e => { e.iv = "!!!"; },
        e => { e.iv = Buffer.alloc(11).toString("base64"); },
        e => { e.payload = Buffer.alloc(15).toString("base64"); }
    ]) {
        const envelope = JSON.parse(serialized);
        mutate(envelope);
        await assert.rejects(codec.decode(JSON.stringify(envelope)));
    }
    await assert.rejects(codec.decode('{"kind":"drmaison-save-access-test"}'));
    await assert.rejects(codec.decode("{"), /JSON invalide/);
});

test("Versions strictes, cohérence du patient et PAT001 v6 accepté", async () => {
    const codec = new SaveCodec(validateFixture);
    for (const dimension of ["game", "saveFormat", "references"]) {
        const state = fixture();
        state.versions[dimension] = "incompatible";
        await assert.rejects(codec.encode(state), /incompatibles/);
    }
    const state = fixture();
    state.versions.scenario = { id: "PAT001", version: 6 };
    await assert.rejects(codec.encode(state), /Patient ou scénario/);
    state.patient = { id: "PAT001", difficulty: "intermediate" };
    assert.deepEqual(await codec.decode(await codec.encode(state)), state);
    state.versions.scenario.version = 5;
    await assert.rejects(codec.encode(state), /Patient ou scénario/);
});

test("Validation métier obligatoire avant écriture et après décodage", async () => {
    assert.throws(() => new SaveCodec(), /validateur/);
    const codec = new SaveCodec(validateFixture);
    const state = fixture();
    const file = await codec.encode(state);
    state.group.name = null;
    await assert.rejects(codec.encode(state), /Fixture métier/);
    const strict = new SaveCodec(() => { throw new Error("État métier refusé."); });
    await assert.rejects(strict.decode(file), /État métier refusé/);
});

test("Aucune conversion silencieuse de valeurs non JSON", async () => {
    const codec = new SaveCodec(validateFixture);
    for (const value of [NaN, Infinity, undefined, () => {}, 1n,
        new Date(), new Map(), { toJSON() { return "conversion"; } }]) {
        const state = fixture();
        state.invalid = value;
        await assert.rejects(codec.encode(state), /non sérialisable/);
    }
});

test("Fichier trop volumineux refusé avant le décodage", async () => {
    const codec = new SaveCodec(validateFixture);
    await assert.rejects(codec.decode(" ".repeat(CONFIG.maxFileBytes + 1)), /volumineux/);
});
