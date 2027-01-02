import { escapeHtml } from "../lib/utils.js";

// The timeline and the archive share one descending month map.
export function createMonthNav(archive, timeline, signal, filterMonth) {
  const reset = document.querySelector('[data-filter-action="clear-month"]');
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let sections = [];
  let observer;
  let current = "";
  let frame = 0;
  let settle = 0;
  let navigating = false;
  let lastMarkup;
  let years = [];
  let contentHeight = 0;
  let readingLine = 0;
  let checkNextScroll = false;

  function updateEdges() {
    const y = Math.max(0, archive.scrollTop);
    archive.classList.toggle("has-more", contentHeight - archive.clientHeight - y > 1);
    // Only the rows passing under a sticky year fade. Keep the heading opaque.
    for (const { group, top, height, heading } of years) {
      const offset = Math.max(0, Math.min(height, y - top));
      const left = height - offset - heading;
      const fade = Math.max(0, Math.min(14, y, left));
      group.style.setProperty("--passed", offset + "px");
      group.style.setProperty("--fade", offset > 0 ? fade + "px" : "0px");
      group.style.setProperty("--push", Math.min(1, Math.max(0, -left / heading)));
    }
  }

  function measure() {
    years = [...archive.querySelectorAll(".notes-year")].map(group => {
      const heading = group.firstElementChild.offsetHeight;
      return { group, top: group.offsetTop, heading, height: heading + group.lastElementChild.offsetHeight };
    });
    const last = years.at(-1);
    contentHeight = last ? last.top + last.height : 0;
    // Space to dock the final year isn't additional content for the bottom mask.
    if (last) {
      last.group.style.minHeight = contentHeight > archive.clientHeight + 1 ? archive.clientHeight + "px" : "";
    }
    updateEdges();
  }

  function reveal(button) {
    const group = button.closest(".notes-year");
    const top = archive.getBoundingClientRect().top;
    const row = button.getBoundingClientRect();
    const inset = group.firstElementChild.offsetHeight + 10;
    let y = archive.scrollTop;
    if (group.offsetTop > y + 1 || row.top < top + inset) {
      y = Math.max(group.offsetTop, y + row.top - top - inset);
    }
    y = Math.max(y, archive.scrollTop + row.bottom - top - archive.clientHeight + 14);
    archive.scrollTo({ top: y, behavior: "instant" });
    updateEdges();
  }

  function select(key, force = false) {
    if (!force && key === current) return;
    current = key;
    reset.setAttribute("aria-pressed", String(!key));
    for (const button of archive.querySelectorAll("[data-month]")) {
      const active = button.dataset.month === key;
      button.setAttribute("aria-pressed", String(active));
      if (active) reveal(button);
    }
  }

  function readPosition() {
    frame = 0;
    if (navigating || !sections.length) return;
    if (scrollY <= 1) return select("");
    if (sections[0].getBoundingClientRect().top > readingLine) return select("");
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    checkNextScroll = atEnd;
    const section = atEnd ? sections.at(-1) : sections.find(item => item.getBoundingClientRect().bottom > readingLine);
    select((section || sections.at(-1)).dataset.monthSection);
  }

  function scheduleRead() {
    if (!frame && !navigating && sections.length) frame = requestAnimationFrame(readPosition);
  }

  function observe() {
    observer?.disconnect();
    if (!sections.length) return;
    readingLine = Math.min(innerHeight - 2, Math.round(Math.max(
      parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 4, innerHeight * .27
    )));
    observer = new IntersectionObserver(scheduleRead, {
      rootMargin: `-${readingLine}px 0px -${innerHeight - readingLine - 2}px 0px`
    });
    sections.forEach(section => observer.observe(section));
    scheduleRead();
  }

  function release() {
    clearTimeout(settle);
    checkNextScroll = navigating;
    navigating = false;
  }

  function onScroll() {
    if (navigating) {
      clearTimeout(settle);
      settle = setTimeout(release, 160);
    } else if (checkNextScroll || scrollY <= 2 || !current || scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      checkNextScroll = false;
      scheduleRead();
    }
  }

  function jump(key) {
    const behavior = reduced.matches ? "instant" : "smooth";
    if (!key) {
      archive.scrollTo({ top: 0, behavior });
      window.scrollTo({ top: 0, behavior });
    }
    if (!sections.length) {
      filterMonth(key);
      return;
    }
    navigating = true;
    clearTimeout(settle);
    settle = setTimeout(release, 250);
    select(key, true);
    if (key) {
      sections.find(item => item.dataset.monthSection === key)?.scrollIntoView({ block: "start", behavior });
    }
  }

  archive.addEventListener("click", event => {
    const button = event.target.closest("[data-month]");
    if (button) jump(button.dataset.month);
  }, { signal });
  reset.addEventListener("click", () => jump(""), { signal });
  archive.addEventListener("scroll", updateEdges, { passive: true, signal });
  window.addEventListener("scroll", onScroll, { passive: true, signal });
  for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) {
    window.addEventListener(type, event => {
      if (navigating && !archive.contains(event.target)) {
        release();
        scheduleRead();
      }
    }, { passive: true, signal });
  }
  const resize = new ResizeObserver(() => {
    measure();
    const active = archive.querySelector('[aria-pressed="true"]');
    if (active) reveal(active);
  });
  resize.observe(archive);
  window.addEventListener("resize", observe, { signal });
  signal.addEventListener("abort", () => {
    observer?.disconnect();
    resize.disconnect();
    cancelAnimationFrame(frame);
    release();
  }, { once: true });

  return function render(groups, isTimeline, selectedMonth) {
    release();
    sections = isTimeline ? [...timeline.querySelectorAll("[data-month-section]")] : [];
    let markup = "";
    let previousYear;
    for (const [key, group] of groups) {
      const [year, month] = key.split("-");
      if (year !== previousYear) {
        if (previousYear) markup += "</div></section>";
        markup += `<section class="notes-year"><h2><span>${escapeHtml(year)}</span></h2><div class="notes-year-months">`;
        previousYear = year;
      }
      const count = group.notes.length;
      const label = escapeHtml(`${year}年${Number(month)}月，${count}条`);
      markup += `<button type="button" class="notes-month-button" data-month="${escapeHtml(key)}"
        title="${label}" aria-label="${label}"><span>${Number(month)}月</span>
        <span class="notes-ticks" aria-hidden="true">${"<i></i>".repeat(Math.min(7, count))}</span></button>`;
    }
    markup = markup ? markup + "</div></section>" : '<span class="notes-rail-empty">暂无归档</span>';
    if (markup !== lastMarkup) {
      archive.innerHTML = markup;
      lastMarkup = markup;
      archive.scrollTop = 0;
      measure();
    }
    select(isTimeline ? "" : selectedMonth, true);
    observe();
  };
}

