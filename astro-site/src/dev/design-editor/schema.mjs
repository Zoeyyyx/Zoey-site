export const labels = {
  hero: "首页主视觉",
  cover: "主视觉背景图片",
  copy: "主视觉文案",
  kicker: "眉题",
  title: "主标题",
  desc: "描述",
  lead: "引言",
  actions: "操作按钮",
  content: "首页内容",
  recent: "此刻",
  heading: "更新标题与统计",
  cat: "互动小黑猫",
  recentTitle: "更新标题",
  stats: "数据统计",
  activity: "更新卡片组",
  heat: "更新热力图",
  latest: "音乐播放器",
  quick: "快速入口",
  sections: "栏目精选",
  sectionTitle: "栏目标题",
  browse: "栏目卡片组",
  notes: "碎碎念精选",
  writing: "文章精选",
  visual: "视觉精选",
  music: "音乐精选",
  footer: "页脚",
  footer__inner: "页脚内容",
  footer__brand: "品牌",
  footer__nav: "页脚导航",
  footer__meta: "版权信息",
};
export const groups = {
  content: ["recent", "sections"],
  copy: ["kicker", "title", "desc", "lead", "actions"],
  activity: ["heat", "latest", "quick"],
  browse: ["notes", "writing", "visual", "music"],
  footer__inner: ["footer__brand", "footer__nav", "footer__meta"],
};
export const cards = [...groups.activity, ...groups.browse];
export const choices = {
  display: ["none", "revert", "grid", "flex", "block"],
  "flex-direction": ["row", "column", "row-reverse", "column-reverse"],
  "flex-wrap": ["wrap", "nowrap"],
  "justify-content": [
    "start",
    "center",
    "end",
    "space-between",
    "space-evenly",
  ],
  "align-items": ["start", "center", "end", "stretch"],
  "justify-self": ["start", "center", "end", "stretch"],
  "text-align": ["left", "center", "right", "justify"],
  "font-family": [
    '"Playfair Display", serif',
    '"Noto Serif SC", serif',
    "Inter, sans-serif",
    '"Noto Sans SC", sans-serif',
  ],
  "object-fit": ["cover", "contain", "fill", "none"],
  "box-shadow": ["none", "0 8px 28px #11111122"],
  "grid-auto-flow": ["row", "column", "row dense"],
  "grid-column": ["auto", "span 2", "span 3", "1 / -1"],
  "aspect-ratio": ["auto", "1 / 1", "4 / 3", "3 / 2", "16 / 9", "9 / 16"],
};
const unit = /^-?\d{1,4}(?:\.\d{1,4})?(?:px|%|rem|vw|vh|em|fr)?$/;
const numeric =
  "width height min-width max-width min-height max-height gap column-gap row-gap font-size font-weight line-height letter-spacing opacity border-width border-radius scale object-position-x object-position-y -webkit-line-clamp".split(
    " ",
  );
const plain = (o) => o && Object.getPrototypeOf(o) === Object.prototype;
function valid(id, k, v) {
  if (k === "locked") return typeof v === "boolean";
  if (k === "children")
    return (
      Object.hasOwn(groups, id) &&
      Array.isArray(v) &&
      v.every((x) => typeof x === "string") &&
      new Set(v).size === v.length &&
      v.every((x) =>
        (["activity", "browse"].includes(id) ? cards : groups[id]).includes(x),
      )
    );
  if (typeof v !== "string" || v.length > 100) return false;
  if (Object.hasOwn(choices, k)) return choices[k].includes(v);
  if (["background-color", "color", "border-color"].includes(k))
    return /^#[a-f0-9]{6}$/i.test(v);
  if (k === "grid-template-columns")
    return /^(?:\d{1,2}(?:\.\d{1,2})?fr)(?: \d{1,2}(?:\.\d{1,2})?fr){0,5}$/.test(
      v,
    );
  return (
    (numeric.includes(k) ||
      /^(margin|padding)-(left|top|bottom|right)$/.test(k)) &&
    (unit.test(v) || v === "auto" || v === "none")
  );
}
export function check(layout) {
  if (
    !plain(layout) ||
    Object.keys(layout).sort().join() !== "base,desktop,mobile,tablet"
  )
    throw Error("布局断点不正确");
  for (const layer of Object.values(layout)) {
    if (!plain(layer)) throw Error("布局格式错误");
    const used = new Set();
    for (const [id, obj] of Object.entries(layer)) {
      if (!Object.hasOwn(labels, id) || !plain(obj))
        throw Error("未知模块 " + id);
      for (const [k, v] of Object.entries(obj)) {
        if (!valid(id, k, v)) throw Error("属性值无效 " + id + " / " + k);
        if (k === "children")
          for (const child of v) {
            if (used.has(child)) throw Error("重复模块");
            used.add(child);
          }
      }
    }
  }
  return layout;
}
