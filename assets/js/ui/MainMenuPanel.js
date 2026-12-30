import { normalizeGroup, prepareNewGame } from "../systems/NewGameService.js";
import { inspectSaveFile, prepareLoadedSession } from "../systems/LoadGameService.js";
import { renderSaveSummary } from "./saveSummary.js";

export class MainMenuPanel {
    constructor(container, onStart, services = null) {
        this.onStart = onStart;
        this.services = services;
        this.busy = false;
        this.pendingSession = null;
        this.loadPreview = null;
        this.started = false;
        this.destroyed = false;
        this.supported = window.isSecureContext && typeof window.showDirectoryPicker === "function"
            && Boolean(globalThis.crypto?.subtle)
            && typeof globalThis.crypto?.randomUUID === "function"
            && typeof globalThis.crypto?.getRandomValues === "function";
        this.loadSupported = window.isSecureContext && typeof window.showOpenFilePicker === "function"
            && Boolean(globalThis.crypto?.subtle);
        this.element = document.createElement("section");
        this.element.className = "main-menu";
        // Gabarit statique : aucune donnée du groupe n'est insérée en HTML.
        this.element.innerHTML = `
            <div class="menu-card">
                <h1>Dr Maison</h1>
                <p class="menu-subtitle">Prototype d’investigation</p>
                <div data-view="home">
                    <div class="menu-actions">
                        <button type="button" data-action="new">Nouvelle partie</button>
                        <button type="button" data-action="load">Charger une partie</button>
                        <button type="button" data-action="controls">Contrôles</button>
                        <button type="button" data-action="credits">Crédits</button>
                    </div>
                    <p data-role="compatibility"></p>
                </div>
                <form data-view="new" hidden>
                    <h2>Votre groupe</h2>
                    <fieldset>
                        <label>Classe <input name="className" required maxlength="20" autocomplete="off" placeholder="3A"></label>
                        <label>Nom du groupe <input name="groupName" required maxlength="60" autocomplete="off" placeholder="Les Fourmis"></label>
                        <p>Choisissez un nom de groupe, sans nom d’élève.</p>
                        <label>Effectif <input name="memberCount" type="number" required min="1" step="1" value="3"></label>
                    </fieldset>
                    <p>Choisissez le dossier où conserver votre partie. Le navigateur vous demandera
                        l’autorisation d’y écrire. La partie commencera après vérification de la sauvegarde.</p>
                    <p>Le patient sera confirmé plus tard au QG.</p>
                    <button type="submit" data-action="create">Choisir un dossier et créer la partie</button>
                    <button type="button" data-action="retry" hidden>Réessayer</button>
                    <button type="button" data-action="back">Retour au menu</button>
                </form>
                <div data-view="load" hidden>
                    <h2>Charger une partie</h2>
                    <button type="button" data-action="choose-load">Choisir un fichier</button>
                    <dl class="save-summary" data-role="load-summary" hidden></dl>
                    <p data-role="load-notice"></p>
                    <button type="button" data-action="resume-load" disabled>Reprendre</button>
                    <button type="button" data-action="back">Annuler</button>
                </div>
                <div data-view="controls" hidden>
                    <h2>Contrôles</h2>
                    <p>Flèches : se déplacer. Passage vert : changer de pièce. Porte orange : accès fermé, explication par interaction à proximité.</p>
                    <p>Espace ou clic gauche près du PNJ : interagir.</p>
                    <p>Dans un dialogue : Espace ou Continuer. Relâchez les touches pour reprendre l’exploration.</p>
                    <button type="button" data-action="back">Retour au menu</button>
                </div>
                <div data-view="credits" hidden>
                    <h2>Crédits</h2>
                    <p>Dr Maison est un serious game pédagogique de SVT.</p>
                    <p>Ce prototype utilise Phaser 3. Ses graphismes et dialogues sont provisoires.</p>
                    <a data-role="phaser-license" target="_blank" rel="noopener">Licence de Phaser</a>
                    <a data-role="icons-license" target="_blank" rel="noopener">Licence des icônes Bootstrap</a>
                    <button type="button" data-action="back">Retour au menu</button>
                </div>
                <p data-role="message" role="status" aria-live="polite"></p>
            </div>`;
        container.append(this.element);
        this.form = this.element.querySelector("form");
        this.message = this.element.querySelector('[data-role="message"]');
        this.element.querySelector('[data-role="phaser-license"]').href =
            new URL("../../vendor/phaser/LICENSE.md", import.meta.url).href;
        this.element.querySelector('[data-role="icons-license"]').href =
            new URL("../../vendor/bootstrap-icons/LICENSE.md", import.meta.url).href;
        this.element.querySelector('[data-role="compatibility"]').textContent = this.supported
            ? "Données chargées. Vous pouvez créer une partie."
            : "La création de partie nécessite l’accès aux fichiers externes. Utilisez une version récente d’Edge ou de Chrome dans un contexte sécurisé.";
        for (const button of this.element.querySelectorAll("[data-action]")) {
            button.addEventListener("click", () => {
                if (this.busy || this.started) return;
                const action = button.dataset.action;
                if (["new", "controls", "credits"].includes(action)) this.showView(action);
                else if (action === "back") this.back();
                else if (action === "retry") this.retryCreation();
                else if (["load", "choose-load"].includes(action)) this.chooseLoad();
                else if (action === "resume-load") this.resumeLoaded();
            });
        }
        this.form.addEventListener("submit", event => {
            event.preventDefault();
            this.create();
        });
        this.refresh();
    }

    showView(view) {
        for (const panel of this.element.querySelectorAll("[data-view]")) {
            panel.hidden = panel.dataset.view !== view;
        }
        this.message.textContent = "";
        this.element.querySelector(`[data-view="${view}"] input, [data-view="${view}"] button`)?.focus();
    }

    refresh() {
        if (this.destroyed) return;
        const locked = this.busy || this.started;
        this.form.querySelector("fieldset").disabled = locked || this.pendingSession !== null;
        for (const button of this.element.querySelectorAll("[data-action]")) {
            const action = button.dataset.action;
            button.disabled = locked
                || (["new", "create"].includes(action) && !this.supported)
                || (action === "create" && this.pendingSession !== null)
                || (["load", "choose-load"].includes(action) && !this.loadSupported)
                || (action === "resume-load" && !this.loadPreview);
        }
        this.element.querySelector('[data-action="retry"]').hidden = this.pendingSession === null;
    }

    async create() {
        if (this.busy || this.started || this.pendingSession || !this.supported || !this.form.reportValidity()) return;
        let group;
        try {
            group = normalizeGroup({
                className: this.form.elements.className.value,
                name: this.form.elements.groupName.value,
                memberCount: Number(this.form.elements.memberCount.value)
            });
        } catch (error) { this.message.textContent = error.message; return; }
        this.busy = true;
        this.refresh();
        this.message.textContent = "Choisissez le dossier de sauvegarde.";
        try {
            // Appel direct depuis la validation du formulaire : activation utilisateur conservée.
            const directory = await window.showDirectoryPicker({ mode: "readwrite" });
            this.message.textContent = "Création et vérification de la sauvegarde…";
            this.pendingSession = await (this.services?.prepareNewGame ?? prepareNewGame)(group, directory);
            if (this.destroyed) { this.pendingSession.saveManager.cancelCreation(); return; }
            await this.pendingSession.saveManager.initialize();
            this.start();
        } catch (error) {
            this.message.textContent = error.name === "AbortError" && !this.pendingSession
                ? "Choix du dossier annulé. Aucune partie n’a démarré."
                : "La création n’a pas pu être confirmée. Réessayez ou revenez au menu ; les fichiers éventuels sont conservés.";
            if (error.name !== "AbortError" || this.pendingSession) {
                console.error("Création de partie interrompue.", error);
            }
        } finally { this.busy = false; this.refresh(); }
    }

    async retryCreation() {
        if (this.busy || this.started || !this.pendingSession) return;
        this.busy = true;
        this.refresh();
        this.message.textContent = "Vérification de la sauvegarde…";
        try {
            const handle = this.pendingSession.fileHandle;
            if (typeof handle.requestPermission !== "function") {
                throw new Error("Le navigateur ne permet pas de renouveler cette autorisation.");
            }
            if (await handle.requestPermission({ mode: "readwrite" }) !== "granted") {
                throw new Error("Autorisation d’écriture refusée.");
            }
            await this.pendingSession.saveManager.retry();
            this.start();
        } catch (error) {
            this.message.textContent = "La sauvegarde n’a pas pu être confirmée. Vous pouvez réessayer ou annuler la création.";
            console.error("Nouvelle tentative de création interrompue.", error);
        } finally { this.busy = false; this.refresh(); }
    }

    start() {
        if (this.destroyed) { this.pendingSession.saveManager.dispose(); return; }
        this.started = true;
        try { this.onStart(this.pendingSession); }
        catch (error) { this.started = false; throw error; }
    }

    renderLoadPreview() {
        const summary = this.element.querySelector('[data-role="load-summary"]');
        const notice = this.element.querySelector('[data-role="load-notice"]');
        summary.hidden = !this.loadPreview;
        summary.replaceChildren();
        notice.textContent = "";
        const resume = this.element.querySelector('[data-action="resume-load"]');
        const choose = this.element.querySelector('[data-action="choose-load"]');
        choose.textContent = this.loadPreview ? "Changer de fichier" : "Choisir un fichier";
        if (!this.loadPreview) { resume.textContent = "Reprendre"; return; }
        renderSaveSummary(summary, this.loadPreview.summary);
        const completed = this.loadPreview.summary.status === "completed";
        resume.textContent = completed ? "Consulter" : "Reprendre";
        notice.textContent = completed
            ? "Cette partie sera ouverte en lecture seule, sans demande d’écriture."
            : this.loadPreview.summary.patientRenamePending
                ? "Le patient est confirmé, mais le nom du fichier reste provisoire. Le renommage devra être terminé au QG."
                : "L’autorisation d’écriture sera demandée avant de reprendre cette partie.";
    }

    async chooseLoad() {
        if (this.busy || this.started || this.pendingSession || !this.loadSupported) return;
        this.showView("load");
        this.busy = true;
        this.refresh();
        try {
            const [file] = await window.showOpenFilePicker({
                id: "drmaison-load", multiple: false,
                types: [{ description: "Partie Dr Maison", accept: { "application/json": [".drmaison"] } }]
            });
            this.loadPreview = null;
            this.renderLoadPreview();
            this.message.textContent = "Vérification du fichier…";
            const preview = await (this.services?.inspectSaveFile ?? inspectSaveFile)(file);
            if (this.destroyed) return;
            this.loadPreview = preview;
            this.renderLoadPreview();
            this.message.textContent = "Fichier vérifié. Confirmez pour l’ouvrir.";
        } catch (error) {
            this.message.textContent = error.name === "AbortError"
                ? this.loadPreview ? "Choix annulé. Le fichier précédent reste sélectionné." : "Choix du fichier annulé."
                : "Ce fichier ne peut pas être chargé : il est invalide, incompatible ou indisponible. Aucun fichier n’a été modifié.";
            if (error.name !== "AbortError") console.error("Vérification du fichier interrompue.", error);
        } finally { this.busy = false; this.refresh(); }
    }

    async resumeLoaded() {
        if (this.busy || this.started || !this.loadPreview) return;
        this.busy = true;
        this.refresh();
        this.message.textContent = "Ouverture de la partie…";
        try {
            this.pendingSession = await prepareLoadedSession(this.loadPreview);
            this.start();
        } catch (error) {
            if (this.pendingSession && !this.started) {
                this.pendingSession.saveManager.dispose();
                this.pendingSession = null;
            }
            if (error.name === "SaveAccessDeniedError") {
                this.message.textContent = "L’autorisation d’écriture est nécessaire pour reprendre. Vous pouvez réessayer ou annuler.";
            } else {
                this.loadPreview = null;
                this.renderLoadPreview();
                this.message.textContent = error.name === "SavePreviewChangedError" ? error.message
                    : "La partie n’a pas pu être ouverte. Choisissez à nouveau un fichier ; aucune sauvegarde n’a été modifiée.";
                console.error("Reprise de partie interrompue.", error);
            }
        } finally { this.busy = false; this.refresh(); }
    }

    back() {
        if (this.busy || this.started) return;
        this.loadPreview = null;
        this.renderLoadPreview();
        if (this.pendingSession) {
            if (this.pendingSession.saveManager.getStatus().lastSavedRevision === 0) {
                this.pendingSession.saveManager.cancelCreation();
            } else this.pendingSession.saveManager.dispose();
            this.pendingSession = null;
            this.showView("home");
            this.message.textContent = "Création annulée. Le fichier éventuellement créé est conservé.";
        } else this.showView("home");
        this.refresh();
    }

    destroy() {
        this.destroyed = true;
        if (!this.busy && this.pendingSession && !this.started) {
            if (this.pendingSession.saveManager.getStatus().lastSavedRevision === 0) {
                this.pendingSession.saveManager.cancelCreation();
            } else this.pendingSession.saveManager.dispose();
        }
        this.element.remove();
    }
}
