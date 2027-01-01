// The caller supplies the business order. A final unique key makes ties
// deterministic across PostgREST ranges, including the last partial page.
export async function readPages(query, signal) {
  const rows = [];
  const size = 500;
  const ordered = query.order("id");
  for (let start = 0; ; start += size) {
    signal?.throwIfAborted();
    const page = ordered.range(start, start + size - 1);
    const { data, error } = await (signal ? page.abortSignal(signal) : page);
    if (error) throw error;
    if (!Array.isArray(data)) throw new TypeError("Expected a list response");
    rows.push(...data);
    if (data.length < size) return rows;
  }
}
