import { getSupabaseClient } from '../js/lib/supabase-client.js';

export function imagePath(value) {
  const path = value?.trim();
  if (!path) return '';
  if (path.startsWith('albums/')) {
    return /^albums\/[a-f0-9-]{36}\/[a-f0-9-]{36}\/(display|thumb)\.(jpg|png|webp)$/i.test(path) ? path : '';
  }
  if (!/^(https?:\/\/|\.{0,2}\/|images\/|assets\/)/i.test(path)) return '';
  try {
    const url = new URL(path, document.baseURI);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

let refreshing;
const thumbs = new Map();


async function download(path, signal) {
  const client = getSupabaseClient();
  const { data: { session }, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  signal.throwIfAborted();

  const reusable = !session && path.includes('/thumb.');
  const cached = reusable && thumbs.get(path);
  if (cached && Date.now() - cached.time < 60000) return URL.createObjectURL(cached.blob);
  const bucket = client.storage.from('gallery-media');
  const read = () => bucket.download(path, {}, { cache: 'no-store', signal });
  let { data, error } = await read();
  signal.throwIfAborted();

  // Share a single refresh across simultaneous filmstrip and display requests.
  if (session && error && (Number(error.statusCode ?? error.status) === 401 ||
      /jwt expired|invalid jwt/i.test(error.message))) {
    const current = await client.auth.getSession();
    if (current.data.session?.access_token === session.access_token) {
      refreshing ??= client.auth.refreshSession().finally(() => { refreshing = null; });
      const result = await refreshing;
      if (result.error) throw result.error;
    }
    signal.throwIfAborted();
    ({ data, error } = await read());
  }
  signal.throwIfAborted();
  if (error || !data?.size) throw new Error('图片读取失败');
  if (reusable) {
    if (thumbs.size >= 28) thumbs.delete(thumbs.keys().next().value);
    thumbs.set(path, {blob:data, time:Date.now()});
  }
  return URL.createObjectURL(data);
}

// Share pending downloads across the cover, filmstrip and viewer.
export function createImages(signal) {
  const cache = new Map();
  function release(path) {
    const entry = cache.get(path);
    if (!entry) return;
    cache.delete(path);
    entry.controller.abort();
    if (entry.url) URL.revokeObjectURL(entry.url);
  }

  function resolve(path) {
    if (!path.startsWith('albums/')) return Promise.resolve(path);
    signal.throwIfAborted();
    if (cache.has(path)) return cache.get(path).ready;
    const entry = { controller: new AbortController() };
    entry.ready = download(path, entry.controller.signal).then((url) => {
      if (entry.controller.signal.aborted) URL.revokeObjectURL(url);
      entry.controller.signal.throwIfAborted();
      entry.url = url;
      return url;
    }).catch((error) => {
      if (cache.get(path) === entry) cache.delete(path);
      throw error;
    });
    cache.set(path, entry);
    return entry.ready;
  }

  function retain(paths) {
    for (const key of cache.keys()) if (!paths.has(key)) release(key);
  }
  signal.addEventListener('abort', () => retain(new Set()), { once: true });
  return { resolve, release, retain };
}
