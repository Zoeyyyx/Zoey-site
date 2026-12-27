import test from "node:test";
import assert from "node:assert/strict";
import { published } from "../../js/services/published.js";
import { readPages } from "../../js/services/read-pages.js";

for (const size of [0, 499, 500, 501, 1150]) {
  test("stable range boundaries for " + size + " rows", async () => {
    const data = Array.from({ length: size }, (_, i) => i);
    let count = 0;
    const query = {
      order(key) { assert.equal(key, "id"); return this; },
      range(start, end) {
        assert.equal(start, count++ * 500);
        return {data: data.slice(start, end + 1)};
      }
    };
    assert.deepEqual(await readPages(query), data);
    assert.equal(count, Math.floor(size / 500) + 1);
  });
}

test("never turn failures or cancellations into empty pages", async () => {
  const query = { order() { return this; }, range() { return {error: Error("denied")}; } };
  await assert.rejects(readPages(query), /denied/);
  await assert.rejects(readPages(query, AbortSignal.abort()), { name: "AbortError" });
});

test("share refresh, stop serving stale rows after 90s and retry failures", async t => {
  let now = 0, calls = 0, finish;
  t.mock.method(Date, "now", () => now);
  function load() { calls++; return new Promise(resolve => { finish = resolve; }); }
  const first = published(load);
  assert.equal(first, published(load));
  finish(1);
  await first;
  now = 29999;
  assert.equal(await published(load), 1);
  assert.equal(calls, 1);
  now = 30000;
  assert.equal(await published(load), 1);
  now = 95000;
  const pending = published(load);
  finish(2);
  assert.equal(await pending, 2);
  assert.equal(calls, 2);
  let fail = true;
  const retry = async () => { if (fail) throw Error("offline"); return 3; };
  await assert.rejects(published(retry), /offline/);
  fail = false;
  assert.equal(await published(retry), 3);
});
