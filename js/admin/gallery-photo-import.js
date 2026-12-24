import { bindPhotoOrder } from "./photo-order.js";
import {bindFolders} from './folders.js';
import {
  artworkTitle, folderAlbumFields, isPhotoName, loadExifParser, photoHash, photoThumbnail,
  readFolderSelection, readPhotoDirectory, sortPhotos, summarizePhotoMetadata
} from "../lib/photo-import.js";

export function createPhotoImporter({ form, isSaving, onAlbumFieldsChange, onSelectionChange }) {
  const node = (id) => document.getElementById(id);
  const section = node("photoImport");
  const worksPanel = node("albumWorksPanel");
  const grid = node("photoGrid");
  const sort = node("photoSort");
  const directoryInput = node("photoDirectoryInput");
  const filesInput = node("photoFilesInput");
  const directoryButton = node("pickPhotoDirectory");
  const filesButton = node("pickPhotoFiles");
  const cancelButton = node("cancelPhotoImport");
  const progress = node("photoProgress");
  const bar = node("photoProgressBar");
  const progressLabel = node("photoProgressLabel");
  const note = node("photoDraftNote");
  const localCover = node("photoLocalCover");
  const dialog = node("photoPreviewDialog");
  const previewImage = node("photoPreviewImage");

  const folders=bindFolders(node("syncDirectory"),handle=>startBatch(()=>readPhotoDirectory(handle)),setMessage);
  const photos = [];
  const automatic = new Map();
  const touched = new Set();
  let nextIndex = 0;
  let activeBatch;
  let locked = false;
  let cover;
  let previewUrl;
  let nativeDirectory = typeof window.showDirectoryPicker === "function";

  function setMessage(message = "") {
    node("photoMessage").textContent = message;
  }

  function isBusy() {
    return Boolean(activeBatch);
  }

  function hasWork() {
    return Boolean(photos.length || activeBatch);
  }

  function syncControls() {
    const busy = isBusy();
    directoryButton.disabled = busy;
    filesButton.disabled = busy;
    grid.querySelectorAll("[data-photo-action=remove]").forEach((button) => {
      button.disabled = busy;
    });
    cancelButton.hidden = !busy;
    form.elements.category.disabled = busy;
    node("saveAlbum").disabled = busy;
    progress.hidden = !busy;
    const canPickDirectory = nativeDirectory || "webkitdirectory" in directoryInput;
    directoryButton.hidden = !canPickDirectory;
  }

  function setProgress(processed, total) {
    if (total == null) {
      bar.removeAttribute("value");
      progressLabel.textContent = "正在读取所选文件…";
    } else {
      bar.max = total;
      bar.value = processed;
      progressLabel.textContent = "已处理 " + processed + " / " + total + " 张";
    }
  }

  function applyFolder(name) {
    for (const [field, value] of Object.entries(folderAlbumFields(name))) {
      const input = form.elements[field];
      if (value && !input.value.trim() && !touched.has(field)) input.value = value;
    }
    onAlbumFieldsChange();
  }

  function updateCameraFields() {
    if(form.elements.category.value!=="photo")return;
    const fields=summarizePhotoMetadata(photos);
    if(photos.length){
      fields.camera_model ||= "Nikon Z 30";
      if(/Z\s*30/i.test(fields.camera_model))fields.lens ||= "NIKKOR Z DX 16–50mm f/3.5–6.3 VR";
      const date=photos.map(p=>p.metadata.DateTimeOriginal).filter(d=>d instanceof Date && Number.isFinite(+d)).sort((a,b)=>a-b)[0];
      if(date)fields.creation_date=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
    }
    for (const [field, value] of Object.entries(fields)) {
      const input = form.elements[field];
      if (touched.has(field) || (input.value && input.value !== automatic.get(field))) continue;
      input.value = value;
      automatic.set(field, value);
    }
  }

  function formatBytes(bytes) {
    const units = ["B", "KB", "MB", "GB"];
    let index = 0;
    while (bytes >= 1024 && index < units.length - 1) {
      bytes /= 1024;
      index += 1;
    }
    return new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 1 }).format(bytes) + " " + units[index];
  }

  function updateCover() {
    localCover.hidden = !cover;
    const image = localCover.querySelector("img");
    if (cover) {
      image.src = cover.thumbnailUrl;
      image.alt = cover.file.name;
    } else {
      image.removeAttribute("src");
      image.alt = "";
    }
    grid.querySelectorAll("[data-photo-action=cover]").forEach((button) => {
      const selected = button.dataset.hash === cover?.hash;
      button.setAttribute("aria-pressed", String(selected));
      button.textContent = selected ? "候选封面" : "设为封面";
    });
  }

  function makeButton(action, photo, text, className) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.photoAction = action;
    button.dataset.hash = photo.hash;
    button.className = className;
    button.textContent = text;
    return button;
  }

  function makeTile(photo) {
    const item = document.createElement("li");
    item.dataset.hash = photo.hash;
    const grip = makeButton("move", photo, "", "photo-grip");
    grip.title = "拖动排序，或按左右方向键调整";
    grip.setAttribute("aria-label", "调整顺序 " + photo.file.name);
    const preview = makeButton("preview", photo, "", "photo-tile-preview");
    preview.setAttribute("aria-label", "查看 " + photo.file.name);
    const img = document.createElement("img");
    img.draggable = false;
    img.src = photo.thumbnailUrl;
    img.alt = "";
    img.loading = "lazy";
    preview.append(img);

    const name = document.createElement("p");
    name.className = "photo-file-name";
    name.textContent = form.elements.category.value === "photo" ? photo.file.name : artworkTitle(photo.file);
    name.title = photo.file.name;

    const controls = document.createElement("div");
    controls.className = "photo-tile-actions";
    const select = makeButton("cover", photo, "设为封面", "photo-text-button");
    const remove = makeButton("remove", photo, "移除", "photo-text-button");
    remove.setAttribute("aria-label", "移除 " + photo.file.name);
    remove.disabled = isBusy();
    controls.append(select, remove);
    const status = document.createElement("span");
    status.className = "photo-job-status";
    status.textContent = "等待上传";
    status.dataset.job = photo.hash;
    item.append(preview, grip, name, controls, status);
    return item;
  }

  function numberTiles() {
    grid.querySelectorAll(".photo-grip").forEach((button, index) => {
      button.textContent = String(index + 1).padStart(2, "0");
    });
  }

  bindPhotoOrder(grid, () => photos.length > 1 && !locked && !isSaving() && !isBusy(), (from, to) => {
    const tiles = Array.from(grid.children);
    const start = tiles.indexOf(from);
    const end = tiles.indexOf(to);
    if (start < 0 || end < 0 || start === end) return;
    const ordered = sortPhotos(photos, sort.value);
    const [photo] = ordered.splice(start, 1);
    ordered.splice(end, 0, photo);
    photos.splice(0, photos.length, ...ordered);
    sort.value = "manual";
    const focused = from.contains(document.activeElement) && document.activeElement;
    grid.insertBefore(from, start < end ? to.nextElementSibling : to);
    numberTiles();
    if (focused) focused.focus({preventScroll:true});
    onSelectionChange();
  });

  function render() {
    const hasPhotos = photos.length > 0;
    filesButton.textContent = hasPhotos ? "继续添加" : "选择图片";
    const bytes = photos.reduce((sum, photo) => sum + photo.file.size, 0);
    node("photoImportSummary").hidden = !hasPhotos;
    node("photoBatchDetails").textContent = "已选 " + photos.length + " 张 · 原始文件 " + formatBytes(bytes);
    note.hidden = !hasPhotos;
    grid.replaceChildren(...sortPhotos(photos, sort.value).map(makeTile));
    numberTiles();
    updateCover();
    onSelectionChange();
  }

  async function chooseDirectory() {
    if (isSaving() || isBusy()) return;
    if (!nativeDirectory) {
      if ("webkitdirectory" in directoryInput) directoryInput.click();
      else filesInput.click();
      return;
    }
    await startBatch(async () => {
      let handle;
      try {
        handle = await window.showDirectoryPicker({ mode: "read" });
      } catch (error) {
        if (error.name === "AbortError") return null;
        nativeDirectory = false;
        throw new Error("无法使用系统文件夹选择。请重试选择文件夹，或选择多张照片。");
      }
      const selection=await readPhotoDirectory(handle);
      if(selection.entries.length)folders.choose(handle);
      return selection;
    });
  }

  async function startBatch(getSelection) {
    if (isSaving() || isBusy() || locked || section.hidden) return;
    const batch = { cancelled: false };
    activeBatch = batch;
    setMessage();
    setProgress(0);
    syncControls();
    const accepted = [];
    let duplicate = 0;
    let failed = 0;
    let noExif = 0;
    let unsupported = 0;

    try {
      const selection = await getSelection();
      if (!selection || batch !== activeBatch) return;
      const { entries, folderName } = selection;
      const entriesToRead = entries.filter((entry) => isPhotoName(entry.name));
      unsupported = entries.length - entriesToRead.length;
      if (!entriesToRead.length) {
        setMessage("没有找到可导入的 JPEG、PNG 或 WebP 照片。");
        return;
      }

      const parseExif = await loadExifParser().catch(() => null);
      const hashes = new Set(photos.map((photo) => photo.hash));
      setProgress(0, entriesToRead.length);
      for (const [index, entry] of entriesToRead.entries()) {
        if (batch.cancelled) break;
        try {
          const file = typeof entry.getFile === "function" ? await entry.getFile() : entry;
          const hash = await photoHash(file);
          if (batch.cancelled) break;
          if (hashes.has(hash)) {
            duplicate += 1;
          } else {
            const metadata = parseExif ? await parseExif(file).catch(() => ({})) : {};
            if (batch.cancelled) break;
            const { blob, width, height } = await photoThumbnail(file);
            if (batch.cancelled) break;
            accepted.push({ file, hash, metadata, width, height, blob });
            hashes.add(hash);
            if (!Object.keys(metadata).length) noExif += 1;
          }
        } catch {
          failed += 1;
        }
        if (batch.cancelled) break;
        setProgress(index + 1, entriesToRead.length);
        // Give input and layout a turn between full-size decodes.
        await new Promise((resolve) => setTimeout(resolve, 0));
      }

      if (activeBatch !== batch) return;
      if (accepted.length) {
        for (const { blob, ...photo } of accepted) {
          photos.push({ ...photo, index: nextIndex++, thumbnailUrl: URL.createObjectURL(blob) });
        }
        applyFolder(folderName);
        updateCameraFields();
        render();
      }
      const stats = [batch.cancelled ? "已取消，保留已读取的 " + accepted.length + " 张" : "已添加 " + accepted.length + " 张"];
      if (duplicate) stats.push("跳过 " + duplicate + " 张重复照片");
      if (failed) stats.push(failed + " 张无法读取");
      if (unsupported) stats.push("略过 " + unsupported + " 个不支持的文件");
      if (noExif && form.elements.category.value==="photo") stats.push(noExif + " 张未读到 EXIF");
      if (!parseExif) stats.push("EXIF 组件未加载");
      setMessage(stats.join(" · "));
    } catch (error) {
      if (activeBatch === batch) setMessage(error.message || "读取失败，请重新选择文件。");
    } finally {
      if (activeBatch === batch) {
        activeBatch = null;
        syncControls();
      }
    }
  }

  function releasePreview() {
    previewImage.removeAttribute("src");
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  function showPreview(photo) {
    releasePreview();
    previewUrl = URL.createObjectURL(photo.file);
    node("photoPreviewTitle").textContent = photo.file.name + " · " + photo.width + " × " + photo.height;
    previewImage.src = previewUrl;
    previewImage.alt = photo.file.name;
    dialog.showModal();
  }

  function removePhoto(photo) {
    photos.splice(photos.indexOf(photo), 1);
    if (cover === photo) cover = null;
    URL.revokeObjectURL(photo.thumbnailUrl);
    updateCameraFields();
    render();
    setMessage("已从待导入列表移除 " + photo.file.name);
  }

  function reset() {
    if (activeBatch) activeBatch.cancelled = true;
    activeBatch = null;
    locked = false;
    if (dialog.open) dialog.close();
    releasePreview();
    for (const photo of photos) URL.revokeObjectURL(photo.thumbnailUrl);
    photos.length = 0;
    cover = null;
    nextIndex = 0;
    automatic.clear();
    touched.clear();
    sort.value = "name";
    worksPanel.classList.remove("is-photo-dragging");
    if (!isSaving()) syncControls();
    render();
    setMessage();
  }

  form.elements.category.addEventListener("change", () => { updateCameraFields(); render(); });
  directoryButton.addEventListener("click", chooseDirectory);
  filesButton.addEventListener("click", () => filesInput.click());
  for (const input of [directoryInput, filesInput]) {
    input.addEventListener("change", () => {
      const files = Array.from(input.files);
      input.value = "";
      if (!files.length) return;
      startBatch(() => input === directoryInput ? readFolderSelection(files) : { entries: files, folderName: "" });
    });
  }
  cancelButton.addEventListener("click", () => {
    if (activeBatch) {
      activeBatch.cancelled = true;
      progressLabel.textContent = "正在停止读取…";
    }
  });
  sort.addEventListener("change", () => {
    if (sort.value === "manual") {
      const byHash = new Map(photos.map(photo => [photo.hash, photo]));
      const ordered = Array.from(grid.children, tile => byHash.get(tile.dataset.hash));
      photos.splice(0, photos.length, ...ordered);
    }
    render();
  });
  form.addEventListener("input", (event) => {
    if (event.target.name) touched.add(event.target.name);
  });
  node("closePhotoPreview").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", releasePreview);
  grid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-photo-action]");
    if (!button) return;
    const photo = photos.find((entry) => entry.hash === button.dataset.hash);
    if (!photo) return;
    if (button.dataset.photoAction === "preview") showPreview(photo);
    if (button.dataset.photoAction === "cover") {
      cover = cover === photo ? null : photo;
      updateCover();
    }
    if (button.dataset.photoAction === "remove") removePhoto(photo);
  });

  function canDrop(event) {
    return !section.hidden && Array.from(event.dataTransfer.types).includes("Files");
  }

  worksPanel.addEventListener("dragover", (event) => {
    if (!canDrop(event)) return;
    event.preventDefault();
    const disabled = isBusy() || isSaving();
    event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    worksPanel.classList.toggle("is-photo-dragging", !disabled);
  });
  worksPanel.addEventListener("dragleave", (event) => {
    if (!worksPanel.contains(event.relatedTarget)) worksPanel.classList.remove("is-photo-dragging");
  });
  worksPanel.addEventListener("drop", (event) => {
    if (!canDrop(event)) return;
    event.preventDefault();
    worksPanel.classList.remove("is-photo-dragging");
    const item=event.dataTransfer.items[0];
    if(item?.webkitGetAsEntry?.()?.isDirectory){
      if(!item.getAsFileSystemHandle){setMessage("请用选择文件夹导入。");return}
      if(event.dataTransfer.items.length!==1){setMessage("请每次拖入一个文件夹。");return}
      const handle=item.getAsFileSystemHandle();
      startBatch(async()=>{
        const folder=await handle;
        const selection=await readPhotoDirectory(folder);
        if(selection.entries.length)folders.choose(folder);
        return selection;
      });
      return;
    }
    const files = Array.from(event.dataTransfer.files);
    if (files.length) startBatch(() => ({ entries: files, folderName: "" }));
  });

  function lockBatch(value, published) {
    locked = value;
    for (const control of [directoryButton, filesButton, sort, form.elements.category]) {
      control.disabled = value;
    }
    grid.querySelectorAll("[data-photo-action]").forEach((control) => {
      const action = control.dataset.photoAction;
      if (action === "cover") control.hidden = Boolean(published);
      if (action !== "preview") control.disabled = value;
    });
    note.textContent = published ? "追加的照片默认隐藏，保留已发布封面。" : "保存时将上传到私有存储。";
  }

  function showCloudPreview(name, url) {
    releasePreview();
    node("photoPreviewTitle").textContent = name;
    previewImage.alt = name;
    previewImage.src = url;
    dialog.showModal();
  }

  return { folders, lockBatch, showCloudPreview, selection: () => ({ photos: sortPhotos(photos, sort.value), cover }),
    chooseDirectory, hasWork, isBusy, reset, setVisible(visible) { section.hidden = !visible; } };
}
