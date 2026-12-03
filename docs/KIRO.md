# How we used Kiro to build RepoNecromancer

Team: Bùi Hoàng Long (core engine & Kiro workflow) · Phạm Nguyễn Khang (web UI, demo, Devpost).
Track: Resurrection. Public history of this repo begins on **2026-11-27**.

This page is the ledger: what Kiro did, what it did not, and where to check.
If a fact below is not backed by a file, a commit or a screenshot, treat it as a mistake and tell us.

## 1. What Kiro did, and what it did not

### Kiro surfaces in this repo

| Surface | Where | Used how |
|---|---|---|
| Specs (EARS) | `.kiro/specs/{audit-engine,migration-plan,test-generation,resurrection-lab-ui,first-impression,sabotage-proof,git-patch-export,own-suite-evidence}` | Requirements → design → tasks; Kiro sessions implemented tasks against them (see §3). The last three were written by Kiro on 2026-12-01 and reviewed by us before any code |
| Bugfix specs | `.kiro/specs/{golden-master-bugfix,node-eol-bugfix,new-eventemitter-bugfix,request-defaults-bugfix,author-suite-kept-bugfix}/` | Each records a defect, its fix and the guard test; the first came from a Kiro task (`bad1027` → `b1794bb`), the last three from real repos (`c6438ab`, `bd10470`, and run 46967232822 for the author-suite fix) |
| Steering | `.kiro/steering/` | Always-on `product`, `tech`, `structure`; `fileMatch` `codemods.md` (engine) and `lab-ui.md` (UI); manual `#devpost-writeup` |
| Hooks | `.kiro/hooks/` | PostFileSave: engine tests, new-codemod checklist, specimen re-verify. Stop: `Keep specs honest` (agent) and `stop-gate` (command). PreToolUse: `pre-push-gate` on `git push` / `gh pr create` |
| Custom agents | `.kiro/agents/` | `coroner` (read-only), `surgeon` (writes only `engine/**`, never pushes), `verifier` (runs checks, never writes) |
| MCP | `.kiro/settings/mcp.json`, `mcp/server.ts` | `fetch` (npm registry metadata), `github` (`get_file_contents` on real legacy repos), and our own `necro` server exposing the engine as `exhume_repo`, `plan_transplant`, `apply_suture_and_verify` (the coroner agent may call only the two read-only tools) |
| Power | `powers/reponecromancer/` | Agent Plugins format: `plugin.json`, `mcp.json` (the `necro` server) and the `resurrect-repo` skill that drives exhume → plan → ask → suture + verify. Written with Claude on 2026-11-29; imported in Kiro the same day (`docs/kiro-sessions/2026-11-29-power-installed.png`); the Power's own copy of the server (`power-reponecromancer-necro`) failed to start on first import ("Connection closed"): Kiro starts it inside the Power folder, where `mcp/server.ts` does not exist. Fixed by shipping a self-contained bundle (`server/necro.mjs`) and a CI test that launches it the same way; after the fix it connected and resurrected crypt-keeper-cli in Kiro (`docs/kiro-sessions/2026-11-29-power-resurrect-crypt-keeper.md`) |

### What Kiro wrote

The Kiro sessions listed in §3: the hook migration to the v1 format, the
`request-promise` graveyard entry and its spec updates, golden-master
snapshots (test-generation task 8), callback→async suggestions
(migration-plan task 11) and shareable permalinks (lab-ui task 9), plus the
spec/task edits the hooks made during those sessions.

### What Kiro did not write

We used more than one AI tool, and we would rather say so than let the
commit log imply otherwise.

- **The first public commit `04e9a27`** — engine, lab UI, the three specimens
  and the first versions of the specs and steering — was drafted with Claude
  (Anthropic) in a chat session from our planning document, before we opened
  the repo in Kiro.
- **Review fixes to Kiro's work** (`9a61cd0` request-promise semantics,
  `b1794bb` golden-master body-once, `cfd71e8` suggestions vs. pulse) were
  written with Claude while reviewing Kiro's output.
- **The 2026-11-28 work** — custom agents, gate hooks and their scripts, the `necro` MCP server, the `reponecromancer` Power (2026-11-29),
  property tests and the mutation check, the Hall of the Risen pipeline,
  `/risen`, `/judge`, the OG certificates and these docs — was also written
  with Claude, then exercised in Kiro (see §4 for which hooks we have
  actually seen fire).
- Vercel, DNS and the custom domain; the Devpost form; social and blog posts.

## 2. Why the public git history starts on 2026-11-27

The first public commit is `04e9a27` at 09:48 UTC+7 on 2026-11-27. It
contains the engine, the specimens, the lab and `.kiro/` because they were
drafted in a chat session (above) before the repository existed. From
2026-11-27 on, every change is a separate public commit; we will not squash or
rewrite this history.

## 3. Session ledger

Credits we do not know are written as "unknown"; we do not invent numbers.
The Stop hook appends to `docs/kiro-log.md` from 2026-11-28.

| Date (UTC+7) | Surface | Focus (spec / task) | Credits | Outcome |
|---|---|---|---|---|
| 2026-11-27 | Kiro IDE | Hook migration to v1 JSON | unknown | `2bfcb82` |
| 2026-11-27 | Kiro IDE + MCP | `fetch` + `github` MCP against bower/bower | unknown | recorded in DEVPOST.md |
| 2026-11-27 | Kiro IDE | migration-plan: `request-promise` (hooks fired) | unknown | `3a87a40`, corrected in `9a61cd0` |
| 2026-11-27 | Kiro IDE | test-generation task 8 | unknown | `bad1027`, fixed in `b1794bb` |
| 2026-11-27 | Kiro IDE | migration-plan task 11 | unknown | `d74afe1` |
| 2026-11-27 | Kiro IDE | resurrection-lab-ui task 9 | unknown | `21400cb` |
| 2026-11-28 | — | agents, gates, PBT, mutants, Hall of the Risen (written with Claude) | — | `6ec94b6` … |
| 2026-11-29 | Kiro IDE | Chat calls our `necro` MCP: `exhume_repo` + `plan_transplant` on ghost-todo-api (read-only) | unknown | `docs/kiro-sessions/2026-11-29-necro-exhume-plan.md` |
| 2026-11-29 | Kiro IDE | Power `reponecromancer`: `resurrect-repo` skill runs exhume → plan → apply + verify on crypt-keeper-cli, 0/10 → 10/10 on Windows / Node 24 | unknown | `docs/kiro-sessions/2026-11-29-power-resurrect-crypt-keeper.md` |
| 2026-11-29 | Kiro IDE | Gate probe: failing test added and removed; engine-tests-on-save fired, stop-gate likely run by the agent itself, pre-push-gate not seen | unknown | `docs/kiro-sessions/2026-11-29-gate-probe.md` |
| 2026-11-29 | Kiro IDE | Gates re-run with logging: stop-gate BLOCK then pass, pre-push-gate blocks `git push --dry-run`, agent removes the probe | unknown | `docs/kiro-sessions/2026-11-29-gates-observed.md` |
| 2026-11-30 | Kiro IDE | `node-eol-bugfix`: spec first (amended after review), then Kiro implements `engine/node-eol.ts` + call sites + 47 new tests; a review probe found 6 regressions and Kiro fixed them tests-first (67/67) | unknown | `docs/kiro-sessions/2026-11-30-node-eol-bugfix.md` |
| 2026-11-30 | Kiro IDE (screen-recorded with OBS for the demo video) | Power `reponecromancer` activated by Kiro, `@reponecromancer/necro/exhume_repo` + `plan_transplant` on LearnBoost/websocket.io (pulse 36%, CI on Node 22/24); a gate-probe test made `stop-gate` BLOCK on a Kiro Stop event (`docs/gate-runs.log`, 02:14Z–02:35Z; the 02:39Z BLOCK is from the MCP take, recorded while the probe test was still in the working tree). A first take showed `>=20` because the installed Power still had the pre-fix bundle; re-importing the Power and reloading the window fixed it | 0.24–0.49 per chat | demo video |
| 2026-11-30 | Kiro IDE | `first-impression` spec amended after review, then U3 hero, U13 "This is not" box, U5 honest loading line, U12 next-step errors | unknown | `3daa0f8`, `60da8ec` |
| 2026-11-30 | Kiro IDE (Long's account, after Khang's account hit its monthly limit) | U1 summary strip, U2 evidence banner, U11 glossary. A browser review then found: `ownTest` never reached risen bundles (banner said "pass" for websocket.io), the ritual printed "IT'S ALIVE" while own tests were red, the VI/EN toggle was not wired, and Kiro had rewritten the approved hero copy. Kiro fixed each one, tests first | unknown | `8aec2a9`, `5d29535`, `8646712`, `6cd1798`, `0f23a85` |
| 2026-11-30 | Kiro IDE (Long's account) | English only: VI/EN toggle dropped (global contest); summary strip made consistent (fixed + need you = broken) | unknown | `ac2c45a` |
| 2026-11-30 | Kiro IDE, hand edits (no agent, to save credits) | Need-you now counts every unfixed flagged call site, not only fatal/critical (websocket.io 13/12/1). Patch drafted by Claude, applied and committed by us in Kiro. Example repos: `request/request` (0 breaking sites) replaced by `LearnBoost/websocket.io` (11), measured with the live API | 0 | `7ba077d`, `23b3495` |
| 2026-12-01 | Kiro IDE, Default mode (after the 12/01 monthly credit reset). Agent hooks spec-sync, engine-tests-on-save, new-codemod-checklist and reverify-specimen switched off to save credits; stop-gate and pre-push-gate (command hooks) kept on | V2 pulse ring gauges (`components/PulseRing.tsx`, `lib/ring.ts` + tests) | ~1–2 | `7e92e5c` |
| 2026-12-01 | Kiro IDE, Default mode | V3 breaking call sites by file (`lib/by-file.ts` + tests) and graveyard status icons | ~2 | `9042a22` |
| 2026-12-01 | Kiro IDE, Default mode | V4 reanimation graph in the hero (`components/ReanimationGraph.tsx`, `lib/reanimation.ts` + tests): crypt-keeper deps start red and turn green only when the engine removed or replaced them; an unfixed dep would stay red with "needs you" | ~3–5 | `515178b` |
| 2026-12-01 | Kiro IDE, Default mode | V1 generated OG share image (`app/opengraph-image.tsx`); Kiro fixed its own typecheck error (`JSX.Element[]` → `ReactElement[]`) | ~1 | `b884fcc` |
| 2026-12-01 | Kiro IDE, hand edits after browser review (no agent). Fixes drafted by Claude, applied and committed by us | Ring shows "%" and label on one line; no heart icon for `unknown` deps (we could not check them, so we don't paint them healthy); graph 440px with dead nodes starting red; OG layout fixed (`inset` is not supported by next/og, so pills and ECG overlapped the title) | 0 | `708d047`, `75d783c`, `ef350a4`, `87aa330` |
| 2026-12-01 | Kiro IDE, Default mode | V5 3D "galvanize" scene in the hero (three.js, `components/GalvanizeScene.tsx`, timing in `lib/galvanize.ts` + tests); SVG fallback for <900px, no WebGL or reduced motion; three.js loaded lazily | ~6–10 | `653b217` |
| 2026-12-01 | Kiro IDE, Default mode | T1 "galvanic lab" theme: palette via CSS variables (copper, verdigris = healed, violet = Kiro), Fraunces headings, copper frames; no copy changed | ~3–5 | `5ad16ed` |
| 2026-12-01 | Kiro IDE, Default mode | V5b scene polish: Tesla-coil core, engraved tombstones, Line2 lightning, bloom (Kiro reported that bloom cannot keep canvas alpha and faded the edges with a CSS mask instead) | ~5–7 | `9df3b1d` |
| 2026-12-01 | Kiro IDE, Default mode | L1 cause-of-death excerpt with a red-pencil loop (`lib/cause.ts` + tests) | ~2–3 | `39ac705` |
| 2026-12-01 | Kiro IDE, hand edits after browser review (no agent). Fixes drafted by Claude, applied and committed by us | Hero headline size for the serif and a valid hover colour; 3D scene lighting/framing, stones turn verdigris only when healed, single caption; the cause excerpt now shows exactly the line the header names (Kiro's version circled a different line on ghost-todo-api) with tests pinning all three specimens, the pencil loop wraps the real text instead of guessed widths, and the Lab no longer overflows on a 390px phone | 0 | `2455f1c`, `baf5a7f`, `b4ea413` |
| 2026-12-01 | Kiro IDE, hand edits (no agent) | Wording: synthetic specimens say "risen under generated tests", never "alive"; honest OG description; DEVPOST lists 7 specs and the video link | 0 | `5cb6306`, `a155196` |
| 2026-12-01 | Kiro IDE, Default mode | M3 agent hand-off: `AGENTS.md` in the zip (`lib/handoff.ts` + tests that forbid "alive"/"lives"/"resurrected" while proof is missing) and a "Copy prompt for your coding agent" button | ~2–3 | `62008d1` |
| 2026-12-01 | Kiro IDE, Default mode | R1 `?repo=` share links redirect to `/exhume` (`lib/repo-param.ts` + tests), "owner/your-old-side-project" placeholder, "Run it yourself" line for GitHub results | ~1–2 | `28ddeba` |
| 2026-12-01 | Kiro IDE, Default mode | N1 "Will it run on Node 22 / 24?" card (`lib/runtime-verdict.ts` + tests) | ~2–3 | `e1dbf94` |
| 2026-12-01 | Kiro IDE, hand edits after browser review (no agent). Fixes drafted by Claude, applied and committed by us | Cause note says what to use instead of quoting code (`'events'` was shown as the reason). N1: Kiro's "As-is" only counted fatal sites that were still unfixed, so specimens that run 0/10 tests on Node 22 showed a grey "?"; As-is now uses the recorded legacy run first ("no — 0/10 tests on Node 22"), and Node 24 is shown as "not run" because we never ran it for these results | 0 | `f2b6b0d`, `24acce5` |
| 2026-12-01 | Kiro IDE, hand edits after re-shooting the demo (no agent). Fixes drafted by Claude, applied and committed by us | "Open the CI run" lost its text on hover (the global link hover colour beat the button colour); the "Copied — paste it into…" note ran off the right edge on desktop and over the diff on a phone; per-file bars drew a grey track, so a 6/6-fixed file looked half done | 0 | `635c0cf` |
| 2026-12-01 | Kiro IDE, Default mode | V5d richer 3D scene: stepped brass coil, insulator ribs, double helix, forked lightning, ground shockwave, spark bursts, calibration table, dust motes | unknown | `615ac28` |
| 2026-12-01 | Kiro IDE, Default mode, after a browser review | The richer scene had stopped telling the story: dead stones were grey, not red, names were unreadable and the stones looked like jars. Kiro made dead stones blood-red until struck, put each name on a readable plate, went back to arch-top headstones, and dropped the glass `transmission` pass (the frame rate in our software-rendered check went from 8 to 14 fps). `765b823` has the same message but only adds a `docs/gate-runs.log` line | unknown | `29b52e2`, `765b823` |
| 2026-12-01 | Kiro IDE, hand edit (no agent). Drafted by Claude, applied and committed by us | Stones stayed green after the first loop because the "healed" flag was never reset, so after 11 s the hero only showed healthy stones. Every loop now starts dead again | 0 | `db01d94` |
| 2026-12-01 | Kiro IDE, Default mode, spec first (`.kiro/specs/sabotage-proof/`; we added three points at review: flag-only rules explain that the finding disappeared, a link to the CI mutation logs, and a test that the UI count equals the engine's rule count) | "Break a codemod" on /judge: `lib/sabotage.ts` + 5 tests, `scripts/mutants.ts` now uses the same function, so the browser and CI cannot drift (31/31 caught, 27/27 code-editing rules caught by output checks alone) | unknown | `69c9e01` |
| 2026-12-01 | Kiro IDE, Default mode, spec first (`.kiro/specs/git-patch-export/`; at review we asked it to strip the diff package's header, not to add the no-newline marker twice, and to pin git's line-ending settings in tests) | `resurrection.patch` for `git apply`: `lib/git-patch.ts` + round-trip tests that run real `git apply` on the 3 specimens and the websocket.io receipt; download button, copyable command, patch in the zip, mentioned in AGENTS.md. Kiro probed the diff package first and found that unchanged files and quoted paths break `git apply` | unknown | `e43d2a0` |
| 2026-12-01 | Kiro IDE, hand edit after CI went red (no agent). Drafted by Claude, applied and committed by us | The round-trip test built paths with a hard-coded backslash, so it passed on Windows and failed on Linux CI; it now uses `join()`. The copy command wraps on a phone instead of hiding the copy button off screen. We also applied the downloaded patch to a real clone of LearnBoost/websocket.io at the receipt's commit: `git apply --check` and `git apply` both succeed | 0 | `a1ec5e8` |
| 2026-12-01 | Kiro IDE, Default mode, bugfix spec first (`.kiro/specs/own-suite-evidence/`; at review we asked for trimmed comparison, a crash-proof legacy run and a console line) | Receipts now run the author's ORIGINAL `npm test` on the legacy tree too (`legacyOwnTest`) and record whether the resurrected `npm test` still runs the author's command (`ownTest.original`). `isRisen` also counts "author's suite red → green"; a run that only executed our generated tests is shown as "not run (replaced by generated tests)", never as the author's tests passing. Found while checking a second CI batch, where one repo showed "own npm test ✓" although its whiskey suite had been replaced. `41cc993` has the same message but only adds a gate-log line | unknown | `05d7244`, `41cc993` |
| 2026-12-01 | Kiro IDE, hand edit (no agent). Drafted by Claude, applied and committed by us | Added the `3rd-Eden/jackpot` receipt from [CI run 46691958106](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46691958106) (file taken unchanged from the `risen/46691958106` branch): the author's `make test` exits 1 before and 0 after; the only patched line on that path is `process.EventEmitter` in `test/jackpot.test.js:20`. `check:claims` now calls `isRisen()` itself instead of a copy of the old rule, and README, DEVPOST, CLAIMS and the OG image say 14 tried / 3 risen | 0 | `6610c7c` |
| 2026-12-01 | Kiro IDE, Default mode, bugfix spec first (`.kiro/specs/new-eventemitter-bugfix/`; at review we told it to skip `necro:verify`, which would have rewritten the generated specimen data from a dev machine) | `new process.EventEmitter()` became `new require('events').EventEmitter()`, which JavaScript parses as `(new require('events')).EventEmitter()` and returns `undefined`; now `new (require('events').EventEmitter)()`. Tests evaluate the output and check `instanceof EventEmitter`, plus idempotency. No specimen or receipt contained the pattern | unknown | `c6438ab` |
| 2026-12-02 | Kiro IDE, hand edit after CI went red (no agent). Drafted by Claude, applied and committed by us | `c6438ab` changed the engine but not the bundled Kiro Power (`powers/reponecromancer/server/necro.mjs`), so CI's "rebuilt Power must match" gate failed. Rebuilt with `npm run build:power` on Linux, as CI does | 0 | `b674b9b` |
| 2026-12-02 | Kiro IDE, hand edit after an outside review (no agent). Drafted by Claude, applied and committed by us | Every GitHub link on /judge, and the `resurrect.yml` link on /risen, rendered as `function(){throw Error("Attempted to call REPO_URL() from the server…")}`: server pages imported a string constant from a `"use client"` module and got a client reference instead. The constant now lives in `lib/repo.ts`. EVIDENCE.md and DEVPOST.md updated to 3 risen / 14 tried and 11 specs | 0 | `97a490c` |
| 2026-12-02 | Kiro IDE, hand edit after an outside review (no agent). Drafted by Claude, applied and committed by us | Spec count corrected: `own-suite-evidence` was asked for as a bugfix spec but Kiro wrote it in the requirements format, so the 11 specs are 8 requirements-format + 3 bugfix. README, DEVPOST, this table and the /judge rows now say so and link all three bugfix specs | 0 | [`bdfe089`](https://github.com/nguyenkhangph/reponecromancer/commit/bdfe089) |
| 2026-12-02 | Kiro IDE, Default mode, bugfix spec first (`.kiro/specs/request-defaults-bugfix/`) | `request.defaults()` was missing from the `request` compat shim, so `rgrove/node-elastical` loaded before our patch and threw after it ([CI run 46828132731](https://github.com/nguyenkhangph/reponecromancer/actions/runs/46828132731)). The shim now has `defaults()` with the same signatures and methods, per-call values win, `headers` and `qs` merge key by key, defaults stack; `request-promise` had the same gap and got the same fix. 1 new test in `engine/engine.test.ts` (local http server). `build:power` deliberately not run: the Linux-built bundle comes separately, so CI shows the Power as stale until then. The pre-push gate (`necro:verify` on Node 24) rewrote `data/presets` and the first commit picked them up; Kiro restored them in a second commit, so `data/` is unchanged across the two | unknown | [`bd10470`](https://github.com/nguyenkhangph/reponecromancer/commit/bd10470), [`27430c0`](https://github.com/nguyenkhangph/reponecromancer/commit/27430c0) |
| 2026-12-03 | Kiro IDE, hand edit (no agent). Drafted by Claude, applied and committed by us | Power bundle rebuilt on Linux for the new shim (CI checks it matches the engine); /judge and the spec table now list four bugfix specs (12 in all), with `request-defaults-bugfix` and `bd10470` | 0 | [`2c8641c`](https://github.com/nguyenkhangph/reponecromancer/commit/2c8641c) |
| 2026-12-03 | Kiro IDE, Default mode, bugfix spec first (`.kiro/specs/author-suite-kept-bugfix/`; we told it to skip `necro:verify` and `build:power`) | The engine kept the author's `scripts.test` only when a test file had `describe(`/`it(`, so plain `node test/x.js` suites (`cloudhead/eyes.js`, `gmalysa/spyglass`, `koles/ya-csv`, `danthareja/emojify`, Resurrect run 46967232822) were replaced by the generated command and the receipt never ran them after the patch. Now any `.js`/`.cjs` file under `test/`, `tests/` or `spec/` keeps the command (not for grunt/bower scripts); 4 guard tests; specs are now 13 (8 + 5 bugfix) | unknown | [`1b2ddd3`](https://github.com/nguyenkhangph/reponecromancer/commit/1b2ddd3), [`8948767`](https://github.com/nguyenkhangph/reponecromancer/commit/8948767) |
| 2026-12-03 | Kiro IDE, hand edit (no agent). Drafted by Claude, applied and committed by us | Power bundle rebuilt on Linux for the `hasAuthorTests` engine change. The first Kiro commit also picked up `data/presets` rewritten by the pre-push gate; `8948767` restored them, so `data/` is unchanged | 0 | [`90412d1`](https://github.com/nguyenkhangph/reponecromancer/commit/90412d1) |
| 2026-12-03 | Kiro IDE, hand edit (no agent). Drafted by Claude, applied and committed by us | Took the `cloudhead/eyes.js` and `gmalysa/spyglass` receipts from CI run 46970955598 (`git checkout origin/risen/46970955598 -- data/risen/<file>`, no merge). README, DEVPOST, EVIDENCE, CLAIMS and the share image now say 5 risen / 16 tried, and say plainly that both new test scripts have no assertions and that spyglass derives from eyes.js. EVIDENCE also records the elastical re-run and batch 4 | 0 | [`321fdbe`](https://github.com/nguyenkhangph/reponecromancer/commit/321fdbe) |
| 2026-12-03 | Hand edit (no agent). Drafted by Claude, applied and committed by us | Demo video v4: the Proof scene (1:06–1:21) re-recorded on the current /risen page with 16 tried · 5 rose and new narration; README and DEVPOST link to it | 0 | [`8bef07a`](https://github.com/nguyenkhangph/reponecromancer/commit/8bef07a) |
| 2026-12-03 | Hand edit (no agent). Drafted by Claude, applied and committed by us | /risen cards, the receipt's Own tests row and its lab notes now say "no assertions" for cloudhead/eyes.js and gmalysa/spyglass, matching README and EVIDENCE. The caveat lives in `lib/risen-caveats.ts` (receipts are never hand-edited); `lib/risen-caveats.test.ts` checks it against the receipts and the README | 0 | [`dfa9812`](https://github.com/nguyenkhangph/reponecromancer/commit/dfa9812) |
| 2026-12-03 | Hand edit (no agent). Drafted by Claude, applied and committed by us | The empty after-pulse ring now says "after Resurrect" instead of a bare dash; /judge and /risen get their own Open Graph title and description; README links the LinkedIn write-up and the X post. Took eight receipts from CI branches without merging: batch 5 (run 47132609650, all six repos) and the two non-risen repos of the batch-4 re-run (run 46970955598), so every repo since batch 4 is on /risen. `observing/eventreactor` rose: its author's mocha + should suite exits 1 before, 0 after. README, DEVPOST, EVIDENCE, CLAIMS and the share image now say 6 risen / 24 tried | 0 | [`2766adc`](https://github.com/nguyenkhangph/reponecromancer/commit/2766adc) |
| 2026-12-03 | Hand edit (no agent). Drafted by Claude, applied and committed by us | Demo video v5: the Proof scene re-recorded on /risen with 24 tried · 6 rose and new narration; README and DEVPOST link to it | 0 | (this commit) |

## 4. Hooks and when they fired

"Configured" is not "observed". We only mark a hook observed when a session,
a `docs/kiro-log.md` line or a screenshot in `docs/kiro-sessions/` shows it.

| Hook file | Trigger | What it does | Observed firing? |
|---|---|---|---|
| `engine-tests-on-save.json` | PostFileSave `engine/*.ts` (agent edits only) | Agent reruns `npm test` + `typecheck` | yes — golden-master session ("The hook fired on the intermediate save") and the 2026-11-29 gate-probe session |
| `new-codemod-checklist.json` | PostFileSave `engine/knowledge.ts` | Keeps graveyard, tests and migration-plan in sync | yes — request-promise session ("Hook 2 summary — graveyard change coverage") |
| `reverify-specimen.json` | PostFileSave presets / codemod files | `npm run necro:verify` | unclear — `necro:verify` ran in the golden-master session, but our prompt also asked for it |
| `spec-sync.json` | Stop | Ticks tasks.md, appends `docs/kiro-log.md` | yes — every session above, and the 2026-11-29 necro session (correctly a no-op) |
| `stop-gate.json` | Stop | Command: blocks stopping on red tests | **yes** — 2026-11-29 18:11Z BLOCK and 18:14Z pass, both with a Kiro `Stop` event on stdin (`docs/kiro-sessions/2026-11-29-gates-observed.md`). An earlier run the same night was the agent "simulating" it, which is why runs are now logged |
| `pre-push-gate.json` | PreToolUse / shell | Blocks `git push` unless checks pass | **yes** — 2026-11-29 18:14Z blocked `git push --dry-run` on a red test (Kiro `PreToolUse` event on stdin); it also runs, and skips, before every other shell command (`docs/kiro-sessions/2026-11-29-gates-observed.md`) |

Note: in Kiro 1.0, PostFileSave fires on **agent** edits only — saving a file
by hand in the editor does not trigger it. We learned that by trying.

## 5. One moment Kiro surprised us

On the night of 29 November (around 1 a.m. in Hanoi), we wanted to see the stop-gate hook really
block Kiro. So we asked Kiro to add a "gate probe" test that fails on purpose and
then end its turn. Kiro answered very confidently that the gate had blocked it.
But when we opened the logs, there was nothing — the hook never ran. Kiro had
described the gate, not triggered it. Honestly, the answer sounded so right that
we almost believed it.

So we changed both gates to read the real hook event from stdin and write every
run into `docs/gate-runs.log`. Then we asked again, this time with "End your turn
immediately". Now the log has a real BLOCK at 18:11Z from a Kiro Stop event, and
another BLOCK at 18:14Z when the pre-push gate stopped `git push` on the same red
test. The lesson for us: an agent saying "it works" is not proof. From that night
we only trust a hook when its own log line is there.

## 6. Credits and limits

- Plan: Kiro Free (50 credits / month). We are a team of two, so we had two accounts: Khang's and Long's.
- Khang's account ran out on 2026-11-30, in the middle of the first-impression work. We moved to Long's account and kept going (43.77 / 50 used by that afternoon).
- The monthly reset on 2026-12-01 gave us 50 new credits. We spent a good part of them on the visual work: pulse rings, breakage chart, the 3D galvanize scene, the new theme and the red-pencil cause of death (V1–V5b, T1, L1 in §3).
- To make the credits last, we switched off four agent hooks (spec-sync, engine-tests-on-save, new-codemod-checklist, reverify-specimen). The two command hooks (stop-gate, pre-push-gate) stayed on — they cost nothing and they are the ones that actually protect us.
- We also wrote shorter prompts with exact file:line targets, and fixed small things by hand instead of asking Kiro again. Those fixes were drafted by Claude as patches after we checked the site in a browser, and applied by us in Kiro; every one is marked "hand edit" in the commit message and in §3.
- Kiroween credit request (4,000 each): both of us submitted it on 2026-11-30. At the time of writing (2026-12-01) we are still waiting, so everything above was built on the free plan.
- Kiro Power: packaged in `powers/reponecromancer/` (Agent Plugins format) and imported in Kiro on 2026-11-29 (`docs/kiro-sessions/2026-11-29-power-installed.png`).
