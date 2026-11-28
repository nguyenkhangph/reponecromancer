# Bugfix: golden-master snapshots were recorded empty

Found on 2026-11-27 while reviewing task 8 of `.kiro/specs/test-generation`
(Kiro implemented it in commit `bad1027`; the fix is `b1794bb`).

## R1. Route characterization tests read the HTTP body twice

- **Current behaviour (defect):** WHEN the generated `test/necro/routes.test.cjs`
  records or asserts a golden master for a parameterless GET route, THE SYSTEM
  first evaluates `await res.text()` inside the "not 500" assertion message and
  then calls `res.clone().json()` to build `{ status, contentType, shape }`.
  `clone()` on a consumed body throws ("Body has already been consumed"), so on
  the legacy tree 3 route tests failed and `routes.json` was written as `{}`;
  on the resurrected tree nothing was compared, so 17/17 was green without
  checking anything.
- **Expected behaviour:** THE SYSTEM SHALL read the response body exactly once
  (`const text = await res.text()`), use that string in the "not 500"
  assertion, and pass it to the golden-master helper, which derives `shape`
  from `JSON.parse(text)` when the content type is JSON.
- **Unchanged behaviour:** golden masters still apply only to parameterless GET
  routes; `NECRO_RECORD=1` still writes `test/necro/__snapshots__/routes.json`;
  non-GET and parameterised routes still only assert "no 500".

## Glossary

- **Golden master:** `{ status, contentType, shape }` stored in
  `test/necro/__snapshots__/routes.json`, compared with `assert.deepStrictEqual`.
- **Helper:** `goldenMaster(snapshot, key, res, text)` emitted into the
  generated suite by `engine/testgen.ts`.
