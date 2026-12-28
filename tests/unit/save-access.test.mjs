// Tests en mémoire des règles du banc d'essai, pas des garanties du disque.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const source = await readFile(new URL("../manual/save-access-files.js", import.meta.url), "utf8");
const {
    NameCollisionError, createNewFile, writeAndVerify, copyVerifyAndRemove, parseTestFile
} = await import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}`);

function makeDirectory() {
    const files = new Map();
    const events = [];
    return {
        files, events,
        async getFileHandle(name, options = {}) {
            if (!files.has(name)) {
                if (!options.create) throw new DOMException("Absent", "NotFoundError");
                files.set(name, { content: "" });
            }
            const file = files.get(name);
            return {
                name,
                async getFile() {
                    events.push(`read:${name}`);
                    return { text: async () => file.corruptRead ? "CORROMPU" : file.content };
                },
                async createWritable() {
                    events.push(`open:${name}`);
                    let pending;
                    return {
                        async write(text) {
                            if (file.failWrite) throw new Error("Écriture refusée");
                            pending = text;
                        },
                        async close() { file.content = pending; events.push(`close:${name}`); },
                        async abort() { events.push(`abort:${name}`); }
                    };
                }
            };
        },
        async removeEntry(name) {
            if (this.failRemove) throw new DOMException("Refus", "NotAllowedError");
            events.push(`remove:${name}`);
            files.delete(name);
        }
    };
}

test("Création : collision refusée sans ouverture d'un flux d'écriture", async () => {
    const directory = makeDirectory();
    directory.files.set("test.drmaison", { content: "ORIGINAL" });
    await assert.rejects(createNewFile(directory, "test.drmaison", "NOUVEAU"), NameCollisionError);
    assert.equal(directory.files.get("test.drmaison").content, "ORIGINAL");
    assert.deepEqual(directory.events, []);
});

test("Création : un refus d'accès ne devient pas une absence de fichier", async () => {
    let attempts = 0;
    const directory = { async getFileHandle() {
        attempts++;
        throw new DOMException("Refus", "NotAllowedError");
    } };
    await assert.rejects(createNewFile(directory, "test.drmaison", "test"), { name: "NotAllowedError" });
    assert.equal(attempts, 1);
});

test("Écriture : un échec interrompt le flux sans annoncer de réussite", async () => {
    const directory = makeDirectory();
    directory.files.set("test.drmaison", { content: "ORIGINAL", failWrite: true });
    const handle = await directory.getFileHandle("test.drmaison");
    await assert.rejects(writeAndVerify(handle, "NOUVEAU"), /Écriture refusée/);
    assert.equal(directory.files.get("test.drmaison").content, "ORIGINAL");
    assert.ok(directory.events.includes("abort:test.drmaison"));
    assert.ok(!directory.events.includes("close:test.drmaison"));
});

test("Renommage : copie et relectures avant retrait de l'original", async () => {
    const directory = makeDirectory();
    directory.files.set("Debut.drmaison", { content: "CONTENU" });
    const handle = await copyVerifyAndRemove(directory, "Debut.drmaison", "PAT001.drmaison", "CONTENU");
    assert.equal(handle.name, "PAT001.drmaison");
    assert.equal(directory.files.has("Debut.drmaison"), false);
    assert.equal(directory.files.get("PAT001.drmaison").content, "CONTENU");
    const deletion = directory.events.indexOf("remove:Debut.drmaison");
    assert.ok(directory.events.slice(0, deletion).filter(event => event === "read:PAT001.drmaison").length >= 2);
});

test("Renommage : copie non conforme ou destination existante, original conservé", async () => {
    for (const existing of [false, true]) {
        const directory = makeDirectory();
        directory.files.set("Debut.drmaison", { content: "CONTENU" });
        if (existing) directory.files.set("PAT001.drmaison", { content: "AUTRE" });
        else {
            const getHandle = directory.getFileHandle.bind(directory);
            directory.getFileHandle = async (name, options) => {
                const handle = await getHandle(name, options);
                if (name === "PAT001.drmaison") directory.files.get(name).corruptRead = true;
                return handle;
            };
        }
        await assert.rejects(copyVerifyAndRemove(directory, "Debut.drmaison", "PAT001.drmaison", "CONTENU"));
        assert.equal(directory.files.get("Debut.drmaison").content, "CONTENU");
        assert.ok(!directory.events.some(event => event.startsWith("remove:")));
        if (existing) assert.equal(directory.files.get("PAT001.drmaison").content, "AUTRE");
    }
});

test("Renommage : refus de retrait, les deux fichiers restent disponibles", async () => {
    const directory = makeDirectory();
    directory.files.set("Debut.drmaison", { content: "CONTENU" });
    directory.failRemove = true;
    await assert.rejects(copyVerifyAndRemove(directory, "Debut.drmaison", "PAT001.drmaison", "CONTENU"), { name: "NotAllowedError" });
    assert.equal(directory.files.size, 2);
    assert.equal(directory.files.get("Debut.drmaison").content, "CONTENU");
});

test("Relecture : reconnaître une fixture, refuser une vraie partie ou un JSON invalide", () => {
    const data = { kind: "drmaison-save-access-test", id: "test", createdAt: "2026-01-01T00:00:00Z", revision: 2, patientId: null };
    assert.deepEqual(parseTestFile(JSON.stringify(data)), data);
    assert.throws(() => parseTestFile("{"));
    assert.throws(() => parseTestFile('{"patientId":"PAT001"}'));
});
