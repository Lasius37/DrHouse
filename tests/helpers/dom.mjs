// DOM minimal pour les contrats d'interface ; aucun rendu de navigateur simulé.
export class Element extends EventTarget {
    constructor(tag = "div") {
        super(); this.tagName = tag.toUpperCase(); this.children = []; this.attributes = new Map();
        this.dataset = {}; this.style = { setProperty(name, value) { this[name] = value; } };
        this.open = false; this.hidden = false; this.disabled = false; this._text = "";
    }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(""); }
    set textContent(value) { this._text = String(value); this.children = []; }
    append(...children) { for (const child of children) { this.children.push(child); child.parentElement = this; } }
    replaceChildren(...children) { this.children = []; this._text = ""; this.append(...children); }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    querySelectorAll(tag) { return this.children.flatMap(child => [...(child.tagName === tag.toUpperCase() ? [child] : []), ...child.querySelectorAll(tag)]); }
    querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
    closest(tag) { return this.tagName === tag.toUpperCase() ? this : this.parentElement?.closest(tag); }
    click() { if (!this.disabled) this.dispatchEvent(new Event("click")); }
    focus() { this.focused = true; }
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event("close")); }
    remove() { this.removed = true; }
}

export function installDom() {
    const doc = new EventTarget();
    doc.createElement = tag => new Element(tag);
    globalThis.document = doc;
    globalThis.window = new EventTarget();
    globalThis.requestAnimationFrame = callback => { queueMicrotask(callback); return 1; };
    globalThis.cancelAnimationFrame = () => {};
    return doc;
}
