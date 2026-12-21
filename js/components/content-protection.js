const PROTECTED_PAGES = new Set(["notes", "gallery", "writing", "writing-article", "music", "home"]);

const PROTECTED_SELECTOR = [
  ".home-hero",
  ".home-section",
  ".notes-timeline",
  ".notes-card",
  ".notes-modal",
  ".writing-card",
  ".article-body",
  ".article-hero",
  ".visual-selector",
  ".visual-lightbox",
  ".music-card",
  ".music-review-detail"
].join(",");

const INTERACTIVE_SELECTOR = [
  "input",
  "textarea",
  "select",
  "option",
  "[contenteditable]",
  "[data-allow-copy]"
].join(",");

function isEditableTarget(target) {
  const element = target instanceof HTMLElement ? target : target?.parentElement;
  return Boolean(element?.closest(INTERACTIVE_SELECTOR));
}

function isProtectedTarget(target) {
  const element = target instanceof HTMLElement ? target : target?.parentElement;
  return Boolean(element?.closest(PROTECTED_SELECTOR));
}

function preventProtectedInteraction(event) {
  if (isEditableTarget(event.target) || !isProtectedTarget(event.target)) {
    return;
  }

  event.preventDefault();
}

export function initCreativeContentProtection(signal) {
  const page = document.body?.dataset.page;

  if (!PROTECTED_PAGES.has(page)) {
    return;
  }

  document.body.classList.add("creative-content-protected");

  document.addEventListener("dragstart", preventProtectedInteraction, {capture:true, signal});
  document.addEventListener("selectstart", preventProtectedInteraction, {capture:true, signal});
  document.addEventListener("copy", preventProtectedInteraction, {capture:true, signal});

  document.querySelectorAll(`${PROTECTED_SELECTOR} img`).forEach((image) => {
    image.setAttribute("draggable", "false");
  });
}
