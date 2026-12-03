# Claims and their status

`npm run check:claims` checks this file in CI: each quoted claim must appear
word for word on the cited line, each status must be TRUE or PARTIAL, and each
PARTIAL row must start its proof with `Missing:`.

| # | Claim | Where | Status | Proof, or what is missing |
|---|---|---|---|---|
| C1 | "31 AST codemod rules" | README.md:26 | TRUE | `Object.keys(RULES).length` in `engine/codemods.ts`; checked by `check:claims` |
| C2 | "tests 16/17 (server dies on `util.puts`)" | README.md:34 | TRUE | `data/presets/ghost-todo-api.json` → `verify.before` |
| C3 | "tests **0/10** (`GLOBAL is not defined`)" | README.md:35 | TRUE | `data/presets/crypt-keeper-cli.json` → `verify.before` |
| C4 | "**install fails** (bower)" | README.md:36 | TRUE | `data/presets/bower-zombie-widget.json` → `verify.before.install.ok = false` |
| C5 | "install ✅ · **7/7** · lint ✅ · build ✅" | README.md:36 | TRUE | same file → `verify.after` |
| C6 | "6 real public repos risen so far" | README.md:44 | TRUE | `data/risen/learnboost--websocket.io.json`, `data/risen/danielbaulig--chat.io.json` (generated suite improved), `data/risen/3rd-eden--jackpot.json` (author's own suite exits 1 before, 0 after), `data/risen/cloudhead--eyes.js.json`, `data/risen/gmalysa--spyglass.json` (author's test script crashes before, runs to the end after; no assertions in it), `data/risen/observing--eventreactor.json` (author's mocha + should suite exits 1 before, 0 after); all green with `ciRunUrl` set |
| C7 | "2/8 modules load" | README.md:49 | TRUE | `data/risen/learnboost--websocket.io.json` → `verify.before.tests` |
| C8 | "**31/31 mutants killed**" | README.md:72 | TRUE | `npm run check:mutants`; `docs/mutation-runs/2026-11-28.log` |
| C9 | "1,000 runs per property in CI" | README.md:69 | TRUE | `.github/workflows/ci.yml` sets `NECRO_PBT_RUNS=1000` for `npm run test:property` |
| C10 | "We attempted 24" | DEVPOST.md:60 | TRUE | 24 receipts in `data/risen/`, 6 risen, 18 listed on `/risen` |
| C11 | "the first version of the" | DEVPOST.md:73 | TRUE | `docs/KIRO.md` §1 "What Kiro did not write" |
| C12 | "Generates `node:test` suites" | README.md:27 | PARTIAL | Missing: for websocket.io and chat.io the resurrected tree's own legacy `npm test` (make + 2012 test deps) still fails (jackpot's own suite passes); green means the generated characterization suite. Stated in EVIDENCE.md "Honest limits". |
