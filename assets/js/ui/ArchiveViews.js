import { INVENTORY_CATEGORIES } from "../config/resources.js";
import { getAcquiredResource, getInventoryItems } from "../systems/ResourceSystem.js";

const node = (tag, text) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
};
function button(text, onClick) {
    const element = node("button", text); element.type = "button";
    element.addEventListener("click", () => onClick(element)); return element;
}

export function renderInventory(container, state, onResource) {
    const items = getInventoryItems(state);
    if (!items.length) { container.append(node("p", "Aucun élément acquis.")); return; }
    const layout = node("div"); layout.className = "archive-layout";
    const navigation = node("nav"); navigation.setAttribute("aria-label", "Catégories de l’inventaire");
    const list = node("div"); list.className = "archive-list";
    const tabs = [];
    const select = category => {
        list.replaceChildren();
        for (const [id, tab] of tabs) tab.setAttribute("aria-current", String(id === category));
        for (const item of items.filter(value => value.category === category)) {
            const card = node("article");
            card.append(node("h3", item.title));
            if (["right", "clinicalPending"].includes(item.type)) card.append(node("p", item.description));
            else {
                card.append(node("p", `Document technique — version ${item.version}`),
                    button("Lire la ressource", opener => onResource(item.id, opener)));
            }
            list.append(card);
        }
        list.scrollTop = 0;
    };
    for (const [id, label] of INVENTORY_CATEGORIES) {
        if (!items.some(item => item.category === id)) continue;
        const tab = button(label, () => select(id)); tabs.push([id, tab]); navigation.append(tab);
    }
    layout.append(navigation, list); container.append(layout); select(tabs[0][0]);
}

export function renderJournal(container, state, onResource) {
    const chapters = [...new Set([...state.progression.completedChapterIds, state.progression.chapterId])];
    const labels = { P: "Accueil technique", D04_TEST: "Vérification technique", C1: "Un diagnostic incertain" };
    const layout = node("div"); layout.className = "archive-layout";
    const navigation = node("nav"); navigation.setAttribute("aria-label", "Chapitres du journal");
    const list = node("div"); list.className = "archive-list";
    const tabs = [];
    let selectedChapter, seen = new Set();
    const appendEntries = () => {
        const entries = state.journal.filter(entry => entry.chapterId === selectedChapter);
        for (const entry of entries) {
            if (seen.has(entry.id)) continue;
            seen.add(entry.id);
            const article = node("article");
            article.append(node("p", entry.text));
            for (const id of entry.resourceIds) {
                const resource = getAcquiredResource(state, id);
                if (resource.type !== "clinicalPending") article.append(button(`Lire : ${resource.title}`, opener => onResource(id, opener)));
            }
            list.append(article);
        }
    };
    const select = chapter => {
        selectedChapter = chapter;
        seen = new Set();
        list.replaceChildren();
        for (const [id, tab] of tabs) tab.setAttribute("aria-current", String(id === chapter));
        const entries = state.journal.filter(entry => entry.chapterId === chapter);
        if (!entries.length) list.append(node("p", "Aucune entrée enregistrée dans cette séquence."));
        appendEntries();
        list.scrollTop = 0;
    };
    for (const chapter of chapters) {
        const tab = button(labels[chapter] ?? chapter, () => select(chapter));
        tabs.push([chapter, tab]); navigation.append(tab);
    }
    layout.append(navigation, list); container.append(layout); select(state.progression.chapterId);
    return latestState => { state = latestState; appendEntries(); };
}

export function renderResource(container, resource, onBack) {
    if (resource.type !== "text") throw new Error("Format de ressource non pris en charge.");
    container.append(button("Retour", onBack), node("p", `Document technique — version ${resource.version}`));
    const content = node("article"); content.className = "resource-reader";
    for (const paragraph of resource.paragraphs) content.append(node("p", paragraph));
    container.append(content);
}
