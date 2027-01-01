// One background per group. CSS retargets an in-flight transition from its current position.
export function indicator(group, signal) {
  const mark = document.createElement("i");
  mark.className = "sliding-mark";
  mark.setAttribute("aria-hidden", "true");
  group.prepend(mark);
  let target;
  function move(next) {
    target = next;
    if (!next || !next.offsetWidth) {
      mark.style.opacity = "0";
      return;
    }
    const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = next;
    mark.style.transform = "translate3d(" + x + "px," + y + "px,0)";
    mark.style.width = w + "px";
    mark.style.height = h + "px";
    mark.style.opacity = "1";
  }
  const observer = new ResizeObserver(() => move(target));
  observer.observe(group);
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  return move;
}
