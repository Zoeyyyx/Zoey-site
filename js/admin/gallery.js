import { bootstrapAdminPage, setAdminNotice } from "./shared.js";
import { signOutCurrentUser } from "../lib/auth.js";
import { escapeHtml, formatDate } from "../lib/utils.js";
import {
  albumFields, cameraFields, listAdminAlbums, listAlbumWorks, listUnassignedWorks, saveAlbum, getAlbum
} from "../services/gallery-album-service.js";
import { deleteGalleryItem, saveGalleryItem } from "../services/gallery-service.js";
import { STORAGE_BUCKETS, uploadPublicAsset } from "../services/storage.js";
import { createPhotoImporter } from "./gallery-photo-import.js";
import { changePublication, galleryUrl } from "./gallery-publication.js";
import { displayLink, signThumbnails, verifyPrivateBucket } from "../services/gallery-media.js";
import { createBatch, runBatch, discardIncomplete, pendingBatch } from "./gallery-upload.js";

const byId = (id) => document.getElementById(id);
const main = document.querySelector(".gallery-admin");
const albumForm = byId("albumForm");
const itemForm = byId("itemForm");
const heading = byId("galleryHeading");
const back = byId("galleryBack");
const albumsList = byId("albumList");
const itemsList = byId("itemList");
const photoFields = byId("photoFields");
const coverPreview = byId("albumCover");
const itemPreview = byId("itemPreview");
const memberList = byId("albumMembers");
const categoryAliases = new Map([
  ["摄影", "photo"], ["画画", "drawing"], ["绘画", "drawing"], ["杂项", "misc"]
]);
const categoryLabels = { photo: "摄影", drawing: "绘画", misc: "杂项" };
const normalizeCategory = (value) => categoryAliases.get(value) || value;
const categoryLabel = (value) => categoryLabels[normalizeCategory(value)] || value || "—";
const stateLabel = (record) => record?.is_published ? "已发布" : "草稿";
const workCount = (album) => album?.members?.[0]?.count ?? 0;
const itemDate = (item) => item.creation_date || formatDate(item.publish_date) || "—";

let albums = null;
let items = null;
let tab = "albums";
let editor = null;
let saving = false;
const unavailableImages = new Map();
const photoImport = createPhotoImporter({
  form: albumForm,
  isSaving: () => saving,
  onAlbumFieldsChange: checkDuplicateAlbum,
  onSelectionChange: syncUploadControls
});

function checkDuplicateAlbum() {
  const normalize = (value) => value?.trim().normalize("NFKC").toLocaleLowerCase();
  const title = normalize(albumForm.elements.title.value);
  const date = albumForm.elements.creation_date.value;
  const duplicate = title && albumForm.elements.category.value === "photo" && albums?.find((album) =>
    album.category === "photo" && album.id !== editor?.record?.id && normalize(album.title) === title
    && (!date || !album.creation_date || date === album.creation_date));
  byId("photoDuplicateAlbum").textContent = duplicate
    ? "已有可能重复的摄影画册「" + duplicate.title + "」，可返回画册列表查看。"
    : "";
}

function imageSources(record) {
  const sources = new Set();
  for (const value of [record?.thumbnail_url, record?.image_url]) {
    if (!value?.trim()) continue;
    try {
      const url = new URL(value.trim(), document.baseURI);
      if (["http:", "https:"].includes(url.protocol)) sources.add(url.href);
    } catch {
      // Malformed legacy URLs use the same placeholder as empty URLs.
    }
  }
  return [...sources];
}

function missingImage(record) {
  const sources = imageSources(record);
  return !sources.length || unavailableImages.get(record.id) === sources.join("\n");
}

function preview(record, placeholder = "缺少图片", onMissing) {
  const frame = document.createElement("div");
  frame.className = "gallery-thumb";
  const label = document.createElement("span");
  frame.append(label);

  const sources = imageSources(record);
  const canLoad = sources.length && !missingImage(record);
  label.textContent = canLoad ? "加载中…" : placeholder;
  if (canLoad) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    let index = 0;
    img.addEventListener("error", () => {
      index += 1;
      if (index < sources.length) {
        img.src = sources[index];
      } else {
        img.remove();
        label.textContent = placeholder;
        onMissing?.(sources.join("\n"));
      }
    });
    img.addEventListener("load", () => {
      label.hidden = true;
      img.classList.add("is-loaded");
    });
    frame.append(img);
    img.src = sources[index];
  }
  return frame;
}

function attachPreview(container, record, placeholder, onMissing) {
  const frame = preview(record, placeholder, onMissing);
  container.replaceChildren(frame);
}

function renderRows(root, rows, template) {
  const list = document.createElement("ul");
  list.className = "gallery-rows";
  for (const row of rows) {
    const li = document.createElement("li");
    li.innerHTML = template(row);
    list.append(li);
  }
  root.replaceChildren(list);
  return list.children;
}

async function renderAlbums() {
  const category = byId("albumCategory").value;
  const status = byId("albumStatus").value;
  const search = byId("albumSearch").value.trim().toLocaleLowerCase();

  if (!albums) return;
  if (!albums.length) {
    albumsList.innerHTML = '<div class="gallery-empty"><p>还没有画册</p><button type="button" data-action="new-album" class="admin-secondary-button">新建画册</button></div>';
    return;
  }

  const visible = albums.filter((album) =>
    (!category || album.category === category)
    && (!status || album.is_published === (status === "published"))
    && album.title.toLocaleLowerCase().includes(search));

  if (!visible.length) {
    albumsList.innerHTML = '<p class="gallery-empty">没有符合条件的画册</p>';
    return;
  }

  const rows = renderRows(albumsList, visible, (album) => {
    const series = [album.series_name, album.series_number].filter(Boolean).join(" · ");
    return `
      <div data-thumb></div>
      <div class="gallery-row-name"><strong>${escapeHtml(album.title)}</strong><span>${escapeHtml(series || "无系列")}</span></div>
      <span>${escapeHtml(categoryLabel(album.category))}</span>
      <span>${escapeHtml(album.creation_date || "—")}</span>
      <span>${workCount(album)} 件作品</span>
      <span class="gallery-state ${album.is_published ? "is-published" : ""}">${stateLabel(album)}</span>
      <div class="album-links">
        <button type="button" data-action="edit-album" data-id="${escapeHtml(album.id)}">编辑</button>
        <a target="_blank" rel="noopener" href="${escapeHtml(galleryUrl(album.id, true))}">预览画册</a>
      </div>`;
  });
  try {
    const covers = await signThumbnails(visible.map((album) => album.cover));
    covers.forEach((cover, index) => attachPreview(rows[index].querySelector("[data-thumb]"), cover, "无封面"));
  } catch {
    setAdminNotice("封面读取失败，请检查私有存储读取权限。", "error");
  }
}

function renderItems() {
  const filter = byId("itemFilter").value;
  if (!items) return;
  const visible = items.filter((item) => {
    if (filter === "missing") return missingImage(item);
    return !filter || normalizeCategory(item.category) === filter;
  });

  if (!visible.length) {
    itemsList.innerHTML = '<p class="gallery-empty">没有符合条件的未归类作品</p>';
    return;
  }

  const rows = renderRows(itemsList, visible, (item) => `
    <div data-thumb></div>
    <div class="gallery-row-name"><strong>${escapeHtml(item.title || "未命名作品")}</strong></div>
    <span>${escapeHtml(categoryLabel(item.category))}</span>
    <span>${escapeHtml(itemDate(item))}</span>
    <span data-image-state>${missingImage(item) ? "缺少图片" : "有图片"}</span>
    <span class="gallery-state ${item.is_published ? "is-published" : ""}">${stateLabel(item)}</span>
    <button type="button" data-action="edit-item" data-id="${escapeHtml(item.id)}">编辑</button>`);

  visible.forEach((item, index) => {
    const row = rows[index];
    attachPreview(row.querySelector("[data-thumb]"), item, "缺少图片", (sources) => {
      unavailableImages.set(item.id, sources);
      row.querySelector("[data-image-state]").textContent = "缺少图片";
    });
  });
}

function selectTab(nextTab) {
  tab = nextTab;
  byId("albumPanel").hidden = tab !== "albums";
  byId("itemPanel").hidden = tab !== "items";
  main.querySelectorAll("[data-tab]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset.tab === tab));
  });
  if (tab === "albums") renderAlbums();
  else renderItems();
}

function setCounts() {
  byId("albumCount").textContent = albums?.length ?? "—";
  byId("itemCount").textContent = items?.length ?? "—";
}

function showView(title, kind) {
  heading.textContent = title;
  byId("galleryIndex").hidden = Boolean(kind);
  byId("galleryActions").hidden = Boolean(kind);
  back.hidden = !kind;
  back.textContent = kind === "album" ? "返回画册列表" : "返回列表";
  albumForm.hidden = kind !== "album";
  itemForm.hidden = kind !== "item";
  heading.focus();
  window.scrollTo(0, 0);
}

function feedback(kind, message = "", type = "") {
  const node = byId(kind === "album" ? "albumFeedback" : "itemFeedback");
  node.textContent = message;
  node.dataset.type = type;
}

function snapshot(form) {
  return JSON.stringify(Array.from(new FormData(form), ([name, value]) => [
    name, value instanceof File ? [value.name, value.size, value.lastModified] : value
  ]));
}

function hasUnsavedChanges() {
  return editor && (photoImport.hasWork() || snapshot(editor.form) !== editor.original);
}

function discardEditor() {
  photoImport.reset();
  editor = null;
}

function abandonMessage(action) {
  return photoImport.hasWork() ? "本地照片列表不会保存，确定" + action + "吗？" : "有未保存的修改，确定" + action + "吗？";
}

function returnToIndex() {
  if (saving || (hasUnsavedChanges() && !window.confirm(abandonMessage("返回列表")))) return;
  discardEditor();
  setAdminNotice("");
  showView("视觉管理");
  selectTab(tab);
}

function updatePhotoFields() {
  const isPhoto = albumForm.elements.category.value === "photo";
  photoFields.hidden = !isPhoto;
  photoImport.setVisible(isPhoto);
  checkDuplicateAlbum();
}

async function updateAlbumSummary(album) {
  byId("albumState").textContent = stateLabel(album);
  byId("albumWorkCount").textContent = workCount(album);
  byId("albumOrder").textContent = album?.sort_order ?? "未设置";
  syncUploadControls();
  const context = editor;
  coverPreview.replaceChildren();
  try {
    const [cover] = await signThumbnails([album?.cover]);
    if (context === editor && context.record === album) attachPreview(coverPreview, cover, "未设置封面");
  } catch {
    if (context === editor) coverPreview.textContent = "封面读取失败";
  }
}

async function openAlbum(album) {
  const context = { kind: "album", form: albumForm, record: album };
  editor = context;
  photoImport.reset();
  byId("uploadPanel").hidden = true;
  byId("pendingRecovery").hidden = !album || !pendingBatch(album.id);
  albumForm.reset();
  for (const name of [...albumFields, ...cameraFields]) {
    albumForm.elements[name].value = album?.[name] ?? (name === "category" ? "photo" : "");
  }

  context.original = snapshot(albumForm);
  updatePhotoFields();
  updateAlbumSummary(album);
  feedback("album");
  setAdminNotice("");
  showView(album ? "编辑画册" : "新建画册", "album");
  byId("memberCount").textContent = "已入册 " + workCount(album);
  memberList.classList.toggle("is-empty", !album);
  memberList.textContent = album ? "正在读取画册作品…" : "还没有作品";

  if (!album) return;
  try {
    const members = await listAlbumWorks(album.id);
    if (editor !== context || context.updated) return;
    await renderMembers(context, members);
  } catch {
    if (editor === context && !context.updated) memberList.textContent = "画册作品读取失败，请重新打开。";
  }
}

async function renderMembers(context, members) {
  const revision = context.membersRevision = (context.membersRevision || 0) + 1;
  const previews = await signThumbnails(members);
  if (context !== editor || context.membersRevision !== revision) return;
  byId("memberCount").textContent = "已入册 " + members.length;
  byId("albumWorkCount").textContent = members.length;
  memberList.classList.toggle("is-empty", members.length === 0);
  if (!members.length) {
    memberList.textContent = "还没有作品";
    return;
  }
  const rows = renderRows(memberList, members, (item) => `
    <div data-thumb></div>
    <strong>${escapeHtml(item.title || "未命名作品")}</strong>
    <span>${escapeHtml(itemDate(item))}</span>
    <span class="gallery-state ${item.is_published ? "is-published" : ""}">${stateLabel(item)}</span>`);
  members.forEach((item, index) => {
    const thumb = rows[index].querySelector("[data-thumb]");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "photo-cloud-preview";
    button.setAttribute("aria-label", "查看高清图 " + item.title);
    attachPreview(button, previews[index]);
    thumb.append(button);
    button.addEventListener("click", async () => {
      try {
        const url = await displayLink(item);
        if (editor === context) photoImport.showCloudPreview(item.title, url);
      } catch (error) {
        feedback("album", "高清图读取失败。" + error.message, "error");
      }
    });
  });
}

function localDateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

function openItem(record) {
  editor = { kind: "item", form: itemForm, record };
  itemForm.reset();
  for (const name of ["title", "description", "sort_order"]) {
    itemForm.elements[name].value = record?.[name] ?? "";
  }
  const category = normalizeCategory(record?.category);
  itemForm.elements.category.value = record ? (categoryLabels[category] ? category : "misc") : "drawing";
  itemForm.elements.publish_date.value = localDateTime(record?.publish_date);
  itemForm.elements.is_published.checked = Boolean(record?.is_published);
  byId("deleteItem").hidden = !record;
  attachPreview(itemPreview, record, record ? "缺少图片" : "尚未选择图片");
  editor.original = snapshot(itemForm);
  feedback("item");
  setAdminNotice("");
  showView(record ? "编辑作品" : "添加绘画", "item");
}

function setSaving(form, busy) {
  saving = busy;
  back.disabled = busy;
  byId("adminSignOut").disabled = busy;
  for (const control of form.elements) control.disabled = busy;
  form.setAttribute("aria-busy", String(busy));
}

function mergeRecord(records, record) {
  return [...(records ?? []).filter((entry) => entry.id !== record.id), record];
}

function compareOrder(left, right) {
  return (left.sort_order ?? Infinity) - (right.sort_order ?? Infinity);
}

function rememberAlbum(context, record) {
  albums = mergeRecord(albums, record).sort((left, right) =>
    compareOrder(left, right)
    || (right.creation_date || "").localeCompare(left.creation_date || "")
    || left.id.localeCompare(right.id));
  context.record = record;
  updateAlbumSummary(record);
  heading.textContent = "编辑画册";
  setCounts();
}

function syncUploadControls() {
  if (editor?.kind !== "album" || saving) return;
  const { record, batch } = editor;
  const { photos } = photoImport.selection();
  const button = byId("saveAlbum");
  byId("publishAlbum").hidden = !record;
  byId("publishAlbum").textContent = record?.is_published ? "更新公开作品" : "正式发布";
  byId("withdrawAlbum").hidden = !record?.is_published;
  byId("visitAlbum").hidden = !record?.is_published;
  if (record?.is_published) byId("visitAlbum").href = galleryUrl(record.id);
  syncPreview();
  photoImport.lockBatch(Boolean(batch), record?.is_published);
  if (batch) button.textContent = batch.finalizing ? "重试保存封面和顺序" : batch.cancelled ? "继续上传" : "重试失败的照片";
  else if (photos.length) button.textContent = (record ? "保存并追加" : "保存并上传") + "（" + photos.length + "张）";
  else button.textContent = record?.is_published || workCount(record) ? "保存修改" : "保存草稿";
}

function reportBatch(batch) {
  const total = batch.jobs.length;
  const count = (state) => batch.jobs.filter((job) => job.state === state).length;
  const completed = count("已完成");
  const waiting = count("等待");
  const failed = count("失败");
  const processing = total - completed - waiting - failed;
  byId("uploadPanel").hidden = false;
  byId("uploadMeter").max = total;
  byId("uploadMeter").value = completed;
  byId("cancelUpload").disabled = batch.cancelled || batch.finalizing || !saving;
  byId("cancelUpload").hidden = !saving || batch.finalizing;
  const label = batch.finalizing ? "正在核对顺序和封面" : batch.cancelled ? "正在完成当前照片" : "正在上传 " + (total - waiting) + "/" + total;
  if (saving) byId("saveAlbum").textContent = label;
  byId("uploadStatus").textContent = (saving ? label + " · " : "") +
    "已完成 " + completed + " 张 · 处理中 " + processing + " 张 · 等待 " + waiting + " 张 · 失败 " + failed + " 张";
  for (const job of batch.jobs) {
    if (!job.photo) continue;
    const status = document.querySelector('[data-job="' + job.photo.hash + '"]');
    if (!status) continue;
    status.textContent = job.error || job.state;
    if (!saving && job.error) {
      const retry = document.createElement("button");
      retry.type = "submit";
      retry.className = "photo-text-button";
      retry.dataset.retryId = job.id;
      retry.textContent = "重试此张";
      status.append(retry);
    }
  }
}

byId("cancelUpload").addEventListener("click", () => {
  if (!editor?.batch) return;
  editor.batch.cancelled = true;
  reportBatch(editor.batch);
});

byId("discardUpload").addEventListener("click", async () => {
  if (saving || !editor?.record || !confirm("清理上次未入库的私有文件？已入册照片会保留。")) return;
  const context = editor;
  setSaving(albumForm, true);
  try {
    await discardIncomplete(context.record.id);
    byId("pendingRecovery").hidden = true;
  } catch (error) {
    feedback("album", "清理失败。" + error.message, "error");
  } finally {
    setSaving(albumForm, false);
    syncUploadControls();
  }
});

async function submitAlbum(context, values, retryId) {
  const { photos, cover } = photoImport.selection();
  if (photos.length) await verifyPrivateBucket();
  if (!context.record && context.creationId) context.record = await getAlbum(context.creationId);
  if (!context.record) context.creationId ??= crypto.randomUUID();
  const record = await saveAlbum(context.record?.id, values, context.creationId);
  rememberAlbum(context, record);
  if (!photos.length) {
    feedback("album", record.is_published || workCount(record) ? "画册修改已保存。" : "草稿已保存。", "success");
    return;
  }
  context.batch ??= await createBatch(record, photos, cover);
  const batch = context.batch;
  batch.cancelled = false;
  batch.finalizing = false;
  byId("pendingRecovery").hidden = true;
  const result = await runBatch(batch, record, () => reportBatch(batch), retryId);
  if (!result) {
    const done = batch.jobs.filter((job) => job.state === "已完成").length;
    const failed = batch.jobs.filter((job) => job.state === "失败").length;
    feedback("album", (batch.cancelled ? "已取消剩余上传。" : "") + "已入库 " + done + " 张，失败 " + failed + " 张。可继续重试。", "error");
    return;
  }
  context.batch = null;
  context.recent ??= new Set();
  for (const job of batch.jobs) if (job.uploaded) context.recent.add(job.id);
  context.updated = true;
  byId("uploadPanel").hidden = true;
  photoImport.reset();
  rememberAlbum(context, result.album);
  try {
    await renderMembers(context, result.rows);
    const uploaded = batch.jobs.filter((job) => job.uploaded).length;
    const skipped = batch.jobs.length - uploaded;
    const summary = [uploaded && uploaded + "张照片上传成功", skipped && skipped + "张已入册"].filter(Boolean);
    feedback("album", "画册已保存，" + summary.join("，") + "。", "success");
  } catch {
    feedback("album", "作品已入库，缩略图读取失败。请重新打开画册。", "error");
  }
}

async function submitItem(context, values) {
  const record = context.record;
  const file = values.image_file;
  let imageUrl = record?.image_url || "";
  let thumbnailUrl = record?.thumbnail_url || null;
  if (file.size || file.name) {
    context.upload ??= await uploadPublicAsset({
      bucket: STORAGE_BUCKETS.images, file, folder: "gallery", baseName: values.title
    });
    imageUrl = context.upload.url;
    thumbnailUrl = imageUrl;
  }

  const publishDate = values.publish_date;
  const saved = await saveGalleryItem({
    id: record?.id,
    title: values.title,
    description: values.description.trim(),
    category: values.category,
    publish_date: record && publishDate === localDateTime(record.publish_date)
      ? record.publish_date
      : publishDate ? new Date(publishDate).toISOString() : new Date().toISOString(),
    sort_order: values.sort_order,
    is_published: values.is_published === "on",
    image_url: imageUrl,
    thumbnail_url: thumbnailUrl
  });
  unavailableImages.delete(saved.id);
  if (saved.album_id == null) {
    items = mergeRecord(items, saved).sort((left, right) =>
      compareOrder(left, right) || new Date(right.publish_date) - new Date(left.publish_date));
  } else {
    items = items?.filter((item) => item.id !== saved.id);
  }
  context.record = saved;
  context.upload = null;
  itemForm.elements.image_file.value = "";
  itemForm.elements.publish_date.value = localDateTime(saved.publish_date);
  attachPreview(itemPreview, saved, "缺少图片");
  byId("deleteItem").hidden = false;
  heading.textContent = "编辑作品";
  setCounts();
  feedback("item", "作品已保存。", "success");
}

function syncPreview() {
  if (editor?.kind !== "album") return;
  byId("previewAlbum").textContent = !editor.record || hasUnsavedChanges() ? "保存并预览" : "预览画册";
}

albumForm.addEventListener("input", syncPreview);
for (const id of ["publishAlbum", "withdrawAlbum"]) {
  byId(id).addEventListener("click", async () => {
    const context = editor;
    if (saving || !context?.record) return;
    if (hasUnsavedChanges() || context.batch) {
      feedback("album", "请先保存修改并完成上传。", "error");
      return;
    }
    const publish = id === "publishAlbum";
    setSaving(albumForm, true);
    feedback("album", "正在核对画册…");
    try {
      const result = await changePublication(context, publish);
      if (!result) return feedback("album");
      context.recent = null;
      context.updated = true;
      rememberAlbum(context, result.saved);
      await renderMembers(context, result.rows);
      feedback("album", publish ? "画册已发布。" : "已撤回发布。", "success");
    } catch (error) {
      feedback("album", error.message || "操作失败，请重新核对。", "error");
    } finally {
      setSaving(albumForm, false);
      syncUploadControls();
    }
  });
}

async function submit(event) {
  event.preventDefault();
  if (saving || photoImport.isBusy() || editor?.form !== event.currentTarget) return;
  const context = editor;
  const values = Object.fromEntries(new FormData(context.form));
  if (context.batch) values.category = "photo";
  values.title = values.title.trim();
  if (!values.title) {
    feedback(context.kind, "请输入标题。", "error");
    context.form.elements.title.focus();
    return;
  }

  let preview;
  if (event.submitter === byId("previewAlbum")) {
    if (context.record && !hasUnsavedChanges()) {
      window.open(galleryUrl(context.record.id, true), "_blank", "noopener");
      return;
    }
    preview = window.open("about:blank", "_blank");
    if (!preview) return feedback("album", "请允许打开预览标签页。", "error");
    preview.opener = null;
    preview.document.body.textContent = "正在保存画册…";
  }
  feedback(context.kind, "正在保存…");
  setSaving(context.form, true);
  let saved = false;
  try {
    if (context.kind === "album") await submitAlbum(context, values, event.submitter?.dataset.retryId);
    else await submitItem(context, values);
    saved = true;
  } catch (error) {
    feedback(context.kind, (context.batch?.finalizing ? "作品已入库，封面或排序核对失败。" : "保存失败。 ") + (error.message || "请稍后再试。"), "error");
  } finally {
    setSaving(context.form, false);
    if (context.kind === "album") {
      syncUploadControls();
      if (context.batch) reportBatch(context.batch);
    }
    if (saved) context.original = snapshot(context.form);
    syncPreview();
    if (preview && !preview.closed) {
      if (saved && !context.batch) preview.location.replace(galleryUrl(context.record.id, true));
      else preview.close();
    }
  }
}

async function removeItem() {
  if (saving || !editor?.record || !window.confirm("确定删除这条视觉作品吗？")) return;
  const context = editor;
  setSaving(itemForm, true);
  feedback("item", "正在删除…");
  try {
    await deleteGalleryItem(context.record.id);
    items = items?.filter((item) => item.id !== context.record.id);
    setCounts();
    editor = null;
    showView("视觉管理");
    selectTab("items");
    setAdminNotice("视觉作品已删除。", "success");
  } catch (error) {
    feedback("item", "删除失败。 " + (error.message || "请稍后再试。"), "error");
  } finally {
    setSaving(itemForm, false);
  }
}

main.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.tab) selectTab(button.dataset.tab);
  const { action, id } = button.dataset;
  if (action === "back") returnToIndex();
  if (action === "new-album") openAlbum();
  if (action === "import-photos") {
    openAlbum();
    photoImport.chooseDirectory();
  }
  if (action === "new-drawing") openItem();
  if (action === "edit-album") openAlbum(albums.find((album) => album.id === id));
  if (action === "edit-item") openItem(items.find((item) => item.id === id));
});

for (const id of ["albumCategory", "albumStatus", "albumSearch"]) {
  byId(id).addEventListener("input", renderAlbums);
}
byId("itemFilter").addEventListener("change", renderItems);
albumForm.elements.category.addEventListener("change", () => {
  if (albumForm.elements.category.value !== "photo" && photoImport.hasWork()) {
    if (!window.confirm("切换到绘画会清空本地照片列表，确定切换吗？")) {
      albumForm.elements.category.value = "photo";
      return;
    }
    photoImport.reset();
  }
  updatePhotoFields();
});
albumForm.elements.title.addEventListener("input", checkDuplicateAlbum);
albumForm.elements.creation_date.addEventListener("input", checkDuplicateAlbum);
itemForm.elements.image_file.addEventListener("change", () => { editor.upload = null; });
albumForm.addEventListener("submit", submit);
itemForm.addEventListener("submit", submit);
byId("deleteItem").addEventListener("click", removeItem);

window.addEventListener("beforeunload", (event) => {
  if (!saving && !hasUnsavedChanges()) return;
  event.preventDefault();
  event.returnValue = "";
});

byId("adminSignOut").addEventListener("click", async (event) => {
  if (!hasUnsavedChanges()) return;
  event.stopImmediatePropagation();
  if (!window.confirm(abandonMessage("退出"))) return;
  const button = event.currentTarget;
  const context = editor;
  button.disabled = true;
  try {
    await signOutCurrentUser();
    discardEditor();
    window.location.href = "login.html";
  } catch {
    button.disabled = false;
    if (editor === context) feedback(context.kind, "退出失败，请稍后再试。", "error");
  }
}, { capture: true });

async function init() {
  try {
    if (!await bootstrapAdminPage()) return;
  } catch {
    setAdminNotice("管理员身份验证失败，请检查连接后刷新。", "error");
    return;
  }

  setAdminNotice("正在读取画册和未归类作品…");
  const [albumResult, itemResult] = await Promise.allSettled([listAdminAlbums(), listUnassignedWorks()]);
  if (albumResult.status === "fulfilled") albums = albumResult.value;
  else albumsList.textContent = "画册读取失败，请刷新后重试。";
  if (itemResult.status === "fulfilled") items = itemResult.value;
  else itemsList.textContent = "未归类作品读取失败，请刷新后重试。";

  setCounts();
  setAdminNotice("");
  byId("galleryActions").hidden = false;
  byId("galleryIndex").hidden = false;
  selectTab("albums");
}

init();
