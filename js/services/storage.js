import { getSupabaseClient } from "../lib/supabase-client.js";

export const STORAGE_BUCKETS = Object.freeze({ images: "images", covers: "covers", audio: "audio" });
const imageTypes = {jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", webp:"image/webp"};
const types = {
  images: {...imageTypes, gif:"image/gif"},
  covers: imageTypes,
  audio: {mp3:"audio/mpeg", wav:"audio/wav", m4a:"audio/mp4", aac:"audio/aac", ogg:"audio/ogg", oga:"audio/ogg", mp4:"audio/mp4"}
};
const allowed = {
  audio: ["tracks", "background-music"],
  covers: ["home", "posts", "music-covers"],
  images: ["gallery", "gallery/thumbs"]
};
const uploads = new WeakMap();

export function validateAsset(bucket, file) {
  const ext = file.name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  const limit = bucket === "audio" ? 50 : 10;
  if (!file.size) throw new Error(file.name + " 是空文件，请重新选择。");
  if (file.size > limit * 1024 * 1024) throw new Error(file.name + " 超过 " + limit + " MB，请压缩后重试。");
  if (!Object.hasOwn(types[bucket], ext)) {
    throw new Error(file.name + " 格式不支持，可用 " + Object.keys(types[bucket]).join("、") + "。");
  }
  // Browsers may report WAV/M4A/MP3 aliases or an empty MIME type.
  const mime = types[bucket][ext];
  if (file.type && file.type !== "application/octet-stream" &&
      !file.type.startsWith(bucket === "audio" ? "audio/" : "image/")) {
    throw new Error(file.name + " 的文件类型与上传栏目不符。");
  }
  return {ext, mime};
}

function uploadError(error, bucket, file) {
  const message = error?.message || "请求失败";
  const status = Number(error?.statusCode || error?.status);
  let reason = message;
  if (status === 401 || /jwt|session.*expired/i.test(message)) reason = "登录已过期，请在新标签页重新登录后重试";
  else if (status === 403 || /row.level security|unauthorized|permission denied/i.test(message)) reason = "没有新增权限，请确认管理员身份和存储桶新增策略";
  else if (status === 413 || /too large|maximum allowed size/i.test(message)) reason = "文件超出存储限制，请压缩后重试";
  else if (/fetch|network|timeout|timed out/i.test(message)) reason = "网络连接中断，请检查网络后重试";
  return new Error(file.name + " 上传失败（" + bucket + "）：" + reason, {cause:error});
}

async function send(client, bucket, folder, file, format) {
  // Storage upsert needs SELECT and UPDATE. These objects are immutable new uploads.
  const path = folder + "/" + crypto.randomUUID() + "." + format.ext;
  const body = new File([file], "asset." + format.ext, {type:format.mime});
  const storage = client.storage.from(bucket);
  try {
    const {error} = await storage.upload(path, body, {cacheControl:"3600", contentType:format.mime, upsert:false});
    if (error) throw error;
    const url = storage.getPublicUrl(path).data?.publicUrl;
    if (!url) throw new Error("无法生成访问地址");
    return {bucket, path, url};
  } catch (error) {
    throw uploadError(error, bucket, file);
  }
}

export async function uploadPublicAsset({bucket, file, folder}) {
  if (!file) return null;
  if (!allowed[bucket]?.includes(folder)) throw new Error("上传目录无效。");
  const format = validateAsset(bucket, file);
  const client = getSupabaseClient();
  const {data, error} = await client.auth.getSession();
  if (error) throw uploadError(error, bucket, file);
  const owner = data?.session?.user?.id;
  if (!owner) throw new Error("登录已过期，请在新标签页重新登录，再回到本页重试。");
  // Reuse a successful file if a later database write fails, without sharing across accounts.
  const key = [owner,bucket,folder].join("/");
  let entries = uploads.get(file);
  if (!entries) uploads.set(file, entries = new Map());
  if (!entries.has(key)) {
    entries.set(key, send(client, bucket, folder, file, format).catch(error => {
      entries.delete(key);
      throw error;
    }));
  }
  return entries.get(key);
}
