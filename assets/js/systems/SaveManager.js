import { GameState, validateSavedState } from "../core/GameState.js";
import { EventBus } from "../core/EventBus.js";
import { SAVE_FORMAT_CONFIG as CONFIG } from "../config/saveFormatConfig.js";
import { SaveCodec } from "./SaveCodec.js";

function normalizedJson(state) {
    return JSON.stringify(state, (key, value) => {
        if (value !== null && typeof value === "object" && !Array.isArray(value)) {
            return Object.fromEntries(Object.keys(value).sort().map(name => [name, value[name]]));
        }
        return value;
    });
}

export class SaveNameCollisionError extends Error {
    constructor(name) {
        super(`Un fichier porte déjà le nom ${name}. Aucun écrasement n'a été effectué.`);
        this.name = "SaveNameCollisionError";
    }
}

// Écritures et copies de renommage sur les handles fournis par les contrôleurs.
export class SaveManager {
    #game;
    #handle;
    #codec;
    #clock;
    #isNew;
    #initialState;
    #events = new EventBus();
    #unsubscribe;
    #initialized = false;
    #initializing = null;
    #operation = null;
    #pending = false;
    #error = null;
    #readOnly = false;
    #disposed = false;
    #expectedContent = null;
    #lastAttempt = null;
    #lastSavedRevision = 0;
    #lastSavedAt = null;
    #renaming = null;
    #renameContext = null;

    constructor(game, fileHandle, { isNew = false, clock = () => new Date().toISOString(), codec = null } = {}) {
        if (!(game instanceof GameState) || fileHandle?.kind !== "file"
            || typeof fileHandle.getFile !== "function" || typeof fileHandle.createWritable !== "function"
            || typeof isNew !== "boolean" || typeof clock !== "function") {
            throw new Error("Configuration du gestionnaire de sauvegarde invalide.");
        }
        this.#game = game;
        this.#handle = fileHandle;
        if (codec !== null && !(codec instanceof SaveCodec)) throw new Error("Codec de sauvegarde invalide.");
        this.#codec = codec ?? new SaveCodec(validateSavedState);
        this.#clock = clock;
        this.#isNew = isNew;
        this.#initialState = game.getSnapshot();
        this.#unsubscribe = game.subscribe(() => {
            this.#pending = true;
            this.#schedule();
            this.#notify();
        });
    }

    getStatus() {
        const currentRevision = this.#game.getSnapshot().metadata.revision;
        let state = "saved";
        if (this.#disposed) state = "disposed";
        else if (this.#error) state = "error";
        else if (!this.#initialized) state = "uninitialized";
        else if (this.#operation || this.#renaming) state = "saving";
        else if (this.#readOnly) state = "readOnly";
        else if (currentRevision > this.#lastSavedRevision) state = "dirty";
        return Object.freeze({
            state, currentRevision,
            lastSavedRevision: this.#lastSavedRevision,
            lastSavedAt: this.#lastSavedAt,
            isDirty: currentRevision > this.#lastSavedRevision,
            error: this.#error?.message ?? null
        });
    }

    subscribe(listener) {
        if (this.#disposed) throw new Error("Gestionnaire fermé.");
        return this.#events.on("saveStatusChanged", listener);
    }

    getFileHandle() {
        return this.#handle;
    }

    initialize() {
        if (this.#disposed) return Promise.reject(new Error("Gestionnaire fermé."));
        if (this.#initializing) return this.#initializing;
        if (this.#initialized) return this.flush();
        this.#error = null;
        this.#initializing = this.#attach().catch(error => {
            this.#recordError(error);
            throw this.#error;
        }).finally(() => { this.#initializing = null; });
        return this.#initializing;
    }

    async #attach() {
        const content = await this.#readText();
        let loaded = null;
        if (this.#isNew) {
            if (content !== "" || this.#initialState.metadata.status === "completed") {
                throw new Error("La création exige un nouveau fichier vide et une partie en cours.");
            }
        } else {
            loaded = await this.#codec.decode(content);
            if (normalizedJson(loaded) !== normalizedJson(this.#initialState)) {
                throw new Error("Le fichier ne correspond pas à la partie fournie.");
            }
        }
        this.#readOnly = loaded?.metadata.status === "completed";
        if (!this.#readOnly) {
            await this.#requireWritePermission();
        }
        this.#expectedContent = content;
        this.#lastSavedRevision = loaded?.metadata.revision ?? 0;
        this.#lastSavedAt = loaded?.metadata.savedAt ?? null;
        this.#initialized = true;
        this.#pending = this.#game.getSnapshot().metadata.revision > this.#lastSavedRevision;
        this.#schedule();
        this.#notify();
        return this.flush();
    }

    async #readText(handle = this.#handle) {
        const file = await handle.getFile();
        if (!Number.isSafeInteger(file.size) || file.size < 0 || file.size > CONFIG.maxFileBytes) {
            throw new Error("Le fichier de partie dépasse la taille maximale autorisée.");
        }
        return file.text();
    }

    async #requireWritePermission() {
        if (typeof this.#handle.queryPermission !== "function"
            || await this.#handle.queryPermission({ mode: "readwrite" }) !== "granted") {
            throw new Error("L'autorisation d'écriture du fichier est nécessaire pour poursuivre.");
        }
    }

    async #assertUnchanged() {
        const content = await this.#readText();
        if (content !== this.#expectedContent && content !== this.#lastAttempt) {
            throw new Error("Le fichier a changé en dehors de cette session ; écriture interrompue.");
        }
    }

    async #write(serialized) {
        // Ne pas demander une nouvelle permission depuis une tâche automatique.
        await this.#requireWritePermission();
        await this.#assertUnchanged();
        const stream = await this.#handle.createWritable({ mode: "exclusive" });
        try {
            // Vérifier à nouveau après l'ouverture du flux et avant toute écriture.
            await this.#assertUnchanged();
            this.#lastAttempt = serialized;
            await stream.write(serialized);
            await stream.close();
        } catch (error) {
            try { await stream.abort(); } catch { /* Conserver l'erreur initiale. */ }
            throw error;
        }
        const verified = await this.#readText();
        if (verified !== serialized) {
            throw new Error("La relecture ne correspond pas à la sauvegarde écrite.");
        }
        await this.#codec.decode(verified);
    }

    #schedule() {
        if (!this.#initialized || this.#disposed || this.#readOnly
            || this.#error || this.#operation || this.#renaming || !this.#pending) return;
        this.#operation = Promise.resolve().then(() => this.#drain()).finally(() => {
            this.#operation = null;
            this.#notify();
            this.#schedule();
        });
    }

    async #drain() {
        while (this.#pending && !this.#error) {
            this.#pending = false;
            try {
                const snapshot = this.#game.createSaveSnapshot(this.#clock());
                const serialized = await this.#codec.encode(snapshot);
                await this.#write(serialized);
                this.#expectedContent = serialized;
                this.#lastAttempt = null;
                this.#lastSavedRevision = snapshot.metadata.revision;
                this.#lastSavedAt = snapshot.metadata.savedAt;
                this.#readOnly = snapshot.metadata.status === "completed";
                this.#pending = this.#game.getSnapshot().metadata.revision > this.#lastSavedRevision;
                this.#notify();
            } catch (error) {
                this.#pending = true;
                this.#recordError(error);
            }
        }
    }

    #recordError(error) {
        this.#error = error instanceof Error ? error : new Error(String(error));
        this.#notify();
    }

    #notify() {
        for (const error of this.#events.emit("saveStatusChanged", this.getStatus())) {
            console.error("Erreur d'un écouteur d'état de sauvegarde.", error);
        }
    }

    async flush() {
        if (this.#disposed) throw new Error("Gestionnaire fermé.");
        if (!this.#initialized) throw new Error("Gestionnaire non initialisé.");
        // Attendre uniquement les changements déjà demandés, sans nouvelle sauvegarde de sortie.
        while (this.#operation || this.#renaming) await (this.#renaming ?? this.#operation);
        if (this.#error) throw this.#error;
        return this.getStatus();
    }

    retry() {
        if (this.#disposed || this.#readOnly) {
            return Promise.reject(new Error("Écriture indisponible dans cet état."));
        }
        if (this.#renameContext) {
            return this.renameFile(this.#renameContext.directory, this.#renameContext.name)
                .then(() => this.flush());
        }
        if (!this.#initialized) return this.initialize();
        if (this.#operation) return this.flush();
        this.#error = null;
        this.#pending = this.#game.getSnapshot().metadata.revision > this.#lastSavedRevision;
        this.#schedule();
        this.#notify();
        return this.flush();
    }

    dispose() {
        if (this.#disposed) return;
        if (this.#initializing || this.#operation || this.#renaming || this.#renameContext
            || (this.#initialized && this.getStatus().isDirty)) {
            throw new Error("Impossible de fermer pendant une écriture ou avec des changements non enregistrés.");
        }
        this.#unsubscribe();
        this.#disposed = true;
        this.#notify();
        this.#events = new EventBus();
    }

    cancelCreation() {
        if (this.#disposed) return;
        if (!this.#isNew || this.#lastSavedRevision !== 0
            || this.#game.getSnapshot().metadata.revision !== 1
            || this.#initializing || this.#operation || this.#renaming || this.#renameContext) {
            throw new Error("Seule une création non démarrée et sans écriture active peut être annulée.");
        }
        // Aucun progrès joué n'est abandonné et aucun fichier n'est supprimé.
        this.#unsubscribe();
        this.#disposed = true;
        this.#notify();
        this.#events = new EventBus();
    }

    renameFile(directory, name) {
        if (this.#disposed || !this.#initialized || this.#readOnly
            || directory?.kind !== "directory" || typeof name !== "string"
            || !name.toLowerCase().endsWith(".drmaison") || /[<>:"/\\|?*\u0000-\u001f]/.test(name)) {
            return Promise.reject(new Error("Renommage de sauvegarde indisponible ou invalide."));
        }
        if (this.#renameContext && (this.#renameContext.directory !== directory || this.#renameContext.name !== name)) {
            return Promise.reject(new Error("Un renommage précédent doit d'abord être terminé."));
        }
        if (this.#renaming) return this.#renaming;
        if (!this.#renameContext) {
            if (this.#initializing || this.#operation || this.#error || this.getStatus().isDirty) {
                return Promise.reject(new Error("La sauvegarde doit être confirmée avant son renommage."));
            }
            this.#renameContext = {
                directory, name, source: this.#handle, sourceName: this.#handle.name,
                target: null, content: this.#expectedContent, verified: false, removed: false
            };
        }
        this.#error = null;
        this.#renaming = Promise.resolve().then(() => this.#performRename()).catch(error => {
            this.#recordError(error);
            throw this.#error;
        }).finally(() => {
            this.#renaming = null;
            this.#notify();
            this.#schedule();
        });
        this.#notify();
        return this.#renaming;
    }

    async #checkRenameSource(context) {
        let entry;
        try { entry = await context.directory.getFileHandle(context.sourceName); }
        catch (error) {
            if (error.name === "NotFoundError" && context.verified) {
                context.removed = true;
                return;
            }
            throw error;
        }
        if (context.removed || !await entry.isSameEntry(context.source)
            || await this.#readText(entry) !== context.content) {
            throw new Error("Le fichier provisoire a changé ; il est conservé sans suppression.");
        }
    }

    async #performRename() {
        const context = this.#renameContext;
        if (await context.directory.queryPermission({ mode: "readwrite" }) !== "granted") {
            throw new Error("L'autorisation d'écriture du dossier est nécessaire au renommage.");
        }
        // Une copie propre à la tentative précédente peut déjà être complète.
        // La vérifier permet de conserver une cible valide même si le provisoire a disparu.
        if (context.target && await this.#readText(context.target) === context.content) {
            await this.#codec.decode(context.content);
            context.verified = true;
            this.#handle = context.target;
        }
        await this.#requireWritePermission();
        await this.#assertUnchanged();
        await this.#checkRenameSource(context);
        if (context.name === context.sourceName) {
            this.#renameContext = null;
            return this.#handle;
        }

        if (!context.target) {
            try {
                await context.directory.getFileHandle(context.name);
                throw new SaveNameCollisionError(context.name);
            } catch (error) {
                if (error.name === "TypeMismatchError") throw new SaveNameCollisionError(context.name);
                if (error.name !== "NotFoundError") throw error;
            }
            context.target = await context.directory.getFileHandle(context.name, { create: true });
        }

        const previous = await this.#readText(context.target);
        if (previous !== "" && previous !== context.content) {
            throw new Error("La copie de sauvegarde a changé ; aucun écrasement n'est effectué.");
        }
        if (previous === "") {
            const stream = await context.target.createWritable({ mode: "exclusive" });
            try {
                if (await this.#readText(context.target) !== "") {
                    throw new Error("La destination n'est plus vide ; copie interrompue.");
                }
                await stream.write(context.content);
                await stream.close();
            } catch (error) {
                try { await stream.abort(); } catch { /* Conserver l'erreur initiale. */ }
                throw error;
            }
        }
        if (await this.#readText(context.target) !== context.content) {
            throw new Error("La copie de sauvegarde n'a pas pu être vérifiée.");
        }
        await this.#codec.decode(context.content);
        context.verified = true;
        await this.#checkRenameSource(context);

        // La copie est valide avant de changer de cible ou de retirer le provisoire.
        this.#handle = context.target;
        if (!context.removed) {
            await context.directory.removeEntry(context.sourceName);
            context.removed = true;
        }
        try {
            await context.directory.getFileHandle(context.sourceName);
            throw new Error("Le nom provisoire est encore présent ; la copie vérifiée est conservée.");
        } catch (error) {
            if (error.name !== "NotFoundError") throw error;
        }
        this.#renameContext = null;
        this.#pending = this.#game.getSnapshot().metadata.revision > this.#lastSavedRevision;
        return this.#handle;
    }
}
