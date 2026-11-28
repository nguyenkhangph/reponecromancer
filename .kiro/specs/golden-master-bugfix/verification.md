# golden-master-bugfix — verification

| Check | Before (`bad1027`) | After (`b1794bb` and later) |
|---|---|---|
| ghost-todo-api legacy route tests | 3 fail: "Body has already been consumed" | pass; legacy suite 16/17, the one failure is `util.puts` |
| `test/necro/__snapshots__/routes.json` | `{}` (nothing recorded) | `GET /health`, `GET /todos`, `GET /quote` with status, content type and shape |
| Resurrected tree | 17/17, but nothing compared | 17/17, every parameterless GET compared to the legacy golden master |
| Drift test (uptime → number) | not detected | `GET /health drifted from the legacy golden master` |
| Unit guard | — | `generated route tests read the body exactly once` in `engine/engine.test.ts` |

Reproduce the defect: `git checkout bad1027 && npm ci && npm run necro:verify -- ghost-todo-api`.
Reproduce the fix: `git checkout main && npm ci && npm run necro:verify -- ghost-todo-api`.
