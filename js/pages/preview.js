import { getPublishedPostBySlug } from "../services/posts-service.js";
import { escapeHtml, stripHtml } from "../lib/utils.js";

const dateStyle = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
export function articleDate(value) {
  return value && Number.isFinite(Date.parse(value)) ? dateStyle.format(new Date(value)) : "";
}

// Share requests between a preview and the ensuing route. The cache is tab-local and bounded.
const cache = new Map();
export function readArticle(slug, signal) {
  let record = cache.get(slug);
  if (!record || record.until < Date.now() || record.controller.signal.aborted) {
    const controller = new AbortController();
    record = { controller, until: Date.now() + 60000, readers: 0 };
    record.promise = getPublishedPostBySlug(slug, controller.signal).then(post => {
      record.ready = true;
      return post;
    }).catch(error => {
      if (cache.get(slug) === record) cache.delete(slug);
      throw error;
    });
    cache.set(slug, record);
    if (cache.size > 12) cache.delete(cache.keys().next().value);
  }
  if (signal && !record.ready) {
    record.readers++;
    const leave = () => {
      if (--record.readers === 0 && !record.ready) record.controller.abort();
    };
    signal.addEventListener("abort", leave, { once: true });
    const done = () => signal.removeEventListener("abort", leave);
    record.promise.then(done, done);
  }
  return record.promise;
}

const memo = new WeakMap();
const compact = text => text.replace(/[\s\p{P}]/gu, "").toLowerCase();
function excerpt(paragraphs, summary, title) {
  const forbidden = [summary, title].map(compact).filter(Boolean);
  let best = "", score = -Infinity;
  for (const { text, featured } of paragraphs) {
    const sentences = text.match(/[^。！？!?]+[。！？!?]+[”’」』]*|[^。！？!?]+$/gu) || [];
    for (let i = 0; i < sentences.length; i++) {
      let candidate = "";
      for (const sentence of sentences.slice(i)) {
        const key = compact(sentence);
        if (!key || forbidden.some(s => s.includes(key) || (s.length >= 12 && key.includes(s)))) break;
        candidate += sentence;
        const length = candidate.trim().length;
        if (length > 120) break;
        const rank = (featured ? 1000 : 0) + (length >= 70 ? 100 : 0) +
          (i === 0 ? 18 : 0) + (candidate === text ? 14 : 0) - Math.abs(94 - length);
        if (rank > score) {
          best = candidate.trim();
          score = rank;
        }
      }
    }
  }
  return best;
}

export function previewMarkup(post, body) {
  if (memo.has(post)) return memo.get(post);
  const content = body.cloneNode(true);
  content.querySelectorAll("pre,code,figure,picture,img,video,audio,table,script,style,figcaption,[hidden],.article-note").forEach(el => el.remove());
  content.querySelectorAll("br").forEach(br => br.replaceWith("\n"));
  const text = post.content_html?.trim() ? content.textContent : "";
  const count = (text.match(/[\u3400-\u9fff\uf900-\ufaff]|[A-Za-z0-9]+(?:[-'][A-Za-z0-9]+)*/g) || []).length;
  const paragraphs = [];
  for (const el of content.querySelectorAll("p,div,blockquote,[data-excerpt]")) {
    if (el.querySelector("p,div,blockquote,h1,h2,h3,h4,h5,h6") || el.closest("li,header,footer")) continue;
    for (const line of el.textContent.split(/\n+/)) {
      if (line.trim()) paragraphs.push({ text: line.trim(), featured: !!el.closest("[data-excerpt]") });
    }
  }
  const quote = excerpt(paragraphs, stripHtml(post.summary), post.title);
  const markup = count ? `<div class="preview-stats">${count.toLocaleString("en-US")} 字<span>约 ${Math.ceil(count / 300)} 分钟</span></div>
    ${quote ? `<blockquote>${escapeHtml(quote)}</blockquote>` : ""}` : "";
  memo.set(post, markup);
  return markup;
}

export async function loadPreview(slug, signal) {
  const [post, { renderProse }] = await Promise.all([readArticle(slug, signal), import("../lib/prose.js")]);
  signal.throwIfAborted();
  if (memo.has(post)) return memo.get(post);
  // An inert document prevents illustrations from loading just to extract text.
  const body = document.createElement("template").content;
  renderProse(body, post.content_html);
  return previewMarkup(post, body);
}
