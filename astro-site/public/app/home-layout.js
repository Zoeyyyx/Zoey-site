export function layoutController(signal) {
  const main = document.querySelector("main[data-layout]");
  const style = document.createElement("style");
  main.append(style);
  const tablet = matchMedia("(max-width:1024px)");
  const mobile = matchMedia("(max-width:760px)");
  const find = (id) => document.querySelector('[data-design-id="' + id + '"]');
  let original;
  function render() {
    if (signal.aborted) return;
    const config = JSON.parse(main.dataset.layout);
    const overrides =
      config[mobile.matches ? "mobile" : tablet.matches ? "tablet" : "desktop"];
    let css = "";
    const orders = {};
    for (const id of new Set([
      ...Object.keys(config.base),
      ...Object.keys(overrides),
    ])) {
      const { locked, children, ...rules } = {
        ...config.base[id],
        ...overrides[id],
      };
      if (children) orders[id] = children;
      const selector = 'body[data-page=home] [data-design-id="' + id + '"]';
      if (rules["object-position-x"] || rules["object-position-y"]) {
        rules["object-position"] =
          (rules["object-position-x"] || "50%") +
          " " +
          (rules["object-position-y"] || "50%");
        delete rules["object-position-x"];
        delete rules["object-position-y"];
      }
      if (rules.width && id !== "hero") rules["max-width"] ??= "100%";
      if (rules["background-color"]) rules["background-image"] = "none";
      if (rules["border-width"]) rules["border-style"] = "solid";
      if (rules["-webkit-line-clamp"])
        Object.assign(rules, {
          display: rules.display === "none" ? "none" : "-webkit-box",
          "-webkit-box-orient": "vertical",
          overflow: "hidden",
        });
      css +=
        selector +
        "{" +
        Object.entries(rules)
          .map(([k, v]) => k + ":" + v + "!important;")
          .join("") +
        "}";
      if (id === "title" && rules.color)
        css += selector + " span{color:inherit!important}";
    }
    style.textContent = css;
    if (!original) return;
    const groups = { ...original, ...orders };
    const moved = new Set(Object.values(orders).flat());
    for (const [id, list] of Object.entries(groups)) {
      const parent = find(id);
      if (!parent) continue;
      const ids = list.filter((child) => orders[id] || !moved.has(child));
      for (const child of original[id] || [])
        if (!moved.has(child) && !ids.includes(child)) ids.push(child);
      ids.forEach((child, i) => {
        const el = find(child);
        if (el && parent.children[i] !== el)
          parent.insertBefore(el, parent.children[i] || null);
      });
    }
  }
  const observer = new MutationObserver(render);
  observer.observe(main, {
    attributes: true,
    attributeFilter: ["data-layout"],
  });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  for (const query of [mobile, tablet])
    query.addEventListener("change", render, { signal });
  render();
  return () => {
    if (signal.aborted) return;
    original = {};
    for (const id of [
      "activity",
      "browse",
      "content",
      "copy",
      "footer__inner",
    ]) {
      const el = find(id);
      if (el)
        original[id] = Array.from(
          el.children,
          (x) => x.dataset.designId,
        ).filter(Boolean);
    }
    render();
  };
}
