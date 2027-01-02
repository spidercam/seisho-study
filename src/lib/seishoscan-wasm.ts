import type { EnglishFile, JapaneseFile, ReadingFile } from "@/lib/assets";
import {
  normalizeForHighlight,
  normalizeJapaneseSearch,
  type SearchJaVerse,
} from "@/lib/chapter";
import { withBasePath } from "@/lib/site";

type SeishoscanExports = {
  memory: WebAssembly.Memory;
  __wasm_call_ctors: () => void;
  blood_alloc: (size: number, align: number) => number;
  scan: (
    dataPtr: number,
    dataLen: number,
    offsetsPtr: number,
    offsetsLen: number,
    needlePtr: number,
    needleLen: number,
    scoresPtr: number,
    scoresLen: number,
    flags: number,
  ) => void;
};

type PackedIndex = {
  dataPtr: number;
  dataLen: number;
  offsetsPtr: number;
  offsetsLen: number;
  scoresPtr: number;
  count: number;
  bookStarts: Map<number, number>;
};

export type WasmBucketScan = {
  scores: Uint8Array;
  bookStarts: Map<number, number>;
};

export type WasmScanner = {
  scanEnglish: (
    books: [number, string[][]][],
    terms: string[],
  ) => WasmBucketScan | null;
  scanJapanese: (
    books: [number, SearchJaVerse[][]][],
    terms: string[],
    kind: "surface" | "reading",
  ) => WasmBucketScan | null;
};

export type ScannableFile = EnglishFile | JapaneseFile | ReadingFile;

const QUERY_BUF_SIZE = 1024;
const WASM_URL = "/wasm/seishoscan.wasm";

export function createWasmScanner(instance: WebAssembly.Instance): WasmScanner {
  const exports = instance.exports as unknown as SeishoscanExports;
  exports.__wasm_call_ctors();

  const encoder = new TextEncoder();
  const alloc = (bytes: number): number => {
    const ptr = exports.blood_alloc(Math.max(bytes, 1), 16);
    if (!ptr) throw new Error("seishoscan allocation failed");
    return ptr;
  };

  const queryPtr = alloc(QUERY_BUF_SIZE);
  const packedEnglish = new WeakMap<object, PackedIndex>();
  const packedSurface = new WeakMap<object, PackedIndex>();
  const packedReading = new WeakMap<object, PackedIndex>();

  function packRows(
    rows: string[],
    bookStarts: Map<number, number>,
  ): PackedIndex {
    const count = rows.length;
    let capacity = 0;
    for (let i = 0; i < count; i++) {
      capacity += rows[i].length * 3;
    }
    const data = new Uint8Array(Math.max(capacity, 1));
    const offsets = new Uint32Array(count + 1);
    for (let i = 0; i < count; i++) {
      offsets[i + 1] =
        offsets[i] +
        encoder.encodeInto(rows[i], data.subarray(offsets[i])).written;
    }
    const dataLen = offsets[count];
    const dataPtr = alloc(dataLen);
    const offsetsPtr = alloc(offsets.byteLength);
    const scoresPtr = alloc(count);

    if (dataLen > 0) {
      new Uint8Array(exports.memory.buffer, dataPtr, dataLen).set(
        data.subarray(0, dataLen),
      );
    }
    new Uint32Array(exports.memory.buffer, offsetsPtr, offsets.length).set(
      offsets,
    );

    return {
      dataPtr,
      dataLen,
      offsetsPtr,
      offsetsLen: offsets.length,
      scoresPtr,
      count,
      bookStarts,
    };
  }

  function runScan(
    packed: PackedIndex,
    terms: string[],
    english: boolean,
  ): WasmBucketScan | null {
    if (packed.count === 0) {
      return { scores: new Uint8Array(0), bookStarts: packed.bookStarts };
    }
    const encodedTerms: { bytes: Uint8Array; flags: number }[] = [];
    for (const term of terms) {
      if (!term) continue;
      const bytes = encoder.encode(term);
      if (bytes.length > QUERY_BUF_SIZE) return null;
      const flags = english
        ? Number(/^[a-z0-9]/.test(term)) + 2 * Number(/[a-z0-9]$/.test(term))
        : 0;
      encodedTerms.push({ bytes, flags });
    }

    const scoresView = new Uint8Array(
      exports.memory.buffer,
      packed.scoresPtr,
      packed.count,
    );
    scoresView.fill(2);

    for (const { bytes, flags } of encodedTerms) {
      new Uint8Array(exports.memory.buffer, queryPtr, bytes.length).set(bytes);
      exports.scan(
        packed.dataPtr,
        packed.dataLen,
        packed.offsetsPtr,
        packed.offsetsLen,
        queryPtr,
        bytes.length,
        packed.scoresPtr,
        packed.count,
        flags,
      );
    }

    // Copy scores out so subsequent scans on the same bucket don't overwrite them.
    const scores = new Uint8Array(packed.count);
    scores.set(
      new Uint8Array(exports.memory.buffer, packed.scoresPtr, packed.count),
    );
    return { scores, bookStarts: packed.bookStarts };
  }

  return {
    scanEnglish(books, terms) {
      let packed = packedEnglish.get(books);
      if (!packed) {
        const rows: string[] = [];
        const bookStarts = new Map<number, number>();
        for (const [bookIndex, chapters] of books) {
          bookStarts.set(bookIndex, rows.length);
          for (const chapter of chapters) {
            for (const verse of chapter) {
              rows.push(verse ? verse.toLowerCase() : "");
            }
          }
        }
        packed = packRows(rows, bookStarts);
        packedEnglish.set(books, packed);
      }
      return runScan(packed, terms, true);
    },

    scanJapanese(books, terms, kind) {
      const cache = kind === "reading" ? packedReading : packedSurface;
      let packed = cache.get(books);
      if (!packed) {
        const rows: string[] = [];
        const bookStarts = new Map<number, number>();
        const normalize =
          kind === "reading" ? normalizeJapaneseSearch : normalizeForHighlight;
        for (const [bookIndex, chapters] of books) {
          bookStarts.set(bookIndex, rows.length);
          for (const chapter of chapters) {
            for (const verse of chapter) {
              rows.push(normalize(verse[1]));
            }
          }
        }
        packed = packRows(rows, bookStarts);
        cache.set(books, packed);
      }
      return runScan(packed, terms, false);
    },
  };
}

let cachedScannerPromise: Promise<WasmScanner | null> | undefined;

export function loadWasmScanner(): Promise<WasmScanner | null> {
  if (cachedScannerPromise) return cachedScannerPromise;
  if (typeof WebAssembly === "undefined" || typeof fetch !== "function") {
    cachedScannerPromise = Promise.resolve(null);
    return cachedScannerPromise;
  }
  cachedScannerPromise = (async () => {
    try {
      const response = await fetch(withBasePath(WASM_URL));
      if (!response.ok) {
        cachedScannerPromise = undefined;
        return null;
      }
      let instance: WebAssembly.Instance;
      if (typeof WebAssembly.instantiateStreaming === "function") {
        try {
          const result = await WebAssembly.instantiateStreaming(
            response.clone(),
          );
          instance = result.instance;
        } catch {
          const bytes = await response.arrayBuffer();
          const result = await WebAssembly.instantiate(bytes);
          instance = result.instance;
        }
      } else {
        const bytes = await response.arrayBuffer();
        const result = await WebAssembly.instantiate(bytes);
        instance = result.instance;
      }
      return createWasmScanner(instance);
    } catch {
      cachedScannerPromise = undefined;
      return null;
    }
  })();
  return cachedScannerPromise;
}
