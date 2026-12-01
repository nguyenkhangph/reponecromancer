# Bugfix: `new process.EventEmitter()` becomes broken after the codemod

## R1. `new process.EventEmitter()` is rewritten into a broken call expression

- **Current behaviour (defect):** WHEN the source contains `new process.EventEmitter()`
  and the `process-eventemitter` codemod fires, THE SYSTEM overwrites
  `process.EventEmitter` with `require('events').EventEmitter` without regard
  for the surrounding `NewExpression`. The resulting source is
  `new require('events').EventEmitter()`. JavaScript parses operator precedence
  as `(new require('events')).EventEmitter()`, so `require('events')` is
  instantiated without arguments, then `.EventEmitter` is called as a plain
  function. That call returns `undefined`, so every downstream reference to the
  constructed object silently becomes `undefined`. The rewritten code does not
  throw at construction time, making the regression invisible without an
  instanceof or property check.

- **Expected behaviour:** WHEN `process.EventEmitter` appears as the callee of a
  `NewExpression` (i.e. the direct parent in the AST is `NewExpression` and
  `node === parent.callee`), THE SYSTEM SHALL emit
  `new (require('events').EventEmitter)(…args…)`. The wrapping parentheses bind
  the member expression before `new` applies, producing a valid constructor
  call. The original arguments are preserved verbatim.

## R2. `new process.EventEmitter` without parentheses is handled correctly

- **Current behaviour (defect):** The same overwrite applies when
  `process.EventEmitter` is the callee of a no-argument `NewExpression` written
  without parentheses (`new process.EventEmitter`). The output is
  `new require('events').EventEmitter`, which again binds as
  `(new require('events')).EventEmitter` — a property access on `{}`, returning
  `undefined`.

- **Expected behaviour:** THE SYSTEM SHALL emit
  `new (require('events').EventEmitter)` (no call parentheses, matching the
  original form).

## R3. Non-`new` uses are unchanged

- **Unchanged behaviour:** All other uses of `process.EventEmitter` —
  `util.inherits(A, process.EventEmitter)`, `x instanceof process.EventEmitter`,
  `Foo.prototype = new process.EventEmitter()` (the `new` case is covered by
  R1), and plain references such as `var EE = process.EventEmitter` — continue
  to be rewritten to `require('events').EventEmitter` as today.

## R4. The codemod is idempotent

- **Expected behaviour:** Running `applyCodemods` a second time on the output of
  the first pass produces identical code and no additional findings for the
  `process-eventemitter` rule. The parenthesised forms
  `new (require('events').EventEmitter)()` and
  `new (require('events').EventEmitter)` contain no `process.EventEmitter`
  reference, so the walker does not visit them.

## Vocabulary

| Term | Meaning in this bug |
|---|---|
| `NewExpression` | Babel AST node for `new Foo(…)` or `new Foo` |
| callee | the `Foo` part of a `NewExpression`, i.e. `parent.callee` |
| wrapping parens | `(require('events').EventEmitter)` — not part of the string `require('events').EventEmitter`; they are injected by the codemod to rebind `new` |
