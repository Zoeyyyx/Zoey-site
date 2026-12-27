// Input is already in timeline order. At most one of the first five
// candidates per tag is the note itself; no later match can reach the top four.
export function linkRelated(notes) {
  const ids = new Set(notes.map(note => note.id));
  const byTag = new Map();
  notes.forEach((note, index) => {
    for (const tag of new Set(note.tags)) {
      if (!byTag.has(tag)) byTag.set(tag, []);
      const indices = byTag.get(tag);
      if (indices.length < 5) indices.push(index);
    }
  });
  return notes.map(note => {
    const direct = note.relatedRaw.filter(id => ids.has(id));
    const indices = new Set(note.tags.flatMap(tag => byTag.get(tag)));
    const matches = [...indices].sort((a, b) => a - b)
      .map(index => notes[index].id).filter(id => id !== note.id).slice(0, 4);
    return { ...note, related: [...new Set([...direct, ...matches])] };
  });
}
