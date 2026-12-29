export function getComfortSettings(session) {
    session.comfort ??= { volume: 0.7, muted: false, textScale: 1 };
    return session.comfort;
}

export function applyComfortSettings(session, sound, container) {
    const settings = getComfortSettings(session);
    sound.volume = settings.volume;
    sound.mute = settings.muted;
    container.style.setProperty("--game-text-scale", String(settings.textScale));
}

export async function leaveSession(session, onReturn) {
    if (session.leaving) return false;
    session.leaving = true;
    try {
        // Attendre uniquement les écritures déjà demandées, sans sauvegarde de sortie.
        await session.saveManager.flush();
        session.saveManager.dispose();
        onReturn();
        return true;
    } finally { session.leaving = false; }
}

export async function toggleFullscreen(element, doc = document) {
    if (doc.fullscreenElement) {
        await doc.exitFullscreen();
    } else {
        if (typeof element.requestFullscreen !== "function") throw new Error("Le plein écran est indisponible dans ce navigateur.");
        await element.requestFullscreen();
    }
}
