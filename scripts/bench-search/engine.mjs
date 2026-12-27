// Bundled alongside the reader helpers by run.mjs. Keep UTF-8 data in Wasm
// between searches and materialize the same grouped positions as the hook.
export function bloodEngine(e, lib, buckets) {
  const {
    normalizeForHighlight,
    normalizeJapaneseSearch,
    bookNames,
    parseEnglishSearchQuery,
    splitSearchTerms,
  } = lib;
  e.__wasm_call_ctors();
  const encoder = new TextEncoder();
  const alloc = (n) => {
    const ptr = e.blood_alloc(n, 16);
    if (!ptr) throw Error("allocation failed");
    return ptr;
  };
  const query = alloc(1024);
  function pack(rows) {
    const count = rows.length;
    const data = new Uint8Array(rows.reduce((n, r) => n + 3 * r.length, 0));
    const offsets = new Uint32Array(rows.length + 1);
    for (let i = 0; i < rows.length; i++)
      offsets[i + 1] =
        offsets[i] +
        encoder.encodeInto(rows[i], data.subarray(offsets[i])).written;
    const length = offsets[count];
    const d = alloc(length),
      o = alloc(offsets.byteLength),
      s = alloc(rows.length);
    new Uint8Array(e.memory.buffer, d, length).set(data.subarray(0, length));
    new Uint32Array(e.memory.buffer, o, offsets.length).set(offsets);
    return (terms, english = false) => {
      const scores = new Uint8Array(e.memory.buffer, s, count);
      scores.fill(2);
      for (const term of terms) {
        if (!term) continue;
        const bytes = encoder.encode(term);
        if (bytes.length > 1024) throw Error("benchmark query too long");
        new Uint8Array(e.memory.buffer, query, bytes.length).set(bytes);
        const flags = english
          ? Number(/^[a-z0-9]/.test(term)) + 2 * Number(/[a-z0-9]$/.test(term))
          : 0;
        e.scan(
          d,
          length,
          o,
          offsets.length,
          query,
          bytes.length,
          s,
          count,
          flags,
        );
      }
      return scores;
    };
  }
  const indexes = new Map();
  return (files, lang, q) => {
    const ja = lang === "ja",
      kana = ja && /[\u3040-\u30ff]/.test(q);
    function index(name) {
      if (!indexes.has(name)) {
        const rows = [];
        for (const key of buckets) {
          for (const [, chapters] of files[
            name === "reading" ? `${key}-readings` : `${name}-${key}`
          ]) {
            for (const chapter of chapters)
              for (const v of chapter)
                rows.push(
                  name === "reading"
                    ? normalizeJapaneseSearch(v[1])
                    : ja
                      ? normalizeForHighlight(v[1])
                      : v.toLowerCase(),
                );
          }
        }
        indexes.set(name, pack(rows));
      }
      return indexes.get(name);
    }
    const terms = ja
      ? splitSearchTerms(q)
      : parseEnglishSearchQuery(q).highlightTerms;
    const primary = index(lang),
      secondary = kana ? index("reading") : undefined;
    const scores = primary(ja ? terms.map(normalizeForHighlight) : terms, !ja);
    const readings = secondary?.(terms.map(normalizeJapaneseSearch));
    const target = ja || scores.includes(2) ? 2 : 1;
    const matchedBooks = [],
      bookBreakdown = [];
    let row = 0,
      totalMatches = 0;
    for (const key of buckets) {
      const raw = kana && new Map(files[`${key}-readings`]);
      for (const [bookIndex, chapters] of files[`${lang}-${key}`]) {
        const book = bookNames[bookIndex],
          positions = [];
        for (let c = 0; c < chapters.length; c++) {
          for (let offset = 0; offset < chapters[c].length; offset++, row++) {
            if (scores[row] === target)
              positions.push({ chapter: c + 1, offset });
            else if (readings?.[row])
              positions.push({
                chapter: c + 1,
                offset,
                readingMatch: raw.get(bookIndex)[c][offset][1],
              });
          }
        }
        if (positions.length) {
          matchedBooks.push({ book, key, bookIndex, positions });
          bookBreakdown.push({ book, count: positions.length });
          totalMatches += positions.length;
        }
      }
    }
    return { matchedBooks, totalMatches, bookBreakdown };
  };
}
