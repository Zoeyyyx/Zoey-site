import { readArticle, articleDate, previewMarkup } from "./preview.js";
import { getSearchParam } from "../lib/utils.js";
import { setupReader } from "./reader.js";

import { renderProse } from "../lib/prose.js";
import { connectBack } from "./reading-nav.js";

// Keep the final line breaks and cover position throughout the reveal.
function showSummary(element, text, signal, opening) {
  element.textContent = text;
  if (!text || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const tail = document.createElement("span");
  tail.style.color = "transparent";
  const visible = element.firstChild;
  element.append(tail);
  const letters = Array.from(text);
  const start = performance.now() + (opening ? 310 : 0);
  function tick(now) {
    if (signal.aborted) return;
    const n = Math.max(0, Math.floor((now - start) / Math.min(18, 1450 / letters.length)));
    visible.data = letters.slice(0, n).join("");
    tail.textContent = letters.slice(n).join("");
    if (n < letters.length) requestAnimationFrame(tick);
    else tail.remove();
  }
  tick(performance.now());
}

export function mountPage(signal, prepared) {
  connectBack(signal);
  const slug = getSearchParam("slug");
  const body = document.querySelector("#postBody");
  async function load() {
    body.textContent = "正在加载…";
    body.setAttribute("aria-busy", "true");
    let post;
    try {
      if (!slug) {
        body.textContent = "未找到这篇文章。";
        return;
      }
      post = prepared?.post || await readArticle(slug, signal);
      if (signal.aborted) return;
      document.title = post.title + " | Zoey";
      document.querySelector("#postTitle").textContent = post.title;
      const date = document.querySelector("#postDate");
      date.textContent = articleDate(post.publish_date);
      date.dateTime = post.publish_date;
      if (post.cover_image_url) {
        const cover = document.querySelector("#postCover");
        const image = prepared?.image || new Image();
        image.alt = post.title;
        if (!image.src) image.src = post.cover_image_url;
        if (!image.complete) {
          image.classList.add("pending-cover");
          image.addEventListener("error", () => { cover.hidden = true; }, { once: true, signal });
        }
        cover.replaceChildren(image);
        cover.hidden = image.complete && !image.naturalWidth;
      }
      document.querySelector(".article-hero").hidden = false;
      renderProse(body, post.content_html);
      const summary = (post.summary || "").trim();
      showSummary(document.querySelector("#postSummary"),
        summary && !body.textContent.trim().startsWith(summary.replace(/…$/, "")) ? summary : "", signal, prepared);
    } catch {
      if (!signal.aborted) {
        body.innerHTML = '暂时无法读取文章。<button type="button">重试</button>';
        body.querySelector("button").addEventListener("click", load, { once: true, signal });
      }
      return;
    } finally {
      body.setAttribute("aria-busy", "false");
    }
    if (!setupReader(signal)) {
      const info = document.querySelector("#writingInfo");
      info.dataset.slug = post.slug;
      info.innerHTML = "<div>" + previewMarkup(post, body) + "</div>";
    }
  }
  return load();
}

if (!document.querySelector(".zoey-header")) mountPage(new AbortController().signal);
