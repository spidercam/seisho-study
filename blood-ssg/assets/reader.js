(() => {
  const LS = {
    theme: "seisho_theme",
    furi: "seisho_furi",
    en: "seisho_en",
    fs: "seisho_fs",
    last: "seisho_last",
    bm: "seisho_bookmarks",
    vocab: "seisho_vocab",
  };
  const body = document.body;
  const book = body.dataset.book || "";
  const chapter = Number(body.dataset.chapter || "0");

  const getJson = (k, fallback) => {
    try {
      return JSON.parse(localStorage.getItem(k) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  };
  const setJson = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };

  // Theme, furigana, English translation, font size
  const themes = ["light", "sepia", "dark"];
  let theme =
    localStorage.getItem(LS.theme) ||
    (window.matchMedia?.("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light");
  let furi = localStorage.getItem(LS.furi) || "on";
  let enMode = localStorage.getItem(LS.en) || "kjv";
  let fs = Number(localStorage.getItem(LS.fs) || "18");
  let bsbCache = null;

  function applyPrefs() {
    document.documentElement.dataset.theme = theme;
    body.dataset.furigana = furi;
    body.dataset.en = enMode;
    document.documentElement.style.setProperty("--fs", `${fs}px`);
    const tBtn = document.getElementById("btn-theme");
    if (tBtn) tBtn.textContent = `Theme: ${theme}`;
    const fBtn = document.getElementById("btn-furi");
    if (fBtn) {
      fBtn.textContent = `Furigana: ${furi}`;
      fBtn.setAttribute("aria-pressed", String(furi === "on"));
    }
    const eBtn = document.getElementById("btn-en");
    if (eBtn) eBtn.textContent = `EN: ${enMode.toUpperCase()}`;
    if (enMode === "bsb" && book && chapter) void loadBsb();
    else restoreKjv();
  }

  function restoreKjv() {
    for (const el of document.querySelectorAll(".v-en[data-kjv]")) {
      el.textContent = el.dataset.kjv || "";
    }
  }

  async function loadBsb() {
    if (!bsbCache) {
      try {
        const res = await fetch(`/data/b/${book}.json`);
        if (res.ok) bsbCache = await res.json();
      } catch {}
    }
    const chVerses = bsbCache?.[chapter - 1];
    if (!chVerses) return;
    for (const el of document.querySelectorAll(".v-en[data-v]")) {
      const idx = Number(el.dataset.v) - 1;
      if (chVerses[idx]) el.textContent = chVerses[idx];
    }
  }

  // Save Continue Reading on chapter pages; render it on home page
  if (book && chapter) {
    setJson(LS.last, {
      book,
      chapter,
      title: document.title.replace(" — Seisho Study", ""),
      url: `/${book}/${chapter}/`,
    });
  } else {
    const last = getJson(LS.last, null);
    const slot = document.getElementById("continue-reading");
    if (
      last &&
      slot &&
      typeof last.url === "string" &&
      last.url.startsWith("/") &&
      !last.url.startsWith("//")
    ) {
      const link = document.createElement("a");
      link.className = "btn";
      link.href = last.url;
      link.textContent = `Continue reading: ${String(last.title ?? "")} →`;
      slot.replaceChildren(link);
    }
  }

  // Edition switcher (Taisho / Meiji / Kougo)
  document.getElementById("sel-edition")?.addEventListener("change", (e) => {
    const id = e.target.value;
    for (const pane of document.querySelectorAll(".edition-pane")) {
      pane.hidden = pane.dataset.edition !== id;
    }
  });

  document.getElementById("btn-theme")?.addEventListener("click", () => {
    theme = themes[(themes.indexOf(theme) + 1) % themes.length];
    localStorage.setItem(LS.theme, theme);
    applyPrefs();
  });
  document.getElementById("btn-furi")?.addEventListener("click", () => {
    furi = furi === "on" ? "off" : "on";
    localStorage.setItem(LS.furi, furi);
    applyPrefs();
  });
  document.getElementById("btn-en")?.addEventListener("click", () => {
    const order = ["kjv", "bsb", "off"];
    enMode = order[(order.indexOf(enMode) + 1) % order.length];
    localStorage.setItem(LS.en, enMode);
    applyPrefs();
  });
  document.getElementById("btn-fs-up")?.addEventListener("click", () => {
    fs = Math.min(28, fs + 2);
    localStorage.setItem(LS.fs, String(fs));
    applyPrefs();
  });
  document.getElementById("btn-fs-dn")?.addEventListener("click", () => {
    fs = Math.max(14, fs - 2);
    localStorage.setItem(LS.fs, String(fs));
    applyPrefs();
  });

  // Bookmarks
  function renderBookmarks() {
    const bms = new Set(getJson(LS.bm, []));
    for (const row of document.querySelectorAll(".verse-row[data-ref]")) {
      row.classList.toggle("bookmarked", bms.has(row.dataset.ref));
    }
  }
  document.addEventListener("click", (e) => {
    const vnum = e.target.closest?.(".v-num[data-ref]");
    if (!vnum) return;
    const ref = vnum.dataset.ref;
    const list = getJson(LS.bm, []);
    const idx = list.indexOf(ref);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(ref);
    setJson(LS.bm, list);
    renderBookmarks();
  });

  // Word Gloss Popover (fetches /data/g/<book>/<ch>.json lazily)
  let glossData = null;
  let popover = null;
  function closePopover() {
    if (popover) {
      popover.remove();
      popover = null;
    }
    for (const n of document.querySelectorAll(".tok.active")) {
      n.classList.remove("active");
    }
  }
  document.addEventListener("click", async (e) => {
    const tok = e.target.closest?.(".tok[data-g]");
    if (!tok) {
      if (!e.target.closest?.(".popover")) closePopover();
      return;
    }
    e.stopPropagation();
    closePopover();
    tok.classList.add("active");
    if (!glossData && book && chapter) {
      try {
        const res = await fetch(`/data/g/${book}/${chapter}.json`);
        if (res.ok) glossData = await res.json();
      } catch {}
    }
    const key = tok.dataset.g;
    const entry = glossData?.[key];
    popover = document.createElement("div");
    popover.className = "popover";
    if (entry) {
      const heading = document.createElement("h3");
      heading.textContent = entry.l || tok.textContent || "";

      const metaEl = document.createElement("div");
      metaEl.className = "meta";
      metaEl.textContent = `${entry.r ? `${entry.r} · ` : ""}${entry.p || ""} (${entry.src || ""})`;

      const list = document.createElement("ul");
      for (const s of entry.s || []) {
        const li = document.createElement("li");
        li.textContent = String(s);
        list.append(li);
      }

      const saveBtn = document.createElement("button");
      saveBtn.className = "btn";
      saveBtn.id = "btn-save-vocab";
      saveBtn.type = "button";
      saveBtn.textContent = "Save to Vocabulary";
      saveBtn.addEventListener("click", () => {
        const vocab = getJson(LS.vocab, []);
        if (!vocab.some((v) => v.key === key)) {
          vocab.push({
            key,
            lemma: entry.l || tok.textContent,
            reading: entry.r || "",
            gloss: (entry.s || []).join("; "),
          });
          setJson(LS.vocab, vocab);
        }
        closePopover();
      });

      popover.append(heading, metaEl, list, saveBtn);
    } else {
      const heading = document.createElement("h3");
      heading.textContent = tok.textContent || "";

      const metaEl = document.createElement("div");
      metaEl.className = "meta";
      metaEl.textContent = key || "";

      popover.append(heading, metaEl);
    }
    document.body.appendChild(popover);
    const r = tok.getBoundingClientRect();
    popover.style.left = `${Math.min(window.innerWidth - 360, Math.max(12, r.left))}px`;
    popover.style.top = `${Math.min(window.innerHeight - 200, r.bottom + 8)}px`;
  });

  // Study Library Modal (Bookmarks + Saved Vocabulary)
  const libModal = document.getElementById("library-modal");
  document.getElementById("btn-library")?.addEventListener("click", () => {
    if (!libModal) return;
    const bms = getJson(LS.bm, []);
    const vocab = getJson(LS.vocab, []);
    const bodyEl = document.getElementById("library-body");
    if (bodyEl) {
      const bmHeading = document.createElement("h4");
      bmHeading.textContent = `Bookmarks (${bms.length})`;
      const bmList = document.createElement("ul");
      if (bms.length) {
        for (const r of bms) {
          const [b, c, v] = String(r).split(":");
          const li = document.createElement("li");
          const link = document.createElement("a");
          link.href = `/${encodeURIComponent(b || "")}/${encodeURIComponent(c || "")}/#v${encodeURIComponent(v || "1")}`;
          link.textContent = String(r);
          li.append(link);
          bmList.append(li);
        }
      } else {
        const li = document.createElement("li");
        li.textContent =
          "No bookmarks yet. Click any verse number to bookmark it.";
        bmList.append(li);
      }

      const vHeading = document.createElement("h4");
      vHeading.textContent = `Saved Vocabulary (${vocab.length})`;
      const vList = document.createElement("ul");
      if (vocab.length) {
        for (const v of vocab) {
          const li = document.createElement("li");
          const strong = document.createElement("strong");
          strong.textContent = String(v.lemma ?? "");
          li.append(
            strong,
            document.createTextNode(
              ` (${String(v.reading ?? "")}) — ${String(v.gloss ?? "")}`,
            ),
          );
          vList.append(li);
        }
      } else {
        const li = document.createElement("li");
        li.textContent =
          "No saved vocabulary yet. Click any Japanese word to save it.";
        vList.append(li);
      }

      bodyEl.replaceChildren(bmHeading, bmList, vHeading, vList);
    }
    libModal.hidden = false;
  });

  // Full-Text Search Modal (powered by Blood seishoscan.wasm with JS fallback)
  const NT_BOOKS = [
    ["matthew", "Matthew"],
    ["mark", "Mark"],
    ["luke", "Luke"],
    ["john", "John"],
    ["acts", "Acts"],
    ["romans", "Romans"],
    ["1-corinthians", "1 Corinthians"],
    ["2-corinthians", "2 Corinthians"],
    ["galatians", "Galatians"],
    ["ephesians", "Ephesians"],
    ["philippians", "Philippians"],
    ["colossians", "Colossians"],
    ["1-thessalonians", "1 Thessalonians"],
    ["2-thessalonians", "2 Thessalonians"],
    ["1-timothy", "1 Timothy"],
    ["2-timothy", "2 Timothy"],
    ["titus", "Titus"],
    ["philemon", "Philemon"],
    ["hebrews", "Hebrews"],
    ["james", "James"],
    ["1-peter", "1 Peter"],
    ["2-peter", "2 Peter"],
    ["1-john", "1 John"],
    ["2-john", "2 John"],
    ["3-john", "3 John"],
    ["jude", "Jude"],
    ["revelation", "Revelation"],
  ];
  const NT_BOOK_OFFSET = 39;
  const QUERY_BUF_SIZE = 1024;
  const encoder = new TextEncoder();

  const searchModal = document.getElementById("search-modal");
  const searchInput = document.getElementById("search-input");
  const searchResults = document.getElementById("search-results");
  let wasmState = null;
  let kjvNtCache = null;
  let packedNt = null;

  async function ensureWasm() {
    if (wasmState) return wasmState;
    if (typeof WebAssembly === "undefined") return null;
    try {
      const res = await fetch("/wasm/seishoscan.wasm");
      if (!res.ok) return null;
      const { instance } = await WebAssembly.instantiate(
        await res.arrayBuffer(),
      );
      const exports = instance.exports;
      exports.__wasm_call_ctors();
      const alloc = (bytes) => {
        const ptr = exports.blood_alloc(Math.max(bytes, 1), 16);
        if (!ptr) throw new Error("seishoscan allocation failed");
        return ptr;
      };
      wasmState = { exports, alloc, queryPtr: alloc(QUERY_BUF_SIZE) };
    } catch {
      wasmState = null;
    }
    return wasmState;
  }

  function packKjvNt(wasm, data) {
    if (packedNt) return packedNt;
    const rows = [];
    let capacity = 0;
    for (const [bookIdx, chapters] of data) {
      for (let c = 0; c < chapters.length; c++) {
        for (let v = 0; v < chapters[c].length; v++) {
          const text = chapters[c][v] || "";
          const lower = text.toLowerCase();
          rows.push({ bookIdx, ch: c + 1, v: v + 1, text, lower });
          capacity += lower.length * 3;
        }
      }
    }
    const count = rows.length;
    const bytes = new Uint8Array(Math.max(capacity, 1));
    const offsets = new Uint32Array(count + 1);
    for (let i = 0; i < count; i++) {
      offsets[i + 1] =
        offsets[i] +
        encoder.encodeInto(rows[i].lower, bytes.subarray(offsets[i])).written;
    }
    const dataLen = offsets[count];
    const dataPtr = wasm.alloc(dataLen);
    const offsetsPtr = wasm.alloc(offsets.byteLength);
    const scoresPtr = wasm.alloc(count);
    if (dataLen > 0) {
      new Uint8Array(wasm.exports.memory.buffer, dataPtr, dataLen).set(
        bytes.subarray(0, dataLen),
      );
    }
    new Uint32Array(wasm.exports.memory.buffer, offsetsPtr, offsets.length).set(
      offsets,
    );
    packedNt = {
      rows,
      count,
      dataPtr,
      dataLen,
      offsetsPtr,
      offsetsLen: offsets.length,
      scoresPtr,
    };
    return packedNt;
  }

  function scanWithWasm(wasm, packed, terms) {
    const encoded = [];
    for (const term of terms) {
      const bytes = encoder.encode(term);
      if (bytes.length > QUERY_BUF_SIZE) return null;
      const flags =
        Number(/^[a-z0-9]/.test(term)) + 2 * Number(/[a-z0-9]$/.test(term));
      encoded.push({ bytes, flags });
    }
    const scores = new Uint8Array(
      wasm.exports.memory.buffer,
      packed.scoresPtr,
      packed.count,
    );
    scores.fill(2);
    for (const { bytes, flags } of encoded) {
      new Uint8Array(
        wasm.exports.memory.buffer,
        wasm.queryPtr,
        bytes.length,
      ).set(bytes);
      wasm.exports.scan(
        packed.dataPtr,
        packed.dataLen,
        packed.offsetsPtr,
        packed.offsetsLen,
        wasm.queryPtr,
        bytes.length,
        packed.scoresPtr,
        packed.count,
        flags,
      );
    }
    const finalScores = new Uint8Array(
      wasm.exports.memory.buffer,
      packed.scoresPtr,
      packed.count,
    );
    const exact = [];
    const fallback = [];
    for (let i = 0; i < packed.count; i++) {
      const s = finalScores[i];
      if (s === 2 && exact.length < 40) exact.push(packed.rows[i]);
      else if (s === 1 && exact.length === 0 && fallback.length < 40)
        fallback.push(packed.rows[i]);
    }
    return exact.length ? exact : fallback;
  }

  function openSearch() {
    if (!searchModal) return;
    searchModal.hidden = false;
    searchInput?.focus();
    void ensureWasm();
  }
  document.getElementById("btn-search")?.addEventListener("click", openSearch);
  for (const bd of document.querySelectorAll(".modal-backdrop")) {
    bd.addEventListener("click", (e) => {
      if (e.target === bd) bd.hidden = true;
    });
  }

  searchInput?.addEventListener("input", async () => {
    const q = searchInput.value.trim().toLowerCase();
    if (!searchResults) return;
    if (q.length < 2) {
      const p = document.createElement("p");
      p.textContent =
        "Type at least 2 characters to search (Blood WASM powered)...";
      searchResults.replaceChildren(p);
      return;
    }
    if (!kjvNtCache) {
      try {
        const res = await fetch("/data/search/kjv-nt.json");
        if (res.ok) kjvNtCache = await res.json();
      } catch {}
    }
    if (!kjvNtCache) {
      const p = document.createElement("p");
      p.textContent = "Search index not present in this build.";
      searchResults.replaceChildren(p);
      return;
    }
    const terms = q.split(/\s+/).filter(Boolean);
    const wasm = await ensureWasm();
    let hits = null;
    if (wasm && terms.length > 0) {
      try {
        hits = scanWithWasm(wasm, packKjvNt(wasm, kjvNtCache), terms);
      } catch {
        hits = null;
      }
    }
    if (!hits) {
      hits = [];
      for (const [bookIdx, chapters] of kjvNtCache) {
        for (let c = 0; c < chapters.length; c++) {
          for (let v = 0; v < chapters[c].length; v++) {
            const text = chapters[c][v];
            const lower = text?.toLowerCase();
            if (lower && terms.every((t) => lower.includes(t))) {
              hits.push({ bookIdx, ch: c + 1, v: v + 1, text });
              if (hits.length >= 40) break;
            }
          }
          if (hits.length >= 40) break;
        }
        if (hits.length >= 40) break;
      }
    }
    if (hits.length) {
      const nodes = hits.map((h) => {
        const div = document.createElement("div");
        div.className = "search-hit";
        const meta = NT_BOOKS[h.bookIdx - NT_BOOK_OFFSET];
        const small = document.createElement("small");
        if (meta) {
          const link = document.createElement("a");
          link.href = `/${meta[0]}/${h.ch}/#v${h.v}`;
          link.textContent = `${meta[1]} ${h.ch}:${h.v}`;
          small.append(link);
        } else {
          small.textContent = `Book #${h.bookIdx + 1} ${h.ch}:${h.v}`;
        }
        div.append(
          small,
          document.createElement("br"),
          document.createTextNode(String(h.text ?? "")),
        );
        return div;
      });
      searchResults.replaceChildren(...nodes);
    } else {
      const p = document.createElement("p");
      p.textContent = "No matches found.";
      searchResults.replaceChildren(p);
    }
  });

  // Keyboard shortcuts
  document.addEventListener("keydown", (e) => {
    if (
      e.target &&
      ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)
    ) {
      if (e.key === "Escape" && searchModal) searchModal.hidden = true;
      return;
    }
    if (
      e.key === "/" ||
      ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")
    ) {
      e.preventDefault();
      openSearch();
    } else if (e.key === "Escape") {
      closePopover();
      if (searchModal) searchModal.hidden = true;
      if (libModal) libModal.hidden = true;
    } else if (e.key === "f") {
      document.getElementById("btn-furi")?.click();
    } else if (e.key === "t") {
      document.getElementById("btn-theme")?.click();
    } else if (e.key === "e") {
      document.getElementById("btn-en")?.click();
    } else if (e.key === "ArrowLeft") {
      const a = document.getElementById("nav-prev");
      if (a) location.href = a.href;
    } else if (e.key === "ArrowRight") {
      const a = document.getElementById("nav-next");
      if (a) location.href = a.href;
    }
  });

  applyPrefs();
  renderBookmarks();
})();
