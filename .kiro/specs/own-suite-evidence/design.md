# Design — own-suite-evidence

## Problem summary

Three separate gaps let a receipt claim "own npm test" ran when the author's
command never executed:

1. `resurrect-repo.ts` only runs `npm test` on the resurrected tree, never the
   legacy one, so there is no before/after comparison for the author's suite.
2. `engine/index.ts` replaces `scripts.test` for repos without a
   Mocha/Jasmine/Jest suite (nodeunit, tape, vows, bare `node test.js`), but
   the receipt does not record whether the resurrected command is still the
   original. `ownTest` then silently runs only the generated tests.
3. `isRisen()` treats a repo whose only improvement is "author's tests went
   from red to green" as "already alive" because the generated-suite pass count
   did not change.

## Chosen design

### New receipt fields (additive, backwards-compatible)

```ts
interface RisenRecord {
  // existing fields …
  legacyOwnTest: { command: string; ok: boolean; log: string } | null; // NEW
  ownTest: { command: string; ok: boolean; log: string; original: boolean } | null; // original is NEW
}
```

`legacyOwnTest` mirrors `ownTest` in shape. It is `null` when the legacy tree
does not install or when the original `scripts.test` is absent or is the npm
placeholder. Older receipts that lack the field deserialize as `undefined`,
which downstream code treats the same as `null` (never truthy).

`ownTest.original` is `true` when `afterPkg.scripts.test` starts with the
original `pkg.scripts.test` string. The check is a `String.prototype.startsWith`
comparison: the engine appends `&& node --test …` after the original command,
so "starts with" is the right predicate. When the engine replaced the whole
command, `original` is `false`.

### `resurrect-repo.ts` changes

After `verifyTrees()` and before the existing `ownTest` block:

```
if (verify.before.install.ok && pkg.scripts?.test &&
    !/no test specified/.test(pkg.scripts.test)) {
  // run npm test --silent in beforeDir
  legacyOwnTest = { command, ok, log }
}
```

The `ownTest` block gains `original: afterPkg.scripts.test.startsWith(pkg.scripts.test)`.

### `lib/risen.ts` changes

```ts
export function isRisen(r: RisenRecord): boolean {
  const b = r.verify.before;
  const a = r.verify.after;
  const improved = !b.install.ok || b.tests.pass < a.tests.pass;
  const ownSuiteRose =
    r.legacyOwnTest?.ok === false &&
    r.ownTest?.ok === true &&
    r.ownTest?.original === true;
  return r.green && (improved || ownSuiteRose);
}
```

`attemptVerdict()` gains `ownSuiteRose` from the same helper and continues to
return `"already alive — green before and after"` only when neither `improved`
nor `ownSuiteRose` is true.

### UI changes (`components/` or `app/risen/`)

Two display rules, applied at render time from receipt fields:

| Condition | Display |
|---|---|
| `ownSuiteRose` | Prominent line: `own test suite: red → green (author's tests)` + CI link |
| `ownTest && !ownTest.original` | `own test suite: not run (replaced by generated tests)` |
| otherwise | Existing ✓ / ✗ from `ownTest.ok` |

Older receipts (no `legacyOwnTest`, no `ownTest.original`) satisfy neither
condition and fall through to the existing path, so they render identically.

### Why not change `engine/index.ts`

The engine change that made `ownTest` unreliable (the `hasLegacySuite` branch)
is correct behaviour for resurrecting the code — it's the receipt that failed
to record which command actually ran. The spec asks for honesty in reporting,
not a different resurrection strategy. Changing the engine would regenerate
`data/presets/*.json` and invalidate CI evidence before the deadline.

### Test strategy

A new file `lib/risen.test.ts` with four synthetic `RisenRecord` stubs (minimum
viable fields) exercises `isRisen` and `attemptVerdict` for all four cases. The
existing `lib/risen-bundle.test.ts` is not modified; it continues to test real
receipt data through `risenBundle()`.

`RisenRecord` in `lib/risen.ts` gains the two new optional fields with `?` so
existing callers (the receipt JSON files and tests) need no immediate update.

### Backwards compatibility

- All `data/risen/*.json` receipts lack `legacyOwnTest` and
  `ownTest.original`. They deserialize via `JSON.parse` as `undefined`; every
  new code path guards with `?.` optional chaining, so `ownSuiteRose` is
  `false` for all existing receipts and their verdicts are unchanged.
- The two currently risen receipts (learnboost--websocket.io and
  danielbaulig--chat.io, both `ownTest.ok === false`) continue to satisfy
  `improved` (legacy install failed or generated tests improved) independently
  of `ownSuiteRose`, so `isRisen` stays `true` for them.
