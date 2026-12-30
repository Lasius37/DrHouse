// DOM minimal pour les contrats d'interface ; aucun rendu de navigateur simulé.
export class Element extends EventTarget {
    constructor(tag = "div") {
        super(); this.tagName = tag.toUpperCase(); this.children = []; this.attributes = new Map();
        this.dataset = {}; this.style = { setProperty(name, value) { this[name] = value; } };
        this.open = false; this.hidden = false; this.disabled = false; this._text = "";
        this.value = ""; this.checked = false;
    }
    get textContent() { return this._text + this.children.map(child => child.textContent).join(""); }
    set textContent(value) { this._text = String(value); this.children = []; }
    append(...children) { for (const child of children) { this.children.push(child); child.parentElement = this; } }
    replaceChildren(...children) { this.children = []; this._text = ""; this.append(...children); }
    setAttribute(name, value) { this.attributes.set(name, String(value)); }
    getAttribute(name) { return this.attributes.get(name) ?? null; }
    matches(selector) {
        return selector.split(",").some(part => {
            const pieces = part.trim().split(/\s+/), last = pieces.pop();
            const match = /^(\w+)?(?:\[([\w-]+)(?:=["']?([^"'\]]+)["']?)?\])?$/.exec(last);
            if (!match || (match[1] && this.tagName !== match[1].toUpperCase())
                || (match[2] && (!this.attributes.has(match[2]) || (match[3] && this.getAttribute(match[2]) !== match[3])))) return false;
            if (!pieces.length) return true;
            for (let parent = this.parentElement; parent; parent = parent.parentElement) if (parent.matches(pieces.join(" "))) return true;
            return false;
        });
    }
    querySelectorAll(tag) { return this.children.flatMap(child => [...(child.matches(tag) ? [child] : []), ...child.querySelectorAll(tag)]); }
    querySelector(tag) { return this.querySelectorAll(tag)[0] ?? null; }
    closest(tag) { return this.tagName === tag.toUpperCase() ? this : this.parentElement?.closest(tag); }
    click() { if (!this.disabled) this.dispatchEvent(new Event("click")); }
    focus() { this.focused = true; }
    showModal() { this.open = true; }
    close() { this.open = false; this.dispatchEvent(new Event("close")); }
    remove() { this.removed = true; if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(value => value !== this); }
    get elements() { return Object.fromEntries(this.querySelectorAll("input").filter(value => value.name).map(value => [value.name, value])); }
    reportValidity() { return this.querySelectorAll("input").every(value => !value.required || Boolean(value.value)); }
    set innerHTML(source) {
        this.replaceChildren(); const stack = [this];
        for (const token of source.match(/<[^>]+>|[^<]+/g) ?? []) {
            if (token.startsWith("</")) { if (stack.length > 1) stack.pop(); continue; }
            if (token.startsWith("<")) {
                const match = /^<(\w+)/.exec(token); if (!match) continue;
                const child = new Element(match[1]);
                for (const [, name, double, single, plain] of token.slice(match[0].length).matchAll(/([\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
                    const value = double ?? single ?? plain ?? ""; child.setAttribute(name, value);
                    if (["hidden", "disabled", "required", "checked"].includes(name)) child[name] = true;
                    else if (name.startsWith("data-")) child.dataset[name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value;
                    else child[name === "class" ? "className" : name] = value;
                }
                stack.at(-1).append(child);
                if (!["input", "img", "br", "hr", "meta", "link"].includes(match[1].toLowerCase()) && !token.endsWith("/>")) stack.push(child);
            } else { const child = new Element("text"); child.textContent = token; stack.at(-1).append(child); }
        }
    }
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
