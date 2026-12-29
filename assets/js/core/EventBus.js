// Notifications synchrones après validation d'un changement d'état.
export class EventBus {
    #listeners = new Map();

    on(type, listener) {
        if (typeof type !== "string" || !type.trim() || typeof listener !== "function") {
            throw new Error("Écouteur d'événement invalide.");
        }
        if (!this.#listeners.has(type)) this.#listeners.set(type, new Set());
        this.#listeners.get(type).add(listener);
        return () => {
            const listeners = this.#listeners.get(type);
            listeners?.delete(listener);
            if (listeners?.size === 0) this.#listeners.delete(type);
        };
    }

    emit(type, payload) {
        const errors = [];
        for (const listener of [...(this.#listeners.get(type) ?? [])]) {
            try {
                const result = listener(payload);
                if (result?.then) {
                    Promise.resolve(result).catch(() => {});
                    errors.push(new Error("Les écouteurs d'état doivent être synchrones."));
                }
            } catch (error) {
                errors.push(error);
            }
        }
        return errors;
    }
}
