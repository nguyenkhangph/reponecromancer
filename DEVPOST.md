# Devpost draft — RepoNecromancer

**Live lab:** https://www.reponecromancer.fun · **For judges:** https://www.reponecromancer.fun/judge · **Real repos:** https://www.reponecromancer.fun/risen · **Repo:** https://github.com/nguyenkhangph/reponecromancer · **Video:** https://youtu.be/4bpz5FbCkA0


**Track:** Resurrection · **Bonus:** Best Demo

## Inspiration

Thousands of useful projects from 2012–2016 still work *in
principle* but won't install or boot on a modern Node: Express 3 lost Connect,
Node 12 deleted `util.puts`, Bower's registry froze, Travis CI shut down,
PhantomJS stopped downloading. Upgrading by hand is boring, risky and nobody
trusts the result. We wanted a necromancer that brings them back **and shows
proof**.

## What it does

Point RepoNecromancer at a GitHub repo (or open a bundled specimen):

1. **Exhume**: reads the manifest, configs and every source file.
2. **Transplant**: audits each dependency against the live npm registry and a
   curated graveyard, then removes, replaces or upgrades it.
3. **Suture**: 31 deterministic AST codemod rules patch the breaking changes
   (Express 3→5, Node core removals, jQuery 1→4, dead packages → native APIs)
   while leaving every other byte untouched.
4. **Galvanize**: generates `node:test` regression suites from JSDoc
   `@example`s, HTTP routes (with golden-master response shapes recorded from
   the legacy tree), module loads and entry points.
5. **Verify**: installs and tests both the corpse and the resurrected tree
   on Node 22.

The lab shows the cause of death, the migration plan, a replay of the ritual,
split diffs of every patch, a per-test before/after board and a downloadable
`.zip` with a `NECROPSY.md`.

Real results on the bundled (synthetic) specimens: `crypt-keeper` goes from
0/10 tests to 10/10; the Bower/Grunt jQuery plugin goes from "npm install
fails" to install + lint + build + 7/7 tests; the Express 3 API goes to 17/17
with lint green.

**Hall of the Risen — real repos, verified in CI.** A GitHub Actions workflow
clones a real abandoned repo at a pinned commit, runs the engine, and
installs + tests both trees on Node 22. `LearnBoost/websocket.io` goes from
2/8 modules loading to 8/8 (`process.EventEmitter` was removed from Node);
`DanielBaulig/chat.io` from 0/1 to 1/1. That is "risen under generated
tests", not "restored": both repos' own 2012 `npm test` suites are still red
(they need old `make` targets and test dependencies), and each receipt shows
it. A third repo, `3rd-Eden/jackpot`, is different: its author's own mocha
suite (`make test`) exits 1 on Node 22 and exits 0 after the patch, in the
same CI run. Only the test file needed the fix (`process.EventEmitter` at
`test/jackpot.test.js:20`); the library already loaded. Two more,
`cloudhead/eyes.js` and `gmalysa/spyglass`, rose the same way after a
fix to our engine (it used to drop author test scripts that do not use
`describe`/`it`): the author's `node test/*-test.js` crashed on `util.puts`
before and runs to the end after. Those two scripts print values and have no
assertions, and spyglass is derived from eyes.js, so they are weaker evidence
than jackpot's mocha suite. A fifth batch, picked for author suites with real
assertions, added `observing/eventreactor`: its mocha + should suite exits 1
on Node 22 and 0 after the patch. We attempted 24 repos and list the 18 that
did not rise, with the reason, on the same page; since the fourth batch every
repo we ran is listed there. Earlier batches (33 more repos) found two engine
bugs, both now fixed with specs; their CI runs are linked in EVIDENCE.md.

**Quality gates.** fast-check properties (idempotent, output always parses,
inert code untouched, each rule fires inside random noise; 1,000 runs each in
CI), a mutation check that disables each of the 31 rules in turn (31/31
killed), and `check:claims`, which fails CI if a number in the README drifts
from the code or the receipts.

## How we built it with Kiro

We used more than one AI tool and say so up front: the first version of the
engine, lab and specs was drafted with Claude from our planning document, and
then we moved into Kiro. `docs/KIRO.md` in the repo is the ledger — what Kiro
wrote, what it did not, and which hooks we have actually seen fire.

- **Spec-driven development.** Thirteen specs in `.kiro/specs/`: eight in the
  requirements format (`audit-engine`, `migration-plan`, `test-generation`,
  `resurrection-lab-ui`, `first-impression`, `sabotage-proof`,
  `git-patch-export`, `own-suite-evidence`) and five bugfix specs
  (`golden-master-bugfix`, `node-eol-bugfix`, `new-eventemitter-bugfix`, `request-defaults-bugfix`, `author-suite-kept-bugfix`). The first four hold the
  requirements, the key design decisions (codemods *before* the dependency
  audit; two-pass AST surgery; a `request`→`fetch` shim instead of a
  control-flow rewrite) and the task lists. In Kiro we implemented tasks
  against them: `request-promise` in the graveyard, golden-master snapshots
  (test-generation task 8), callback→async suggestions (migration-plan task 11)
  and shareable links (lab-ui task 9). Reviewing Kiro's output against the
  spec's "preserve behaviour" principle caught two real bugs — request-promise
  resolves with the *body* and rejects non-2xx (it got its own shim and a live
  HTTP test), and the golden-master tests read the response body twice, so
  snapshots were recorded empty. The second one is now its own bugfix spec,
  `golden-master-bugfix`, with a guard test.
- **Steering.** `product.md` sets "evidence over vibes" and "deterministic
  engine"; `codemods.md` (fileMatch: engine) is the recipe for a safe rule;
  `lab-ui.md` (fileMatch: UI) holds the visual language; `#devpost-writeup` is
  manual.
- **Hooks.** PostFileSave hooks run the engine tests, the new-codemod
  checklist and the specimen re-verify — they fire on agent edits (Kiro 1.0),
  which we learned when saving by hand did nothing. Stop: `Keep specs honest`
  ticks tasks and logs to `docs/kiro-log.md`; `stop-gate` refuses to let the
  agent stop on red tests. PreToolUse: `pre-push-gate` blocks `git push` until
  tests, property tests, typecheck, claims and specimen verification pass.
  Both gates log every run to `docs/gate-runs.log`, with the Kiro hook event
  that triggered it: on 29/11 the stop-gate blocked a deliberately red test
  and the pre-push-gate blocked `git push` until the agent removed it.
- **Custom agents.** `coroner` (read-only diagnosis with the fetch/github/necro MCP),
  `surgeon` (may write only `engine/**`, never pushes), `verifier` (runs
  checks, never writes).
- **MCP.** `fetch` read `registry.npmjs.org/left-pad/latest` (npm's own
  "use String.prototype.padStart()" deprecation matched our graveyard entry);
  `github` (`get_file_contents` on bower/bower v1.8.14) listed its 56
  dependencies, flagged the 7 graveyard ones and surfaced
  `"nock-legacy": "npm:nock@9.2.3"` — the npm-alias form our audit had misread
  as a dead package (now handled and unit-tested). Our own `necro` MCP server
  (`mcp/server.ts`) exposes the engine itself to Kiro: `exhume_repo`,
  `plan_transplant` (read-only, auto-approved, used by the coroner agent) and
  `apply_suture_and_verify` (writes a resurrected tree and can install + test
  both trees). The same server ships as a Kiro **Power**
  (`powers/reponecromancer/`, Agent Plugins format) with a `resurrect-repo`
  skill, so another Kiro workspace gets the whole workflow in one import.

## Challenges

- Making codemods compose: structural rewrites (`app.configure` unwrapping)
  conflicted with call-site edits inside them, so we split the surgery into
  two parsed passes.
- Proving behaviour preservation without existing tests: characterization
  tests that run on both trees.
- Real repos are humbling. The first Hall of the Risen batch showed the
  engine bumping every outdated dependency to its latest major (ESM-only
  majors break `require`), and swapping `coffee-script` for `coffeescript`
  while the code still required the old name. Both are fixed: alive-but-old
  packages are kept and flagged, and a dead package is only removed when no
  code still requires it.

## Accomplishments

- Every number in the UI is from a real run, reproducible with
  `npm run necro:verify` or the *Resurrect real repos* workflow — and
  `check:claims` keeps the README honest in CI.
- The property tests found a real idempotency bug on their first run.
- Zero-dependency generated tests (`node:test`) that run inside 2012-era CJS
  packages.

## What's next

Graveyards for Python (setup.py/distutils, Python 2 idioms) and Ruby, automatic
callback→async rewrites (today they are suggestions only), and a GitHub App
that opens the resurrection as a pull request.

## Built with

Kiro · TypeScript · Next.js · React · Babel parser · magic-string · jsdiff ·
fflate · node:test · Vercel

---

## Demo video script (≤ 3:00)

| Time | Shot | Voice-over |
|---|---|---|
| 0:00–0:15 | `/risen` → `LearnBoost/websocket.io`: Before/After board 2/8 → 8/8 | "This 2012 WebSocket library now passes our generated suite on Node 22 — its own old tests are still red, and we show that too." |
| 0:15–0:35 | Click "CI run ↗" → the GitHub Actions run | "Not a heuristic. Clone, install and test, both trees, in CI." |
| 0:35–1:00 | `crypt-keeper` → Diagnose → Resurrect ritual | "Same engine on a Node 0.6 CLI: exhume, transplant, suture, galvanize, verify." |
| 1:00–1:25 | Before/After 0/10 → 10/10, diff of `GLOBAL` → `globalThis` | "Same generated suite on both trees." |
| 1:25–1:55 | Kiro IDE: chat calls `necro/exhume_repo` via the Power (0/10 → 10/10); then a red test → stop-gate BLOCK; `docs/gate-runs.log` | "Kiro drives the same engine through our own MCP Power — and the hooks won't let it stop, or push, on red." |
| 1:55–2:25 | `/judge`: press Run idempotency ×1,000 → 1,000/1,000 | "And you can run the engine yourself, in the browser." |
| 2:25–2:50 | Lab share → the certificate card; `/risen` "attempts that did not rise" | "Death to rebirth, with a receipt — and the failures, too." |
| 2:50–3:00 | Logo + URL | "Raise dead repos — and say exactly how much is proven." |
