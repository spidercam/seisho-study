"""Refresh unicode-range sliced reader fonts when the scripture character set changes."""
from __future__ import annotations
from collections import Counter
import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
fonts = root / "src/fonts"
runs = set()
freq = Counter()
char_first_chapter = {}
taisho_chars = set()
john1_chars = set()
genesis1_chars = set()

# Version tag lets us force regeneration when the slicing strategy changes.
SLICE_SCHEMA_VERSION = 4
FALLBACK_CHARS = set("帓湱獾靀鸅鸆麆麣齑齼𤧚")
FAMILIES = ("Sans", "Serif")
# Noto TC covers rare characters absent from both Furifont faces.
fallbacks = [fonts / f"Noto{family}TC.woff2" for family in FAMILIES]
manifest = fonts / "coverage.json"
css_paths = {family: fonts / f"fonts-{family.lower()}.css" for family in FAMILIES}


def build_slices(chars_to_slice: set[str]) -> list[list[int]]:
    """Partition characters into deterministic frequency/co-occurrence slices.

    - Slice 0: top 180 globally most frequent characters (kana, punctuation,
      core kanji) shared across almost every chapter.
    - Slice 1: remaining characters used by John 1 (default landing page) so
      the home page downloads only 2 small slices (~75 KB instead of 930 KB).
    - Slice 2: remaining characters used by Genesis 1.
    - Remaining Taisho NT characters in ~65-glyph slices ordered by frequency
      and first-chapter co-occurrence, followed by Meiji/OT-only characters in
      ~70-glyph book-ordered slices so NT chapters skip OT-only kanji.
    """
    ordered = sorted(chars_to_slice, key=lambda c: (-freq[c], ord(c)))
    slices: list[list[str]] = []
    assigned: set[str] = set()

    def take(group: list[str], chunk_size: int | None = None):
        items = [c for c in group if c in chars_to_slice and c not in assigned]
        if not items:
            return
        if chunk_size is None:
            slices.append(items)
            assigned.update(items)
            return
        for i in range(0, len(items), chunk_size):
            chunk = items[i : i + chunk_size]
            slices.append(chunk)
            assigned.update(chunk)

    # Core slice: kana + punctuation + highest-frequency kanji
    take(ordered[:180])
    # Landing pages: John 1 and Genesis 1
    take(sorted(john1_chars, key=lambda c: (-freq[c], ord(c))))
    take(sorted(genesis1_chars, key=lambda c: (-freq[c], ord(c))))

    # Remaining Taisho NT characters (frequent tier first, then chapter-clustered)
    rest_taisho = [c for c in ordered if c in taisho_chars and c not in assigned]
    wide_taisho = [c for c in rest_taisho if freq[c] >= 40]
    tail_taisho = sorted(
        [c for c in rest_taisho if freq[c] < 40],
        key=lambda c: (char_first_chapter.get(c, 9999), -freq[c], ord(c)),
    )
    take(wide_taisho, 65)
    take(tail_taisho, 65)

    # Remaining Meiji/OT-only characters (frequent tier first, then chapter-clustered)
    rest_other = [c for c in ordered if c not in assigned]
    wide_other = [c for c in rest_other if freq[c] >= 40]
    tail_other = sorted(
        [c for c in rest_other if freq[c] < 40],
        key=lambda c: (char_first_chapter.get(c, 9999), -freq[c], ord(c)),
    )
    take(wide_other, 70)
    take(tail_other, 70)

    return [sorted(ord(c) for c in group) for group in slices]


def format_unicode_range(codepoints: list[int]) -> str:
    """Format sorted codepoints into compact CSS unicode-range intervals."""
    if not codepoints:
        return ""
    ranges = []
    start = prev = codepoints[0]
    for cp in codepoints[1:]:
        if cp == prev + 1:
            prev = cp
        else:
            ranges.append(
                f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}"
            )
            start = prev = cp
    ranges.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
    return ", ".join(ranges)


def slice_files() -> list[Path]:
    return sorted(
        p for p in fonts.glob("*.woff2")
        if p.name.startswith(("sans-", "serif-"))
    )


def fingerprint(characters):
    tracked = [*slice_files(), *fallbacks]
    for path in css_paths.values():
        if path.exists():
            tracked.append(path)
    return {
        "schema": SLICE_SCHEMA_VERSION,
        "characters": hashlib.sha256("".join(sorted(characters)).encode()).hexdigest(),
        **{path.name: hashlib.sha256(path.read_bytes()).hexdigest() for path in tracked},
    }


def up_to_date(chars):
    return (
        bool(chars)
        and manifest.exists()
        and all(p.exists() for p in css_paths.values())
        and bool(slice_files())
        and json.loads(manifest.read_text()) == fingerprint(chars)
    )


# The data builder already visits every token. Only rescan for frequencies
# and shaping runs when slices need regeneration or when run standalone.
if "--characters" in sys.argv and up_to_date(set(sys.stdin.buffer.read().decode("utf-8"))):
    sys.exit(0)

chapter_idx = 0
for path in sorted((root / "src/data").rglob("*.json")):
    book = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(book, dict) or "chapters" not in book:
        continue
    slug = path.stem
    for chapter in book["chapters"]:
        chapter_idx += 1
        for ed_idx, edition in enumerate(chapter["editions"]):
            is_taisho = edition["id"] == "taisho"
            is_john1 = slug == "john" and chapter["number"] == 1 and ed_idx == 0
            is_genesis1 = slug == "genesis" and chapter["number"] == 1 and ed_idx == 0
            ed_runs = [edition["book"]]
            for paragraph in edition["paragraphs"]:
                for verse in paragraph:
                    for token in verse["tokens"]:
                        ed_runs.append(token["s"])
                        if token.get("r"):
                            ed_runs.append(token["r"])
            for text in ed_runs:
                runs.add(text)
                for ch in text:
                    freq[ch] += 1
                    if is_taisho:
                        taisho_chars.add(ch)
                    if is_john1:
                        john1_chars.add(ch)
                    if is_genesis1:
                        genesis1_chars.add(ch)
                    if ch not in char_first_chapter:
                        char_first_chapter[ch] = chapter_idx

characters = set(freq.keys())
if not characters:
    sys.exit("No scripture tokens found under src/data")

if up_to_date(characters):
    sys.exit(0)

# Only install the generation tools when the checked-in fonts need updating.
try:
    import brotli
    import fontTools
    import uharfbuzz
except ImportError:
    env = root / ".font-venv"
    if Path(sys.prefix) == env:
        raise
    python = env / "bin/python"
    if python.exists() and (env / ".ready").exists():
        sys.exit(subprocess.call([python, __file__]))
    subprocess.run([sys.executable, "-m", "venv", env], check=True)
    subprocess.run([python, "-m", "pip", "install", "fonttools==4.60.2",
                    "brotli==1.2.1", "uharfbuzz==0.51.7"], check=True)
    (env / ".ready").touch()
    sys.exit(subprocess.call([python, __file__]))

subprocess.run(["node", root / "scripts/fetch-fonts.mjs"], check=True)

import uharfbuzz as hb
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


def shaper(font):
    data = io.BytesIO()
    font.flavor = None
    font.save(data)
    names = font.getGlyphOrder().copy()
    face = hb.Font(hb.Face(data.getvalue()))
    face.set_variations({"wght": 400})

    def shape(text):
        buffer = hb.Buffer()
        buffer.add_str(text)
        buffer.guess_segment_properties()
        buffer.language = "ja"
        hb.shape(face, buffer, {"ss01": True})
        return [(names[g.codepoint], p.x_advance)
                for g, p in zip(buffer.glyph_infos, buffer.glyph_positions)]

    return shape


uncovered = characters.copy()
for path in fallbacks:
    missing = FALLBACK_CHARS - set(map(chr, TTFont(path).getBestCmap()))
    if missing:
        sys.exit(f"{path.name} is missing {sorted(missing)}")
uncovered -= FALLBACK_CHARS

planned_slices = build_slices(characters - FALLBACK_CHARS)
css_rules_by_family: dict[str, list[str]] = {
    family: ["/* Generated by scripts/subset-fonts.py. Do not edit by hand. */"]
    for family in FAMILIES
}
generated_files: dict[Path, bytes] = {}

for family in FAMILIES:
    prefix = family.lower()
    font = TTFont(fonts / f"Furifont{family}VF.woff2")
    original = shaper(font)
    mapping = set(map(ord, characters)) & font.getBestCmap().keys()
    # Use the plain Japanese glyphs selected by ss01 directly in the cmap.
    plain = {code: original(chr(code))[0][0] for code in mapping}
    for table in font["cmap"].tables:
        if table.isUnicode():
            for code in table.cmap.keys() & mapping:
                table.cmap[code] = plain[code]
    # Instantiate the variable font once at wght=400 and subset to the full bible
    # first so per-slice subsetting is fast and exact.
    base_options = subset.Options()
    base_options.layout_features = ["liga", "kern", "ccmp", "vert", "vrt2"]
    base_options.name_IDs.append(13)
    base_options.name_IDs.append(14)
    base_subsetter = subset.Subsetter(base_options)
    base_subsetter.populate(unicodes=mapping)
    base_subsetter.subset(font)
    instantiateVariableFont(font, {"wght": 400}, inplace=True)
    full_result = shaper(font)
    for run in runs:
        if original(run) != full_result(run):
            raise ValueError((run, original(run), full_result(run)))

    base_buf = io.BytesIO()
    font.flavor = None
    font.save(base_buf)
    base_bytes = base_buf.getvalue()

    covered_all: set[str] = set()
    total_slice_bytes = 0
    slice_count = 0
    for idx, codepoints in enumerate(planned_slices):
        slice_codes = [cp for cp in codepoints if cp in mapping]
        if not slice_codes:
            continue
        slice_font = TTFont(io.BytesIO(base_bytes))
        opts = subset.Options()
        opts.layout_features = ["liga", "kern", "ccmp", "vert", "vrt2"]
        opts.name_IDs.append(13)
        opts.name_IDs.append(14)
        sub = subset.Subsetter(opts)
        sub.populate(unicodes=slice_codes)
        sub.subset(slice_font)
        slice_font.flavor = "woff2"
        out_buf = io.BytesIO()
        slice_font.save(out_buf)
        raw = out_buf.getvalue()

        out_buf.seek(0)
        slice_covered = set(map(chr, TTFont(out_buf).getBestCmap()))
        if not set(slice_codes).issubset(set(map(ord, slice_covered))):
            sys.exit(f"{family} slice {idx} lost characters")
        covered_all.update(slice_covered)

        filename = f"{prefix}-{slice_count:02d}.woff2"
        generated_files[fonts / filename] = raw
        total_slice_bytes += len(raw)
        slice_count += 1
        css_rules_by_family[family].append(
            f'@font-face {{\n'
            f'  font-family: "Furifont {family}";\n'
            f'  src: url("./{filename}") format("woff2");\n'
            f'  font-weight: 400;\n'
            f'  font-display: swap;\n'
            f'  ascent-override: 88%;\n'
            f'  descent-override: 12%;\n'
            f'  line-gap-override: 0%;\n'
            f'  unicode-range: {format_unicode_range(slice_codes)};\n'
            f'}}'
        )

    uncovered -= covered_all
    print(
        f"{family}: {len(covered_all)} characters across {slice_count} slices "
        f"({total_slice_bytes / 1024:.1f} KB total), fallback: {sorted(characters - covered_all)}"
    )

if uncovered:
    sys.exit(f"No bundled face covers {sorted(uncovered)}. Add a fallback font.")

# Remove stale monolithic or old slice files before writing new ones.
for old in [
    *slice_files(),
    fonts / "fonts.css",
    fonts / "ScriptureSans.woff2",
    fonts / "ScriptureSerif.woff2",
]:
    if old.exists() and old not in generated_files:
        old.unlink()

for path, content in generated_files.items():
    path.write_bytes(content)

for family, path in css_paths.items():
    path.write_text("\n\n".join(css_rules_by_family[family]) + "\n", encoding="utf-8")
manifest.write_text(json.dumps(fingerprint(characters), indent=2) + "\n", encoding="utf-8")
