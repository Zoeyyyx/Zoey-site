export const wallKey = "home_preview_albums";
export const wallLimit = 18;

export function selectedIds(value) {
  if (!Array.isArray(value?.albumIds)) return [];
  return [...new Set(value.albumIds.filter(id => typeof id === "string" && id))].slice(0, wallLimit);
}

export function hasPreview(work) {
  return work.is_published && work.thumbnail_url && work.thumbnail_url !== work.image_url;
}

export function wallEntries(albums, setting) {
  const entries = [];
  const published = albums.filter(album => album.is_published);
  const groups = selectedIds(setting).map(id => published.find(album => album.id === id))
    .filter(Boolean).map(album => ({
      album,
      works: album.works.filter(work => work.album_id === album.id && hasPreview(work))
    }));
  // Round-robin preserves the saved order within each album.
  for (let i = 0; entries.length < wallLimit; i++) {
    const before = entries.length;
    for (const {album, works} of groups) {
      if (works[i]) entries.push({album, work: works[i]});
      if (entries.length === wallLimit) break;
    }
    if (entries.length === before) break;
  }
  if (entries.length) return entries;
  // No selection or all selected albums have been withdrawn.
  for (const album of published) {
    for (const work of album.works) {
      if (hasPreview(work) && ["photo", "摄影"].includes(work.category || album.category)) {
        entries.push({album, work});
        if (entries.length === wallLimit) return entries;
      }
    }
  }
  return entries;
}
