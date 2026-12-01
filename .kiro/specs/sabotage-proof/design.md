# Sabotage-proof — Design

## Module architecture

```
lib/sabotage.ts          Pure TS, browser-safe. Single source of truth for
                         the sabotage logic. Imported by both the CLI script
                         and the browser component.

lib/sabotage.test.ts     node:test suite — 5 assertions covering all rules,
                         two specific rules, and the total/RULES count parity.

scripts/mutants.ts       Refactored: imports sabotageRule/sabotageAll from
                         lib/sabotage.ts; keeps its own log/exit-code wrapper.
                         All per-rule applyCodemods calls removed from here.

components/JudgeClient.tsx
                         Existing idempotency panel unchanged. New SabotagePanel
                         component appended below it, exported from same file.
                         app/judge/page.tsx renders both side-by-side unchanged.
```

No new npm packages. No new routes. No server calls.

---

## `lib/sabotage.ts`

### Imports

```ts
import { applyCodemods, RULES } from "@/engine/codemods";
import { FIXTURES, fixtureProblems } from "@/engine/fixtures";
```

Both imports are already browser-safe. No `node:*` allowed.

### `SabotageResult` interface

```ts
export interface SabotageResult {
  id: string;
  healthyProblems:     string[];
  mutantProblems:      string[];
  outputOnlyProblems:  string[];  // empty for flagOnly rules
  caught:              boolean;   // healthyProblems.length===0 && mutantProblems.length>0
  flagOnly:            boolean;
  healthyCode:         string;
  mutantCode:          string;
}
```

### `sabotageRule(id)` logic

```
f = FIXTURES[id]
if !f → return zero-result (caught:false, arrays:[], codes:"")

healthy  = applyCodemods(f.path, f.input, {})
mutant   = applyCodemods(f.path, f.input, {}, { sabotage: id })

healthyProblems    = fixtureProblems(id, f, healthy)
mutantProblems     = fixtureProblems(id, f, mutant)
outputOnlyProblems = f.flagOnly ? [] : fixtureProblems(id, f, mutant, true)

caught  = healthyProblems.length === 0 && mutantProblems.length > 0
flagOnly = f.flagOnly ?? false
```

### `sabotageAll()` return type

```ts
export interface SabotageAllResult {
  total:     number;        // Object.keys(RULES).length
  caught:    number;
  survivors: string[];
}
```

Iterates `Object.keys(RULES)`, calls `sabotageRule`, accumulates.

---

## `scripts/mutants.ts` refactor

Replace the inline per-rule `applyCodemods` + `fixtureProblems` block with:

```ts
import { sabotageRule } from "../lib/sabotage.ts";
// for each id:
const r = sabotageRule(id);
// r.healthyProblems.length → baseline broken check
// r.mutantProblems.length  → killed check
// r.outputOnlyProblems.length → killedByOutput check
// r.flagOnly               → editing counter
```

The `--log` flag, file writing, `out()` helper, and `process.exit` logic are
unchanged. The output lines (KILLED / SURVIVED / BROKEN) are unchanged.

---

## `lib/sabotage.test.ts`

Five `it()` blocks under `node:test`:

| # | Description |
|---|---|
| T1 | `sabotageAll().total === Object.keys(RULES).length` |
| T2 | `sabotageAll().caught === total` and `survivors` is empty |
| T3 | `sabotageRule('util-print')`: `mutantCode !== healthyCode` and `outputOnlyProblems` non-empty |
| T4 | `sabotageRule('url-parse')`: `flagOnly === true` and `caught === true` |
| T5 | Every rule in RULES: `healthyProblems` is empty |

T1 and T2 can share one `sabotageAll()` call.

---

## `components/JudgeClient.tsx` — `SabotagePanel`

A standalone React component in the same file, rendered by the page as a
second `<div className="panel">` after the existing one. The page file
(`app/judge/page.tsx`) renders `<JudgeClient />` already; `JudgeClient` renders
both the idempotency panel and the new `SabotagePanel` in a fragment.

### State

```ts
const [selectedId, setSelectedId]   = useState("util-print");
const [singleRes,  setSingleRes]     = useState<SabotageResult | null>(null);
const [allRes,     setAllRes]        = useState<SabotageAllResult | null>(null);
const [busy,       setBusy]          = useState(false);
```

### Single-rule result layout

```
┌─ Healthy ────────────────┐  ┌─ Sabotaged ──────────────┐
│ ✓  checks pass           │  │ ✗  <problem lines>        │
│ <healthyCode scrollbox>  │  │                           │
│                          │  │ [editing rule]            │
│                          │  │ <mutantCode scrollbox>    │
│                          │  │                           │
│                          │  │ [flag-only rule]          │
│                          │  │ "rule switched off:       │
│                          │  │  the finding disappeared" │
└──────────────────────────┘  └──────────────────────────┘
Verdict: "Caught ✓ — N check(s) went red"  (ecto) | "Survived ✗" (blood)
```

For flag-only rules the Sabotaged column shows the problem lines and the
"rule switched off: the finding disappeared" message. It does NOT show two
identical code blocks.

For editing rules both code blocks appear; they will differ when sabotaged.

### Break-all result layout

```
31 / 31 caught   (ecto, using real counts)
[survivors listed in blood — should be none]
Same check runs in CI: npm run check:mutants  (muted, links to mutation-runs/)
```

### Mobile constraint

Code blocks: `overflow-x: auto; max-width: 100%; white-space: pre; font-size: 12px`.
Two-column layout: `display: grid; grid-template-columns: 1fr 1fr; gap: 12px`.
Below 500 px: `grid-template-columns: 1fr` (single column stacked).

### Vocabulary

Permitted: "checks", "caught", "survived", "rule", "fixture", "sabotaged",
"finding", "disappeared", "broke", "pass" (only in "checks pass").
Forbidden in this panel: "tests", "alive", "lives", "resurrected".
