# Design — Node EOL bugfix

## Corrections applied during implementation

**Correction 1 — No `new Date()` inside engine logic.**
`analyzeConfigs` signature changed to `analyzeConfigs(files, pkg, today: Date = new Date())`.
`renderNecropsy` signature changed to `renderNecropsy(r, verify?, today: Date = new Date())`.
`ResurrectOptions` gained an optional `today?: Date`; `resurrect()` resolves it once and passes it to `analyzeConfigs` and `suggestMajor`. All test calls to `resurrect()` and `analyzeConfigs` pass `new Date("2026-11-29")` so results never change with the real clock.

**Correction 2 — `npm test` also runs `engine/node-eol.test.ts`.**
The `"test"` script in `package.json` was changed to:
`"node --import tsx --test engine/engine.test.ts engine/node-eol.test.ts engine/configs.test.ts"`
(configs.test.ts was added for task 9).

**Review fix — `majorsFromRange` and `NODE_EOL_TABLE` parser bugs (2026-11-29).**
Five bugs found by review and confirmed by failing tests before the fix was applied:

1. **`^N.x.y` / `~N.x.y`** — the caret/tilde regex required no following dot, so `^4.0.0`, `~16.14.0`, `^0.8.0` etc. all fell through to an empty result. Fixed by matching `/^[~^]\s*(\d+)/` without the negative lookahead.
2. **Leading `v`** — `v0.10` was not stripped before pattern matching. Fixed by replacing `/^v/` on the trimmed string before all branch logic.
3. **Odd majors missing** — `NODE_EOL_TABLE` only contained even LTS majors, so ranges like `"19"` returned `unknown`. Added odd majors 5, 7, 9, 11, 13, 15, 17, 19, 21, 23 with their EOL dates from endoflife.date/nodejs.
4. **`>=0.x` open lower bound** — the old `zeroDot` early-return path pinned any `>=0.x` input (with or without an upper bound) to major 0 only, producing `all-eol` instead of `floor-eol` for unbounded ranges. Fixed by separating the two sub-cases: `>=0.x <N` (bounded, only major 0) vs `>=0.x` unbounded (full table, so stateOf returns `floor-eol`).
5. **`||` alternatives** — the range string was never split on `||`, so `^0.10 || ^4` hit the `zeroDot` early-return and lost the `^4` arm. Fixed by splitting on `||` first and taking the union of each arm's result.

The `configs.test.ts` case for `>=0.10.0` was updated from `critical` to `warning` to match the corrected semantics: an open lower bound allows modern Node and is a warning, not critical.

---

## 1. Single source of truth: engine/node-eol.ts

A new file `engine/node-eol.ts` owns all Node.js EOL knowledge. It is
browser-safe (no `fs`, no network), so it can be imported by configs.ts,
index.ts, and report.ts without breaking the browser bundle constraint.

```
// engine/node-eol.ts (sketch — not normative)

export const NODE_EOL_TABLE: Record<number, string> = {
  //  major → ISO EOL date       source: endoflife.date/nodejs  fetchedAt: 2026-11-29
   0: "2011-07-01",
   4: "2018-04-30",
   6: "2019-04-30",
   8: "2019-12-31",
  10: "2021-04-30",
  12: "2022-04-30",
  14: "2023-04-30",
  16: "2024-09-11",
  18: "2025-04-30",
  20: "2026-04-30",
  22: "2027-04-30",
  24: "2028-04-30",   // provisional
};

/** EOL date for a given Node major, or undefined if unknown. */
export function eolOf(major: number): string | undefined { ... }

/** All integer Node majors a semver range can resolve to, up to a ceiling. */
export function majorsFromRange(range: string): number[] { ... }

/** Classification of the range on `today`:
 *  - "all-eol"   every allowed major is past EOL
 *  - "floor-eol" the lowest allowed major is past EOL but at least one is still supported
 *  - "supported" the lowest allowed major is still supported
 *  - "unknown"   no table entry matches any allowed major
 */
export function stateOf(range: string, today: Date): "all-eol" | "floor-eol" | "supported" | "unknown" { ... }

/** Lowest non-EOL even LTS major on `today` (22 on 2026-11-29). */
export function suggestMajor(today: Date): number { ... }
```

`majorsFromRange` handles the common patterns emitted by legacy repos:
exact majors (`"20"`, `"18.x"`), `>=N`, `^N`, `~N`, and ranges like
`">=18 <21"`. It uses the table ceiling (highest known major) as the upper
bound. It does **not** depend on the `semver` package — the patterns in real
legacy repos are simple enough to cover without a full semver library.

`stateOf` returns `"all-eol"` when every major `majorsFromRange` returns is
past its EOL date on `today`, `"floor-eol"` when the lowest allowed major is
past EOL but at least one allowed major is still supported, `"supported"` when
the lowest allowed major is still supported, and `"unknown"` when no table entry
matches any returned major. This keeps the invariant: `">=22"` on 2026-11-29
is `"supported"` (22 is not EOL until 2027-04-30), and `">=20"` is `"floor-eol"`
(20 is EOL but 22 and 24 are still supported).

`suggestMajor` returns the lowest even-numbered major whose EOL date is after
`today`. On 2026-11-29 that is 22.

## 2. configs.ts — engines detector

Replace the regex in `analyzeConfigs` with a call to `stateOf(enginesNode, new
Date())` from node-eol.ts. Map the result to findings as follows:

- `"all-eol"` → emit the "engines" finding with severity `"critical"`.
- `"floor-eol"` → emit the "engines" finding with severity `"warning"`.
- `"supported"` or `"unknown"` → no finding.

In both emitted cases the remedy is `\`Set engines.node to ">=\${suggestMajor(new Date())}"\``.

The travis-ci remedy string and the `no-ci` reason string are also updated to
say "Node 22/24".

## 3. index.ts — package.json rewrite

Replace the two hardcoded `">=20"` strings (the actual value written to
`nextPkg.engines.node` and the patch reason) with
`\`>=\${suggestMajor(new Date())}\``. On 2026-11-29 that evaluates to
`">=22"`.

Replace the `"npm install on Node 20/22"` plan string with the two suggested
majors derived from `suggestMajor`.

## 4. configs.ts — CI_WORKFLOW template

The `node: [20, 22]` matrix literal becomes `node: [22, 24]`. The human-
readable reason strings "Node 20 + 22" become "Node 22 + 24".

If making the matrix dynamic (driven by `suggestMajor`) adds complexity
without benefit, hardcoding `[22, 24]` in the template string is acceptable
for this release; the table in node-eol.ts still provides the authoritative
dates for the detector and package.json rewrite.

## 5. report.ts — declared-node display

The `>= 20` literal in the NECROPSY.md table (line 13) becomes
`\`>=\${suggestMajor(new Date())}\`` so the report always shows the
currently-recommended minimum.

## 6. package.json and build:power

`"engines": { "node": ">=20" }` → `">=22"`.
`--target=node20` → `--target=node22`.

## 7. engine.test.ts

The assertion `assert.equal(pkg.engines.node, ">=20")` (line 80) becomes
`">=22"`. Any other test that hardcodes `">=20"` as an expected value is
updated to `">=22"`.

## Why not a full semver library

`semver` is already in the dependency tree (via other tooling), but adding it
to the engine would contradict the "no framework imports in engine/" rule and
inflate the browser bundle. The small range parser in `majorsFromRange` covers
every pattern seen in the 2010–2016 corpus.

## Why no network call

EOL dates are facts that change at most a few times per year. Fetching them at
runtime would add latency, a failure mode, and a test-time network dependency.
The table is cheap to update when a new LTS line goes EOL; `fetchedAt` in the
table header makes the staleness visible.
