import { APP_CONFIG } from "../config/appConfig.js";
import { SAVE_FORMAT_CONFIG as CONFIG } from "../config/saveFormatConfig.js";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(object, keys) {
    return isObject(object) && Object.keys(object).length === keys.length
        && keys.every(key => Object.hasOwn(object, key));
}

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

function validateCompatibility(state) {
    if (!isObject(state)
        || !hasExactKeys(state.versions, ["game", "saveFormat", "references", "scenario"])) {
        throw new Error("Versions de la partie absentes ou invalides.");
    }
    const versions = state.versions;
    if (versions.game !== APP_CONFIG.version
        || versions.saveFormat !== CONFIG.formatVersion
        || versions.references !== CONFIG.referencesVersion) {
        throw new Error("Versions de la partie incompatibles avec ce jeu.");
    }
    if (!hasExactKeys(versions.scenario, ["id", "version"])) {
        throw new Error("Version du scénario invalide.");
    }
    const beforePatient = versions.scenario.id === "PROTO_D04"
        && versions.scenario.version === 1 && state.patient === null;
    const withPatient = versions.scenario.id === "PAT001"
        && versions.scenario.version === 6
        && hasExactKeys(state.patient, ["id", "difficulty"])
        && state.patient.id === "PAT001" && state.patient.difficulty === "intermediate";
    if (!beforePatient && !withPatient) {
        throw new Error("Patient ou scénario incompatible.");
    }
}

function serializeState(state) {
    const ancestors = new Set();
    function check(value) {
        if (value === null || typeof value === "string" || typeof value === "boolean") return;
        if (typeof value === "number" && Number.isFinite(value)) return;
        if (typeof value !== "object" || ancestors.has(value)
            || Object.getOwnPropertySymbols(value).length > 0) {
            throw new Error("La partie contient une valeur non sérialisable en JSON.");
        }
        const prototype = Object.getPrototypeOf(value);
        if (typeof value.toJSON === "function"
            || (!Array.isArray(value) && prototype !== Object.prototype && prototype !== null)) {
            throw new Error("La partie contient une valeur non sérialisable en JSON.");
        }
        ancestors.add(value);
        for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(value))) {
            if (descriptor.get || descriptor.set) {
                throw new Error("La partie contient une propriété calculée non sérialisable en JSON.");
            }
        }
        for (const item of Array.isArray(value) ? value : Object.values(value)) check(item);
        ancestors.delete(value);
    }
    check(state);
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
    constructor(validateState) {
        if (typeof validateState !== "function") {
            throw new Error("Un validateur de l'état de partie est obligatoire.");
        }
        if (!globalThis.crypto?.subtle) {
            throw new Error("Le chiffrement des parties n'est pas disponible dans ce contexte.");
        }
        this.validateState = validateState;
        this.keyPromise = null;
    }

    getKey() {
        if (!this.keyPromise) {
            this.keyPromise = crypto.subtle.importKey(
                "raw", fromBase64(CONFIG.keyBase64), "AES-GCM", false, ["encrypt", "decrypt"]
            );
        }
        return this.keyPromise;
    }

    validate(state) {
        validateCompatibility(state);
        // Le contrat métier sera fourni par GameState à D04.04.
        const result = this.validateState(state);
        if (result === false || result?.then) {
            throw new Error("Le validateur doit accepter l'état sans traitement asynchrone.");
        }
    }

    async encode(state) {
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
