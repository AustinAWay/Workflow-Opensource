/**
 * Inline tag rendering — converts the raw content HTML into an HTML string with
 * `#tag` and `@mention` runs wrapped in styled spans. Keeps existing inline
 * marks (b/i/u/s/code/a) intact by only touching text nodes inside a parsed
 * fragment.
 */

const TAG_RE = /(^|\s)(#[\p{L}\p{N}_\-]+)/gu;
const MEN_RE = /(^|\s)(@[\p{L}\p{N}_\-]+)/gu;

export function decorateContent(html: string): string {
  if (typeof window === "undefined") return html;
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  walk(tpl.content);
  return tpl.innerHTML;
}

function walk(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue ?? "";
    if (!text) return;
    const replaced = text
      .replace(TAG_RE, (_, lead, tag) => {
        return `${lead}<span class="bl-tag" data-tag="${tag.slice(1)}">${tag}</span>`;
      })
      .replace(MEN_RE, (_, lead, men) => {
        return `${lead}<span class="bl-mention" data-mention="${men.slice(1)}">${men}</span>`;
      });
    if (replaced !== text) {
      const span = document.createElement("span");
      span.innerHTML = replaced;
      const parent = node.parentNode;
      if (parent) {
        while (span.firstChild) parent.insertBefore(span.firstChild, node);
        parent.removeChild(node);
      }
    }
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  if (el.classList?.contains("bl-tag") || el.classList?.contains("bl-mention"))
    return;
  for (const child of Array.from(el.childNodes)) walk(child);
}

export function extractTags(content: string): string[] {
  const out = new Set<string>();
  const m1 = content.matchAll(TAG_RE);
  for (const m of m1) out.add(m[2].slice(1));
  return [...out];
}

export function extractMentions(content: string): string[] {
  const out = new Set<string>();
  const m1 = content.matchAll(MEN_RE);
  for (const m of m1) out.add(m[2].slice(1));
  return [...out];
}
