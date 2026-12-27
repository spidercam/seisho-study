import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import {
  bookNames,
  bookSlug,
  testamentFor,
  testaments,
  toCompactEdition,
} from "../src/lib/chapter.ts";

const root = path.resolve(import.meta.dirname, "..");
const srcDataDir = path.join(root, "src/data");
const publicDataDir = path.join(root, "public/data");
const swVersionPath = path.join(root, "public/sw-version.js");
const SW_SCHEMA_VERSION = "6";

export function compactGloss(gloss) {
  const out = {
    l: gloss.lemma,
    p: gloss.pos,
    s: gloss.senses,
    src: gloss.source,
  };
  if (gloss.reading && gloss.reading !== gloss.lemma) out.r = gloss.reading;
  if (gloss.jisho && gloss.jisho !== gloss.lemma) out.j = gloss.jisho;
  if (gloss.note) out.n = gloss.note;
  return out;
}

export function extractEditionSearchVerses(edition) {
  return edition.paragraphs.flat().map((v) => {
    const text = v.tokens.map((t) => t.s).join("");
    return v.end !== undefined ? [v.n, text, v.end] : [v.n, text];
  });
}

export function extractEditionReadingVerses(edition, glosses) {
  return edition.paragraphs.flat().map((v) => {
    const readingText = v.tokens
      .map((t) => {
        if (t.r) return t.r;
        if (glosses && t.t !== "text") {
          return glosses[t.g]?.reading || t.s;
        }
        return t.s;
      })
      .join("");
    return v.end !== undefined ? [v.n, readingText, v.end] : [v.n, readingText];
  });
}

export function buildSearchChapterTuple(chapter) {
  const defaultEd = chapter.editions[0];
  const jaVerses = extractEditionSearchVerses(defaultEd);
  const kjvTexts = chapter.kjv.map((v) => v.text);
  return [jaVerses, kjvTexts];
}

const WRITE_CONCURRENCY = 64;

function createWriteQueue() {
  const pending = new Set();
  return {
    async enqueue(filePath, content) {
      const task = fsp.writeFile(filePath, content).finally(() => {
        pending.delete(task);
      });
      pending.add(task);
      if (pending.size >= WRITE_CONCURRENCY) {
        await Promise.race(pending);
      }
    },
    async flush() {
      await Promise.all(pending);
    },
  };
}

// Static hosts may serve JSON without compression. Keep a plain copy for
// browsers without native gzip decoding.
const compress = promisify(gzip);
async function writeSearch(name, data) {
  const file = path.join(publicDataDir, "search", `${name}.json`);
  const json = JSON.stringify(data);
  const [compressed] = await Promise.all([
    compress(json, { level: 9 }),
    fsp.writeFile(file, json),
  ]);
  await fsp.writeFile(`${file}.gz`, compressed);
}

async function main() {
  const bsbRaw = fs.readFileSync(path.join(root, "data/bsb.json"), "utf8");
  const bsb = JSON.parse(bsbRaw);
  const versionHash = createHash("sha256");
  versionHash.update(SW_SCHEMA_VERSION);
  versionHash.update(bsbRaw);

  // Clean and recreate public/data to prevent stale artifacts.
  fs.rmSync(publicDataDir, { recursive: true, force: true });
  fs.mkdirSync(path.join(publicDataDir, "b"), { recursive: true });
  fs.mkdirSync(path.join(publicDataDir, "search"), { recursive: true });

  const writes = createWriteQueue();
  const characters = new Set();
  function collect(text) {
    for (const character of text) characters.add(character);
  }
  const verseCounts = {};
  const japaneseBookNames = {};
  // Each language can be searched without downloading its parallel text.
  const searchBuckets = new Map();
  const concordance = new Map();
  const meijiNtSearch = [];
  const readingsBuckets = new Map();

  for (let bookIndex = 0; bookIndex < bookNames.length; bookIndex++) {
    const name = bookNames[bookIndex];
    const slug = bookSlug(name);
    const bookRaw = fs.readFileSync(
      path.join(srcDataDir, `${slug}.json`),
      "utf8",
    );
    versionHash.update(bookRaw);
    const book = JSON.parse(bookRaw);

    japaneseBookNames[name] = book.book;
    verseCounts[name] = book.chapters.map((chapter) => chapter.kjv.length);

    // 1. Per-book BSB asset (cached once per book across all its chapters)
    const bsbBook = bsb[slug];
    if (!bsbBook || bsbBook.length !== book.chapters.length) {
      throw new Error(`BSB chapter count mismatch for ${name}`);
    }
    for (let i = 0; i < book.chapters.length; i++) {
      if (bsbBook[i]?.length !== book.chapters[i].kjv.length) {
        throw new Error(`BSB verse count mismatch for ${name} ${i + 1}`);
      }
    }
    await writes.enqueue(
      path.join(publicDataDir, "b", `${slug}.json`),
      JSON.stringify(bsbBook),
    );

    const contextDir = path.join(publicDataDir, "context", slug);
    const glossDir = path.join(publicDataDir, "g", slug);
    const meijiDir = path.join(publicDataDir, "m", slug);
    fs.mkdirSync(contextDir, { recursive: true });
    let createdGlossDir = false;
    let createdMeijiDir = false;

    // 2. Per-chapter glosses & NT Meiji edition assets + search corpus
    const isOldTestament = testamentFor(name) === testaments[0];
    const bucketKey = !isOldTestament
      ? "nt"
      : bookIndex < 5
        ? "ot1"
        : bookIndex < 17
          ? "ot2"
          : bookIndex < 22
            ? "ot3"
            : "ot4";
    const jaChapters = [];
    const kjvChapters = [];
    const meijiChapters = [];
    const readingChapters = [];

    for (const chapter of book.chapters) {
      // Older vocabulary backups lack a sentence. Load just the source
      // chapter for those cards, keeping normal reviews fully local.
      await writes.enqueue(
        path.join(contextDir, `${chapter.number}.json`),
        JSON.stringify(toCompactEdition(chapter.editions[0]).paragraphs.flat()),
      );
      const glosses = {};
      for (const edition of chapter.editions) {
        collect(edition.book);
        const indexName =
          edition === chapter.editions[0] ? bucketKey : "nt-meiji";
        if (!concordance.has(indexName)) concordance.set(indexName, new Map());
        const index = concordance.get(indexName);
        for (const paragraph of edition.paragraphs) {
          for (const verse of paragraph) {
            for (const token of verse.tokens) {
              collect(token.s);
              if (token.r) collect(token.r);
              if (token.t === "text") continue;
              const entry = book.glosses[token.g];
              if (!entry?.senses?.length) {
                throw new Error(
                  `Missing or empty gloss ${token.g} in ${name} ${chapter.number}:${verse.n}`,
                );
              }
              const reading = entry.reading || entry.lemma;
              const tokenReading = token.r || reading;
              const key = `${entry.lemma}\0${reading}\0${token.s}\0${tokenReading}`;
              let row = index.get(key);
              if (!row) {
                row = [entry.lemma, reading, token.s, tokenReading, []];
                index.set(key, row);
              }
              const refs = row[4];
              // Pack book, chapter and verse into a sortable numeric reference.
              const ref = (bookIndex * 1000 + chapter.number) * 1000 + verse.n;
              if (refs.at(-1) !== ref) refs.push(ref);
              glosses[token.g] ??= compactGloss(entry);
            }
          }
        }
      }

      if (Object.keys(glosses).length > 0) {
        if (!createdGlossDir) {
          fs.mkdirSync(glossDir, { recursive: true });
          createdGlossDir = true;
        }
        await writes.enqueue(
          path.join(glossDir, `${chapter.number}.json`),
          JSON.stringify(glosses),
        );
      }

      // NT chapters defer the secondary Meiji edition to a tiny static JSON
      const meiji = chapter.editions.find(
        (ed, idx) => idx > 0 && ed.id === "meiji",
      );
      if (meiji) {
        if (!createdMeijiDir) {
          fs.mkdirSync(meijiDir, { recursive: true });
          createdMeijiDir = true;
        }
        await writes.enqueue(
          path.join(meijiDir, `${chapter.number}.json`),
          JSON.stringify(toCompactEdition(meiji)),
        );
        meijiChapters.push(extractEditionSearchVerses(meiji));
      }

      readingChapters.push(
        extractEditionReadingVerses(
          chapter.editions[0],
          isOldTestament ? book.glosses : undefined,
        ),
      );

      const [ja, kjv] = buildSearchChapterTuple(chapter);
      jaChapters.push(ja);
      kjvChapters.push(kjv);
    }

    if (!searchBuckets.has(bucketKey)) {
      searchBuckets.set(bucketKey, { ja: [], kjv: [], bsb: [] });
    }
    const bucket = searchBuckets.get(bucketKey);
    bucket.ja.push([bookIndex, jaChapters]);
    bucket.kjv.push([bookIndex, kjvChapters]);
    bucket.bsb.push([bookIndex, bsbBook]);
    if (meijiChapters.length > 0) {
      meijiNtSearch.push([bookIndex, meijiChapters]);
    }
    if (readingChapters.length > 0) {
      if (!readingsBuckets.has(bucketKey)) readingsBuckets.set(bucketKey, []);
      readingsBuckets.get(bucketKey).push([bookIndex, readingChapters]);
    }
  }

  const searches = [];
  for (const [key, bucket] of searchBuckets) {
    for (const [language, books] of Object.entries(bucket)) {
      searches.push(writeSearch(`${language}-${key}`, books));
    }
  }
  searches.push(writeSearch("nt-meiji", meijiNtSearch));
  for (const [key, readings] of readingsBuckets) {
    searches.push(writeSearch(`${key}-readings`, readings));
  }
  for (const [key, index] of concordance) {
    searches.push(writeSearch(`words-${key}`, Array.from(index.values())));
  }
  if (process.argv.includes("--fonts")) {
    execFileSync("python3", ["scripts/subset-fonts.py", "--characters"], {
      cwd: root,
      input: [...characters].join(""),
      stdio: ["pipe", "inherit", "inherit"],
    });
  }
  await Promise.all([writes.flush(), ...searches]);
  // Stamp a deterministic cache version for public/sw.js so deploys cleanly
  // rotate caches whenever scripture data or search schemas change.
  const cacheVersion = `seisho-study-${versionHash.digest("hex").slice(0, 10)}`;
  fs.writeFileSync(
    swVersionPath,
    `self.__SW_CACHE_VERSION = ${JSON.stringify(cacheVersion)};\n`,
  );

  fs.writeFileSync(
    path.join(srcDataDir, "japanese-book-names.json"),
    `${JSON.stringify(japaneseBookNames, null, 2)}\n`,
  );

  // Write shared verseCounts once (committed in src/data/) so it's never
  // duplicated in 1,189 HTML pages and book.ts doesn't need to parse 46 MB.
  fs.writeFileSync(
    path.join(srcDataDir, "verse-counts.json"),
    `${JSON.stringify(verseCounts, null, 2)}\n`,
  );
}

const isDirectRun =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  await main();
}
