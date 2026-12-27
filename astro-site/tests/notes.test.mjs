import test from "node:test";
import assert from "node:assert/strict";
import { linkRelated } from "../../js/lib/note-links.js";

test("preserve direct links, timeline order, four matches and overlapping tags", () => {
  const notes = Array.from({length: 150}, (_, id) => ({
    id, tags: id % 11 ? [id % 7, id % 3, id % 7] : [], relatedRaw: [99, 98, 200]
  }));
  const result = linkRelated(notes);
  for (const note of result) {
    const matches = notes.filter(other => other.id !== note.id &&
      other.tags.some(tag => note.tags.includes(tag))).slice(0, 4);
    assert.deepEqual(note.related, [...new Set([99, 98, ...matches.map(other => other.id)])]);
  }
});
