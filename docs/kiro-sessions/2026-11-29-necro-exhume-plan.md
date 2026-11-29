# 2026-11-29 — Kiro chat calls the necro MCP (exhume_repo + plan_transplant)

Kiro IDE, Windows. Workspace `D:\Projects\reponecromancer` after `git pull` at `7c0a7ea`.
Screenshot before the session: `2026-11-29-necro-mcp-connected.png` (MCP panel: `necro` Connected, 3 tools).

## Prompt (pasted by Khang)

```
Use the necro MCP. Call exhume_repo with target "presets/ghost-todo-api", then plan_transplant with the same target. Summarise: pulse, dead dependencies with verdicts, and the five phases. Do not write any files.
```

## Kiro's reply (copied from the chat, unedited)

Here's the full picture.

---

## Pulse

**16% → 100% (projected)**. The repo has 5 JS files and 159 lines but is completely non-functional on any modern Node — every core dependency is either dead, deprecated, or removed.

---

## Dead dependencies

| Package | Verdict | Action |
|---|---|---|
| `express@3.4.8` | outdated | upgrade to `^5.3.0` — 6 codemods required for Express 3→5 breaking changes |
| `moment@2.5.1` | deprecated | replace with `dayjs@^1.11.23` |
| `node-uuid@1.4.1` | dead | remove — migrated to `crypto.randomUUID()` (Node 14.17+ built-in) |
| `request@2.34.0` | deprecated | remove — migrated to native `fetch()` via a compat shim |
| `jshint@2.4.4` | fossil | replace with `eslint@^10.16.0` |
| `mocha@1.17.1` | fossil | remove — replaced by generated `node:test` suite |
| `should@3.1.2` | fossil | remove — replaced by `node:assert` |

Three new packages are added to cover what Express 3 once bundled: `morgan` (logger), `method-override`, and `@eslint/js`.

---

## Five phases

**1. Exhume** — Read the repo, score the pulse (16%), identify the cause of death (Express 3 bundled middleware removed), catalogue 7 dead/deprecated deps, 5 config fossils, and 21 breaking call sites across `app.js`, `server.js`, `lib/quotes.js`, and `lib/format.js`.

**2. Transplant** — Rewrite `package.json`: remove 4 packages, upgrade Express, swap moment→dayjs, add 3 new runtime deps, replace the test/lint toolchain. Set `engines.node` to `>=20`.

**3. Suture** — Apply 11 AST codemod rules across 21 call sites (22 patches total): Express 3→5 API changes, `new Buffer()` → `Buffer.from()`, `req.param()`, `app.del()`, `app.configure()`, `util.puts()`, `node-uuid`, `moment`, and `request`. All are deterministic transforms; nothing is flagged `fixed: false` here.

**4. Galvanize** — Generate 17 regression tests across four `.cjs` suites: 6 JSDoc-example cases, 4 module-load checks, 6 route-smoke tests, and 1 entrypoint-boot test.

**5. Verify** — `npm install` on Node 20/22, run `node --test` over all four suites, run `npm run lint`. Net diff: 5 files modified, 8 added, 2 deleted.No files were changed in this session — both MCP calls were read-only (`exhume_repo` and `plan_transplant`). Per the hook's own rule, I won't append to `docs/kiro-log.md`, and there are no task checkboxes to tick.

Nothing to update.

## Notes (added by us, outside the transcript)

- The last paragraph is the Stop hook `spec-sync.json` ("Keep specs honest") running at the end of the turn and correctly doing nothing for a read-only session.
- Numbers match the engine's own output for this preset (pulse 16% → 100%, 22 patches, 17 generated tests).
- Which agent ran the session (coroner or default) was not recorded.
