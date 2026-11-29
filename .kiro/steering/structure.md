---
inclusion: always
---

# Repository structure

```
.kiro/                 specs, steering, hooks, MCP settings (part of the submission — never ignore)
app/                   Next.js routes: / (morgue), /lab/[id] (specimen), /risen + /risen/[id] (Hall of the Risen),
                       /judge, /exhume?repo= (GitHub), /api/resurrect; opengraph-image.tsx = certificates
components/            Lab (Diagnose → Resurrect → Before/After), DiffView, ExhumeForm, JudgeClient, certificate, bits
engine/
  index.ts             resurrect(): orchestrates the five phases
  ast.ts               babel parse + walk + require()/express() binding analysis
  codemods.ts          RULES + applyCodemods() (two passes: call sites, then structure)
  configs.ts           Travis/Bower/Grunt/JSHint/engines → GitHub Actions/npm/ESLint
  deps.ts              dependency audit (graveyard + live registry) → new package.json
  knowledge.ts         GRAVEYARD, MAJOR_MIGRATIONS, INTRODUCED
  testgen.ts           JSDoc @example, module-load, route-smoke, entrypoint-boot suites
  github.ts            REST + raw fetch, codeload zip fallback
  report.ts            NECROPSY.md renderer (browser-safe)
  shims.ts             request / request-promise → fetch compat shims
  fixtures.ts          one legacy fixture per RULES id (property tests, mutants, /judge)
  codemods.property.test.ts  fast-check properties
cli/necro.ts           `npm run necro -- <dir|owner/repo>`
mcp/server.ts          necro MCP server (exhume_repo, plan_transplant, apply_suture_and_verify) + smoke test
powers/reponecromancer/ Kiro Power (plugin.json, mcp.json, skills/resurrect-repo)
scripts/               verify-presets.ts, resurrect-repo.ts (+ verify-lib, json reporter),
                       mutants.ts, check-claims.ts, stop-gate.mjs, pre-push-gate.mjs
presets/<id>/          legacy specimens (data — not compiled, not linted)
data/presets/<id>.json verified evidence consumed by the web lab
data/risen/<id>.json   Hall of the Risen receipts from .github/workflows/resurrect.yml (real repos, CI)
docs/                  KIRO.md ledger, kiro-log.md (Stop hook appends), mutation-runs/
EVIDENCE.md, CLAIMS.md every public number and claim, checked by `npm run check:claims`
```
