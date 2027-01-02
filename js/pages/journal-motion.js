import { indicator } from "./indicator.js";
import { loadPreview } from "./preview.js";

export function journalMotion(feed, signal) {
  const slide = indicator(feed, signal);
  const panel = document.querySelector("#writingInfo");
  const rail = panel.parentElement;
  const compact = matchMedia("(max-width: 980px)");
  const options = { signal };
  let restored, active, pending, request, timer, previous;
  let animations = [];

  function stopMotion() {
    for (const animation of animations) animation.cancel();
    animations = [];
    panel.querySelector(".leaving")?.remove();
  }

  function transition(row) {
    stopMotion();
    const old = panel.firstElementChild;

    const direction = previous && previous.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING ? -1 : 1;
    previous = row;
    delete panel.dataset.slug;
    const style = getComputedStyle(feed);
    const duration = parseFloat(style.getPropertyValue("--journal-image"));
    if (!duration || !panel.animate) {
      old?.remove();
      return () => null;
    }
    const easing = style.getPropertyValue("--journal-ease").trim();
    const offset = amount => "translateY(" + amount * direction + "px)";
    if (old) {
      old.className = "leaving";
      old.inert = true;
      const exit = old.animate([{ opacity: 1 }, { opacity: 0, transform: offset(-6) }],
        { duration: duration * .48, easing, fill: "forwards" });
      exit.onfinish = () => old.remove();
      animations.push(exit);
    }
    return next => next.animate([{ opacity: 0, transform: offset(8) }, { opacity: 1, transform: "none" }],
      { duration: duration * .78, delay: old ? duration * .28 : 0, easing, fill: "backwards" });
  }

  function cancelPending() {
    clearTimeout(timer);
    pending = null;
  }

  function clear() {
    cancelPending();
    request?.abort();
    stopMotion();
    restored?.removeAttribute("data-selected");
    restored = null;
    active?.removeAttribute("data-selected");
    active?.querySelector("button")?.setAttribute("aria-expanded", "false");
    active = previous = null;
    slide(null);
    panel.replaceChildren();
    delete panel.dataset.slug;
    rail.append(panel);
  }

  function place() {
    if (!active) return;
    if (compact.matches) active.after(panel);
    else rail.append(panel);
    slide(active);
  }

  async function select(row) {
    cancelPending();
    if (row === active) return;
    request?.abort();
    const controller = request = new AbortController();
    restored?.removeAttribute("data-selected");
    restored = null;
    active?.removeAttribute("data-selected");
    active?.querySelector("button")?.setAttribute("aria-expanded", "false");
    active = row;
    row.dataset.selected = "";
    row.querySelector("button").setAttribute("aria-expanded", "true");
    place();
    const enter = transition(row);
    const markup = await loadPreview(row.dataset.slug, controller.signal).catch(() => "");
    if (controller.signal.aborted) return;
    const next = document.createElement("div");
    next.innerHTML = markup;
    panel.dataset.slug = row.dataset.slug;
    panel.append(next);
    const animation = enter(next);
    if (animation) animations.push(animation);
  }

  feed.addEventListener("pointerover", event => {
    if (compact.matches || event.pointerType === "touch") return;
    const row = event.target.closest(".writing-card");
    if (row === pending) return;
    cancelPending();
    if (!row || row === active) return;
    pending = row;
    timer = setTimeout(() => select(row), 120);
  }, options);
  feed.addEventListener("pointerleave", cancelPending, options);
  feed.addEventListener("focusin", event => {
    const row = event.target.closest(".writing-card");
    if (row && !compact.matches && event.target.matches(":focus-visible")) select(row);
  }, options);
  feed.addEventListener("click", event => {
    const button = event.target.closest(".preview-toggle");
    if (!button) return;
    const row = button.closest(".writing-card");
    if (row === active) clear();
    else select(row);
  }, options);
  compact.addEventListener("change", place, options);
  signal.addEventListener("abort", () => {
    cancelPending();
    request?.abort();
    stopMotion();
  }, { once: true });
  return { clear, restore(slug, open) {
    const row = [...feed.querySelectorAll(".writing-card")].find(el => el.dataset.slug === slug);
    if (!row) return;
    if (compact.matches && !open) {
      restored = row;
      row.dataset.selected = "";
      slide(row);
    } else select(row);
  } };
}
