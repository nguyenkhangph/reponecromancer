# ⚰️⚡ RepoNecromancer

[![CI](https://github.com/nguyenkhangph/reponecromancer/actions/workflows/ci.yml/badge.svg)](https://github.com/nguyenkhangph/reponecromancer/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-8dff5c.svg)](LICENSE) [![Live lab](https://img.shields.io/badge/live-reponecromancer.fun-a983ff.svg)](https://www.reponecromancer.fun) [![Demo video](https://img.shields.io/badge/demo-2%3A57%20video-e0473f.svg)](https://youtu.be/4bpz5FbCkA0)

**Raise dead repos — and say exactly how much is proven.**

RepoNecromancer exhumes abandoned JavaScript/Node.js projects, diagnoses what
killed them, transplants dead dependencies, patches breaking changes with
deterministic **AST codemods**, and checks the result with
**generated regression tests** that run against both the corpse and the
resurrected tree on Node 22.

Built for **Kiroween 2026, Resurrection track**, using Kiro specs, steering,
hooks and MCP (see [`/.kiro`](.kiro) and the "Built with Kiro" section below).

> Live lab: https://www.reponecromancer.fun · For judges: [/judge](https://www.reponecromancer.fun/judge) · Real repos: [/risen](https://www.reponecromancer.fun/risen) · Demo video: [2:57 on YouTube](https://youtu.be/4bpz5FbCkA0) · Write-up: [Raising dead Node.js repos with Kiro — and saying exactly how much is proven](https://www.linkedin.com/pulse/raising-dead-nodejs-repos-kiro-saying-exactly-how-much-pham-80p5c) (LinkedIn) · [Post on X](https://x.com/tomdrawneth/status/2127864433976504552)

---

## What it does

| Phase | What happens | Where |
|---|---|---|
| **01 Exhume** | Reads `package.json`, Bower, Grunt, Travis, JSHint and every JS source (GitHub or local) | `engine/github.ts`, `engine/configs.ts` |
| **02 Transplant** | Audits every dependency against the live npm registry plus a curated *graveyard* (request, moment, node-uuid, left-pad, mkdirp, rimraf, optimist, bower, grunt, phantomjs, node-sass, tslint…) → remove / replace / upgrade | `engine/deps.ts`, `engine/knowledge.ts` |
| **03 Suture** | 31 AST codemod rules: Express 3→5, Node core removals (`util.puts`, `new Buffer`, `GLOBAL`, `os.tmpDir`), dead packages → native APIs (incl. `request`/`request-promise` fetch shims), jQuery 1→4, plus optional callback→async suggestions. Formatting outside each edit is preserved byte-for-byte | `engine/codemods.ts` |
| **04 Galvanize** | Generates `node:test` suites: JSDoc `@example` contracts, module-load, HTTP route smoke tests with golden-master response shapes recorded from the legacy tree, server/CLI boot tests | `engine/testgen.ts` |
| **05 Verify** | `npm install` + `node --test` (+ lint/build) on **both** trees; results are stored as evidence | `scripts/verify-presets.ts` |

### Verified specimens (real runs, Node 22)

| Specimen | Legacy tree | Resurrected tree |
|---|---|---|
| `ghost-todo-api` — Express 3 API, request, moment, node-uuid, Travis | install ✅ · tests 16/17 (server dies on `util.puts`) | install ✅ · **17/17** · lint ✅ |
| `crypt-keeper-cli` — Node 0.6 CLI, optimist, left-pad, mkdirp, rimraf | install ✅ · tests **0/10** (`GLOBAL is not defined`) | install ✅ · **10/10** |
| `jquery-zombie-countdown` — jQuery 1.11, Bower, Grunt, PhantomJS | **install fails** (bower) | install ✅ · **7/7** · lint ✅ · build ✅ |

Re-run them yourself: `npm run necro:verify`. These three are synthetic
specimens built for the lab; their runs are real, but they are not
abandoned public repos — that is what the Hall of the Risen is for.

### Hall of the Risen (real public repos, verified in GitHub Actions)

6 real public repos risen so far: the legacy tree fails, the resurrected tree
is fully green, both on Node 22 in CI — not a heuristic pulse.

| Repo (pinned) | Legacy tree | Resurrected tree | What killed it |
|---|---|---|---|
| [`LearnBoost/websocket.io`](https://github.com/LearnBoost/websocket.io/tree/4c1c25b) | 2/8 modules load | **8/8** | `process.EventEmitter` (removed from Node) in 3 modules, plus `new Buffer()` |
| [`DanielBaulig/chat.io`](https://github.com/DanielBaulig/chat.io/tree/cd99c6c) | 0/1 | **1/1** | `process.EventEmitter`; Express 3 `app.configure` in the example |
| [`3rd-Eden/jackpot`](https://github.com/3rd-Eden/jackpot/tree/7da2fbf) | author's `make test` (mocha) exits 1 | **exits 0** | `process.EventEmitter` in `test/jackpot.test.js:20`. The library itself already loaded; the author's own suite was what broke |
| [`cloudhead/eyes.js`](https://github.com/cloudhead/eyes.js/tree/1cfb963) | author's `node test/*-test.js` crashes | **runs to the end** | `util.puts` (removed in Node 12) in `test/eyes-test.js`. That test script prints values and has no assertions, so this proves it runs, not that its output is right |
| [`gmalysa/spyglass`](https://github.com/gmalysa/spyglass/tree/3ec2dbb) | same | **runs to the end** | same as eyes.js: spyglass is a rewrite based on eyes.js and its test script is an adapted copy, also with no assertions |
| [`observing/eventreactor`](https://github.com/observing/eventreactor/tree/1609083) | author's `make test` (mocha + should) exits 1 | **exits 0** | `process.EventEmitter` on line 1 of `tests/default.test.js` and in `lib/index.js`. A real assertion suite, like jackpot's |

We tried 24 repos; the 18 that did not rise are listed on
[/risen](https://www.reponecromancer.fun/risen) with the reason (native
modules that no longer build, `process.binding('net')`, browser-only code,
repos that were never dead). One attempt exposed a real engine bug — it
swapped `coffee-script` for `coffeescript` while the code still required the
old name — which is fixed and covered by a test. Re-run: Actions →
*Resurrect real repos*.

### Quality gates

- `npm test` — engine unit tests.
- `npm run test:property` — fast-check: codemods are idempotent, output always
  parses, inert code is never touched, every rule fires on its fixture inside
  random noise (1,000 runs per property in CI). The first run found a real
  idempotency bug (a `var` required twice), now fixed.
- `npm run check:mutants` — each of the 31 rules is disabled in turn and the
  fixture checks must go red: **31/31 mutants killed** (27/27 code-editing
  rules caught by output assertions alone). Log: `docs/mutation-runs/`.
- `npm run check:claims` — README, EVIDENCE and CLAIMS numbers must match the
  code and the receipts, or CI fails.

---

## Quick start

```bash
npm install
npm run dev                  # the web lab on http://localhost:3000
npm test                     # engine unit tests
npm run necro:verify         # real before/after verification of all specimens
```

### CLI

```bash
# a local folder
npm run necro -- ./path/to/old-project --out ./old-project-resurrected
# or a GitHub repo
npm run necro -- request/request
cd request-resurrected && npm install && npm test
```

Every resurrected tree ships a `NECROPSY.md` with the diagnosis, the plan,
every patched call site and the generated tests.

### Web lab

- **Morgue** (`/`): paste a GitHub repo or open a verified specimen.
- **01 Diagnose**: cause of death, dependency graveyard, config fossils, breaking call sites, migration plan.
- **02 Resurrect**: the ritual — the pipeline replayed phase by phase.
- **03 Before / After**: verification side by side, per-test board, split diffs, and a `.zip` of the resurrected repo.

GitHub mode runs the full engine server-side (`/api/resurrect`) and shows the
diagnosis and patches; it does not install or test the repo on Vercel — that
happens on your machine with the downloaded tree, or in CI for the Hall of
the Risen. Set `GITHUB_TOKEN` on
the deployment for higher GitHub rate limits (the engine falls back to a
codeload zip when the API is rate-limited).

---

## Built with Kiro

Everything Kiro uses lives in [`/.kiro`](.kiro) and is committed on purpose.
The full ledger — what Kiro wrote, what it did not, and which hooks we have
actually seen fire — is in [`docs/KIRO.md`](docs/KIRO.md).

- **Specs** (`.kiro/specs/`, 13): eight with EARS `requirements.md`,
  `design.md`, `tasks.md`; five bugfix specs with `bugfix.md`.
- **Steering** (`.kiro/steering/`): always-on `product.md`, `tech.md`,
  `structure.md`; `fileMatch` `codemods.md` (engine) and `lab-ui.md` (UI);
  manual `#devpost-writeup`.
- **Hooks** (`.kiro/hooks/*.json`, v1): PostFileSave — engine tests, the
  new-codemod checklist, specimen re-verify; Stop — `Keep specs honest`
  (agent, logs to `docs/kiro-log.md`) and `stop-gate` (command: no stopping on
  red tests); PreToolUse — `pre-push-gate` (no `git push` unless the checks
  pass). Gate runs are logged to `docs/gate-runs.log`.
- **Custom agents** (`.kiro/agents/`): `coroner` (read-only diagnosis),
  `surgeon` (may write only `engine/**`, never pushes), `verifier` (runs
  checks, never writes).
- **MCP** (`.kiro/settings/mcp.json`): `fetch` for npm registry lookups,
  `github` for reading real legacy repos, and our own **`necro`** server
  (`mcp/server.ts`, `npm run mcp`) that exposes the engine to Kiro as
  `exhume_repo`, `plan_transplant` and `apply_suture_and_verify`. Set a read-only
  `GITHUB_PERSONAL_ACCESS_TOKEN` in your user environment; the server inherits
  it, so no token lives in the repo.
- **Power** (`powers/reponecromancer/`): the same `necro` server, bundled into
  one file (`npm run build:power`), plus a `resurrect-repo` skill, packaged in
  Kiro's Agent Plugins format. In Kiro: Powers → Add Custom Power → Import
  power from a folder → pick that folder. Kiro runs the server inside the
  Power folder, so give it absolute paths.

## Design notes

- **Deterministic engine.** No LLM rewrites inside the engine: codemods are
  explicit AST rules with binding analysis (`util.puts` is only rewritten when
  `util` really is `require('util')`). Ambiguous sites are flagged, not
  guessed.
- **Behaviour first.** The `request` package becomes a 60-line `fetch` compat
  shim instead of a control-flow rewrite; `moment` becomes `dayjs` with only
  the plugins the file uses; `new Buffer(x)` picks `alloc`/`from` by argument
  shape.
- **Evidence.** The same generated suite runs on both trees; the UI shows only
  numbers that came from a real run.

## Project layout

```
app/           Next.js routes: / , /lab/[id], /risen, /risen/[id], /judge, /exhume, /api/resurrect
components/    Lab, DiffView, JudgeClient, certificate (OG image)
engine/        the resurrection engine (pure TS: web, API, CLI), fixtures, property tests
cli/           necro CLI
scripts/       verify-presets, resurrect-repo, mutants, check-claims, Kiro gate hooks
presets/       synthetic legacy specimens (data)
data/presets/  specimen verification evidence
data/risen/    Hall of the Risen receipts (real repos, CI-verified)
docs/          KIRO.md ledger, kiro-log, mutation runs
.kiro/         specs, steering, hooks, agents, MCP
EVIDENCE.md    every headline number and how to reproduce it
CLAIMS.md      every claim in README/DEVPOST with its status
```

## Team

Bui Hoang Long — core engine & Kiro workflow · Pham Nguyen Khang — web UI, demo & Devpost

## License

[MIT](LICENSE)
