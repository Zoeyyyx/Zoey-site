import { getSupabaseClient } from "../lib/supabase-client.js";
import { slugify } from "../lib/utils.js";

export const STORAGE_BUCKETS = Object.freeze({
  images: "images",
  covers: "covers",
  audio: "audio"
});

export async function uploadPublicAsset({ bucket, file, folder = "uploads", baseName = "asset" }) {
  if (!file) {
    return null;
  }

  const supabase = getSupabaseClient();
  const extension = file.name.includes(".") ? file.name.split(".").pop()?.toLowerCase() : "";
  const safeBaseName = slugify(baseName);
  const fileName = `${Date.now()}-${safeBaseName}${extension ? `.${extension}` : ""}`;
  const filePath = `${folder}/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(filePath, file, {
      cacheControl: "3600",
      upsert: true
    });

  if (uploadError) {
    const message = uploadError.message || "";

    if (/row-level security|violates row-level security/i.test(message)) {
      throw new Error(`音频文件上传被 Supabase Storage RLS 拦截。bucket=${bucket}，path=${filePath}。请确认当前登录账号是后台管理员，且 storage.objects 上传策略已部署。`);
    }

    throw uploadError;
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(filePath);

  return {
    bucket,
    path: filePath,
    url: data.publicUrl
  };
}
