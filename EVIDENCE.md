# Evidence

Every headline number about RepoNecromancer, the command that reproduces it,
and what it does not prove. Run from a clone, Node 22, after `npm ci`.
`npm run check:claims` checks these numbers against the code and the receipts
on every CI run.

## Numbers you can reproduce

| Number | What it means | Reproduce | Backed by |
|---|---|---|---|
| 31 codemod rules | keys of `RULES` in `engine/codemods.ts` | `npx tsx -e "import('./engine/codemods.ts').then(m => console.log(Object.keys(m.RULES).length))"` | `engine/codemods.ts`, `engine/fixtures.ts` (one fixture per rule) |
| 3 synthetic specimens, verified on Node 22 | install + generated tests on the legacy and the resurrected tree | `npm run necro:verify` | `data/presets/*.json`; CI job `specimens` |
| ghost-todo-api 16/17 → 17/17 | legacy server dies on `util.puts`; resurrected tree green + lint, golden-master route shapes match | `npm run necro:verify -- ghost-todo-api` | `data/presets/ghost-todo-api.json` |
| crypt-keeper-cli 0/10 → 10/10 | legacy modules die on `GLOBAL`; resurrected tree green | `npm run necro:verify -- crypt-keeper-cli` | `data/presets/crypt-keeper-cli.json` |
| bower-zombie-widget install fails → 7/7 | Bower postinstall fails on the corpse; resurrected tree installs, 7/7, lint + build | `npm run necro:verify -- bower-zombie-widget` | `data/presets/bower-zombie-widget.json` |
| 6 real public repos risen | CI-verified: legacy tree fails, resurrected tree fully green (same generated suite), or the author's own suite fails before and passes after | Actions → *Resurrect real repos* with `LearnBoost/websocket.io DanielBaulig/chat.io 3rd-Eden/jackpot@7da2fbf` | `data/risen/*.json` (each has `ciRunUrl`); `/risen` <br>Re-verified 2026-11-30 after `node-eol-bugfix` (run 46308494087): same results, receipts now recommend `>=22` |
| LearnBoost/websocket.io 2/8 → 8/8 | `process.EventEmitter` removed from Node broke 6 of 8 modules at load | as above | `data/risen/learnboost--websocket.io.json` |
| DanielBaulig/chat.io 0/1 → 1/1 | `process.EventEmitter` broke the library at load | as above | `data/risen/danielbaulig--chat.io.json` |
| 3rd-Eden/jackpot: author's suite exits 1 → 0 | the author's own `make test` (mocha) fails on Node 22 before the patch and passes after, same CI run; the fix is `process.EventEmitter` in `test/jackpot.test.js:20`; the generated suite was 1/1 before and after (the library already loaded) | as above ([run 46691958106](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46691958106)) | `data/risen/3rd-eden--jackpot.json` (`legacyOwnTest`, `ownTest.original`) |
| cloudhead/eyes.js and gmalysa/spyglass: author's test script crashes → runs to the end | the author's `node test/*-test.js` dies on `util.puts` before the patch and runs to the end after, same CI run. Both scripts only print values: no assertions, so this shows they run, not that the output is right. spyglass is a rewrite based on eyes.js with an adapted copy of its test | Actions → *Resurrect real repos* with `cloudhead/eyes.js gmalysa/spyglass` ([run 46970955598](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46970955598)) | `data/risen/cloudhead--eyes.js.json`, `data/risen/gmalysa--spyglass.json` |
| observing/eventreactor: author's mocha + should suite exits 1 → 0 | `make test` runs mocha with `should` assertions over `tests/*.test.js`. On Node 22 it exits 1 (`process.EventEmitter` on line 1 of `tests/default.test.js`, and in `lib/index.js`); after the patch it exits 0, same CI run. As with jackpot, mocha's own output is not in the stored log, only the exit codes | Actions → *Resurrect real repos* with `observing/eventreactor` ([run 47132609650](https://github.com/nguyenkhangph/reponecromancer/actions/runs/47132609650)) | `data/risen/observing--eventreactor.json` |
| 24 real repos attempted, 18 did not rise | every attempt keeps its receipt and verdict | `/risen` → "Attempts that did not rise" | `data/risen/*.json` |
| 6 properties, 1,000 runs each in CI | idempotent, parseable output, inert code untouched (×2), each rule fires inside random noise | `NECRO_PBT_RUNS=1000 npm run test:property` | `engine/codemods.property.test.ts` |
| 31/31 mutants killed | each rule disabled in turn; its fixture checks must go red (27/27 code-editing rules caught by output assertions alone) | `npm run check:mutants` | `scripts/mutants.ts`, `docs/mutation-runs/2026-11-28.log` |
| 2 engine bugs found by the new checks | property test P1 (a `var` required twice was only half removed); Hall of the Risen (a dead package swapped while still required) | `git show 3df969e`, `git show 7d1100d` | `engine/engine.test.ts` regression tests |

## Honest limits

- The three bundled specimens are synthetic. Their before/after runs are
  real, but they are not abandoned public repos.
- The Hall of the Risen verifies with the **generated characterization
  suite** (module loads, routes, boot, JSDoc examples). Each receipt also
  records the resurrected repo's own `npm test`; for websocket.io and chat.io
  it fails, because their original suites need `make` targets and test
  dependencies from 2012. We show that result rather than hide it. For
  jackpot the author's own suite passes after the patch, and newer receipts
  also run it on the legacy tree (`legacyOwnTest`). Old mocha exits before
  flushing its output in CI, so that receipt has exit codes, not a test count.
- `/api/resurrect` on a pasted GitHub URL shows the diagnosis and patches; it
  does not install or test on Vercel. Its pulse is the engine's estimate.
- Dependencies that are old but not dead and have no codemods are kept at
  their declared version and flagged, not upgraded.
- The in-browser check on `/judge` runs the real engine on the rule fixtures;
  the property tests are the broader check.
- A second batch on 2026-12-01 (11 more repos picked because the engine
  could patch every fatal call site): [CI run](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46625311672),
  receipts on the branch `risen/46625311672`. Three passed the generated
  suite after the patch (`timwhitlock/node-amf` went from 16/17 to 17/17;
  `cloudkick/rate-limiter` and `steve-jansen/passport-reverseproxy` were
  already green on it before the patch). None of the 11 had an original
  test suite that passed, so this batch does not change the headline above
  and is not merged into `/risen`.
- A third batch on 2026-12-02 (16 repos where the engine keeps the author's
  test command): [CI run](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46828132731),
  receipts on the branch `risen/46828132731`. None rose. In 3 the author's
  own suite already passed before the patch; in 10 it failed before and after
  (the failures are not the APIs we patch); 2 did not install. One got worse:
  `rgrove/node-elastical` loads before the patch and fails after it, because
  our `request` compatibility shim has no `request.defaults()`. That was a real
  engine bug we found this way. It is fixed afterwards in `request-defaults-bugfix`
  (shim `defaults()` plus tests); that fix has not been re-run on real repos in CI.
  This batch is not merged into `/risen` either; together with batch 2 that
  is 27 more repos tried and 0 more risen.
- Re-run of `rgrove/node-elastical` after `request-defaults-bugfix`
  ([run 46966239563](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46966239563)):
  the regression is gone (generated suite 2/2 before and after, was 2/2 → 1/2).
  It did not rise: the author's `vows` suite crashes inside the `vows` runner
  itself on Node 22, before and after the patch.
- A fourth batch on 2026-12-03 (6 repos whose own test files call APIs removed
  from Node): [run 46967232822](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46967232822).
  It exposed a second engine bug: author test scripts that do not use
  `describe`/`it` were replaced by our generated tests instead of kept, so the
  author's suite was never run after the patch. Fixed in
  `author-suite-kept-bugfix`, then re-run
  ([run 46970955598](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46970955598)):
  `cloudhead/eyes.js` and `gmalysa/spyglass` rose (above). The others, not
  merged into `/risen`: `koles/ya-csv`'s own suite passes before and after
  (never dead) but our generated suite has a failure on a benchmark script;
  `danthareja/emojify`'s own `node test/run-tests.js` crashed on `sys.puts`
  before and passes after, but our generated suite is 8/14 before and after
  (modules that only load inside its build), so it does not meet our bar;
  `ricardobeat/less-less` is the same case (author's `make test` passes after
  the patch, generated suite 39/40 because `lib/less/rhino.js` is
  Rhino-only); `jedp/node-rot13` needs a C++ build that no longer installs.
- From here on every repo we run is merged into `/risen`, risen or not. From
  the fourth batch's re-run that adds `koles/ya-csv` and `danthareja/emojify`
  (described above).
- A fifth batch on 2026-12-03, chosen for author suites with real assertions
  that crash on APIs our codemods handle
  ([run 47132609650](https://github.com/nguyenkhangph/reponecromancer/actions/runs/47132609650)):
  `observing/eventreactor` rose (above). The other five are on `/risen`:
  `astro/bitorama`'s tape suite now gets through four test files that used to
  crash, then dies inside a dependency (`bittorrent-protocol` still uses
  `process.EventEmitter`, and we do not patch `node_modules`);
  `evo-cloud/incubator`'s mocha suite passes after the patch, but one generated
  boot test needs a package path it is never given (16/17 before and after);
  `erikhazzard/Bragi-Node`'s own mocha suite already passed (52 passing) and
  our generated suite fails 3 example scripts both times; `alejandro/Houston`
  still fails to load; `simwood/node-qrcode` needs a native `canvas` build that
  no longer installs.
