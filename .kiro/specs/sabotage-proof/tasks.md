# Sabotage-proof — Tasks

## Task 1 — `lib/sabotage.ts`

Create `lib/sabotage.ts`.

- [ ] Export `SabotageResult` interface (8 fields per design.md)
- [ ] Export `SabotageAllResult` interface (total, caught, survivors)
- [ ] Implement `sabotageRule(id: string): SabotageResult`
  - Guard: no fixture → zero result
  - Healthy run: `applyCodemods(f.path, f.input, {})`
  - Mutant run: `applyCodemods(f.path, f.input, {}, { sabotage: id })`
  - `healthyProblems` / `mutantProblems` via `fixtureProblems`
  - `outputOnlyProblems`: empty array when `f.flagOnly`, else `fixtureProblems(..., true)`
  - `caught = healthyProblems.length === 0 && mutantProblems.length > 0`
- [ ] Implement `sabotageAll(): SabotageAllResult`
  - Iterates `Object.keys(RULES)`, calls `sabotageRule`
  - `total = Object.keys(RULES).length`
- [ ] Confirm: zero `node:*` imports

## Task 2 — `lib/sabotage.test.ts` + `package.json`

Create `lib/sabotage.test.ts` using `node:test` / `node:assert`.

- [ ] T1: `sabotageAll().total === Object.keys(RULES).length`
- [ ] T2: `sabotageAll().caught === total` and `survivors.length === 0`
- [ ] T3: `sabotageRule('util-print')` → `mutantCode !== healthyCode` and
      `outputOnlyProblems.length > 0`
- [ ] T4: `sabotageRule('url-parse')` → `flagOnly === true` and `caught === true`
- [ ] T5: every rule in `RULES` → `healthyProblems.length === 0`
- [ ] Add `lib/sabotage.test.ts` to the `test` script in `package.json`

## Task 3 — Refactor `scripts/mutants.ts`

- [ ] Add import `import { sabotageRule } from "../lib/sabotage.ts"`
- [ ] Remove inline `applyCodemods` + `fixtureProblems` calls from the per-rule loop
- [ ] Replace with `sabotageRule(id)` calls; map fields to existing log variables
- [ ] Preserve: `out()` helper, `--log` flag, file writing, all output lines,
      exit code logic (exit 1 on survivors or baseline-broken)
- [ ] Run `npm run check:mutants` and confirm output is identical

## Task 4 — `SabotagePanel` in `components/JudgeClient.tsx`

- [ ] Add `SabotageResult` / `SabotageAllResult` imports from `@/lib/sabotage`
- [ ] Add `SabotagePanel` component in the same file
  - State: `selectedId`, `singleRes`, `allRes`, `busy`
  - `<select>` populated from `Object.keys(RULES)`, default `"util-print"`
  - `Break this rule` button → calls `sabotageRule`, sets `singleRes`
  - `Break all N` button → calls `sabotageAll`, sets `allRes` (N from
    `Object.keys(RULES).length`, never hard-coded)
  - Single result: two-column grid (Healthy / Sabotaged)
    - Healthy: ✓ "checks pass" + `<pre>` of `healthyCode`
    - Sabotaged (editing rule): ✗ problem lines + `<pre>` of `mutantCode`
    - Sabotaged (flag-only): ✗ problem lines + sentence
      "rule switched off: the finding disappeared" (no code block)
    - Verdict line: ecto "Caught ✓ — N check(s) went red" or blood "Survived ✗"
  - Break-all result: "N / N caught" (ecto) + survivors in blood +
    muted line "Same check runs in CI: `npm run check:mutants`" linking to
    `https://github.com/nguyenkhangph/reponecromancer/tree/main/docs/mutation-runs`
  - Code blocks: `overflow-x: auto; max-width: 100%; white-space: pre; font-size: 12px`
  - Two-column grid collapses to one column below 500 px via inline `gridTemplateColumns`
    conditional on canvas/window width — use a CSS media-query class or inline
    `flexWrap: wrap` with `minWidth` so it works without JS resize logic
- [ ] Render `<SabotagePanel />` inside `JudgeClient` return, after the
      idempotency panel `<div>`
- [ ] Verify: forbidden words ("tests", "alive", "lives", "resurrected") absent
      from the new panel's JSX string literals

## Task 5 — Verification

- [ ] `npm run typecheck` → 0 errors
- [ ] `npm test` → 277 + 5 new = 282 passing, 0 failing
- [ ] `npm run check:mutants` → `mutants killed: 31/31`, exit 0
- [ ] `npm run check:claims` → exit 0
- [ ] `npm run build` → clean build
- [ ] Commit: `feat: break-a-codemod sabotage proof on /judge (Kiro)`
