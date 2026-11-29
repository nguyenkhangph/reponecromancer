# Tasks — node-eol-bugfix

## Code changes

- [x] 1. Create `engine/node-eol.ts` with `NODE_EOL_TABLE` (major → ISO EOL date,
  source `"endoflife.date"`, fetchedAt `"2026-11-29"`), and export pure
  functions `eolOf`, `majorsFromRange`, `stateOf`, `suggestMajor` — _R4_

- [x] 2. Replace the engines-detector regex in `analyzeConfigs`
  (`engine/configs.ts` ~line 198) with `stateOf(enginesNode, new Date())`
  from node-eol.ts; map `"all-eol"` → severity `"critical"`, `"floor-eol"` →
  severity `"warning"`, otherwise no finding; update the remedy to reference
  `">=22"` via `suggestMajor` — _R3_

- [x] 3. Update `CI_WORKFLOW` in `engine/configs.ts` (lines 84, 108, 113, 117):
  change `node: [20, 22]` to `node: [22, 24]`; update reason strings
  "Node 20 + 22" → "Node 22 + 24" — _R2_

- [x] 4. Update `engine/index.ts` (lines 102, 126, 182):
  replace `">=20"` with `\`>=\${suggestMajor(new Date())}\``;
  replace `"npm install on Node 20/22"` with the two majors derived from
  `suggestMajor` — _R1, R2_

- [x] 5. Update `engine/report.ts` line 13: replace `>= 20` literal in the
  NECROPSY.md rendered row with `>=\${suggestMajor(new Date())}` — _R1_

- [x] 6. Update root `package.json`: `engines.node` → `">=22"`;
  `build:power` `--target` → `node22` — _R5_

## Tests to add

- [x] 7. Add `engine/node-eol.test.ts` (node:test) covering: — _R3, R4_
  - `eolOf(20)` returns `"2026-04-30"`
  - `eolOf(22)` returns `"2027-04-30"`
  - `majorsFromRange(">=18")` includes 18, 20, 22; does not include 24+ beyond
    the table ceiling
  - `majorsFromRange("18.x")` returns `[18]`
  - `majorsFromRange("^20")` returns `[20]`
  - `majorsFromRange("20")` returns `[20]`
  - `majorsFromRange(">=22")` includes 22 and 24
  - `stateOf("18.x", new Date("2026-11-29"))` returns `"all-eol"` — only
    major 18 is allowed; 18 expired 2025-04-30
  - `stateOf("^20", new Date("2026-11-29"))` returns `"all-eol"` — only
    major 20 is allowed; 20 expired 2026-04-30
  - `stateOf(">=0.10.0 <1", new Date("2026-11-29"))` returns `"all-eol"` —
    only major 0 is allowed
  - `stateOf("0.10", new Date("2026-11-29"))` returns `"all-eol"` — only
    major 0 is allowed
  - `stateOf(">=20", new Date("2026-11-29"))` returns `"floor-eol"` — 20 is
    EOL but 22 and 24 are still supported
  - `stateOf(">=18", new Date("2026-11-29"))` returns `"floor-eol"` — 18 and
    20 are EOL but 22 and 24 are still supported
  - `stateOf(">=22", new Date("2026-11-29"))` returns `"supported"` — 22 is
    not EOL until 2027-04-30
  - `stateOf(">=22", new Date("2028-05-01"))` returns `"all-eol"` — once 22
    and 24 are both past EOL
  - `suggestMajor(new Date("2026-11-29"))` returns `22`
  - `suggestMajor(new Date("2028-05-01"))` returns `26` (or the next even
    major after 24 in the table, whichever applies)

- [x] 8. Update `engine/engine.test.ts` line 80: change
  `assert.equal(pkg.engines.node, ">=20")` to `assert.equal(pkg.engines.node, ">=22")` — _R1_

- [x] 9. Add an `analyzeConfigs` unit test (in engine/engine.test.ts or a new
  configs.test.ts) asserting: — _R3_
  - `"18.x"` triggers an "engines" finding with severity `"critical"`
  - `"^20"` triggers an "engines" finding with severity `"critical"`
  - `">=0.10.0"` triggers an "engines" finding with severity `"warning"`
    _(was "critical" in original spec; corrected by review fix — open lower
    bound allows modern Node, so floor-eol → warning is correct)_
  - `"0.10"` triggers an "engines" finding with severity `"critical"`
  - `">=18"` triggers an "engines" finding with severity `"warning"`
  - `">=20"` triggers an "engines" finding with severity `"warning"`
  - `">=22"` does NOT trigger an "engines" finding (on 2026-11-29)

## Verification

- [x] Write `verification.md` recording CI #46 results (67/67, 6/6 properties,
  typecheck clean, mutants pass, claims ok, build:power rebuilt, bower 7/7,
  crypt 10/10, ghost 17/17) and listing remaining "Node 20" / ">=20" hits with
  disposition.

Run each of the following after completing all tasks; all must pass before the
fix is considered done:

```
npm test
npm run test:property
npm run typecheck
npm run check:mutants
npm run check:claims
npm run build:power
npm run necro:verify
```

## Review fix

- [x] Add failing tests for the five parser bugs found in review (caret/tilde
  with dotted minor.patch, leading `v`, missing odd majors, `>=0.x` open-range
  `floor-eol` vs `all-eol`, `||` alternatives); confirm they fail; fix
  `engine/node-eol.ts`; update `engine/configs.test.ts` (`>=0.10.0` →
  `warning`); verify 67/67 pass and typecheck clean.
