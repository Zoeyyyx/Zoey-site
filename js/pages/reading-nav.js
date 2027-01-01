// Keep the position on this history entry so separate visits have independent scroll.
let origin;
export function rememberList(signal) {
  document.querySelector("main").addEventListener("click", event => {
    const link = event.target.closest('a[href*="post.html?"], a[href*="music.html?review="]');
    if (!link || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const state = history.state || {};
    origin = { list: location.href, detail: link.href, index: state.index, sequence: state.sequence };
    history.replaceState({ ...state, readingOffset: scrollY,
      previewOpen: link.closest(".writing-card")?.querySelector("button")?.getAttribute("aria-expanded") === "true", readingSlug: link.closest(".writing-card")?.dataset.slug }, "");
  }, { capture: true, signal });
}

export function restoreList(signal) {
  const offset = history.state?.readingOffset;
  if (offset == null) return;
  const { readingOffset, readingSlug, previewOpen, ...state } = history.state;
  history.replaceState(state, "");
  const place = () => {
    if (!signal.aborted) window.scrollTo({ top: offset, behavior: "instant" });
  };
  place();
  document.fonts.ready.then(place);
}

export function connectBack(signal) {
  const link = document.querySelector(".reader-back");
  origin = history.state?.readingOrigin || origin;
  if (!origin || origin.detail !== location.href.split("#")[0] ||
      history.state?.index !== origin.index + 1 || history.state?.sequence !== origin.sequence) return;
  history.replaceState({ ...history.state, readingOrigin: origin }, "");
  link.href = origin.list;
  link.addEventListener("click", event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    history.back();
  }, { signal });
}
