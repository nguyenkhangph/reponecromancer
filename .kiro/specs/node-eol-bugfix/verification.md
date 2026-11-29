# node-eol-bugfix — verification

| Check | Before (`2a753d9`) | After (`38bffae`) |
|---|---|---|
| `npm test` (67 tests) | — | 67/67 pass |
| `test:property` (6 properties) | — | 6/6 pass |
| TypeScript typecheck | — | clean |
| `check:mutants` | — | pass |
| `check:claims` | — | ok |
| `build:power` | `--target=node20`, not rebuilt after review fixes | rebuilt in `e6c8a49`, `--target=node22` |
| `necro:verify bower-todo-app` (bower install) | FAILED | 7/7 pass |
| `necro:verify crypt` | 0/10 | 10/10 |
| `necro:verify ghost-todo-api` | 16/17 | 17/17 |

CI run #45 failed because the Power bundle had not been rebuilt after the
review-fix commit (`ea00417`). Commit `e6c8a49` rebuilt it; CI #46 (Node 22,
Linux) is the green reference run.

Reproduce the defect: `git checkout 2a753d9 && npm ci && npm run necro:verify`.
Reproduce the fix: `git checkout main && npm ci && npm run necro:verify`.

---

## Remaining "Node 20" and ">=20" hits outside excluded paths

The search excluded `node_modules/`, `docs/kiro-sessions/`, `data/risen/`,
`data/presets/`, `package-lock.json`, and `.kiro/specs/node-eol-bugfix/`.

| File | Line | Hit | Action |
|---|---|---|---|
| `.kiro/specs/audit-engine/requirements.md:45` | `ci.yml` for Node 20 and 22 | Historical spec written before this fix; describes the behaviour that existed then. Keep — specs are immutable records. |
| `.kiro/specs/audit-engine/requirements.md:49` | `rewrite it to >=20` | Same spec, same rationale. Keep. |
| `.kiro/steering/product.md:14` | `runs on Node 20/22` | Steering copy still names 20. **Update to `Node 22/24`** to match the fixed engine output. |
| `engine/configs.test.ts:43–44` | `'>=20' triggers engines finding` | Test exercises the `floor-eol` path for a Node 20 range; the range is intentionally EOL. Keep — the test must stay as written. |
| `engine/knowledge.ts:73` | `node:test is built into Node 20+` | Historical fact: `node:test` shipped in Node 18 and was stable in Node 20. Not a recommendation. Keep. |
| `engine/node-eol.test.ts:65–66` | `stateOf('>=20', …) returns 'floor-eol'` | Test input proving `>=20` is detected as floor-EOL. Keep. |
| `powers/reponecromancer/server/necro.mjs` | bundled copy of `knowledge.ts` | Bundle contains the same `node:test built into Node 20+` historical string from `knowledge.ts`. Stays in sync automatically on the next `build:power`; no manual action needed. |
| `powers/reponecromancer/skills/resurrect-repo/SKILL.md:9` | `Node 20+` | Minimum runtime stated in the skill description. **Update to `Node 22+`** to match `package.json engines` and `build:power --target=node22`. |
