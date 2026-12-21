import { getSupabaseClient } from "../js/lib/supabase-client.js";
import { escapeHtml, plainTextExcerpt } from "../js/lib/utils.js";

export const calendarMarkup = `
<section class="creation-calendar" data-design-id="heat" aria-label="创作日历">
  <div class="creation-calendar__header">
    <h3>创作日历</h3>
    <div class="creation-calendar__months">
      <button type="button" data-month-step="-1" aria-label="上个月">‹</button>
      <span aria-live="polite"></span>
      <button type="button" data-month-step="1" aria-label="下个月">›</button>
    </div>
  </div>
  <div class="creation-calendar__weekdays" aria-hidden="true">${[..."一二三四五六日"].map(day => `<span>${day}</span>`).join("")}</div>
  <div class="creation-calendar__days"></div>
  <div class="creation-calendar__latest" hidden>
    <span>最近更新</span>
    <a><time></time><span></span></a>
  </div>
  <div class="creation-calendar__details" id="creation-day-details" hidden></div>
</section>`;

export function mountCreationCalendar(root, signal) {
  const days = root.querySelector(".creation-calendar__days");
  const caption = root.querySelector("[aria-live]");
  const details = root.querySelector(".creation-calendar__details");
  const latest = root.querySelector(".creation-calendar__latest");
  const latestLink = latest.querySelector("a");
  const latestTime = latest.querySelector("time");
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let month = new Date(today.getFullYear(), today.getMonth(), 1);
  const records = new Map();
  let selected, pinned = false, animation;

  function dateKey(date) {
    return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join("-");
  }

  function close() {
    selected?.setAttribute("aria-expanded", "false");
    selected = undefined;
    pinned = false;
    details.hidden = true;
  }

  function show(cell) {
    if (selected !== cell) selected?.setAttribute("aria-expanded", "false");
    selected = cell;
    selected.setAttribute("aria-expanded", "true");
    const entries = records.get(cell.dataset.day) || [];
    details.innerHTML = `<strong>${cell.dataset.day} · ${entries.length} 条更新</strong>` +
      (entries.length ? `<ul>${entries.map(({type,title,href}) =>
        `<li><a href="${escapeHtml(href)}"><span>${type}</span>${escapeHtml(title)}</a></li>`).join("")}</ul>` : "");
    details.hidden = false;
    const bottom = cell.offsetTop + cell.offsetHeight;
    const useTop = bottom + details.offsetHeight + 8 > root.clientHeight && cell.offsetTop > details.offsetHeight;
    details.style.top = (useTop ? cell.offsetTop - details.offsetHeight - 6 : bottom + 6) + "px";
  }

  function render() {
    const year = month.getFullYear(), number = month.getMonth();
    caption.textContent = (year === today.getFullYear() ? "" : year + "年") + (number + 1) + "月";
    const first = (month.getDay() + 6) % 7;
    const length = new Date(year, number + 1, 0).getDate();
    days.innerHTML = Array.from({length: Math.max(5, Math.ceil((first + length) / 7)) * 7}, (_, index) => {
      const day = index - first + 1;
      if (day < 1 || day > length) return '<span aria-hidden="true"></span>';
      const date = new Date(year, number, day);
      const key = dateKey(date);
      const count = records.get(key)?.length || 0;
      return `<button type="button" data-day="${key}" data-level="${Math.min(4, count)}"${count ? "" : " disabled"} aria-label="${number + 1}月${day}日，${count}条更新" aria-expanded="false" aria-controls="creation-day-details"${+date === +today ? ' aria-current="date"' : ""}><span>${day}</span></button>`;
    }).join("");
  }

  const on = (target, event, handler) => target.addEventListener(event, handler, {signal});
  let monthChange = 0;
  async function change(direction) {
    close();
    const turn = ++monthChange;
    animation?.cancel();
    const duration = parseFloat(getComputedStyle(root).getPropertyValue("--calendar-time")) || 250;
    const advance = () => { month = new Date(month.getFullYear(), month.getMonth() + direction, 1); };
    advance();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { render(); return; }
    animation = days.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-direction * 8}px)` }], {duration: duration * .4, easing: "ease-in"});
    await animation.finished.catch(() => {});
    if (signal.aborted || turn !== monthChange) return;
    render();
    animation = days.animate([{ opacity: 0, transform: `translateX(${direction * 8}px)` }, {opacity: 1, transform: "none"}], {duration: duration * .6, easing: "ease-out"});
  }
  on(root, "pointerover", e => {
    const cell = e.target.closest("button[data-day]");
    if (e.pointerType !== "mouse" || !cell || pinned || cell === selected) return;
    if (cell.disabled) close();
    else show(cell);
  });
  on(root, "pointerleave", () => { if (!pinned && !details.contains(document.activeElement)) close(); });
  on(root, "focusin", e => {
    if (e.target.matches("button[data-day]:focus-visible") && !pinned) show(e.target);
  });
  on(root, "click", e => {
    const arrow = e.target.closest("[data-month-step]");
    const cell = e.target.closest("button[data-day]");
    if (arrow) change(Number(arrow.dataset.monthStep));
    if (cell && !cell.disabled) {
      if (pinned && selected === cell) close();
      else { show(cell); pinned = true; }
    }
  });
  on(document, "pointerdown", e => { if (!root.contains(e.target)) close(); });
  on(root, "focusout", e => { if (!root.contains(e.relatedTarget)) close(); });
  on(root, "keydown", e => {
    if (e.key === "Escape" && selected) {
      const cell = selected;
      cell.focus();
      close();
    }
  });
  signal.addEventListener("abort", () => animation?.cancel(), {once:true});
  render();

  let currentLatest;
  return function populate({notes, posts, galleryItems, musicItems}) {
    const groups = [
      ["碎碎念", notes, item => "notes.html?" + new URLSearchParams({note: item.id})],
      ["文章", posts, item => "post.html?" + new URLSearchParams({slug: item.slug})],
      ["视觉", galleryItems, item => "gallery.html?" + new URLSearchParams({album: item.album_id || item.id, photo: item.id})],
      ["音乐", musicItems, item => "music.html#track-" + encodeURIComponent(item.id)]
    ];
    records.clear();
    let newest;
    for (const [type, items, href] of groups) {
      for (const item of items) {
        if (item.is_published !== true) continue;
        const date = new Date(item.publish_date || item.created_at || item.updated_at || "");
        if (Number.isNaN(+date)) continue;
        const timestamp = +date;
        date.setHours(0, 0, 0, 0);
        if (date > today) continue;
        const key = dateKey(date);
        if (!records.has(key)) records.set(key, []);
        const entry = { type, title: item.title || plainTextExcerpt(item.content || "", 32) || "未命名", href: href(item) };
        records.get(key).push(entry);
        if (!newest || timestamp > newest.timestamp) newest = { ...entry, date, timestamp, item };
      }
    }
    currentLatest = newest;
    latest.hidden = !newest;
    if (newest) {
      const {date, title, href} = newest;
      const twoDigits = value => String(value).padStart(2, "0");
      latestLink.href = href;
      const photo = ["photo", "摄影"].includes(newest.item.category);
      const setTitle = value => {
        latestLink.title = value;
        latestLink.lastElementChild.textContent = value;
      };
      const validTitle = value => {
        const text = value?.trim();
        return text && !/^(?:untitled|未命名)(?:作品|画册)?$|\.(?:jpg|jpeg|png|webp|heic|nef|raw|dng|tiff?)$|^(?:(?:[a-z][a-z0-9]*[ _-]))?\d{3,}(?:[ _-](?:edit|copy|副本|\d+))?$/i.test(text) ? text : "";
      };
      setTitle(photo ? validTitle(title) || "摄影作品" : title);
      if (photo && newest.item.album_id) {
        const selectedUpdate = newest;
        void (async () => {
          try {
            const { data } = await getSupabaseClient().from("gallery_albums")
              .select("title").eq("id", selectedUpdate.item.album_id)
              .eq("is_published", true).abortSignal(signal).maybeSingle();
            if (signal.aborted || currentLatest !== selectedUpdate) return;
            const albumTitle = validTitle(data?.title);
            if (albumTitle) setTitle(albumTitle);
          } catch {
            // The work title or category remains usable when album metadata is unavailable.
          }
        })();
      }
      latestTime.textContent = twoDigits(date.getMonth() + 1) + "." + twoDigits(date.getDate());
      latestTime.dateTime = [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join("-");
    }
    close();
    render();
  };
}
