import { labels, choices, groups, cards, check } from "./schema.mjs";
const $ = (id) => document.getElementById(id),
  frame = document.querySelector("iframe"),
  stage = $("stage"),
  area = stage.parentElement;
const json = JSON.stringify,
  clone = structuredClone,
  defaults = await fetch("__design/defaults").then((r) => r.json());
let doc,
  win,
  main,
  layout,
  applied,
  selected = "",
  zoom = 1,
  fit = true,
  preview = false,
  dragMode = false,
  grid = false,
  gesture,
  treeDrag,
  scope,
  history = [],
  future = [],
  collapsed = new Set(),
  opened = new Set(["尺寸", "间距", "文字", "图片"]),
  signature = "";
const previousKey = "zoey.design.v1:" + document.baseURI;
const key = "zoey.design.records:" + document.baseURI;
if (!localStorage.getItem(key) && localStorage.getItem(previousKey)) {
  const previous = JSON.parse(localStorage.getItem(previousKey));
  const plans = new Map(previous.plans || []);
  if (previous.draft) plans.set("旧版首页草稿 · " + Date.now(), previous.draft);
  localStorage.setItem(key, JSON.stringify({ plans: [...plans], name: "此刻首页" }));
}
const local = JSON.parse(localStorage.getItem(key) || "{}"),
  plans = new Map(local.plans || []);
let name = local.name || "当前方案";
const device = () =>
  frame.clientWidth <= 760
    ? "mobile"
    : frame.clientWidth <= 1024
      ? "tablet"
      : "desktop";
const layer = () => ($("scope").value === "base" ? "base" : device());
const find = (id) => doc?.querySelector('[data-design-id="' + id + '"]');
const idOf = (el) => el?.closest("[data-design-id]")?.dataset.designId;
const effective = (id) => ({ ...layout.base[id], ...layout[device()][id] });
const locked = (id) => {
  for (let el = find(id); el; el = el.parentElement)
    if (el.dataset.designId && effective(el.dataset.designId).locked)
      return true;
  return false;
};
function status() {
  const saved = json(plans.get(name)) === json(layout),
    live = json(applied) === json(layout);
  $("status").textContent =
    (saved ? "已保存方案" : "未保存修改") +
    " · " +
    (live ? "已应用到网站" : "未应用") +
    " · 本地草稿已保存";
  try {
    localStorage.setItem(key, json({ plans: [...plans], name, draft: layout }));
  } catch {
    $("status").textContent = "本地草稿保存失败，请导出 JSON";
  }
  $("undo").disabled = !history.length;
  $("redo").disabled = !future.length;
}
function render(panel = true) {
  if (!main || !layout) return;
  main.dataset.layout = json(layout);
  status();
  requestAnimationFrame(() => {
    tree();
    if (panel) props();
  });
}
function remember(old) {
  if (json(old) === json(layout)) return;
  history.push(old);
  if (history.length > 120) history.shift();
  future = [];
}
function edit(fn, panel = true) {
  const old = clone(layout);
  fn();
  try {
    check(layout);
  } catch (e) {
    layout = old;
    alert(e.message);
    return;
  }
  remember(old);
  render(panel);
}
function put(id, k, v) {
  const data = (layout[layer()][id] ??= {});
  if (v == null) delete data[k];
  else data[k] = v;
  if (!Object.keys(data).length) delete layout[layer()][id];
}
function travel(from, to) {
  if (from.length) {
    to.push(layout);
    layout = from.pop();
    render();
  }
}
$("undo").onclick = () => travel(history, future);
$("redo").onclick = () => travel(future, history);
function list() {
  $("plans").replaceChildren(
    ...[...new Set([name, ...plans.keys()])].map((n) => new Option(n, n)),
    new Option("↩ 网站当前版本", ""),
  );
  $("plans").value = name;
}
function ask(s) {
  const n = prompt("方案名称", s)?.trim();
  if (n && plans.has(n)) {
    alert("名称已存在");
    return;
  }
  return n;
}
$("save").onclick = () => {
  plans.set(name, clone(layout));
  list();
  status();
};
$("plans").onchange = (e) => {
  const n = e.target.value;
  if (
    json(layout) !== json(plans.get(name)) &&
    !confirm("切换将替换当前草稿，继续？")
  )
    return list();
  name = n || "网站版本";
  edit(() => (layout = clone(plans.get(n) || applied)));
  list();
};
$("copy").onclick = () => {
  const n = ask(name + " 副本");
  if (n) {
    name = n;
    $("save").click();
  }
};
$("rename").onclick = () => {
  const n = ask(name);
  if (n) {
    plans.delete(name);
    name = n;
    $("save").click();
  }
};
$("remove").onclick = () => {
  if (confirm("删除当前方案并载入网站版本？")) {
    plans.delete(name);
    name = "当前方案";
    edit(() => (layout = clone(applied)));
    list();
  }
};
$("reset").onclick = () => {
  if (confirm("恢复所有断点的原始布局？应用后才会写入网站。"))
    edit(() => (layout = clone(defaults)));
};
$("apply").onclick = async () => {
  const value = clone(layout);
  try {
    const r = await fetch("__design/apply", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Zoey": "layout" },
      body: json(check(value)),
    });
    if (!r.ok) throw Error();
    applied = value;
    status();
  } catch {
    alert("写入失败，请检查本机开发服务和配置");
  }
};
$("export").onclick = () => {
  const a = document.createElement("a");
  a.download = name + ".json";
  a.href = URL.createObjectURL(
    new Blob([json(layout, null, 2)], { type: "application/json" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("import").onclick = () => {
  const f = document.createElement("input");
  f.type = "file";
  f.accept = ".json";
  f.onchange = async () => {
    try {
      const v = check(JSON.parse(await f.files[0].text()));
      edit(() => (layout = v));
    } catch (e) {
      alert(e.message);
    }
  };
  f.click();
};
$("exit").onclick = () => location.assign(document.baseURI);
function size() {
  const w = Math.min(3840, Math.max(320, +$("width").value || 1440));
  if (fit)
    zoom = Math.min(
      1,
      (area.clientWidth - 32) / w,
      (area.clientHeight - 32) / window.innerHeight,
    );
  const h = window.innerHeight;
  Object.assign(stage.style, {
    width: w + "px",
    height: h + "px",
    transform: "scale(" + zoom + ")",
    left: Math.max(16, (area.clientWidth - w * zoom) / 2) + "px",
    top: "16px",
  });
  $("fit").textContent = "适应 " + Math.round(zoom * 100) + "%";
  $("info").textContent =
    w + " × " + h + " · " + (w <= 760 ? "手机" : w <= 1024 ? "平板" : "桌面");
  if (main)
    requestAnimationFrame(() => {
      tree();
      props();
    });
}
new ResizeObserver(size).observe(area);
$("device").onchange = (e) => {
  const w = parseInt(e.target.value);
  if (w) {
    $("width").value = w;
    fit = true;
    size();
  } else $("width").select();
};
$("width").onchange = () => {
  $("device").value = "自定义";
  size();
};
$("fit").onclick = () => {
  fit = true;
  size();
};
for (const id of ["minus", "plus"])
  $(id).onclick = () => {
    fit = false;
    zoom = Math.max(0.2, Math.min(2, zoom + (id === "plus" ? 0.1 : -0.1)));
    size();
  };
for (const id of ["Left", "Right"])
  $("toggle" + id).onclick = () => {
    const el = $(id.toLowerCase());
    el.hidden = !el.hidden;
  };
$("scope").onchange = () => props();
$("cols").onchange = () =>
  $("mesh").style.setProperty("--step", 100 / +$("cols").value + "%");
$("cols").onchange();
$("grid").onclick = () => {
  grid = $("grid").classList.toggle("on");
  $("mesh").style.display = grid && !preview ? "block" : "none";
};
for (const id of ["move", "select"])
  $(id).onclick = () => {
    dragMode = id === "move";
    $("move").classList.toggle("on", dragMode);
    $("select").classList.toggle("on", !dragMode);
  };
$("preview").onclick = () => {
  preview = !preview;
  main?.toggleAttribute("data-design-editing", !preview);
  $("preview").textContent = preview ? "返回编辑" : "纯净预览";
  $("mesh").style.display = grid && !preview ? "block" : "none";
  $("hover").style.display = "none";
  if (
    !preview &&
    (!main?.isConnected ||
      frame.contentDocument !== doc ||
      doc.body.dataset.page !== "home")
  )
    frame.src = document.baseURI;
};
function select(id, scroll = false) {
  selected = id || "";
  if (scroll) {
    if (find(id)?.closest(".home-hero"))
      win.scrollTo({ top: 0, behavior: "instant" });
    else find(id)?.scrollIntoView({ block: "center", behavior: "instant" });
    $("right").scrollTop = 0;
  }
  tree();
  props();
}
function parent(id) {
  return idOf(find(id)?.parentElement);
}
function siblings(id) {
  return Array.from(
    find(id)?.children || [],
    (el) => el.dataset.designId,
  ).filter(Boolean);
}
function canMove(a, b) {
  return (
    a &&
    b &&
    a !== b &&
    !locked(a) &&
    !locked(b) &&
    ((cards.includes(a) && cards.includes(b)) ||
      (groups[parent(a)]?.includes(a) && parent(a) === parent(b)))
  );
}
function reorder(a, b, after) {
  if (!canMove(a, b)) return;
  const dst = parent(b);
  edit(() => {
    const ids = siblings(dst).filter((x) => x !== a);
    ids.splice(ids.indexOf(b) + Number(after), 0, a);
    put(dst, "children", ids);
    if (cards.includes(a)) {
      const other = dst === "activity" ? "browse" : "activity";
      put(
        other,
        "children",
        siblings(other).filter((x) => x !== a),
      );
    }
  });
}
function tree() {
  if (!doc || !layout) return;
  const root = $("tree");
  root.replaceChildren();
  for (const el of doc.querySelectorAll("[data-design-id]")) {
    const id = el.dataset.designId;
    if (["desc", "lead"].includes(id) && !el.textContent.trim()) continue;
    let depth = 0,
      hide = false;
    for (let p = parent(id); p; p = parent(p)) {
      depth++;
      if (collapsed.has(p)) hide = true;
    }
    if (hide) continue;
    const row = document.createElement("div");
    row.className = "node" + (selected === id ? " on" : "");
    row.dataset.id = id;
    row.style.paddingLeft = depth * 9 + "px";
    row.innerHTML =
      "<button>" +
      (el.querySelector("[data-design-id]")
        ? collapsed.has(id)
          ? "▸"
          : "▾"
        : "·") +
      "</button><span>" +
      labels[id] +
      '</span><button title="显示或隐藏">' +
      (effective(id).display === "none" ? "显" : "隐") +
      '</button><button title="锁定或解锁">' +
      (locked(id) ? "解锁" : "锁") +
      "</button>";
    const [fold, show, lock] = row.querySelectorAll("button");
    fold.onclick = () => {
      if (!collapsed.delete(id)) collapsed.add(id);
      tree();
    };
    row.querySelector("span").onclick = () => select(id, true);
    show.disabled = locked(id);
    show.onclick = () =>
      edit(() =>
        put(
          id,
          "display",
          effective(id).display === "none"
            ? layer() !== "base" && layout.base[id]?.display === "none"
              ? "revert"
              : null
            : "none",
        ),
      );
    lock.disabled = !!parent(id) && locked(parent(id));
    lock.onclick = () => edit(() => put(id, "locked", !effective(id).locked));
    row.draggable = !locked(id);
    row.ondragstart = (e) => {
      treeDrag = id;
      e.dataTransfer.setData("text/plain", id);
    };
    row.ondragover = (e) => {
      if (canMove(treeDrag, id)) {
        e.preventDefault();
        row.classList.add("target");
      }
    };
    row.ondragleave = () => row.classList.remove("target");
    row.ondrop = (e) => {
      e.preventDefault();
      reorder(treeDrag, id, e.clientY > row.getBoundingClientRect().top + 15);
    };
    row.ondragend = () => {
      treeDrag = null;
      tree();
    };
    root.append(row);
  }
}

const linked = new Set();
const cn = {
  revert: "浏览器默认",
  grid: "网格",
  flex: "弹性",
  block: "块级",
  none: "无",
  row: "横向",
  column: "纵向",
  "row-reverse": "横向反转",
  "column-reverse": "纵向反转",
  wrap: "换行",
  nowrap: "不换行",
  start: "起点",
  end: "终点",
  center: "居中",
  stretch: "拉伸",
  "space-between": "两端对齐",
  "space-evenly": "均匀分布",
  left: "左",
  right: "右",
  justify: "两端对齐",
  cover: "填满裁切",
  contain: "完整显示",
  fill: "拉伸",
  auto: "自动",
  "1 / -1": "整行",
  "0 8px 28px #11111122": "开启",
};
function props() {
  const panel = $("props"),
    id = selected,
    el = find(id);
  panel.replaceChildren();
  if (!el) {
    panel.textContent =
      "点击画布或模块树选择元素。拖动模式可交换卡片，拖动背景图可调整取景。";
    return;
  }
  const cs = win.getComputedStyle(el),
    data = layout[layer()][id] || {};
  const h = document.createElement("h3");
  h.textContent = labels[id] + (locked(id) ? " · 已锁定" : "");
  panel.append(h);
  if (locked(id)) return;
  if (layer() === "base" && layout[device()][id])
    panel.append("当前断点的单独设置会优先显示。");
  let group;
  function section(title) {
    group = document.createElement("details");
    group.innerHTML = "<summary>" + title + "</summary>";
    group.open = opened.has(title);
    group.ontoggle = (e) =>
      e.currentTarget.open ? opened.add(title) : opened.delete(title);
    panel.append(group);
  }
  function field(k, label, html) {
    const row = document.createElement("div");
    row.className = "row";
    row.dataset.key = k;
    row.innerHTML =
      "<label>" +
      label +
      "</label>" +
      html +
      '<button title="恢复默认">↺</button>';
    row.lastChild.onclick = () => edit(() => put(id, k, null));
    if (data[k] != null) row.firstChild.style.color = "#1768ed";
    group.append(row);
    return row;
  }
  function choice(k, label) {
    const s = field(k, label, "<select></select>").querySelector("select");
    s.add(new Option("继承", ""));
    for (const v of choices[k])
      if (v !== "none" || k !== "display") s.add(new Option(cn[v] || v, v));
    s.value = data[k] || "";
    s.onchange = () => edit(() => put(id, k, s.value || null));
  }
  function num(
    k,
    label,
    max = 160,
    units = "px % rem em vw vh",
    step = 1,
    min = 0,
  ) {
    const axis = k.startsWith("object-position");
    const raw =
      data[k] ??
      (axis
        ? cs.objectPosition.split(" ")[k.endsWith("x") ? 0 : 1]
        : cs.getPropertyValue(k));
    const val = parseFloat(raw);
    const row = field(
      k,
      label,
      '<button>−</button><input type="number"><button>+</button><input type="range"><select class="unit"></select>',
    );
    const [n, r] = row.querySelectorAll("input"),
      u = row.querySelector("select");
    for (const v of units.split(" ")) u.add(new Option(v || "数值", v));
    const suffix = raw.replace(/^-?[\d.]+/, "");
    if (units.split(" ").includes(suffix)) u.value = suffix;
    n.step = r.step = step;
    n.min = r.min = min;
    r.max = max;
    n.value = Number.isFinite(val) ? +val.toFixed(2) : k === "scale" ? 1 : "";
    r.value = n.value;
    n.placeholder = "默认";
    function set(v) {
      if (!CSS.supports(axis ? "object-position" : k, v)) return;
      edit(() => {
        const type = k.split("-")[0];
        if (linked.has(type))
          for (const edge of ["left", "right", "top", "bottom"])
            put(id, type + "-" + edge, v);
        else put(id, k, v);
      }, false);
      row.firstChild.style.color = "#1768ed";
      if (linked.has(k.split("-")[0]))
        for (const other of group.parentElement?.querySelectorAll(
          '[data-key^="' + k.split("-")[0] + '-"]',
        ) || []) {
          if (other === row) continue;
          other.querySelector("input[type=number]").value = n.value;
          other.querySelector("input[type=range]").value = r.value;
          other.querySelector("select").value = u.value;
        }
    }
    function send() {
      if (n.value === "") return;
      if (["auto", "none"].includes(u.value)) u.selectedIndex = 0;
      r.value = n.value;
      set((+n.value).toString() + u.value);
    }
    n.oninput = send;
    r.oninput = () => {
      n.value = r.value;
      send();
    };
    function bump(d) {
      n.value = +Math.max(min, +n.value + d * step).toFixed(3);
      send();
    }
    row.children[1].onclick = () => bump(-1);
    row.children[3].onclick = () => bump(1);
    n.onkeydown = (e) => {
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        bump((/Up|Right/.test(e.key) ? 1 : -1) * (e.shiftKey ? 10 : 1));
      }
    };
    u.onchange = () => {
      if (["auto", "none"].includes(u.value)) {
        set(u.value);
        n.value = "";
      } else send();
    };
  }
  function color(k, label) {
    const row = field(
      k,
      label,
      '<input type="color"><input type="text" maxlength="7">',
    );
    const [picker, input] = row.querySelectorAll("input");
    const rgb = cs.getPropertyValue(k).match(/\d+/g);
    picker.value = input.value =
      data[k] ||
      "#" +
        rgb
          .slice(0, 3)
          .map((x) => (+x).toString(16).padStart(2, "0"))
          .join("");
    function change(v) {
      if (/^#[a-f\d]{6}$/i.test(v)) {
        input.value = picker.value = v;
        edit(() => put(id, k, v), false);
      }
    }
    input.oninput = () => change(input.value);
    picker.oninput = () => change(picker.value);
    for (const c of ["#1039B6", "#FFBA00", "#f7f3e9", "#111111", "#fffaf0"]) {
      const btn = document.createElement("button");
      btn.className = "swatch";
      btn.style.background = c;
      btn.title = c;
      btn.onclick = () => change(c);
      row.insertBefore(btn, row.lastChild);
    }
  }
  if (id === "cat") { section("小黑猫"); num("scale", "等比缩放", 4, "", 0.01, 0.1); }
  if (id === "cover") {
    section("图片");
    choice("object-fit", "适配");
    choice("aspect-ratio", "宽高比");
    num("object-position-x", "水平", 100, "%");
    num("object-position-y", "垂直", 100, "%");
    num("scale", "缩放", 4, "", 0.01, 0.1);
  }
  section("尺寸");
  for (const [k, t] of [
    ["width", "宽度"],
    ["height", "高度"],
    ["min-width", "最小宽"],
    ["max-width", "最大宽"],
    ["min-height", "最小高"],
    ["max-height", "最大高"],
  ])
    num(
      k,
      t,
      1920,
      "px % vw vh rem auto" + (k.startsWith("max") ? " none" : ""),
    );
  section("间距");
  for (const [type, title] of [
    ["margin", "外边距"],
    ["padding", "内边距"],
  ]) {
    const link = document.createElement("button");
    link.textContent = title + (linked.has(type) ? " · 四边联动" : " · 独立");
    link.onclick = () => {
      if (!linked.delete(type)) linked.add(type);
      props();
    };
    group.append(link);
    for (const [side, t] of Object.entries({
      top: "上",
      right: "右",
      bottom: "下",
      left: "左",
    }))
      num(
        type + "-" + side,
        title + t,
        240,
        type === "margin" ? "px % rem auto" : "px % rem",
        1,
        type === "margin" ? -240 : 0,
      );
  }
  num("gap", "间距");
  num("row-gap", "行间距");
  num("column-gap", "列间距");
  section("布局");
  for (const [k, t] of Object.entries({
    display: "容器",
    "grid-auto-flow": "网格方向",
    "grid-column": "跨列",
    "flex-direction": "弹性方向",
    "flex-wrap": "换行",
    "justify-content": "主轴",
    "align-items": "交叉轴",
    "justify-self": "自身对齐",
  }))
    choice(k, t);
  const ratios = field(
    "grid-template-columns",
    "栏宽比例",
    '<input style="flex:1" placeholder="如 2 1 1">',
  ).querySelector("input");
  ratios.value = (data["grid-template-columns"] || "").replaceAll("fr", "");
  ratios.onchange = () =>
    edit(() => {
      put(id, "display", "grid");
      put(
        id,
        "grid-template-columns",
        ratios.value
          .trim()
          .split(/\s+/)
          .map((x) => x + "fr")
          .join(" "),
      );
    });
  if (id !== "cover") {
    section("文字");
    color("color", "文字颜色");
    choice("font-family", "字体");
    num("font-size", "字号", 160);
    num("font-weight", "字重", 1000, "", 100, 100);
    num("line-height", "行高", 180, "px em %", 0.1);
    num("letter-spacing", "字间距", 20, "px em", 0.1, -10);
    choice("text-align", "对齐");
    num("-webkit-line-clamp", "最大行数", 20, "", 1, 1);
  }
  section("外观");
  color("background-color", "背景");
  color("border-color", "边框");
  num("opacity", "透明度", 1, "", 0.01);
  num("border-width", "边框宽", 20);
  num("border-radius", "圆角", 120);
  choice("box-shadow", "阴影");
}

const box = $("box"),
  hover = $("hover"),
  line = $("line");
function place(node, r) {
  Object.assign(node.style, {
    display: r.width && r.height ? "block" : "none",
    left: r.left + "px",
    top: r.top + "px",
    width: r.width + "px",
    height: r.height + "px",
  });
}
function paint() {
  requestAnimationFrame(paint);
  const el = find(selected);
  if (
    preview ||
    !el ||
    doc !== frame.contentDocument ||
    doc.body?.dataset.page !== "home"
  ) {
    box.style.display = "none";
    return;
  }
  const r = el.getBoundingClientRect();
  place(box, r);
  if (el.closest(".home-hero") && win.scrollY > frame.clientHeight * 0.7)
    box.style.display = "none";
  box.firstChild.textContent =
    labels[selected] +
    "　" +
    Math.round(r.width) +
    " × " +
    Math.round(r.height);
  box.firstChild.style.bottom = r.top < 30 ? "auto" : "100%";
  for (const handle of box.querySelectorAll("em"))
    handle.hidden = locked(selected);
}
paint();
for (const dir of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
  const h = document.createElement("em");
  h.dataset.dir = dir;
  h.style.cssText =
    "left:" +
    (dir.includes("w") ? 0 : dir.includes("e") ? 100 : 50) +
    "%;top:" +
    (dir.includes("n") ? 0 : dir.includes("s") ? 100 : 50) +
    "%;cursor:" +
    dir +
    "-resize";
  h.onpointerdown = (e) => start(e, selected, dir);
  box.append(h);
}
function start(e, id, dir = "") {
  if (!id || locked(id) || e.button !== 0) return;
  e.preventDefault();
  const el = find(id),
    cs = win.getComputedStyle(el);
  gesture = {
    id,
    dir,
    x: e.clientX,
    y: e.clientY,
    rect: el.getBoundingClientRect(),
    old: clone(layout),
    left: parseFloat(cs.marginLeft) || 0,
    top: parseFloat(cs.marginTop) || 0,
    pos: cs.objectPosition.split(" ").map(parseFloat),
  };
  e.target.setPointerCapture(e.pointerId);
}
function point(e) {
  if (!gesture) return;
  const g = gesture,
    { id, dir, rect } = g;
  let dx = Math.round((e.clientX - g.x) / (dir ? zoom : 1)),
    dy = Math.round((e.clientY - g.y) / (dir ? zoom : 1));
  if (!g.started && Math.abs(dx) + Math.abs(dy) < 3) return;
  g.started = true;
  const snap = (v) =>
    grid
      ? Math.round(v / (frame.clientWidth / +$("cols").value)) *
        (frame.clientWidth / +$("cols").value)
      : Math.round(v / 4) * 4;
  if (dir) {
    if (/[we]/.test(dir)) {
      const w = Math.min(
        9999,
        Math.max(
          16,
          Math.round(snap(rect.width + (dir.includes("w") ? -dx : dx))),
        ),
      );
      put(id, "width", w + "px");
      if (dir.includes("w"))
        put(id, "margin-left", Math.round(g.left + rect.width - w) + "px");
      Object.assign(line.style, {
        display: "block",
        left: (dir.includes("w") ? rect.right - w : rect.left + w) + "px",
        top: "0",
        height: "100%",
        width: "2px",
      });
    }
    if (/[ns]/.test(dir)) {
      const h = Math.min(
        9999,
        Math.max(16, Math.round(rect.height + (dir.includes("n") ? -dy : dy))),
      );
      put(id, "height", h + "px");
      if (!/[we]/.test(dir))
        place(line, {
          left: 0,
          top: dir === "n" ? rect.bottom - h : rect.top + h,
          width: frame.clientWidth,
          height: 2,
        });
      if (dir.includes("n"))
        put(id, "margin-top", Math.round(g.top + rect.height - h) + "px");
    }
  } else if (id === "cover") {
    for (const [i, k] of ["x", "y"].entries())
      put(
        id,
        "object-position-" + k,
        Math.max(
          0,
          Math.min(
            100,
            Math.round(
              g.pos[i] - 100 * (i ? dy / rect.height : dx / rect.width),
            ),
          ),
        ) + "%",
      );
  } else if (groups[parent(id)]?.includes(id)) {
    let target = idOf(doc.elementFromPoint(e.clientX, e.clientY));
    while (target && !canMove(id, target)) target = parent(target);
    g.target = target;
    line.style.display = "none";
    if (target) {
      const r = find(target).getBoundingClientRect();
      const horizontal = Math.abs(rect.top - r.top) < 40;
      g.after = horizontal
        ? e.clientX >= r.left + r.width / 2
        : e.clientY >= r.top + r.height / 2;
      if (
        parent(id) === parent(target) &&
        Math.abs(
          horizontal
            ? e.clientX - r.left - r.width / 2
            : e.clientY - r.top - r.height / 2,
        ) < 20
      )
        g.after =
          siblings(parent(id)).indexOf(id) <
          siblings(parent(id)).indexOf(target);
      place(line, {
        left: r.left + (horizontal && g.after ? r.width : 0),
        top: r.top + (!horizontal && g.after ? r.height : 0),
        width: horizontal ? 5 : r.width,
        height: horizontal ? r.height : 5,
      });
      place(hover, r);
    }
    return;
  } else {
    put(id, "margin-left", Math.round(snap(g.left + dx)) + "px");
    put(id, "margin-top", Math.round(g.top + dy) + "px");
  }
  main.dataset.layout = json(layout);
}
function finish(cancel = false) {
  const g = gesture;
  gesture = null;
  line.style.display = hover.style.display = "none";
  if (!g) return;
  if (cancel) layout = g.old;
  else if (g.target) return reorder(g.id, g.target, g.after);
  else remember(g.old);
  render();
}
function keyboard(e) {
  if (e.target.closest?.("input,select,textarea,[contenteditable]")) return;
  const k = e.key.toLowerCase();
  if (k === "escape") {
    if (gesture) finish(true);
    else if (preview) $("preview").click();
    else select("");
    return;
  }
  if (preview) return;
  if (e.ctrlKey && (k === "s" || k === "z")) {
    e.preventDefault();
    $(k === "s" ? "save" : e.shiftKey ? "redo" : "undo").click();
    return;
  }
  if (!selected || locked(selected)) return;
  if (k === "delete") edit(() => put(selected, "display", "none"));
  if (k.startsWith("arrow")) {
    e.preventDefault();
    const prop = /left|right/.test(k) ? "margin-left" : "margin-top";
    const v =
      parseFloat(win.getComputedStyle(find(selected)).getPropertyValue(prop)) ||
      0;
    edit(() =>
      put(
        selected,
        prop,
        Math.round(v + (/up|left/.test(k) ? -1 : 1) * (e.shiftKey ? 10 : 1)) +
          "px",
      ),
    );
  }
}
function bind(target) {
  target.addEventListener("keydown", keyboard, true);
  target.addEventListener("pointermove", point, true);
  target.addEventListener("pointerup", () => finish(), true);
  target.addEventListener("pointercancel", () => finish(true), true);
}
bind(document);
function mount() {
  const d = frame.contentDocument,
    m = d?.querySelector("main[data-layout]");
  if (!m || doc === d) return;
  doc = d;
  win = frame.contentWindow;
  main = m;
  main.toggleAttribute("data-design-editing", !preview);
  if (!layout) {
    applied = check(JSON.parse(main.dataset.layout));
    layout = check(local.draft || clone(applied));
    list();
  }
  bind(doc);
  const hit = (e) => {
    const id = idOf(e.target);
    return (id === "hero" && dragMode) || e.target.matches(".hero-overlay")
      ? "cover"
      : id;
  };
  doc.addEventListener(
    "pointermove",
    (e) => {
      if (gesture || preview || doc.body.dataset.page !== "home") return;
      const id = hit(e);
      if (id && id !== selected) place(hover, find(id).getBoundingClientRect());
      else hover.style.display = "none";
    },
    true,
  );
  doc.addEventListener("scroll", () => (hover.style.display = "none"), true);
  doc.addEventListener(
    "pointerdown",
    (e) => {
      if (preview || e.button !== 0 || doc.body.dataset.page !== "home") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const id = hit(e);
      select(id);
      if (dragMode) start(e, id);
    },
    true,
  );
  for (const type of ["click", "auxclick", "dragstart", "submit"])
    doc.addEventListener(
      type,
      (e) => {
        if (!preview) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      true,
    );
  const observer = new MutationObserver(() => {
    const ids = [...doc.querySelectorAll("[data-design-id]")]
      .map((x) => x.dataset.designId)
      .join();
    if (ids !== signature) {
      signature = ids;
      tree();
    }
  });
  observer.observe(main, { childList: true, subtree: true });
  doc.addEventListener(
    "astro:before-swap",
    () => {
      observer.disconnect();
      if (!preview) frame.src = document.baseURI;
    },
    { once: true },
  );
  render();
}
frame.addEventListener("load", mount);
frame.addEventListener("mouseleave", () => {
  if (!gesture) hover.style.display = "none";
});
// Attach before remote images finish loading.
const ready = setInterval(() => {
  mount();
  if (main) clearInterval(ready);
}, 100);
mount();
size();
