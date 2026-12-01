# Tasks — new-eventemitter-bugfix

- [ ] 1. Reproduce the defect: add a temporary `node:test` assertion that
  evaluates `new require('events').EventEmitter()` as returned by the
  current codemod and confirm it is `undefined`, not an EventEmitter instance.
  Delete the assertion after confirming. — _R1 root cause_

- [ ] 2. Fix the `MemberExpression` handler for `process-eventemitter` in
  `engine/codemods.ts`: when `parent` is a `NewExpression` and
  `parent.callee === node`, overwrite `node` with
  `(require('events').EventEmitter)` instead of `require('events').EventEmitter`.
  Both the with-parentheses form (`new process.EventEmitter()`) and the
  no-parentheses form (`new process.EventEmitter`) are handled by the same
  branch because the `()` after the callee remain in the original source
  unchanged. — _R1, R2_

- [ ] 3. Add the two new input forms to the `process-eventemitter` fixture in
  `engine/fixtures.ts` (or add a focused test in `engine/engine.test.ts`):
  - Input `new process.EventEmitter()` → `after: /new \(require\('events'\)\.EventEmitter\)\(\)/`, `notAfter: /new require\('events'\)/`
  - Input `new process.EventEmitter` → `after: /new \(require\('events'\)\.EventEmitter\)[^(]/` or similar, `notAfter: /new require\('events'\)/`
  Also add a `require`/`eval` assertion that the output produces a real
  `EventEmitter` instance (`instanceof require('events').EventEmitter`). — _R1, R2_

- [ ] 4. Confirm idempotency: run `applyCodemods` twice on each new fixture
  input and assert the second pass produces identical code and zero
  `process-eventemitter` findings. The property test suite
  (`npm run test:property`) already covers this if the fixture is updated. — _R4_

- [ ] 5. Run `npm test` and confirm all tests pass, including the new fixture
  assertions. — _R1–R4_

- [ ] 6. Run `npm run check:mutants` and confirm every `process-eventemitter`
  mutant is killed (no surviving mutants introduced by the new code path). — _R1, R2_

- [ ] 7. Run `npm run necro:verify` and confirm no specimen regressed
  (all `data/presets/*.json` pulse scores stay the same or improve). — _R3_

- [ ] 8. Run `npm run check:claims` and confirm all EVIDENCE.md / CLAIMS.md
  numbers still pass. — _R3_

- [ ] 9. Commit with message:
  `fix: new process.EventEmitter() becomes new (require('events').EventEmitter)() (Kiro)` — _all_
