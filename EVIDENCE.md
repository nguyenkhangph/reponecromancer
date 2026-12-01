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
| 2 real public repos risen | CI-verified: legacy tree fails, resurrected tree fully green, same generated suite | Actions → *Resurrect real repos* with `LearnBoost/websocket.io DanielBaulig/chat.io` | `data/risen/*.json` (each has `ciRunUrl`); `/risen` <br>Re-verified 2026-11-30 after `node-eol-bugfix` (run 46308494087): same results, receipts now recommend `>=22` |
| LearnBoost/websocket.io 2/8 → 8/8 | `process.EventEmitter` removed from Node broke 6 of 8 modules at load | as above | `data/risen/learnboost--websocket.io.json` |
| DanielBaulig/chat.io 0/1 → 1/1 | `process.EventEmitter` broke the library at load | as above | `data/risen/danielbaulig--chat.io.json` |
| 13 real repos attempted, 11 did not rise | every attempt keeps its receipt and verdict | `/risen` → "Attempts that did not rise" | `data/risen/*.json` |
| 6 properties, 1,000 runs each in CI | idempotent, parseable output, inert code untouched (×2), each rule fires inside random noise | `NECRO_PBT_RUNS=1000 npm run test:property` | `engine/codemods.property.test.ts` |
| 31/31 mutants killed | each rule disabled in turn; its fixture checks must go red (27/27 code-editing rules caught by output assertions alone) | `npm run check:mutants` | `scripts/mutants.ts`, `docs/mutation-runs/2026-11-28.log` |
| 2 engine bugs found by the new checks | property test P1 (a `var` required twice was only half removed); Hall of the Risen (a dead package swapped while still required) | `git show 3df969e`, `git show 7d1100d` | `engine/engine.test.ts` regression tests |

## Honest limits

- The three bundled specimens are synthetic. Their before/after runs are
  real, but they are not abandoned public repos.
- The Hall of the Risen verifies with the **generated characterization
  suite** (module loads, routes, boot, JSDoc examples). Each receipt also
  records the resurrected repo's own `npm test`; for both risen repos it
  fails, because their original suites need `make` targets and test
  dependencies from 2012. We show that result rather than hide it.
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
