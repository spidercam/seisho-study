export function parseKjv(source) {
  const chapters = new Map();
  let chapterNumber = null;
  let expectedVerse = 1;
  let verses = [];

  function finishChapter() {
    if (chapterNumber === null) return;
    if (chapterNumber !== chapters.size + 1 || !verses.length)
      throw new Error(`Empty or out-of-order KJV chapter ${chapterNumber}`);
    chapters.set(chapterNumber, verses);
    verses = [];
  }

  for (const rawLine of source.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;
    const heading = line.match(/^##\s*(\d+)$/);
    if (heading) {
      finishChapter();
      chapterNumber = Number(heading[1]);
      expectedVerse = 1;
      continue;
    }
    if (chapterNumber === null) {
      throw new Error(`KJV verse before a chapter heading: ${line}`);
    }
    const match = line.match(/^(\d+)\s+([\s\S]+)$/);
    if (!match) throw new Error(`Bad KJV line: ${line}`);
    const n = Number(match[1]);
    if (n !== expectedVerse) {
      throw new Error(
        `Expected KJV ${chapterNumber}:${expectedVerse}, got ${n}`,
      );
    }
    expectedVerse += 1;
    verses.push({ n, text: match[2] });
  }
  finishChapter();
  return chapters;
}
