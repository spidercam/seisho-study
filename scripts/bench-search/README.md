# Full-text search benchmark

Run from the repository root with generated search files (`pnpm static-data`), Playwright Chromium, Blood, Clang with wasm32 support and wasm-ld. On the test Mac the PATH prefix was `$HOME/.blood/bin:/opt/homebrew/opt/lld@22/bin:/opt/homebrew/opt/llvm@22/bin`.

```sh
for i in 0 1 2; do
  ROTATE=$i node scripts/bench-search/run.mjs > "/tmp/search-$i.json" || break
done
```

Each Chromium page starts with one full-corpus workload. The runner loads the reader's scan from src/lib/scripture-search.ts, transpiles it and uses it on the main thread and in a dedicated worker. The worker loads its own data and returns all grouped results by structured clone. The Blood prototype uses the same JS normalization, packs UTF-8 once and scans in Wasm on the main thread. JS assembles the results. Every run compares serialized groups, positions, reading matches and book totals for each query. The benchmark worker returns all positions to isolate messaging costs. The production worker keeps positions and returns visible results only.

All timings are in ms. `ready` covers local mocked fetch, parsing, worker startup or Wasm loading. Exclude this artificial setup time from comparisons. `first` includes cache construction for the first query in each list. `delay` measures how long a zero-delay main-thread timer waited during that query. It is a responsiveness proxy. `samples` contains 15 timed repetitions per query after three warm-up passes, rotating the starting query. `heap` is post-GC V8 used heap in bytes across the page and worker. `memory` is Wasm linear memory capacity. Their sum is approximate and excludes browser overhead and transient allocations.

These are isolated scans. No network, React rendering, staggered bucket arrival, parallel verse hydration, reference jumps, Meiji switching or concordance lookup is timed. Each Japanese workload starts fresh, so switching to kana after a Japanese search may be cheaper in practice.

## Results on Apple M1 Pro

Chromium 161.0.8219.4, Blood 0.0.24 release, Node 26.15.1. Wasm size was 19,149 bytes or 7,335 gzipped, excluding JS glue. All 32 queries agreed in all three orders. Warm columns pool 360 scans per row. Other columns report medians across the three runs.

| Corpus | Engine | Warm median ms | Warm p95 ms | First ms | Timer delay ms | Approx. MiB |
| ------ | ------ | -------------: | ----------: | -------: | -------------: | ----------: |
| kjv    | main   |           2.43 |        4.91 |        8 |           8.09 |        10.8 |
| kjv    | worker |           2.51 |        8.74 |      8.1 |           0.03 |        11.2 |
| kjv    | blood  |           1.39 |        2.72 |     22.3 |          22.34 |        11.2 |
| bsb    | main   |           2.21 |        4.67 |      8.8 |           8.87 |        12.6 |
| bsb    | worker |           2.32 |        4.77 |        9 |           0.04 |        12.9 |
| bsb    | blood  |           1.26 |        1.66 |     24.9 |          24.88 |        11.8 |
| ja     | main   |           1.25 |        2.14 |    101.6 |         101.91 |         9.4 |
| ja     | worker |           1.45 |         2.3 |     96.2 |           0.04 |         9.7 |
| ja     | blood  |           1.19 |        1.45 |    128.6 |         128.69 |        10.7 |
| kana   | main   |           2.67 |        3.71 |    234.3 |         234.57 |        19.2 |
| kana   | worker |           3.16 |        4.91 |      214 |           0.04 |        19.5 |
| kana   | blood  |            3.3 |        4.61 |    275.9 |         275.98 |        21.3 |
