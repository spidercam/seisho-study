# Seisho Study

[Open the reader](https://www.seishostudy.org/) (or browse [all 66 books](https://www.seishostudy.org/books/)) to study the classical Japanese Bible (文語訳聖書) alongside the King James Version (KJV) or the [Berean Standard Bible (BSB)](https://berean.bible/). Built by [Cameron Morgan](https://cammorgan.com/), the reader aligns all 39 Old Testament books and 27 New Testament books verse by verse, covering 1,189 chapters and 31,102 KJV verse numbers.

## Reading a passage

On the homepage, search for a passage, choose a book and chapter, or open a popular chapter such as [John 1](https://www.seishostudy.org/1/). Open the passage reference to switch between **Old Testament** and **New Testament**, jump back to recently read passages, or search by English, Taishō, Meiji, or kana book names across both. The Old Testament books use the 1887 Meiji text. Tap kanji or selected katakana terms to see English glosses and headword readings. These books have no inline furigana.

In the New Testament, use the **Taishō / Meiji** switch above the verses to switch Japanese editions. The parallel column shows your selected English translation.

- **大正改訳 (1917)** is the default edition, usually called 文語訳.
- **明治元訳 (1880)** is the earlier New Testament. The Old Testament was completed in 1887, which is why the whole Bible is often dated 1887.

The passage reference in the header follows the verse as you scroll. Open it to choose a chapter, then select a verse or **Read chapter**. Within a book, use **Chapter … of …** below the bilingual title to jump directly to another chapter, or use the arrows to move one chapter at a time.

### Reading vertically

Select **Vertical Japanese (縦書き)** to read down each column from right to left. Verses flow together within paragraphs. Swipe horizontally, use the side or header page arrows, press `←` / `→` (`PgDn` / `PgUp`), or hold Shift while scrolling to turn pages. Select the page number to jump directly to a page and its verse range; on the final page, follow the header link into the next chapter. The progress line at the top fills from right to left as you turn pages. Page counts adapt to the window and type size.

Tap a verse or its number to follow the English translation below the page. Choose **KJV** or **BSB** beside the verse reference. Use the arrows on the right to step through verses, or open **+** for bookmarks, highlights, and notes. Bookmarked and annotated verses show subtle dots beside their verse numbers on the page. Use **Parallel** or `p` to hide English. Selecting either translation in the footer brings it back. Verse links and the `j` and `k` shortcuts take you to the page containing the verse.

### Looking up words

Tap an underlined word or name to open an English gloss without moving the surrounding text. Selecting Japanese text still works for copying passages without opening a gloss. The gloss shows the headword, reading, part of speech and a link to Jisho. If the passage uses a different reading, the card shows that reading too. Entries marked 文語の注 are study notes for literary Japanese.

In horizontal mode, choose **KJV** (the default) or **BSB** above the verses. Use the **Parallel** button in the header to show or hide English. Choosing either translation also restores hidden English text. The display menu controls text size, [Furifont](https://furifont.antfu.me/) Serif or Sans, furigana and gloss underlines. Hiding the underlines leaves lookups available. Furigana uses modern kana while the base characters retain their original spelling. The browser remembers these display settings and the English translation and visibility. The theme follows the system until you choose light or dark. Use the search button or `/` to search Japanese or English text. Choose KJV or BSB and narrow the search to either testament with **OT** or **NT**.

| Key | Action |
| --- | --- |
| `←` / `→` (`PgDn` / `PgUp`) | Next / previous page in vertical mode |
| `j` / `k` | Move to the next / previous verse in this chapter |
| `[` / `]` | Move to the previous / next chapter (across books) |
| `g` | Open the book, chapter and verse picker |
| `/` or `⌘K` / `Ctrl+K` | Open full-text Japanese and English search |
| `e` | Switch Japanese editions |
| `p` | Show or hide English |
| `f` | Show or hide furigana |
| `c` | Copy the active verse and permalink |
| `v` | Open the Study Library (bookmarks, notes, vocabulary & plans) |
| `t` | Toggle light / dark theme |
| `?` | Show keyboard shortcuts |

### Studying passages

In a gloss, **Concordance** finds annotated words by dictionary headword and reading. Switch to **Same spelling** for the written form or **Same reading** for the pronunciation. Readings default to the dictionary reading where the text lacks one. Change the edition in search to compare 言 and 道 in John 1. Editing the search field returns to full-text search.

Dotted underlines identify eight classical grammar patterns, including なりき and ざりき. Tap one for a breakdown and a modern Japanese equivalent. These are pattern-based study aids. The surrounding sentence determines the intended sense.

Choose **Mark as known** on a word with furigana, then select **Unknown words only** in reading settings. Tap the word again to undo the mark. Vocabulary cards are separate. **Fill in the blank** hides matching words in the verse you saved. The homepage links directly to due cards. Older cards try to recover the verse from the default edition, then Meiji if needed. Backups include known words, card context and passage notes.

### Sharing a passage

Open the **+** menu beside the first verse and choose **Select passage**. Set the last verse with **Through**. Copy Japanese, English, or both, copy a range link such as `/3/#v16-18`, highlight the selection, or save one note for the whole range. Selections stay within a chapter. A passage note and a single-verse note can share the same starting verse.

### Sharing a verse

Click a verse number or choose a verse in the passage menu to update the address, or choose **Copy verse and link** from the verse menu to copy the passage text and permalink. Scrolling and the `j` / `k` shortcuts update the header without changing the verse in the URL.

Paths are relative to the site root. The homepage uses `/`. John 1 uses `/1/`, and later chapters of John use numeric paths such as [`/3/#v16`](https://www.seishostudy.org/3/#v16) (named paths like `/john/3/` also resolve with canonical links to the numeric URLs). Other books use lowercase, hyphenated names, as in [`/1-corinthians/13/`](https://www.seishostudy.org/1-corinthians/13/). For the Meiji edition, add `?ed=meiji` before the verse fragment, as in [Mark 16:20](https://www.seishostudy.org/mark/16/?ed=meiji#v20).

## Local development

Install Python 3.9+ as `python3`. With [mise](https://mise.jdx.dev/) 2026.11.15 or later activated in your shell, run the following from the repository root. The project pins Node 26 and pnpm 12 in [mise.lock](mise.lock).

```bash
mise install
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3847](http://localhost:3847/). The development server checks font coverage at startup and reads the committed chapter data. After editing the sources in `data/`, run `pnpm chapter` and then `pnpm fonts` to refresh the generated files.

Local `pnpm dev`, `pnpm dev:lan` and `pnpm build` reuse generated assets when the source data, generators, Node version and generated files still match their saved hashes. Development can reuse a verified production build. Production never relies on a development run to verify generated chapters. Delete `.next/cache/scripture-*.sha256` to force preparation. CI always runs the generators and the full Next.js export.

Local `pnpm build` also reuses a successful export on the same UTC day when project inputs and public environment variables match and the output files have unchanged identities, sizes and timestamps. The date matters because the sitemap and page metadata include it. Delete `.next/cache/export.sha256` to force a fresh Next.js export. Passing build flags also bypasses export reuse.

### Search assets

`pnpm static-data` generates separate Japanese, KJV and BSB files in `public/data/search/`. Each language has one New Testament file and four Old Testament files. A search loads the selected text for its scope, then fetches parallel text for the displayed results. Kana readings, Meiji New Testament text and concordance data load on demand. Direct passage jumps use local verse counts.

Full-text search and concordance run in a dedicated TypeScript Web Worker. It loads and caches the indexes, keeps match positions for paging and book filters, and returns visible verses and book totals. If the browser blocks workers, the same search runs on the main thread. Direct passage jumps do not start a worker.

Keep both `.json.gz` and `.json` files in the export. Browsers with native gzip decoding use the compressed files even on static hosts without HTTP compression. Other browsers use plain JSON. Offline searches depend on which text and parallel results have already been cached.

### Preview 口語訳 (1955) locally

Run `pnpm prepare:kougo` to generate or refresh the readings, add `NEXT_PUBLIC_ENABLE_KOUGO=true` to `.env.local`, then start or restart `pnpm dev`. Open [John 1](http://127.0.0.1:3847/1/?ed=kougo) or [Psalm 23](http://127.0.0.1:3847/psalms/23/?ed=kougo). Select **Kōgo** or press **e** to cycle editions. Remove the flag and restart to disable it.

The importer verifies the [eKotoba UTF-8 transcription](https://ekotoba.org/) against a pinned SHA-256 digest and checks all 66 books against the reader’s verse counts. It caches the source and generated `kougo.json` under the ignored `.dev-data/` directory. The development server includes the requested chapter in page data. Production builds skip the file even with the flag set.

This development preview supports English gloss popovers, bidirectional KJV/BSB word alignment, vertical reading and verse links. Press **f** to toggle furigana or use the reading settings. The importer generates kana with Kuromoji and its IPADIC dictionary, biblical reading overrides and the existing glosses. These are automatic reading aids and may contain errors. Full-text search remains limited to the existing editions. Verse anchors follow the reader’s English numbering. Notes explain the differences in 2 Corinthians 13, 3 John 1 and Revelation 12. Psalm headings numbered zero appear above the text. The repeated headings numbered 24:0 and 47:0 are assigned to Psalms 25 and 48 by source order.

With a production export and the preview server running, use `KOUGO_DEV_URL=http://127.0.0.1:3847 pnpm exec playwright test tests/kougo.spec.ts` to check both modes.

### Checks and deployment

Run the same checks as the pull request workflow after staging any intended chapter updates.

```bash
pnpm typecheck
pnpm build
git diff --exit-code -- src/data/
```

The CI build regenerates the chapters, checks font coverage and exports the static Next.js site to `out/`. The final check catches changes to tracked chapter files left by the build. Pushes to `master` run the [Pages workflow](.github/workflows/pages.yml), which sets `NEXT_PUBLIC_BASE_PATH` from GitHub Pages and publishes the export. Local development uses an empty base path.

### Runtime measurements

After `pnpm build`, start `node scripts/serve-out.mjs` and run `node scripts/benchmark-runtime.mjs` in a second terminal. Use the same machine and Chromium version for both runs, with other builds and tests stopped.

The benchmark counts subresources and decoded route bytes for five seconds after page load, repeats Books at 3 Mbps with 150 ms latency, then checks a previously cached chapter offline. Fresh browser contexts isolate the synthetic bookmarks from your own library. Library timings run from the V keydown to the frame after rows appear. Compare the first open separately from the median of five reopens. The 5,000-bookmark case uses 4× CPU throttling.

## Maintaining the texts

Edit the source files in `data/` and commit the regenerated books in `src/data/`. The server reads the full corpus at build time. Each page receives the available Japanese editions and both English translations for one chapter, the glosses used there and verse counts for the passage menu.

`pnpm chapter` rebuilds `src/data/john.json` from `data/taisho-marked.txt`, `data/meiji-john.wiki`, `data/kjv-john.txt`, and `data/gloss-table.mjs`. Chapters are marked with `##` headings in the Taishō and KJV files and `== 第n章 ==` headings in the Meiji file. The 1917 verses are checked against `data/taisho-plain.json` before the file is written.

The same command builds `src/data/mark.json` from `data/taisho-mark.txt`, `data/taisho-mark-plain.json`, `data/meiji-mark.wiki` and `data/kjv-mark.txt`. Mark’s Meiji readings are already in modern kana. Entries in `data/mark-glosses.json` link additional readings to shared glosses and supply short English study notes for new vocabulary.

The remaining New Testament books use the same file naming pattern as Mark. Matthew and Luke share additional entries in `data/matthew-luke-glosses.json`. Acts and Romans reuse the four Gospels’ glosses and share `data/acts-romans-glosses.json`. The books from 1 Corinthians through Revelation extend the shared vocabulary in `data/epistles-glosses.json`. The `dictionary` entries contain a JMdict headword, reading and short English sense. The `aliases` map other readings to existing entries, and `notes` supply contextual glosses.

The Old Testament books are listed in `oldTestament` in `src/lib/chapter.ts` and built by `buildOldTestamentBook` in `scripts/build-chapter.mjs`. Each `data/meiji-<slug>.json` contains an array of chapters. Within each chapter, a string covers one KJV verse. An object such as `{ "n": 3, "end": 5, "text": "…" }` covers an inclusive range. The builder checks that the ranges are consecutive and that every verse in `data/kjv-<slug>.txt` is covered exactly once.

Old Testament lookups use `data/old-testament-glosses.json`. The `shared` list selects existing New Testament glosses by surface form and reading. The `notes` entries pair a reading with an English explanation. The builder matches the longest listed word first and fails on uncovered kanji or undecoded numeric character references. Each written form has one entry across the Old Testament, so the reading and senses are general study aids and may vary in context. The original verse text stays unchanged.

### Font coverage

The reader splits the regular-weight Furifont serif and sans subsets into `unicode-range` frequency/co-occurrence WOFF2 slices (`src/fonts/serif-*.woff2`, `src/fonts/sans-*.woff2`, `src/fonts/fonts-serif.css`, and lazy-loaded `src/fonts/fonts-sans.css`) so each chapter downloads only the glyph slices it uses. `pnpm fonts` scans book titles, token text (`s`) and readings (`r`) in every edition under `src/data/`. If the character set changes, it downloads missing originals and installs missing Python tools in `.font-venv` (requires venv and pip). Commit updated `src/fonts/` files and `src/fonts/coverage.json` with the chapter changes.

The script selects plain Japanese glyphs with `ss01` and checks glyphs and advances against the originals. Characters missing from one face use the CSS fallback, including 唾 in Sans. The characters 帓, 湱, 獾, 靀, 鸅, 鸆, 麆, 麣, 齑, 齼 and 𤧚 use bundled Noto Serif TC and Noto Sans TC subsets. Generation stops if a character has no bundled font.

## Sources

The Old Testament books use the public-domain 1887 Meiji text from [biblequote](https://github.com/Arbeit2025/biblequote/tree/ea0ce42f65ebf23cb9792b94c70af2285544a4fe) (Japanese Wikisource and CrossWire JapBungo) and the same KJV source as Mark. Exodus 7:24–25 is split before ヱホバ河を撃たまひて to match KJV numbering. Leviticus follows the source verse breaks throughout. Numeric character references are decoded to their original characters, including 鸅鸆 in Leviticus 11:18.

Numbers (1,288 verses), Deuteronomy (959), Joshua (658), Judges (618) and Ruth (85) follow the source verse breaks throughout. In Ruth 2:20, the damaged character in 縁ある者 is restored from [JapBungo](https://github.com/scrollmapper/bible_databases/blob/master/formats/json/JapBungo.json).

The ten books from 1 Samuel through Job add 242 chapters and 6,727 verses. All three texts follow the same verse numbering. The [JapBungo transcription](https://github.com/scrollmapper/bible_databases/blob/master/formats/json/JapBungo.json) supplies one damaged character each in Ezra 5:5 and 7:10, Nehemiah 3:11, 5:7 and 11:12, and Esther 2:16, 8:3 and 9:27.

Psalms through Malachi add 451 chapters and 9,205 verse numbers. Psalm headings remain with the opening verse where the source includes them. Meiji combines Psalms 49:1–2, 49:8–9, 50:16–17, 58:4–5, 63:5–6, 66:13–14, 76:8–9, 89:50–51, 105:5–6, 113:5–6 and 132:3–5, Proverbs 26:18–19 and Jeremiah 9:25–26. The reader shows each passage once beside its English verses.

[JapBungo](https://github.com/scrollmapper/bible_databases/blob/master/formats/json/JapBungo.json) supplies the missing text of Isaiah 1 and 55:8 and the readings for damaged characters in Jeremiah, Lamentations, Daniel, Hosea, Joel, Micah, Habakkuk and Zechariah. The transcription omits a stray Latin letter at Isaiah 59:11, a dictionary reference after 上咢 in Ezekiel 3:26 and an extra replacement character in Micah 4:4.

Genesis, Exodus and Leviticus cover 1,533, 1,213 and 859 verses respectively. The glossary includes original study notes on the offering names in Leviticus 1–5. For example, 素祭 is a grain offering, called a “meat offering” in the KJV. References for the sacrificial vocabulary include [Strong’s Hebrew dictionary](https://github.com/openscriptures/strongs/blob/master/hebrew/strongs-hebrew-dictionary.js) (H5930, H4503, H8002, H2403 and H817) and [Brown–Driver–Briggs](https://github.com/openscriptures/HebrewLexicon/blob/master/BrownDriverBriggs.xml). These references help explain the English senses. The headword readings are editorial aids, especially for the rare animal names in Leviticus 11.

The 1917 wording is the Taishō revision. The 1880 wording follows the public transcription of the 1904 printing of the Meiji New Testament, including that edition’s ruby, with furigana respelled in modern kana. The King James Version (1611, 1769 Cambridge standard text) is also in the public domain.

The [Berean Standard Bible](https://berean.bible/) is in the public domain. `data/bsb.json` contains the supported books from [Scrollmapper’s BSB transcription](https://github.com/scrollmapper/bible_databases/blob/e1b254cef86d0e65b1a5d1a94b8b112d0f296a2c/formats/json/BSB.json), keyed by book slug with chapters and verses in numerical order. Keep the 16 empty verse slots when updating the file. The reader displays them as `[Omitted in BSB]` to preserve alignment. The static build checks each chapter’s verse count against the KJV.

Mark follows the Wikisource transcriptions of [大正改訳](https://ja.wikisource.org/wiki/マルコ傳福音書_(文語訳)) and [明治元訳](https://ja.wikisource.org/wiki/馬可傳福音書(明治元訳)). Taishō readings draw on [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b41.html). The [KJV text](https://github.com/thiagobodruk/bible/blob/master/json/en_kjv.json) has normalized punctuation spacing. All 678 verse numbers are aligned. Taishō marks 7:16, 9:44, 9:46, 11:26 and 15:28 as `[なし]`. Meiji combines 1:43–44 and 5:3–4.

The remaining New Testament books use the same KJV source and the following Japanese texts.

| Book | Taishō | Meiji | Taishō readings |
| --- | --- | --- | --- |
| Matthew | [マタイ傳福音書](https://ja.wikisource.org/wiki/マタイ傳福音書(文語訳)) | [馬太傳福音書](https://ja.wikisource.org/wiki/馬太傳福音書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b40.html) |
| Luke | [ルカ傳福音書](https://ja.wikisource.org/wiki/ルカ傳福音書(文語訳)) | [路加傳福音書](https://ja.wikisource.org/wiki/路加傳福音書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b42.html) |
| Acts | [使徒行傳](https://ja.wikisource.org/wiki/使徒行傳(文語訳)) | [使徒行傳](https://ja.wikisource.org/wiki/使徒行傳(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b44.html) |
| Romans | [ロマ人への書](https://ja.wikisource.org/wiki/ロマ人への書(文語訳)) | [羅馬書](https://ja.wikisource.org/wiki/羅馬書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b45.html) |
| 1 Corinthians | [コリント人への前の書](https://ja.wikisource.org/wiki/コリント人への前の書(文語訳)) | [哥林多前書](https://ja.wikisource.org/wiki/哥林多前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b46.html) |
| 2 Corinthians | [コリント人への後の書](https://ja.wikisource.org/wiki/コリント人への後の書(文語訳)) | [哥林多後書](https://ja.wikisource.org/wiki/哥林多後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b47.html) |
| Galatians | [ガラテヤ人への書](https://ja.wikisource.org/wiki/ガラテヤ人への書_(文語訳)) | [加拉太書](https://ja.wikisource.org/wiki/加拉太書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b48.html) |
| Ephesians | [エペソ人への書](https://ja.wikisource.org/wiki/エペソ人への書_(文語訳)) | [以弗所書](https://ja.wikisource.org/wiki/以弗所書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b49.html) |
| Philippians | [ピリピ人への書](https://ja.wikisource.org/wiki/ピリピ人への書_(文語訳)) | [腓立比書](https://ja.wikisource.org/wiki/腓立比書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b50.html) |
| Colossians | [コロサイ人への書](https://ja.wikisource.org/wiki/コロサイ人への書(文語訳)) | [哥羅西書](https://ja.wikisource.org/wiki/哥羅西書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b51.html) |
| 1 Thessalonians | [テサロニケ人への前の書](https://ja.wikisource.org/wiki/テサロニケ人への前の書_(文語訳)) | [帖撒羅尼迦前書](https://ja.wikisource.org/wiki/帖撒羅尼迦前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b52.html) |
| 2 Thessalonians | [テサロニケ人への後の書](https://ja.wikisource.org/wiki/テサロニケ人への後の書_(文語訳)) | [帖撒羅尼迦後書](https://ja.wikisource.org/wiki/帖撒羅尼迦後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b53.html) |
| 1 Timothy | [テモテへの前の書](https://ja.wikisource.org/wiki/テモテへの前の書_(文語訳)) | [提摩太前書](https://ja.wikisource.org/wiki/提摩太前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b54.html) |
| 2 Timothy | [テモテへの後の書](https://ja.wikisource.org/wiki/テモテへの後の書_(文語訳)) | [提摩太後書](https://ja.wikisource.org/wiki/提摩太後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b55.html) |
| Titus | [テトスへの書](https://ja.wikisource.org/wiki/テトスへの書_(文語訳)) | [提多書](https://ja.wikisource.org/wiki/提多書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b56.html) |
| Philemon | [ピレモンへの書](https://ja.wikisource.org/wiki/ピレモンへの書_(文語訳)) | [腓利門書](https://ja.wikisource.org/wiki/腓利門書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b57.html) |
| Hebrews | [ヘブル人への書](https://ja.wikisource.org/wiki/ヘブル人への書_(文語訳)) | [希伯來書](https://ja.wikisource.org/wiki/希伯來書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b58.html) |
| James | [ヤコブの書](https://ja.wikisource.org/wiki/ヤコブの書(文語訳)) | [雅各書](https://ja.wikisource.org/wiki/雅各書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b59.html) |
| 1 Peter | [ペテロの前の書](https://ja.wikisource.org/wiki/ペテロの前の書_(文語訳)) | [彼得前書](https://ja.wikisource.org/wiki/彼得前書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b60.html) |
| 2 Peter | [ペテロの後の書](https://ja.wikisource.org/wiki/ペテロの後の書_(文語訳)) | [彼得後書](https://ja.wikisource.org/wiki/彼得後書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b61.html) |
| 1 John | [ヨハネの第一の書](https://ja.wikisource.org/wiki/ヨハネの第一の書(文語訳)) | [約翰第一書](https://ja.wikisource.org/wiki/約翰第一書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b62.html) |
| 2 John | [ヨハネの第二の書](https://ja.wikisource.org/wiki/ヨハネの第二の書(文語訳)) | [約翰第二書](https://ja.wikisource.org/wiki/約翰第二書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b63.html) |
| 3 John | [ヨハネの第三の書](https://ja.wikisource.org/wiki/ヨハネの第三の書(文語訳)) | [約翰第三書](https://ja.wikisource.org/wiki/約翰第三書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b64.html) |
| Jude | [ユダの書](https://ja.wikisource.org/wiki/ユダの書_(文語訳)) | [猶太書](https://ja.wikisource.org/wiki/猶太書(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b65.html) |
| Revelation | [ヨハネの默示録](https://ja.wikisource.org/wiki/ヨハネの默示録(文語訳)) | [約翰默示録](https://ja.wikisource.org/wiki/約翰默示録(明治元訳)) | [文語訳聖書【ルビ付】](https://bungo.iinaa.net/b66.html) |

The reader aligns 1,071 verse numbers in Matthew and 1,151 in Luke. Taishō marks Matthew 17:21, 18:11, 23:14 and Luke 17:36, 23:17 as `[なし]`. Luke 2:4–5 follows the verse break in the ruby edition. Meiji combines Luke 8:41–42, 11:5–6, 20:42–43 and 24:6–7. Its final verse of Luke 17 is numbered 36 in the transcription. The reader places that sentence at 37 with the corresponding KJV and Taishō text and inserts `[なし]` at 36.

Acts covers 1,007 verse numbers and Romans covers 433. Taishō marks Acts 8:37, 15:34, 24:7, 28:29 and Romans 16:24 as `[なし]`. The reader splits the combined Taishō prayer in Acts 1:24–25 before ユダ. Meiji Acts 15 skips the sentence at KJV verse 34, so the reader inserts `[なし]` there and displays the remaining verses at 35–41.

Meiji combines Acts 2:34–35, 4:29–30, 15:25–26, 20:37–38, 21:35–36, 24:20–21 and 25:2–3, plus Romans 2:8–9, 3:25–26, 15:18–19 and 16:25–26.

Both Japanese editions combine 2 Corinthians 8:3–4 and Ephesians 2:14–15 and 3:14–15. Meiji also combines 1 Corinthians 5:4–5 and 15:51–52, Ephesians 1:20–21, Philippians 1:10–11, Colossians 1:3–4, 1:19–20 and 2:20–22, and 1 Thessalonians 2:11–12. The reader keeps these ranges together alongside the corresponding KJV verses.

The final eleven books cover 1,209 verse numbers. Taishō combines Titus 3:5–6, Hebrews 7:15–16 and 1 Peter 3:1–2. Meiji combines Hebrews 7:20–22, Jude 24–25 and Revelation 18:17–18. To match the KJV and Meiji numbering, the reader joins Taishō 3 John 1:14–15 at verse 14 and places the sentence from Taishō Revelation 12:18 at the beginning of 13:1.

English glosses are shortened from [JMdict](https://www.edrdg.org/jmdict/j_jmdict.html) and JMnedict, Electronic Dictionary Research and Development Group, and are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Notes marked 文語の注 are study notes for literary Japanese, not dictionary entries.

The serif and sans faces are Furifont, by Anthony Fu, built from Source Han Serif and Source Han Sans. The font files are under the [SIL Open Font License 1.1](public/fonts/OFL.txt). Their reserved name “Source” is not used. The reader disables Furifont’s built-in readings so each edition supplies its own furigana. See the [dictionary data notices](public/fonts/DATA-LICENSE.md) and the licenses for the [Noto Serif TC](public/fonts/NotoSerifTC-OFL.txt) and [Noto Sans TC](public/fonts/NotoSansTC-OFL.txt) fallback fonts.

## License

Cameron Morgan’s application source, scripts, and study notes marked 文語の注 are under the [MIT License](LICENSE), copyright 2026.

Borrowed material keeps its own terms, recorded in [LICENSE](LICENSE). English glosses shortened from JMdict and JMnedict, in `data/gloss-table.mjs`, `data/matthew-luke-glosses.json`, `data/acts-romans-glosses.json`, `data/epistles-glosses.json` and the generated books in `src/data/`, are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The 1880 and 1917 New Testament wording in all 27 books is public domain. The Furifont subsets remain under the [SIL Open Font License 1.1](public/fonts/OFL.txt); the notices in `public/fonts` stay as they are, including [public/fonts/DATA-LICENSE.md](public/fonts/DATA-LICENSE.md).

## Local verification

Lint, typecheck, test, build and verify the reader and generated files with `mise run verify`. Install dependencies first with `pnpm install --frozen-lockfile`. Install Chromium once with `pnpm exec playwright install chromium`.

### Performance and accessibility

Run `mise run test:site` after building to check the current export at 390 and 1440 pixels. Playwright checks rendering, keyboard focus on interactive pages, horizontal overflow, images and axe WCAG A/AA rules. Automated checks cover the configured routes only.

[Site budgets](.github/site-budget.json) limit the export size and each route's initial local assets. Sizes use KiB, with gzip estimates for text, combined JavaScript and CSS totals, and the largest individual image and font. The load timer measures local navigation through font and content readiness. CI also times the production build and saves measurements in the run summary. Review the failing route and asset changes before adjusting a limit.

### Editorial checks

Run `mise run check:content` to compare checked-in chapters with the KJV sources and verse counts. It checks BSB numbering and known omissions, Japanese edition years, continuous verse coverage including combined verses, and gloss keys and attribution. Run `pnpm chapter` after editing source texts, then review the generated changes. The same checks run in `pnpm test` and `mise run verify`.
