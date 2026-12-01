# Requirements — own-suite-evidence

Found while auditing CI run 46625311672 (cloudkick/rate-limiter). The receipt
claimed "own npm test ✓" but the author's `whiskey` suite never ran.

## R1. `scripts/resurrect-repo.ts` never runs the author's test command on the legacy tree

- **Current behaviour (defect):** WHEN `resurrect-repo.ts` processes a repo
  whose original `package.json` has a `scripts.test` that is not the npm
  placeholder, THE SYSTEM runs `npm test` only on the resurrected (`after`)
  tree and records the result as `ownTest`. It never executes `npm test` on the
  legacy (`before`) tree. Therefore a receipt cannot show that the author's own
  suite was red before resurrection and green after.
- **Expected behaviour:** WHEN the legacy tree installs successfully
  (`verify.before.install.ok === true`) AND the original `package.json`
  contains a `scripts.test` value that does not contain the string
  `"no test specified"`, THE SYSTEM SHALL run `npm test --silent` in the
  `before` working directory with the same `CI=1`/`NODE_ENV=test` environment
  variables and 300-second timeout used for `ownTest`, and SHALL record the
  result on the receipt as `legacyOwnTest: { command: string; ok: boolean;
  log: string }`.  When the legacy tree does not install or no real test script
  exists, `legacyOwnTest` SHALL be `null`.
- **Unchanged behaviour:** `ownTest` recording on the resurrected tree,
  `verifyTrees()` before/after generated-suite results, and all existing
  receipt fields are unaffected.

## R2. `ownTest.original` is not recorded; the resurrected command may silently absorb the author's tests

- **Current behaviour (defect):** WHEN `engine/index.ts` applies the
  `hasLegacySuite` check and replaces `scripts.test` with the generated
  `node --test …` command, `resurrect-repo.ts` records `ownTest` using the
  resurrected command. If the original command was replaced (e.g. for a
  `nodeunit`/`tape`/`vows` suite or a bare `node test.js`), `ownTest` runs
  only the generated tests, yet the receipt and UI label this as "own npm
  test". There is no field that tells downstream code whether the resurrected
  `scripts.test` still starts with the original command.
- **Expected behaviour:** THE SYSTEM SHALL set `ownTest.original: boolean` to
  `true` when the resurrected `scripts.test` starts with the string value of
  the original `scripts.test`, and `false` otherwise. This field is recorded
  alongside the existing `command`, `ok`, and `log` fields. The engine output
  (`engine/index.ts`) SHALL NOT be changed by this spec; only
  `resurrect-repo.ts` reads the two package.json files and computes the flag.
- **Unchanged behaviour:** `engine/index.ts` logic, all specimen data files
  under `data/presets/`, the `VerifyRecord` type, and the existing receipt
  schema fields are unaffected.

## R3. `isRisen()` and `attemptVerdict()` ignore own-suite evidence

- **Current behaviour (defect):** WHEN `lib/risen.ts` evaluates `isRisen(r)`,
  it returns `r.green && (!b.install.ok || b.tests.pass < a.tests.pass)`. A
  repo whose author's own suite goes from failing to passing — while the
  generated module-load test was already green — produces `improved === false`
  and is therefore labelled "already alive" even though the whole point of the
  resurrection was to fix the author's tests. `attemptVerdict()` likewise
  returns `"already alive — green before and after"` in this case.
- **Expected behaviour:** `isRisen(r)` SHALL return `true` when
  `r.green && (improved || ownSuiteRose)`, where:
  - `improved` is the existing `!b.install.ok || b.tests.pass < a.tests.pass`
  - `ownSuiteRose` is `r.legacyOwnTest?.ok === false && r.ownTest?.ok === true && r.ownTest?.original === true`

  `attemptVerdict()` SHALL return `"already alive — green before and after"`
  only when neither `improved` nor `ownSuiteRose` is true (i.e. when
  `r.green && !improved && !ownSuiteRose`).
- **Unchanged behaviour:** all other `attemptVerdict()` return values
  ("risen", "resurrected tree does not install",
  "nothing to test (no characterization tests generated)",
  "still dead — …") are unaffected. Receipts that lack `legacyOwnTest` or
  `ownTest.original` (older records) treat both as `undefined`/`null` and
  therefore `ownSuiteRose === false`, preserving their current verdicts.

## R4. UI shows misleading "own npm test ✓" when the author's command never ran

- **Current behaviour (defect):** WHEN `ownTest.original` is `false` (the
  resurrected script replaced the author's command), the `/risen/[id]` receipt
  page and the risen card both show the `ownTest.ok` status as if the author's
  tests ran. When `ownSuiteRose` is true, neither the card nor the receipt
  highlights the red-to-green transition with any attribution to the author.
- **Expected behaviour:**
  - WHEN `ownSuiteRose` is true (own suite went from red to green with the
    original command intact), the receipt page and risen card SHALL display a
    prominent line `"own test suite: red → green (author's tests)"` with a
    link to `ciRunUrl` when present.
  - WHEN `ownTest` exists but `ownTest.original === false`, the receipt page
    and risen card SHALL display `"own test suite: not run (replaced by
    generated tests)"` in place of any ✓ or ✗ for `ownTest`.
  - In all other cases the display is unchanged (existing green ✓ / red ✗
    logic stands).
- **Unchanged behaviour:** `evidenceLevels()` rows 0 and 1 (static analysis
  and generated tests) are unaffected. Receipts without the new fields render
  exactly as today.

## R5. No test coverage for the new `isRisen` / `ownSuiteRose` logic

- **Current behaviour (defect):** `lib/risen-bundle.test.ts` tests `isRisen`
  only indirectly through real receipt data. There are no synthetic tests for
  the four cases introduced by `ownSuiteRose`.
- **Expected behaviour:** A test file (`lib/risen.test.ts`, added to the
  `test` script in `package.json`) SHALL contain synthetic `RisenRecord`
  stubs covering:
  1. Own suite red → green with `original: true` → `isRisen` returns `true`,
     `attemptVerdict` returns `"risen"`.
  2. Own suite red → green with `original: false` → `isRisen` returns
     `false`, `attemptVerdict` returns `"already alive — green before and
     after"`.
  3. Generated-suite improved (existing behaviour, `b.tests.pass <
     a.tests.pass`) with no own-suite data → `isRisen` returns `true`.
  4. Green before and after, no own-suite change → `isRisen` returns `false`,
     `attemptVerdict` returns `"already alive — green before and after"`.
- **Unchanged behaviour:** the 2 current risen receipts, their numbers, all
  specimen pages, `check:claims`, `check:mutants`, and the existing 288 tests
  remain green.
