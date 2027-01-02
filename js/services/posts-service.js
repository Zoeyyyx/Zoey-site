import { readPages } from "./read-pages.js";
import { getSupabaseClient } from "../lib/supabase-client.js";

const TABLE = "posts";

function baseOrderedQuery(query) {
  return query.order("publish_date", { ascending: false }).order("updated_at", { ascending: false });
}

function normalizePostPayload(payload) {
  return {
    id: payload.id || undefined,
    slug: payload.slug,
    publish_date: payload.publish_date || new Date().toISOString(),
    title: payload.title || "",
    summary: payload.summary || "",
    category: payload.category || "essay",
    cover_image_url: payload.cover_image_url || null,
    content_html: payload.content_html || "",
    is_published: Boolean(payload.is_published),
    featured: Boolean(payload.featured)
  };
}

export async function listPublishedPosts(fields = "*") {
  const supabase = getSupabaseClient();
  return readPages(baseOrderedQuery(
    supabase.from(TABLE).select(fields).eq("is_published", true)
  ));
}

export async function listAdminPosts() {
  const supabase = getSupabaseClient();
  return readPages(baseOrderedQuery(supabase.from(TABLE).select("*")));
}

export async function getPublishedPostBySlug(slug, signal) {
  const supabase = getSupabaseClient();
  const query = supabase.from(TABLE).select("*").eq("slug", slug).eq("is_published", true);
  if (signal) query.abortSignal(signal);
  const { data, error } = await query.single();

  if (error) {
    throw error;
  }

  return data;
}

export async function savePost(payload) {
  const supabase = getSupabaseClient();
  const normalized = normalizePostPayload(payload);

  if (normalized.id) {
    const { data, error } = await supabase
      .from(TABLE)
      .update(normalized)
      .eq("id", normalized.id)
      .select("*")
      .single();

    if (error) {
      throw error;
    }

    return data;
  }

  delete normalized.id;
  const { data, error } = await supabase.from(TABLE).insert(normalized).select("*").single();
  if (error) {
    throw error;
  }
  return data;
}

export async function deletePost(id) {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) {
    throw error;
  }
}
