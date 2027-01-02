import { indicator } from "./indicator.js";

export function setupReader(signal) {
  const root = document.querySelector(".reader");
  const body = root.querySelector(".article-body");
  const rail = document.querySelector(".reading .subpage-sidebar-right");
  const headings = [...body.querySelectorAll("h2,h3,h4")].filter(h => h.textContent.trim() && !h.closest("[hidden]"));
  if (headings.length > 1) {
    const contents = document.createElement("details");
    contents.className = "reader-index";
    contents.innerHTML = "<summary>目录</summary><nav aria-label='文章目录'></nav>";
    const desktop = matchMedia("(min-width: 981px)");
    const resize = () => { contents.open = desktop.matches; };
    resize();
    desktop.addEventListener("change", resize, { signal });
    const links = headings.map((heading, i) => {
      if (!heading.id || document.getElementById(heading.id) !== heading) {
        let id = "chapter-" + (i + 1);
        while (document.getElementById(id)) id += "-section";
        heading.id = id;
      }
      const link = document.createElement("a");
      link.textContent = heading.textContent;
      link.dataset.level = heading.tagName;
      link.href = "#" + encodeURIComponent(heading.id);
      contents.lastElementChild.append(link);
      return link;
    });
    rail.replaceChildren(contents);
    const slide = indicator(contents.querySelector("nav"), signal);
    let active = -1;
    const highlight = () => {
      const bottom = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const current = bottom ? headings.length - 1 : headings.findLastIndex(h => h.getBoundingClientRect().top <= 170);
      if (current === active) return;
      links[active]?.removeAttribute("aria-current");
      active = current;
      const link = links[active];
      slide(link);
      if (!link) return;
      link.setAttribute("aria-current", "location");
      if (desktop.matches) {
        const box = link.getBoundingClientRect();
        const frame = rail.getBoundingClientRect();
        if (box.top < frame.top || box.bottom > frame.bottom) rail.scrollTop += box.top - frame.top - 32;
      }
    };
    contents.addEventListener("click", event => {
      const link = event.target.closest("a");
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (!desktop.matches) contents.open = false;
      history.replaceState(history.state, "", link.href);
      headings[links.indexOf(link)].scrollIntoView({ behavior: "instant" });
      highlight();
    }, { signal });
    contents.addEventListener("toggle", () => {
      if (contents.open) slide(links[active]);
    }, { signal });
    window.addEventListener("scroll", highlight, { passive: true, signal });
    const resizeBody = new ResizeObserver(highlight);
    resizeBody.observe(body);
    signal.addEventListener("abort", () => resizeBody.disconnect(), { once: true });
    window.addEventListener("resize", highlight, { signal });
    highlight();
    if (location.hash) headings.find((h,i) => links[i].hash === location.hash)?.scrollIntoView();
  }

  root.querySelector(".reader-top")?.addEventListener("click", event => {
    event.preventDefault();
    history.replaceState(history.state, "", location.pathname + location.search);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, { signal });

  const images = [...root.querySelectorAll("img")].filter(img => !img.closest("a,button"));
  if (!images.length) return headings.length > 1;
  const dialog = document.createElement("dialog");
  dialog.className = "reader-zoom";
  dialog.setAttribute("aria-label", "查看大图");
  dialog.innerHTML = '<img alt=""><button type="button" aria-label="关闭大图">×</button>';
  root.append(dialog);
  dialog.addEventListener("click", () => dialog.close(), { signal });
  for (const img of images) {
    img.tabIndex = 0;
    img.setAttribute("role", "button");
    img.setAttribute("aria-label", "放大图片 " + img.alt);
    const show = () => {
      dialog.firstChild.src = img.currentSrc || img.src;
      dialog.firstChild.alt = img.alt;
      dialog.showModal();
    };
    img.addEventListener("click", show, { signal });
    img.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        show();
      }
    }, { signal });
  }
  return headings.length > 1;
}

if (document.querySelector("body[data-nav-root] .reader")) {
  setupReader(new AbortController().signal);
}
