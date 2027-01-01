import { marked } from "./marked.js";
import purify from "./purify.js";

const legacyParagraphs = /^(?:<p>(?:[^<]|<br>|<img loading="lazy" [^>]+>)*<\/p>\s*)+$/i;
const markdown = /^(?:#{1,6}\s|>\s|[-*+]\s|\d+\.\s|\x60{3}|~~~|\|.+\|)|\*\*.+?\*\*|!?\[.+?\]\(.+?\)/m;

export function renderProse(target, value) {
  let source = String(value || "").replace(/\r\n?/g, "\n").trim();
  // Older Studio exports wrap plain input in p/br before saving.
  if (legacyParagraphs.test(source)) {
    const decoded = document.createElement("textarea");
    decoded.innerHTML = source.replace(/<\/p>\s*<p>/gi, "\n\n").replace(/<\/?p>/gi, "").replace(/<br>/gi, "\n");
    const text = decoded.value.replace(/<img loading="lazy" [^>]+>/gi, "");
    if (markdown.test(text) && !/<\/?[a-z]/i.test(text)) source = decoded.value;
  }
  if (!source) source = "暂无正文。";
  const html = /^<(?:p|div|h[1-6]|section|figure|article|blockquote|pre|table|ul|ol|br)\b/i.test(source)
    ? source : marked.parse(source, { breaks: true, gfm: true });
  const fragment = purify.sanitize(html, {
    RETURN_DOM_FRAGMENT: true,
    USE_PROFILES: { html: true },
    FORBID_TAGS: ["style", "form", "input", "button", "select", "textarea", "dialog", "template"],
    FORBID_ATTR: ["autofocus"]
  });
  for (const el of fragment.querySelectorAll("[style]")) {
    const { textAlign, fontStyle, fontWeight, textDecorationLine, textIndent, whiteSpace } = el.style;
    el.removeAttribute("style");
    if (/^(left|right|center|justify|start|end)$/.test(textAlign)) el.style.textAlign = textAlign;
    if (fontStyle === "italic") el.style.fontStyle = fontStyle;
    if (/^(bold|[6-9]00)$/.test(fontWeight)) el.style.fontWeight = "bold";
    if (textDecorationLine) el.style.textDecorationLine = textDecorationLine;
    if (/^-?\d{1,2}(\.\d+)?(em|rem|px|ch)$/.test(textIndent)) el.style.textIndent = textIndent;
    if (whiteSpace.startsWith("pre")) el.style.whiteSpace = "pre-wrap";
  }
  for (const block of fragment.querySelectorAll("p, div, h1, h2, h3, h4, h5, h6")) {
    if (block.closest("pre, code, .poem, .verse, [data-preserve-spacing], [style*='pre-wrap']")) continue;
    if (!block.textContent.replace(/[\s\u200b]/g, "") &&
        !block.querySelector("img, video, audio, hr, table, picture, pre, [id]") && !block.id) {
      block.remove();
      continue;
    }
    // Keep full-width indentation, verse, hard line breaks and explicit alignment.
    if (block.matches("p") && !block.closest("[style*='text-align'], .poem, .verse") &&
        !block.querySelector("br") && block.firstChild?.nodeType === Node.TEXT_NODE) {
      block.firstChild.data = block.firstChild.data.replace(/^[ \t\n\u00a0\u200b]+/, "");
    }
    for (const br of block.querySelectorAll(":scope > br")) {
      const sibling = direction => {
        let node = br[direction];
        while (node?.nodeType === 3 && !node.textContent.trim()) node = node[direction];
        return node;
      };
      const next = sibling("nextSibling");
      const previous = sibling("previousSibling");
      if (!previous || !next || (previous.nodeName === "BR" && next.nodeName === "BR")) {
        br.remove();
        if (!next && previous?.nodeName === "BR") previous.remove();
      }
    }
  }
  // The page title owns h1. Shift the author's hierarchy together.
  if (fragment.querySelector("h1")) {
    for (const h of fragment.querySelectorAll("h1,h2,h3,h4,h5")) {
      const heading = document.createElement("h" + (Number(h.tagName[1]) + 1));
      for (const attr of h.attributes) heading.setAttribute(attr.name, attr.value);
      heading.append(...h.childNodes);
      h.replaceWith(heading);
    }
  }
  // A single editor paragraph may contain many complete prose paragraphs.
  // Leave short lines (poetry), mixed markup and deliberate double breaks intact.
  for (const p of fragment.querySelectorAll("p")) {
    if (p.closest("pre, code, blockquote, .verse, .poem, [style], [data-preserve-spacing]") ||
        p.querySelector(":not(br)") || !p.querySelector("br") || p.attributes.length) continue;
    const lines = p.innerHTML.split("<br>");
    if (lines.some(line => line.trim().length < 45)) continue;
    const paragraphs = lines.map(line => {
      const paragraph = document.createElement("p");
      paragraph.innerHTML = line.replace(/^[ \t\n]+/, "");
      return paragraph;
    });
    p.replaceWith(...paragraphs);
  }
  const archive = document.getElementById("articleDimensions");
  if (archive) {
    const sizes = JSON.parse(archive.dataset.sizes);
    for (const img of fragment.querySelectorAll("img[src]:not([width]):not([height])")) {
      const path = img.getAttribute("src").split(/[?#]/)[0];
      const start = path.indexOf("/images/articles/");
      if (start < 0) continue;
      const size = sizes[path.slice(start)];
      if (size) [img.width, img.height] = size;
    }
  }
  target.replaceChildren(fragment);
}
