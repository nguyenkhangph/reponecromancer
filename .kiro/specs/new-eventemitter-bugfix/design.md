# Design — new process.EventEmitter() precedence fix

## Root cause

The existing handler in `applyCodemods` (pass 1, `MemberExpression` branch)
blindly overwrites the range `[node.start, node.end]` with the string
`require('events').EventEmitter`. When `node` is the callee of a
`NewExpression`, the replacement string is a `CallExpression` followed by a
member access, so `new` binds to `require('events')` rather than to
`EventEmitter`.

## Fix

In the `MemberExpression` walker callback, check whether the `parent` node is a
`NewExpression` whose `.callee` is exactly `node`. If so, wrap the replacement
in parentheses:

```
new (require('events').EventEmitter)(…args…)   // with-parens form
new (require('events').EventEmitter)            // no-parens form
```

The overwrite range stays `[node.start, node.end]` — only the replacement
string changes. This keeps the edit as small as possible (R1/R2) and does not
touch the argument list or the `new` keyword.

The with-parens / no-parens distinction is detected by checking
`parent.arguments !== undefined` (Babel sets it on call-style `new`, not on
the bare form). Alternatively, check `parent.end > node.end + 2` to see
whether the source has `()` after the callee — but comparing AST node types is
unambiguous. In Babel's AST, a `NewExpression` without call parentheses still
has an `arguments: []` array, so the two forms cannot be distinguished by
argument count alone. The reliable signal is the character at
`code[node.end]` after the overwrite target ends: if the original source has
`(` immediately after `process.EventEmitter`, the existing `new` will add
parens. Because the overwrite covers only the member expression and not the
surrounding `new … ()`, the `()` from the original source are kept intact —
and the parentheses we inject close before them. The resulting token sequence is:

```
new ( require('events').EventEmitter ) ()
```

For the no-parens form there is no `()` in the source after `process.EventEmitter`,
so the result is:

```
new ( require('events').EventEmitter )
```

No other node types in the AST are changed.

## Fixture changes

The existing `process-eventemitter` fixture in `engine/fixtures.ts` tests the
plain-reference form (`var Emitter = process.EventEmitter`). Two new forms are
added to that fixture (or to a focused test in `engine/engine.test.ts`):

1. `new process.EventEmitter()` — asserted to produce output matching
   `/new \(require\('events'\)\.EventEmitter\)\(\)/` and to yield an
   `EventEmitter` instance when `require`d and evaluated in Node.
2. `new process.EventEmitter` — asserted to match
   `/new \(require\('events'\)\.EventEmitter\)/` (no trailing `()`).

Both forms must also fail `notAfter: /new require\('events'\)/` so a
regression back to the broken form is caught.

## Why not change the overwrite range to include `new`?

Extending the range to cover the entire `NewExpression` would require
reproducing the argument list as a string, which is fragile (comments, spread
arguments, trailing commas). Wrapping only the member expression avoids
touching the argument list and keeps the existing pass-2 logic unchanged.

## Idempotency

After the fix the output contains no `process.EventEmitter`, so a second pass
produces no changes (R4). The property tests in
`engine/codemods.property.test.ts` already verify this for every fixture.
