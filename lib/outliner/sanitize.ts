/**
 * Minimal HTML sanitizer for outliner content. Allows inline marks only.
 */

const ALLOWED_TAGS = new Set([
  "B",
  "STRONG",
  "I",
  "EM",
  "U",
  "S",
  "STRIKE",
  "CODE",
  "A",
  "BR",
  "SPAN",
]);
const ALLOWED_ATTRS: Record<string, string[]> = {
  A: ["href", "target", "rel"],
  SPAN: ["data-tag", "data-mention", "class"],
};

export function sanitizeContentHtml(input: string): string {
  if (typeof window === "undefined") return input;
  const tpl = document.createElement("template");
  tpl.innerHTML = input;
  cleanFragment(tpl.content);
  return tpl.innerHTML;
}

function cleanFragment(root: DocumentFragment | Element) {
  for (const child of Array.from(root.childNodes)) cleanNode(child);
}

function cleanNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) return;
  if (node.nodeType !== Node.ELEMENT_NODE) {
    node.parentNode?.removeChild(node);
    return;
  }
  const el = node as Element;
  const tag = el.tagName.toUpperCase();
  if (!ALLOWED_TAGS.has(tag)) {
    // unwrap unknown tags — keep children as text
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
    return;
  }
  // strip disallowed attributes
  const allowed = ALLOWED_ATTRS[tag] ?? [];
  for (const attr of Array.from(el.attributes)) {
    if (!allowed.includes(attr.name)) el.removeAttribute(attr.name);
  }
  // force rel=noreferrer on links
  if (tag === "A") {
    const href = el.getAttribute("href") ?? "";
    if (!/^(https?:|mailto:|\/|#)/i.test(href)) el.removeAttribute("href");
    el.setAttribute("target", "_blank");
    el.setAttribute("rel", "noreferrer noopener");
  }
  for (const child of Array.from(el.childNodes)) cleanNode(child);
}

export function stripHtml(html: string): string {
  if (typeof window === "undefined") return html.replace(/<[^>]+>/g, "");
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  return tpl.content.textContent ?? "";
}
