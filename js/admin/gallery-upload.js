import { artworkTitle } from "../lib/photo-import.js";
import { prepareImages } from "../lib/gallery-image.js";
import { putMedia, cleanupMedia, recoverPair } from "../services/gallery-media.js";
import { getAlbum, listAlbumWorks, insertPhoto, savePhotoOrder } from "../services/gallery-album-service.js";

// Deterministic UUID per album and original SHA-256. Identical names are independent.
async function itemId(albumId, hash) {
  const input = new TextEncoder().encode(albumId + "/" + hash);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", input));
  digest[6] = (digest[6] & 15) | 128;
  digest[8] = (digest[8] & 63) | 128;
  const hex = Array.from(digest.slice(0, 16), (value) => value.toString(16).padStart(2, "0")).join("");
  return hex.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5");
}

function captureDate(photo, fallback) {
  const date = photo.metadata.DateTimeOriginal;
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return fallback || null;
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((part) => String(part).padStart(2, "0")).join("-");
}

function checkpointKey(albumId) {
  return "zoey:pending-photos:" + albumId;
}

export function pendingBatch(albumId) {
  try {
    return JSON.parse(localStorage.getItem(checkpointKey(albumId)));
  } catch {
    return null;
  }
}

function checkpoint(batch) {
  // Never store file contents, filenames or signed links in the recovery log.
  const jobs = batch.jobs.map(({ id, position, display, thumb }) => ({ id, position, display, thumb }));
  try {
    localStorage.setItem(checkpointKey(batch.albumId), JSON.stringify({ jobs, coverId: batch.coverId }));
  } catch {
    // Stable paths and member IDs still allow recovery after re-selection.
  }
}

export async function discardIncomplete(albumId) {
  const pending = pendingBatch(albumId);
  if (!pending) return;
  const members = await listAlbumWorks(albumId);
  const ids = new Set(members.map((item) => item.id));
  const abandoned = pending.jobs.filter((job) => !ids.has(job.id));
  for (const job of abandoned) {
    if (!/^[0-9a-f-]{36}$/.test(job.id)) continue;
    const pair = await recoverPair("albums/" + albumId + "/" + job.id);
    await cleanupMedia(Object.values(pair));
  }
  localStorage.removeItem(checkpointKey(albumId));
}

export async function createBatch(album, photos, cover) {
  const members = await listAlbumWorks(album.id);
  const previous = pendingBatch(album.id);
  const jobs = [];
  let position = Math.max(0, ...members.map((item) => item.album_position || 0),
    ...(previous?.jobs || []).map((job) => job.position));
  for (const photo of photos) {
    const id = await itemId(album.id, photo.hash);
    const saved = previous?.jobs.find((entry) => entry.id === id);
    jobs.push({ id, photo, recover: Boolean(saved), position: saved?.position ?? ++position, state: "等待" });
  }
  const missing = previous?.jobs.filter((job) => !jobs.some((entry) => entry.id === job.id));
  for (const job of missing || []) {
    if (!members.some((member) => member.id === job.id)) {
      throw new Error("上次上传尚未完成，请重新选择原批次照片，或清理未完成的上传。");
    }
    jobs.push({ ...job, state: "已完成" });
  }
  const selected = jobs.find((job) => job.photo && job.photo === cover);
  const batch = {
    albumId: album.id, jobs, cancelled: false,
    coverId: album.is_published ? album.cover_item_id : selected?.id || previous?.coverId || album.cover_item_id
  };
  return batch;
}

async function saveOne(batch, job, album, report) {
  const { photo, id, position } = job;
  const folder = "albums/" + album.id + "/" + id;
  job.error = "";
  try {
    job.state = "处理中";
    report();
    if (job.recover) {
      Object.assign(job, await recoverPair(folder));
      job.recover = false;
    }
    if (!job.thumb || !job.display) {
      const images = await prepareImages(photo.file);
      job.state = "上传中";
      report();
      if (!job.display) {
        job.display = await putMedia(folder, "display", images.display);
        checkpoint(batch);
      }
      if (!job.thumb) {
        job.thumb = await putMedia(folder, "thumb", images.thumb);
        checkpoint(batch);
      }
    }
    await insertPhoto({
      id, album_id: album.id, album_position: position, category: album.category,
      title: album.category === "photo" ? photo.file.name.replace(/\.[^.]+$/, "") : artworkTitle(photo.file),
      description: "",
      creation_date: captureDate(photo, album.creation_date), is_published: false,
      image_url: job.display, thumbnail_url: job.thumb
    });
    job.state = "已完成";
    job.uploaded = true;
  } catch (error) {
    const stage = job.thumb ? "文件已上传，入库失败" : job.display ? "高清图已上传，缩略图失败"
      : job.state === "处理中" ? "图片处理失败" : "高清图上传失败";
    job.state = "失败";
    job.error = stage + " · " + error.message;
  }
  report();
}

export async function runBatch(batch, album, report, retryId) {
  const existing = await listAlbumWorks(album.id);
  const byId = new Map(existing.map((item) => [item.id, item]));
  const used = new Set(existing.map((item) => item.album_position));
  let last = Math.max(0, ...existing.map((item) => item.album_position || 0), ...batch.jobs.map((job) => job.position));
  for (const job of batch.jobs) {
    const saved = byId.get(job.id);
    if (saved) {
      job.state = "已完成";
      job.error = "";
      job.position = saved.album_position;
    } else {
      if (!job.photo) throw new Error("作品发生变化，请重新选择原批次。");
      if (used.has(job.position)) job.position = ++last;
      if (retryId && job.id !== retryId) continue;
      job.state = "等待";
      job.error = "";
    }
  }

  checkpoint(batch);
  report();
  const queue = batch.jobs.filter((job) => job.state !== "已完成" && (!retryId || job.id === retryId));
  async function worker() {
    while (queue.length && !batch.cancelled) {
      await saveOne(batch, queue.shift(), album, report);
    }
  }
  await Promise.all([worker(), worker()]);
  if (batch.jobs.some((job) => job.state !== "已完成")) return null;

  batch.finalizing = true;
  report();
  const current = await getAlbum(album.id);
  const members = await listAlbumWorks(album.id);
  if (!current || current.is_published !== album.is_published || current.cover_item_id !== album.cover_item_id) {
    throw new Error("画册状态或封面已变化，请核对后重试。");
  }
  const memberIds = new Set(members.map((member) => member.id));
  if (batch.jobs.some((job) => !memberIds.has(job.id))) throw new Error("作品数量核对失败");
  const coverId = current.is_published ? current.cover_item_id : batch.coverId || members[0]?.id;
  if (!memberIds.has(coverId)) throw new Error("封面作品不存在");
  // Published albums already have a valid cover. Their new positions were
  // assigned at insert time, so appending never needs a publication transition.
  if (!current.is_published && (current.cover_item_id !== coverId ||
      members.some((member, index) => member.album_position !== index + 1))) {
    await savePhotoOrder(current, members, coverId);
  }

  const [verified, rows] = await Promise.all([getAlbum(album.id), listAlbumWorks(album.id)]);
  const confirmed = new Map(rows.map((row) => [row.id, row]));
  const mismatched = batch.jobs.some((job) => {
    const row = confirmed.get(job.id);
    return !row || row.album_id !== album.id || (job.uploaded &&
      (row.image_url !== job.display || row.thumbnail_url !== job.thumb || row.is_published));
  });
  if (mismatched || verified?.cover_item_id !== coverId || verified.is_published !== current.is_published ||
      verified.members[0].count !== rows.length || members.length !== rows.length ||
      rows.some((row, index) => row.id !== members[index].id || row.is_published !== members[index].is_published)) {
    throw new Error("云端作品顺序或封面核对失败");
  }
  try {
    localStorage.removeItem(checkpointKey(album.id));
  } catch {
    // Storage can be disabled in private browsing.
  }
  return { album: verified, rows };
}
