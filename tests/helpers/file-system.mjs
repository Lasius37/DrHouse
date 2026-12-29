// Faux système de fichiers en mémoire : aucune écriture sur le disque.
export function makeDirectory(control = {}) {
    const entries = new Map();
    return {
        kind: "directory", entries,
        async queryPermission() { return control.directoryPermission ?? "granted"; },
        async requestPermission() { return control.directoryPermission ?? "granted"; },
        async getDirectoryHandle(name, { create = false } = {}) {
            if (!entries.has(name)) {
                if (!create) throw new DOMException("Absent", "NotFoundError");
                entries.set(name, makeDirectory(control));
            }
            if (entries.get(name).kind !== "directory") throw new DOMException("Fichier", "TypeMismatchError");
            return entries.get(name);
        },
        async getFileHandle(name, { create = false } = {}) {
            if (!entries.has(name)) {
                if (!create) throw new DOMException("Absent", "NotFoundError");
                const file = {
                    kind: "file", name, content: "", writes: 0, permission: "granted",
                    async isSameEntry(other) { return this === other; },
                    async queryPermission() { return this.permission; },
                    async requestPermission() { return this.permission; },
                    async getFile() {
                        if (this.deleted) throw new DOMException("Absent", "NotFoundError");
                        if (this.failNextRead) { this.failNextRead = false; throw new Error("Relecture interrompue"); }
                        return new Blob([this.content]);
                    },
                    async createWritable() {
                        if (this.permission !== "granted") throw new DOMException("Refus", "NotAllowedError");
                        this.writes++;
                        const handle = this;
                        let pending;
                        return {
                            async write(text) {
                                if (handle.failNextWrite) {
                                    handle.failNextWrite = false;
                                    throw new Error("Échec simulé de la première écriture");
                                }
                                pending = text;
                            },
                            async close() {
                                if (control.beforeClose) await control.beforeClose(handle);
                                handle.content = pending;
                            },
                            async abort() {}
                        };
                    }
                };
                control.onNewFile?.(file);
                entries.set(name, file);
            }
            if (entries.get(name).kind !== "file") throw new DOMException("Dossier", "TypeMismatchError");
            return entries.get(name);
        },
        async removeEntry(name) {
            if (control.failRemove) throw new DOMException("Retrait refusé", "NotAllowedError");
            if (control.beforeRemove) await control.beforeRemove(name, entries);
            if (entries.has(name)) entries.get(name).deleted = true;
            entries.delete(name);
        }
    };
}
