# Sabotage-proof — Requirements

## Context

`scripts/mutants.ts` already proves the codemod engine is mutation-tested: every
one of the 31 rules in `RULES` can be deliberately disabled ("sabotaged") and the
fixture checks immediately turn red. That proof currently lives only in CI output.

This feature brings that proof into the browser on `/judge`, so a judge can
watch it happen in real time without cloning the repo.

---

## Actors

- **Judge** — a Kiroween competition evaluator visiting `/judge` in a browser.
- **Engine** — the existing `applyCodemods` + `fixtureProblems` pipeline in
  `engine/codemods.ts` / `engine/fixtures.ts`.

---

## Requirements

### R1 — `lib/sabotage.ts` module (browser-safe)

**WHEN** `sabotageRule(id)` is called with a valid rule id  
**THEN** it SHALL return an object with these fields:

| Field | Type | Description |
|---|---|---|
| `id` | `string` | The rule id passed in |
| `healthyProblems` | `string[]` | `fixtureProblems` on the healthy run |
| `mutantProblems` | `string[]` | `fixtureProblems` on the sabotaged run (all checks) |
| `outputOnlyProblems` | `string[]` | `fixtureProblems` with `outputOnly=true` on the sabotaged run; empty array for flag-only rules |
| `caught` | `boolean` | `true` iff `healthyProblems` is empty AND `mutantProblems` is non-empty |
| `flagOnly` | `boolean` | mirrors `FIXTURES[id].flagOnly ?? false` |
| `healthyCode` | `string` | `code` from the healthy `applyCodemods` run |
| `mutantCode` | `string` | `code` from the sabotaged `applyCodemods` run |

**WHEN** `sabotageRule(id)` is called with a rule id that has no fixture  
**THEN** it SHALL return `caught: false`, both problem arrays empty, and both code
fields equal to the empty string.

**WHEN** `sabotageAll()` is called  
**THEN** it SHALL run `sabotageRule` for every id in `Object.keys(RULES)` and
return `{ total: number, caught: number, survivors: string[] }`.

**WHEN** the module is imported in any environment  
**THEN** it SHALL NOT import `node:fs`, `node:path`, `node:process`, or any other
Node-only built-in. All imports SHALL come from `engine/codemods.ts`,
`engine/fixtures.ts`, or the TypeScript standard library.

---

### R2 — `scripts/mutants.ts` refactored to use `sabotageRule`

**WHEN** `npm run check:mutants` is executed  
**THEN** the output format, the `mutants killed: N/N` summary line, and the exit
code (0 = all killed, 1 = survivors or baseline broken) SHALL be identical to the
current behaviour.

**WHEN** `sabotageRule` is updated in `lib/sabotage.ts`  
**THEN** `scripts/mutants.ts` SHALL reflect that change automatically, because the
CLI SHALL delegate all per-rule logic to `sabotageRule`; it SHALL NOT duplicate
the `applyCodemods` or `fixtureProblems` call sequences.

---

### R3 — Tests in `lib/sabotage.test.ts`

**WHEN** `npm test` is run  
**THEN** `lib/sabotage.test.ts` SHALL be executed as part of that run (added to
the `test` script in `package.json`).

**WHEN** `sabotageAll()` is called in a test  
**THEN** `caught` SHALL equal `total` and `survivors` SHALL be empty.

**WHEN** `sabotageRule('util-print')` is called (an editing rule)  
**THEN** `mutantCode !== healthyCode` SHALL be true AND
`outputOnlyProblems` SHALL be non-empty.

**WHEN** `sabotageRule('url-parse')` is called (a flag-only rule)  
**THEN** `flagOnly` SHALL be `true` AND `caught` SHALL be `true`.

**WHEN** `sabotageRule(id)` is called for every id in `RULES`  
**THEN** `healthyProblems` SHALL be empty for every id.

---

### R4 — UI panel in `components/JudgeClient.tsx`

**WHEN** a judge visits `/judge`  
**THEN** a new panel SHALL appear below the idempotency panel, with:

- Heading: `Break a codemod — watch the checks catch it`
- One sentence: `We switch one rule off, run it on that rule's fixture, and re-run the same checks. If nothing turns red, the checks would be worthless.`
- A `<select>` listing every rule id from `RULES`, defaulting to `util-print`
- A button labelled `Break this rule`
- A second button labelled `Break all N` where N is `Object.keys(RULES).length`
  (never the literal string "31")

**WHEN** `Break this rule` is clicked  
**THEN** the panel SHALL display two columns:

- **Healthy** column: a tick mark (✓), the text "checks pass", and the healthy
  output code in a scrollable monospace block
- **Sabotaged** column: a cross (✗), the problem lines, and the sabotaged output
  code in a scrollable monospace block
- A verdict line: `Caught ✓ — N check(s) went red` in `var(--ecto)` colour, or
  `Survived ✗` in `var(--blood)` colour

**WHEN** `Break all N` is clicked  
**THEN** the panel SHALL display: `N / N caught` in `var(--ecto)` and list any
survivors in `var(--blood)` (there SHALL be none in a correct build).

**WHEN** copy is written in this panel  
**THEN** the words "tests", "alive", "lives", "resurrected" SHALL NOT appear.
Say "checks" instead of "tests". The word "pass" is acceptable only adjacent
to "checks pass" in the Healthy column label.

---

### R5 — Existing behaviour preserved

**WHEN** any change in this feature is deployed  
**THEN** the idempotency panel in `JudgeClient.tsx` SHALL continue to function
without modification.

**WHEN** `npm test` is run after the feature is complete  
**THEN** all 277 existing tests SHALL still pass.

**WHEN** `npm run check:mutants` is run after the feature is complete  
**THEN** the result SHALL still be `mutants killed: N/N` with zero survivors.

**WHEN** `npm run check:claims` is run after the feature is complete  
**THEN** it SHALL exit with code 0.

---

### R6 — Mobile / accessibility

**WHEN** the viewport is 390 px wide  
**THEN** the sabotage panel SHALL NOT introduce horizontal scroll on the page.
Code blocks SHALL be `overflow-x: auto` and `max-width: 100%`, wrapping or
scrolling inside their own box.

**WHEN** the user has `prefers-reduced-motion` set  
**THEN** no animation is required; the panel renders static results only
(it has no animations anyway).
