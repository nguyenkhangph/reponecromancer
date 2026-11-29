# Bugfix: engine still recommends Node 20 (EOL 2026-04-30)

Found on 2026-11-29 by auditing all hardcoded Node version strings in the
engine and toolchain after Node 20 reached end-of-life on 2026-04-30.

## R1. engine/index.ts writes ">=20" into the resurrected package.json

- **Current behaviour (defect):** WHEN the engine rewrites `package.json`,
  THE SYSTEM sets `engines.node` to `">=20"` and labels the patch reason
  `engines.node → ">=20"` (index.ts lines 102, 126).
- **Expected behaviour:** WHEN the engine rewrites `package.json`, THE SYSTEM
  SHALL set `engines.node` to `">=22"`.

## R2. CI workflow matrix includes Node 20

- **Current behaviour (defect):** WHEN the engine generates a CI workflow
  (Travis replacement or new), THE SYSTEM emits `node: [20, 22]`
  (configs.ts lines 84, 108, 113, 117). The plan step and human-readable
  reasons also say "Node 20 + 22" (index.ts line 182).
- **Expected behaviour:** WHEN the engine generates a CI workflow, THE SYSTEM
  SHALL use the Node matrix `[22, 24]`. All human-readable strings SHALL
  reference "Node 22 + 24" or "Node 22/24".

## R3. engines detector misses Node 18, 19, and 20 ranges

- **Current behaviour (defect):** The regex `/^\D*0\.|^\D*([1-9]|1[0-7])(\D|$)/`
  in `analyzeConfigs` (configs.ts line 198) only flags engines up to `17.x`.
  Ranges such as `">=18"`, `"18.x"`, `"^20"`, or `"20"` pass silently — no
  "engines" finding is emitted and the remedy is never shown.
- **Expected behaviour:**
  - WHEN every Node major allowed by `engines.node` is past end-of-life on the
    analysis date, THE SYSTEM SHALL emit an "engines" finding with severity
    `"critical"`. Examples that trigger this on 2026-11-29: `"18.x"`, `"^20"`,
    `">=0.10.0 <1"`, `"0.10"`.
  - WHEN the lowest major allowed by `engines.node` is past end-of-life but at
    least one allowed major is still supported on the analysis date, THE SYSTEM
    SHALL emit an "engines" finding with severity `"warning"`. Examples that
    trigger this on 2026-11-29: `">=18"`, `">=20"`.
  - WHEN the lowest allowed major is still supported on the analysis date, THE
    SYSTEM SHALL NOT emit an "engines" finding. Example: `">=22"` on 2026-11-29.
  - In all cases where a finding is emitted, the remedy SHALL reference `">=22"`
    (via `suggestMajor`).

## R4. EOL knowledge is scattered across multiple files

- **Current behaviour (defect):** Node EOL information is embedded in
  ad-hoc regexes (configs.ts line 198) and version literals (index.ts, report.ts
  line 13) with no single source of truth and no structured dates.
- **Expected behaviour:** THE SYSTEM SHALL keep EOL dates in one table in a
  new `engine/node-eol.ts` (major → EOL date ISO string, source
  `"endoflife.date"`, fetchedAt `"2026-11-29"`). The module SHALL export pure
  functions `eolOf(major)`, `majorsFromRange(range)`, `stateOf(range, today)`,
  and `suggestMajor(today)`. All callers (configs.ts, index.ts, report.ts)
  SHALL import from this module.

## R5. package.json and build:power target Node 20

- **Current behaviour (defect):** The root `package.json` declares
  `"engines": { "node": ">=20" }` (line 9) and `build:power` passes
  `--target=node20` to esbuild (line 24).
- **Expected behaviour:** `package.json` engines SHALL be `">=22"` and
  `build:power` SHALL pass `--target=node22`.

## Invariant

Historical facts that mention specific Node versions as the version that
removed an API (e.g. "util.puts removed in Node 12") SHALL remain unchanged.
These are version identifiers in a historical sentence, not version
recommendations.

## Glossary

- **EOL date:** the date a Node.js major release line left Active LTS or
  Maintenance status and stopped receiving security patches, per
  https://endoflife.date/nodejs.
- **engines detector:** the block in `analyzeConfigs` that emits the
  `"engines"` finding when `pkg.engines.node` is too old.
- **suggestMajor:** returns the lowest non-EOL even-numbered LTS major on a
  given date, used to derive `">=22"` dynamically.
