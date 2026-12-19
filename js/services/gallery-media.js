import { getSupabaseClient } from "../lib/supabase-client.js";
import { imageSettings } from "../lib/gallery-image.js";

export async function verifyPrivateBucket() {
  const { data, error } = await getSupabaseClient().storage.getBucket("gallery-media");
  if (error || data?.public !== false) throw new Error("无法确认 gallery-media 私有桶，请检查迁移和管理员权限。");
  if (data.file_size_limit && Number(data.file_size_limit) < imageSettings.maxBytes) {
    throw new Error("私有桶的文件大小限制低于配置的 10 MB。");
  }
}

const bucket = () => getSupabaseClient().storage.from("gallery-media");
const privatePath = /^albums\/[a-f0-9-]{36}\/[a-f0-9-]{36}\//;

export async function putMedia(folder, kind, blob) {
  const extension = blob.type === "image/jpeg" ? "jpg" : blob.type.split("/")[1];
  const path = folder + "/" + kind + "." + extension;
  const { error } = await bucket().upload(path, blob, { contentType: blob.type, upsert: false });
  if (error) {
    // A lost acknowledgement or a re-import can leave the immutable object in place.
    if (!/duplicate|already exists|resourcealreadyexists/i.test(error.error + " " + error.message)
        && Number(error.statusCode) !== 409) throw error;
    const { data, error: readError } = await bucket().download(path);
    if (readError || !data?.size) throw readError || error;
  }
  return path;
}

export async function cleanupMedia(paths) {
  const targets = paths.filter((path) => privatePath.test(path));
  if (!targets.length) return;
  const { error } = await bucket().remove(targets);
  if (error) throw error;
}

export async function recoverPair(folder) {
  const { data, error } = await bucket().list(folder, { limit: 10 });
  if (error) throw error;
  const pair = {};
  for (const file of data) {
    const match = /^(display|thumb)\.(jpg|png|webp)$/.exec(file.name);
    if (match && file.id) pair[match[1]] = folder + "/" + file.name;
  }
  return pair;
}

// Signed links live only in the UI. Keep the original paths for all writes.
export async function signThumbnails(records) {
  const paths = [...new Set(records.filter(Boolean).map((row) => row.thumbnail_url || row.image_url)
    .filter((path) => privatePath.test(path)))];
  const links = new Map();
  for (let index = 0; index < paths.length; index += 100) {
    const { data, error } = await bucket().createSignedUrls(paths.slice(index, index + 100), 1800);
    if (error) throw error;
    for (const item of data) if (item.signedUrl) links.set(item.path, item.signedUrl);
  }
  return records.map((row) => {
    if (!row) return null;
    const path = row.thumbnail_url || row.image_url;
    return {
      thumbnail_url: privatePath.test(path) ? links.get(path) : row.thumbnail_url,
      image_url: privatePath.test(row.image_url) ? null : row.image_url
    };
  });
}

export async function displayLink(row) {
  const path = row.image_url || row.thumbnail_url;
  if (!path) throw new Error("缺少图片");
  if (!privatePath.test(path)) {
    const url = new URL(path, document.baseURI);
    if (!["http:", "https:"].includes(url.protocol)) throw new Error("图片地址无效");
    return url.href;
  }
  const { data, error } = await bucket().createSignedUrl(path, 300);
  if (error) throw error;
  return data.signedUrl;
}
