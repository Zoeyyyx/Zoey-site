// Reorder the pending selection only. File drops remain with the folder importer.
export function bindPhotoOrder(grid, enabled, move) {
  let drag;
  let frame;
  let suppressClick = false;

  function targetAt(x, y) {
    const target = document.elementFromPoint(x, y)?.closest("#photoGrid > li");
    return target && target !== drag.tile ? target : null;
  }

  function highlight() {
    const target = targetAt(drag.x, drag.y);
    if (target === drag.target) return;
    drag.target?.classList.remove("order-target");
    drag.target = target;
    target?.classList.add("order-target");
  }

  function autoScroll() {
    if (!drag?.active) return;
    const top = matchMedia("(max-width:800px)").matches ? 110 : 48;
    const step = drag.y < top ? -10 : drag.y > innerHeight - 48 ? 10 : 0;
    if (step) {
      window.scrollBy(0, step);
      highlight();
    }
    frame = requestAnimationFrame(autoScroll);
  }

  function cancel() {
    if (!drag) return;
    cancelAnimationFrame(frame);
    drag.target?.classList.remove("order-target");
    drag.tile.classList.remove("order-source");
    if (grid.hasPointerCapture(drag.id)) grid.releasePointerCapture(drag.id);
    drag = null;
  }

  grid.addEventListener("pointerdown", event => {
    suppressClick = false;
    const handle = event.target.closest(".photo-grip");
    if (!enabled() || drag || event.button !== 0 || !event.isPrimary) return;
    if (!handle && (event.pointerType !== "mouse" || !event.target.closest(".photo-tile-preview"))) return;
    const tile = event.target.closest("li");
    drag = {tile, id:event.pointerId, x:event.clientX, y:event.clientY};
  });

  window.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (!enabled() || !drag.tile.isConnected) return cancel();
    if (!drag.active) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5) return;
      drag.active = true;
      suppressClick = true;
      grid.setPointerCapture(drag.id);
      drag.tile.classList.add("order-source");
      frame = requestAnimationFrame(autoScroll);
    }
    drag.x = event.clientX;
    drag.y = event.clientY;
    highlight();
  });
  window.addEventListener("pointerup", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const from = drag.tile;
    const to = drag.active && targetAt(event.clientX, event.clientY);
    cancel();
    if (to && enabled()) move(from, to);
  });
  grid.addEventListener("click", event => {
    if (suppressClick && event.detail) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
    suppressClick = false;
  }, true);
  grid.addEventListener("keydown", event => {
    if (!event.target.closest(".photo-grip") || !enabled()) return;
    const tile = event.target.closest("li");
    const offset = {ArrowLeft:-1, ArrowRight:1}[event.key];
    if (!offset) return;
    event.preventDefault();
    const next = offset < 0 ? tile.previousElementSibling : tile.nextElementSibling;
    if (next) move(tile, next);
  });
  window.addEventListener("keydown", event => { if (event.key === "Escape") cancel(); });
  window.addEventListener("blur", cancel);
  grid.addEventListener("lostpointercapture", event => {
    // Touch implicitly captures the grip first, then transfers capture to the grid.
    if (event.target === grid && drag?.id === event.pointerId) cancel();
  });
  window.addEventListener("pointercancel", cancel);
}
