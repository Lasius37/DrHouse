import { SAVE_FORMAT_CONFIG as CONFIG } from "../config/saveFormatConfig.js";
import { assertJsonData, hasExactKeys, validateCompatibility } from "../core/stateValidation.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function toBase64(bytes) {
    let binary = "";
    for (let offset = 0; offset < bytes.length; offset += 32768) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
    }
    return btoa(binary);
}

function fromBase64(text) {
    if (typeof text !== "string" || text.length % 4 !== 0
        || !/^[A-Za-z0-9+/]+={0,2}$/.test(text)) {
        throw new Error("Encodage du fichier de partie invalide.");
    }
    const bytes = Uint8Array.from(atob(text), character => character.charCodeAt(0));
    if (toBase64(bytes) !== text) {
        throw new Error("Encodage du fichier de partie non canonique.");
    }
    return bytes;
}

function authenticatedHeader(header) {
    // Ordre fixe, indépendant de l'ordre des propriétés dans le fichier JSON.
    return encoder.encode(JSON.stringify([
        header.format, header.formatVersion, header.cipher, header.keyId
    ]));
}

function serializeState(state) {
    assertJsonData(state);
    return JSON.stringify(state);
}

function parseJson(text) {
    try {
        return JSON.parse(text);
    } catch (error) {
        throw new Error("Le fichier de partie contient un JSON invalide.", { cause: error });
    }
}

export class SaveCodec {
    constructor(validateState, { configuration = CONFIG, validateVersions = validateCompatibility } = {}) {
        if (typeof validateState !== "function" || typeof validateVersions !== "function") {
            throw new Error("Un validateur de l'état de partie est obligatoire.");
        }
        if (!globalThis.crypto?.subtle) {
            throw new Error("Le chiffrement des parties n'est pas disponible dans ce contexte.");
        }
        this.validateState = validateState;
        this.configuration = Object.freeze({ ...configuration });
        this.validateVersions = validateVersions;
        this.keyPromise = null;
    }

    getKey() {
        if (!this.keyPromise) {
            this.keyPromise = crypto.subtle.importKey(
                "raw", fromBase64(this.configuration.keyBase64), "AES-GCM", false, ["encrypt", "decrypt"]
            );
        }
        return this.keyPromise;
    }

    validate(state) {
        const versions = this.validateVersions(state);
        if (versions === false || versions?.then) {
            Promise.resolve(versions).catch(() => {});
            throw new Error("Le contrôle des versions doit être synchrone.");
        }
        // Le validateur du profil applique les invariants de l'état de partie.
        const result = this.validateState(state);
        if (result === false || result?.then) {
            Promise.resolve(result).catch(() => {});
            throw new Error("Le validateur doit accepter l'état sans traitement asynchrone.");
        }
    }

    async encode(state) {
        const CONFIG = this.configuration;
        this.validate(state);
        const plainText = encoder.encode(serializeState(state));
        if (plainText.length > CONFIG.maxFileBytes) {
            throw new Error("La partie dépasse la taille maximale autorisée.");
        }
        const header = {
            format: CONFIG.format,
            formatVersion: CONFIG.formatVersion,
            cipher: CONFIG.cipher,
            keyId: CONFIG.keyId
        };
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encrypted = await crypto.subtle.encrypt({
            name: "AES-GCM", iv,
            additionalData: authenticatedHeader(header), tagLength: 128
        }, await this.getKey(), plainText);
        const serialized = JSON.stringify({
            ...header, iv: toBase64(iv), payload: toBase64(new Uint8Array(encrypted))
        }) + "\n";
        if (encoder.encode(serialized).length > CONFIG.maxFileBytes) {
            throw new Error("Le fichier chiffré dépasse la taille maximale autorisée.");
        }
        return serialized;
    }

    async decode(serialized) {
        const CONFIG = this.configuration;
        if (typeof serialized !== "string"
            || encoder.encode(serialized).length > CONFIG.maxFileBytes) {
            throw new Error("Fichier de partie invalide ou trop volumineux.");
        }
        const envelope = parseJson(serialized);
        if (!hasExactKeys(envelope, ["format", "formatVersion", "cipher", "keyId", "iv", "payload"])
            || envelope.format !== CONFIG.format
            || envelope.formatVersion !== CONFIG.formatVersion
            || envelope.cipher !== CONFIG.cipher || envelope.keyId !== CONFIG.keyId) {
            throw new Error("Format de fichier de partie non pris en charge.");
        }
        const iv = fromBase64(envelope.iv);
        const encrypted = fromBase64(envelope.payload);
        if (iv.length !== 12 || encrypted.length < 16) {
            throw new Error("Contenu chiffré invalide.");
        }
        let plainText;
        try {
            plainText = await crypto.subtle.decrypt({
                name: "AES-GCM", iv,
                additionalData: authenticatedHeader(envelope), tagLength: 128
            }, await this.getKey(), encrypted);
        } catch (error) {
            throw new Error("Fichier de partie corrompu ou clé incompatible.", { cause: error });
        }
        const state = parseJson(decoder.decode(plainText));
        this.validate(state);
        return state;
    }
}
