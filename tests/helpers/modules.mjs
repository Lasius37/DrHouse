// Charger les modules ES du projet dans Node sans ajouter de package.json au jeu.
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);
const cache = new Map();

async function buildUrl(url) {
    if (cache.has(url.href)) return cache.get(url.href);
    let source = await readFile(url, "utf8");
    source = source.replaceAll("import.meta.url", JSON.stringify(url.href));
    const imports = [...source.matchAll(/\bfrom\s+["'](\.[^"']+)["']/g)];
    for (const match of imports) {
        const dependency = await buildUrl(new URL(match[1], url));
        source = source.replaceAll(match[0], match[0].replace(match[1], dependency));
    }
    const result = `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
    cache.set(url.href, result);
    return result;
}

export async function loadProjectModule(path) {
    return import(await buildUrl(new URL(path, root)));
}
