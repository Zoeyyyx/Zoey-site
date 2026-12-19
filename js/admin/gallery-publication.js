import { getSupabaseClient } from "../lib/supabase-client.js";
import { getAlbum, listAlbumWorks } from "../services/gallery-album-service.js";
import { pendingBatch } from "./gallery-upload.js";

export function galleryUrl(id, preview = false) {
  const url = new URL("../gallery.html", location.href);
  url.searchParams.set("album", id);
  if (preview) url.searchParams.set("preview", "1");
  return url.href;
}

function validPath(item, path) {
  if (!path?.trim()) return false;
  if (path.startsWith("albums/")) {
    return path.startsWith("albums/" + item.album_id + "/" + item.id + "/")
      && /\/(display|thumb)\.(jpg|png|webp)$/.test(path);
  }
  return /^(https?:\/\/|\.{0,2}\/|images\/|assets\/)/i.test(path);
}

async function verifyResources(selected) {
  const bucket = getSupabaseClient().storage.from("gallery-media");
  const paths = [...new Set(selected.flatMap((item) => [item.image_url, item.thumbnail_url]).filter((path) => path?.trim()))];
  async function check() {
    while (paths.length) {
      const path = paths.shift();
      if (path.startsWith("albums/")) {
        const { data, error } = await bucket.exists(path);
        if (error || !data) throw new Error("无法确认私有图片存在，请检查上传结果。");
      } else {
        const image = new Image();
        image.src = path;
        await image.decode();
      }
    }
  }
  await Promise.all([check(), check(), check()]);
}

function confirmSelection(album, members, recent) {
  const dialog = document.getElementById("publishDialog");
  const list = dialog.querySelector("[data-options]");
  const summary = dialog.querySelector("[data-summary]");
  const confirm = dialog.querySelector("[value=publish]");
  const initial = !album.is_published && !members.some((item) => item.is_published);
  list.replaceChildren();
  const options = members.map((item) => {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    const paths = [item.image_url, item.thumbnail_url].filter((path) => path?.trim());
    const valid = paths.length > 0 && paths.every((path) => validPath(item, path));
    const cover = album.cover_item_id === item.id;
    box.checked = valid && (cover || item.is_published || recent?.has(item.id) || initial);
    box.disabled = cover || !valid;
    label.append(box, item.title + (cover ? "（封面）" : valid ? "" : "（缺少图片）"));
    list.append(label);
    return { box, item };
  });
  const selected = () => options.filter(({ box }) => box.checked).map(({ item }) => item);
  function update() {
    const visible = selected();
    summary.textContent = "「" + album.title + "」将公开 " + visible.length + " / " + members.length + " 张作品";
    confirm.disabled = !visible.some((item) => item.id === album.cover_item_id);
  }
  list.onchange = update;
  update();
  dialog.returnValue = "";
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.onclose = () => resolve(dialog.returnValue === "publish" ? selected() : null);
  });
}

export async function changePublication(context, publish) {
  const { record } = context;
  const [album, members] = await Promise.all([getAlbum(record.id), listAlbumWorks(record.id)]);
  if (!album || album.updated_at !== record.updated_at) throw new Error("画册已变化，请重新打开后核对。");
  let visible = members.filter((item) => item.is_published);
  if (publish) {
    if (pendingBatch(album.id)) throw new Error("请先完成上传或清理未入库的文件。");
    if (!album.title.trim() || !["photo", "drawing"].includes(album.category)) throw new Error("请完善画册名称和分类。");
    const cover = members.find((item) => item.id === album.cover_item_id);
    if (!cover || ![cover.image_url, cover.thumbnail_url].some((path) => validPath(cover, path))) {
      throw new Error("请先保存作品并设置有效的册内封面。");
    }
    visible = await confirmSelection(album, members, context.recent);
    if (!visible) return;
    await verifyResources(visible);
  } else if (!confirm("确定撤回「" + album.title + "」的发布？")) return;

  const latest = await getAlbum(album.id);
  if (latest?.updated_at !== album.updated_at || (publish && pendingBatch(album.id))) {
    throw new Error("画册状态已变化，请重新核对后操作。");
  }
  const { error } = await getSupabaseClient().rpc("save_gallery_album_members", {
    p_album_id: album.id,
    p_order: members.map((item) => item.id),
    p_visible: visible.map((item) => item.id),
    p_cover: album.cover_item_id,
    p_publish: publish,
    p_manual_order: null
  });
  if (error) throw error;
  const [saved, rows] = await Promise.all([getAlbum(album.id), listAlbumWorks(album.id)]);
  if (saved?.is_published !== publish || saved.cover_item_id !== album.cover_item_id ||
      rows.length !== members.length || rows.some((row, index) => row.id !== members[index].id ||
      row.is_published !== visible.some((item) => item.id === row.id))) {
    throw new Error("发布状态核对失败，请刷新查看。");
  }
  return { saved, rows };
}
