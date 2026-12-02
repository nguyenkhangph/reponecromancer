# Bugfix: the author's plain `node test/x.js` suite is replaced, not kept
## R1. `scripts.test` is replaced unless a test file contains `describe(` or `it(`
- **Current behaviour (defect):** WHEN a project's `scripts.test` runs plain
  Node test files (for example `node test/*-test.js` with `assert`), THE SYSTEM
  replaces it with the generated `node --test test/necro/...` command.
  `engine/index.ts` keeps the author's command only when `hasLegacySuite` is
  true, and that flag needs `describe(` or `it(` in a test file. After the
  patch, the receipt therefore never runs the author's tests. Evidence:
  Resurrect run 46967232822 (branch `risen/46967232822`): `cloudhead/eyes.js`,
  `gmalysa/spyglass`, `koles/ya-csv` and `danthareja/emojify` all have
  `legacyOwnTest` (the author's command on the legacy tree) but
  `ownTest.original === false`. The author's `node test/*-test.js` in
  `eyes.js` failed before only on `util.puts`, which our codemod rewrites in
  `test/eyes-test.js`. We threw away the one check that could show it rose.
- **Expected behaviour:** WHEN the project has at least one `.js` or `.cjs`
  file under a top-level `test/`, `tests/` or `spec/` directory (not under
  `test/necro/`), AND `scripts.test` is set, AND it is not npm's
  "no test specified" placeholder, AND it does not mention `grunt` or `bower`,
  THEN THE SYSTEM SHALL keep it and append ` && node --test <generated paths>`,
  exactly as it already does for `describe`/`it` suites.
## R2. Everything else is unchanged
- **Unchanged behaviour:** WHEN any of those conditions fails, THE SYSTEM
  SHALL set `scripts.test` to the generated `node --test` command, as today.
  The three specimens (no author test files; mocha or grunt scripts) stay
  byte-for-byte the same, so `data/presets` does not change.
- **Unchanged behaviour:** `keepTestRunner` (which keeps mocha, jasmine and
  similar in `devDependencies`) stays tied to `hasLegacySuite`, that is to
  `describe(` or `it(`.
## R3. Constraints
- Fix only the condition for `scripts.test` in `engine/index.ts`. No codemod
  rule, `RULES`, `FIXTURES`, `data/presets` or `data/risen` changes.
- `npm run necro:verify` is not run: it would rewrite the generated specimen
  data from a dev machine. The re-run of the four repos comes later.
- The bundled Power (`npm run build:power`) is rebuilt separately, on Linux,
  because it embeds the engine. Until then CI reports the Power as stale.
## Tests
All in `engine/engine.test.ts`, with an offline registry like the existing
`resurrect()` test:
1. `scripts.test` is `node test/*-test.js`, `test/a-test.js` uses `util.puts`
   and `assert` (no `describe`/`it`): the result starts with
   `node test/*-test.js && node --test`, and `util.puts` is gone from the
   patched `test/a-test.js`.
2. `scripts.test` is `mocha test` and there are no files under `test/`: the
   result is the generated `node --test` command only.
3. `scripts.test` is `grunt test` and `test/x.js` exists: generated command only.
4. A `describe`/`it` suite is still kept.
## Vocabulary
| Term | Meaning in this bug |
|---|---|
| author suite | the project's own `scripts.test` and the test files it runs |
| `hasLegacySuite` | a test file contains `describe(` or `it(` |
| `hasAuthorTests` | `hasLegacySuite`, or any `.js`/`.cjs` file under `test/`, `tests/` or `spec/` |
