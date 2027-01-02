import { readArticle } from "./preview.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");


// Never hold the old view indefinitely for a slow asset. The ordinary route handles failures.
export async function prepare(event, opening) {
  const slug = (opening ? event.to : event.from).searchParams.get("slug");
  if (!slug) return;
  const section = opening ? import("./post.js") : import("./writing.js");
  const content = opening ? readArticle(slug, event.signal) : section.then(m => m.fetchRows());
  const [module, data] = await Promise.all([section, content]);
  if (!data || event.signal.aborted) return;
  let image;
  if (opening && data.cover_image_url) {
    image = new Image();
    image.src = data.cover_image_url;
    let timer;
    const timeout = new Promise(resolve => { timer = setTimeout(resolve, 230); });
    await Promise.race([image.decode().catch(() => {}), timeout]);
    clearTimeout(timer);
  }
  return {
    page: opening ? "writing-article" : "writing",
    section: module,
    post: opening ? data : null,
    rows: opening ? undefined : data,
    image,
    capture: () => capture(slug, opening)
  };
}

function elements(slug, list) {
  const host = list ? [...document.querySelectorAll(".writing-card")].find(row => row.dataset.slug === slug)
                    : document.querySelector(".article-hero");
  if (!host) return {};
  const cover = host.querySelector("img");
  return { title: host.querySelector("h1,h2"), meta: host.querySelector(".entry-meta"), cover };
}

// Map grapheme positions, not UTF-16 code units. This also handles titles wrapping to
// different lines on a narrow screen without changing the live heading's line breaks.
function measure(title) {
  const range = document.createRange();
  const text = title.firstChild;
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(title.textContent);
  return Array.from(segments, ({ index, segment }) => {
    range.setStart(text, index);
    range.setEnd(text, index + segment.length);
    return range.getBoundingClientRect();
  });
}

function capture(slug, opening) {
  const source = elements(slug, opening);
  if (reduced.matches || !source.title?.firstChild || !Element.prototype.animate) return () => {};
  const text = source.title.textContent;
  const first = source.title.getBoundingClientRect();
  const previousWeight = getComputedStyle(source.title).fontWeight;
  const glyphs = typeof Intl.Segmenter === "function" && text.length < 140 ? measure(source.title) : [];
  const meta = source.meta?.getBoundingClientRect();
  const cover = (source.cover?.closest(".writing-card-cover") || source.cover)?.getBoundingClientRect();
  const coverUrl = source.cover?.currentSrc;
  const oldInfo = document.querySelector("#writingInfo[data-slug]");
  const infoRect = oldInfo?.getBoundingClientRect();
  const ghosts = [];
  if (opening) {
    for (const row of document.querySelectorAll(".writing-card")) {
      const box = row.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) continue;
      const clone = row.cloneNode(true);
      clone.querySelector(".preview-toggle")?.remove();
      if (row.contains(source.title)) {
        for (const el of clone.querySelectorAll("h2,.entry-meta,.writing-card-cover")) el.style.visibility = "hidden";
      }
      Object.assign(clone.style, { position: "fixed", left: box.left + "px", top: box.top + "px", width: box.width + "px" });
      ghosts.push(clone);
    }
  }
  return signal => {
    const dest = elements(slug, !opening);
    if (!dest.title || dest.title.textContent !== text || reduced.matches) return;
    const main = document.querySelector("main");
    const style = getComputedStyle(main);
    const duration = parseFloat(style.getPropertyValue("--journal-morph")) || 440;
    const easing = style.getPropertyValue("--journal-ease").trim() || "ease-out";
    const animations = [];
    function animate(node, frames, ms = duration, delay = 0) {
      if (!node) return;
      animations.push(node.animate(frames, { duration: ms, easing, delay, fill: "backwards" }));
    }
    const layer = document.createElement("div");
    layer.className = "journal-flight";
    layer.inert = true;
    layer.setAttribute("aria-hidden", "true");
    layer.append(...ghosts);
    main.append(layer);
    for (const clone of ghosts) animate(clone, [{ opacity: .75 }, { opacity: 0 }], 170);
    // Hold the final opacity after each short exit until the entire flight is removed.
    for (const clone of ghosts) clone.style.opacity = "0";

    const last = dest.title.getBoundingClientRect();
    const startTop = Math.max(first.top, 0);
    const dy = startTop - last.top;
    function move(node, start, end, scale = 1) {
      const x = start.left - end.left;
      const y = start.top - end.top;
      const type = node === dest.title || node.tagName === "SPAN";
      animate(node, [
        { ...(type && { fontWeight: previousWeight }), transformOrigin: "0 0", transform: "translate(" + x + "px," + y + "px) scale(" + scale + ")" },
        { transformOrigin: "0 0", transform: "none" }
      ]);
    }
    const tail = glyphs.length ? measure(dest.title) : [];
    const multi = glyphs.length && (glyphs.at(-1).top - glyphs[0].top > 12 || tail.at(-1).top - tail[0].top > 12);
    if (multi && first.bottom > 0 && first.top < innerHeight) {
      const font = getComputedStyle(dest.title);
      const parts = new Intl.Segmenter().segment(text);
      let i = 0;
      for (const part of parts) {
        const start = glyphs[i], end = tail[i++];
        if (!part.segment.trim() || !end.height) continue;
        const span = document.createElement("span");
        span.textContent = part.segment;
        Object.assign(span.style, {
          position: "fixed", left: end.left + "px", top: end.top + "px",
          font: font.font, lineHeight: end.height + "px", color: font.color, whiteSpace: "pre"
        });
        layer.append(span);
        move(span, start, end, start.height / end.height);
      }
      dest.title.style.visibility = "hidden";
    } else {
      const scale = tail[0]?.height ? glyphs[0].height / tail[0].height : first.height / last.height;
      move(dest.title, { left: first.left, top: last.top + dy }, last, scale);
    }
    if (meta && dest.meta) {
      move(dest.meta, { left: meta.left, top: Math.max(0, first.top) + meta.top - first.top }, dest.meta.getBoundingClientRect());
    }
    // Keep the image aspect ratio while its crop and outer rectangle change.
    if (cover?.width && coverUrl && cover.bottom > 0 && dest.cover?.offsetWidth) {
      const photo = new Image();
      photo.src = coverUrl;
      const end = (dest.cover.closest(".writing-card-cover") || dest.cover).getBoundingClientRect();
      const rect = (box, radius) => ({
        left: box.left + "px", top: box.top + "px", width: box.width + "px", height: box.height + "px",
        borderRadius: radius + "px"
      });
      layer.append(photo);
      dest.cover.style.visibility = "hidden";
      Object.assign(photo.style, rect(end, opening ? 4 : 8));
      animate(photo, [rect(cover, opening ? 8 : 4), rect(end, opening ? 4 : 8)]);
    } else {
      animate(dest.cover, [{opacity: 0}, {opacity: 1}], 250, 110);
    }
    const fade = opening ? ".article-dek,.article-body,.reader-index,.reader-top,.reader-back" :
      ".writing-card:not([data-slug=" + CSS.escape(slug) + "]),.entry-copy p,#writingCategoryNav,#writingYears";
    for (const node of main.querySelectorAll(fade)) {
      if (node.getBoundingClientRect().top >= innerHeight) continue;
      // Let the moving date clear the first line before revealing the text.
      const delay = duration * (node.matches(".article-dek,.article-body,.entry-copy p") ? .53 : .28);
      animate(node, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
        duration - delay, delay);
    }
    const info = main.querySelector("#writingInfo");
    if (innerWidth > 980 && oldInfo?.dataset.slug === slug && info && infoRect?.height) {
      move(info, infoRect, info.getBoundingClientRect());
    } else if (innerWidth > 980 && oldInfo && infoRect?.height) {
      const ghost = oldInfo.cloneNode(true);
      ghost.removeAttribute("id");
      Object.assign(ghost.style, {position: "fixed", margin: 0, top: infoRect.top + "px", left: infoRect.left + "px",
        width: infoRect.width + "px", opacity: 0});
      layer.append(ghost);
      animate(ghost, [{opacity: 1}, {opacity: 0, transform: "translateY(-6px)"}], 170);
    }
    function finish() {
      if (!layer.isConnected) return;
      layer.remove();
      dest.title.style.removeProperty("visibility");
      dest.cover?.style.removeProperty("visibility");
      for (const animation of animations) animation.cancel();
      signal.removeEventListener("abort", finish);
      window.removeEventListener("resize", finish);
      window.removeEventListener("wheel", finish);
      window.removeEventListener("touchmove", finish);
    }
    signal.addEventListener("abort", finish, { once: true });
    window.addEventListener("resize", finish, { once: true });
    window.addEventListener("wheel", finish, { once: true, passive: true });
    window.addEventListener("touchmove", finish, { once: true, passive: true });
    Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
  };
}
