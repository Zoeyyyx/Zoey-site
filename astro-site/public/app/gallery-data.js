import { published } from "./published.js";
import { getSupabaseClient } from '../js/lib/supabase-client.js';
import { isCurrentUserAdmin } from '../js/lib/auth.js';
import { imagePath } from './gallery-images.js';

const aliases = new Map([['摄影', 'photo'], ['画画', 'drawing'], ['绘画', 'drawing']]);
const bindings = ['navy', 'slate', 'teal', 'ochre', 'olive', 'linen'];

async function pages(query, signal) {
  const rows = [];
  for (let first = 0; ; first += 500) {
    const { data, error } = await (signal ? query.range(first, first + 499).abortSignal(signal) : query.range(first, first + 499));
    if (error) throw error;
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

function asAlbum(row, works, preview) {
  const category = aliases.get(row.category) || row.category;
  const cover = works.find((item) => item.id === row.cover_item_id) || works[0];
  return {
    ...row, category, works, preview, date: row.creation_date,
    series: [row.series_name, row.series_number].filter(Boolean).join(' · '),
    coverUrl: cover.thumbnail_url || cover.image_url,
    coverFallback: cover.image_url,
    camera: category === 'photo' && {
      model: row.camera_model, lens: row.lens, focalLength: row.focal_length,
      aperture: row.aperture, shutter: row.shutter, iso: row.iso
    }
  };
}

export async function loadAlbums(signal, { publishedOnly = false } = {}) {
  const params = new URLSearchParams(location.search);
  const preview = !publishedOnly && params.get('preview') === '1' && await isCurrentUserAdmin();
  const [records, rows] = await (preview ? queryRows(true, signal) : published(publicRows));
  signal.throwIfAborted();
  return groupAlbums(records, rows, preview);
}

function publicRows() {
  return queryRows(false);
}

export async function calendarPhotos() {
  const [albums, rows] = await published(publicRows);
  const titles = new Map(albums.map(album => [album.id, album.title]));
  return rows.map(item => ({ ...item, albumTitle: titles.get(item.album_id) }));
}

function queryRows(preview, signal) {
  const db = getSupabaseClient();
  const albums = db.from('gallery_albums').select('*')
    .order('sort_order', { nullsFirst: false })
    .order('creation_date', { ascending: false, nullsFirst: false }).order('id');
  const items = db.from('gallery_items')
    .select('id,album_id,album_position,title,category,description,creation_date,publish_date,sort_order,image_url,thumbnail_url,is_published')
    .order('album_position', { nullsFirst: false })
    .order('creation_date', { ascending: false, nullsFirst: false })
    .order('publish_date', { ascending: false }).order('id');
  // Two ordered queries avoid embedding either of the two opposing foreign keys.
  if (!preview) {
    albums.eq('is_published', true);
    items.eq('is_published', true);
  }
  return Promise.all([pages(albums, signal), pages(items, signal)]);
}

function groupAlbums(records, rows, preview) {
  const groups = new Map();
  for (const record of rows) {
    const row = { ...record };
    row.image_url = imagePath(row.image_url);
    row.thumbnail_url = imagePath(row.thumbnail_url);
    if (!row.image_url && !row.thumbnail_url) continue;
    if (!row.is_published && !(preview && row.album_id)) continue;
    if (!groups.has(row.album_id)) groups.set(row.album_id, []);
    groups.get(row.album_id).push(row);
  }
  const result = [];
  for (const record of records) {
    if (!record.is_published && !preview) continue;
    const works = groups.get(record.id) || [];
    if (works.length) result.push(asAlbum(record, works, preview));
  }
  const legacy = groups.get(null) || [];
  legacy.sort((a, b) => (a.sort_order ?? Infinity) - (b.sort_order ?? Infinity)
    || b.publish_date.localeCompare(a.publish_date));
  for (const [index, row] of legacy.entries()) {
    result.push({ ...asAlbum(row, [row], false), binding: bindings[index % bindings.length],
      title: row.title?.trim() || '未命名作品' });
  }
  return result;
}
