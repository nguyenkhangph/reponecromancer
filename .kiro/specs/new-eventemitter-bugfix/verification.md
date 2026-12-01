# new-eventemitter-bugfix — verification

## Failure modes reproduced

| Input | Broken output (before) | Evaluated result | Correct output (after) | Evaluated result |
|---|---|---|---|---|
| `new process.EventEmitter()` | `new require('events').EventEmitter()` | `undefined` (plain function call, not constructor) | `new (require('events').EventEmitter)()` | `EventEmitter {}` ✓ |
| `new process.EventEmitter` | `new require('events').EventEmitter` | property access on `{}`, value `undefined` | `new (require('events').EventEmitter)` | `EventEmitter {}` ✓ |
| `var EE = process.EventEmitter` | (unchanged — not a NewExpression callee) | — | `var EE = require('events').EventEmitter` | unchanged ✓ |

## Automated checks that must pass

| Check | Command | Expected result |
|---|---|---|
| Unit tests including new fixture assertions | `npm test` | all pass |
| Property tests (idempotency, no-crash) | `npm run test:property` | all pass |
| Mutation check | `npm run check:mutants` | 0 surviving mutants for `process-eventemitter` |
| Specimen verification (no regression) | `npm run necro:verify` | all pulse scores ≥ baseline |
| Claims check | `npm run check:claims` | all pass |

## instanceof assertion (R1, R2)

The focused test in `engine/engine.test.ts` must:

1. Run `applyCodemods('lib/a.js', "var x = new process.EventEmitter();", {})`.
2. Write the output to a temp `.cjs` file (or use `node:vm` with a mock `require`).
3. Assert `x instanceof require('events').EventEmitter` is `true`.

The same for the no-parens form `new process.EventEmitter`.

## Idempotency assertion (R4)

```
const first  = applyCodemods('lib/a.js', input, {}).code;
const second = applyCodemods('lib/a.js', first, {}).code;
assert.strictEqual(second, first);
assert.equal(second findings for 'process-eventemitter', 0);
```
