import { getSupabaseClient } from "../lib/supabase-client.js";

const ALBUMS = "gallery_albums";
const ITEMS = "gallery_items";
const itemFields = "id,album_id,album_position,title,category,creation_date,publish_date,image_url,thumbnail_url,description,is_published,sort_order";
const albumSummary = [
  "*",
  "cover:gallery_items!gallery_albums_cover_fk(image_url,thumbnail_url)",
  "members:gallery_items!gallery_items_album_fk(count)"
].join(",");

async function readPages(query) {
  const records = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) throw error;
    records.push(...data);
    if (data.length < pageSize) return records;
  }
}

export function listAdminAlbums() {
  return readPages(getSupabaseClient().from(ALBUMS).select(albumSummary)
    .order("sort_order", { nullsFirst: false })
    .order("creation_date", { ascending: false, nullsFirst: false })
    .order("id"));
}

export function listUnassignedWorks() {
  return readPages(getSupabaseClient().from(ITEMS).select(itemFields)
    .is("album_id", null)
    .order("sort_order", { nullsFirst: false })
    .order("publish_date", { ascending: false })
    .order("id"));
}

export function listAlbumWorks(albumId) {
  return readPages(getSupabaseClient().from(ITEMS).select(itemFields)
    .eq("album_id", albumId)
    .order("album_position", { nullsFirst: false })
    .order("creation_date", { ascending: false, nullsFirst: false })
    .order("publish_date", { ascending: false })
    .order("id"));
}

export const albumFields = [
  "title", "category", "series_name", "series_number", "creation_date", "location", "description", "essay"
];
export const cameraFields = ["camera_model", "lens", "focal_length", "aperture", "shutter", "iso"];

export async function getAlbum(id) {
  const { data, error } = await getSupabaseClient().from(ALBUMS).select(albumSummary).eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveAlbum(id, values, creationId) {
  const fields = values.category === "photo" ? [...albumFields, ...cameraFields] : albumFields;
  const payload = Object.fromEntries(fields.map((field) => [field, values[field]?.trim() || null]));
  const table = getSupabaseClient().from(ALBUMS);
  const mutation = id ? table.update(payload).eq("id", id)
    : table.insert({ id: creationId, ...payload, is_published: false });
  const { data, error } = await mutation.select(albumSummary).single();
  if (error) throw error;
  return data;
}

export async function insertPhoto(row) {
  const { error } = await getSupabaseClient().from(ITEMS).insert(row);
  if (error) throw error;
}

export async function savePhotoOrder(album, ordered, coverId) {
  const { error } = await getSupabaseClient().rpc("save_gallery_album_members", {
    p_album_id: album.id,
    p_order: ordered.map((item) => item.id),
    p_visible: ordered.filter((item) => item.is_published).map((item) => item.id),
    p_cover: coverId,
    p_publish: album.is_published,
    p_manual_order: true
  });
  if (error) throw error;
}
