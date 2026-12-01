# Tasks — own-suite-evidence

## T1. Extend `RisenRecord` type with new optional fields — _R1, R2_

Update the `RisenRecord` interface in **both** `scripts/resurrect-repo.ts` and
`lib/risen.ts`:

- Add `legacyOwnTest: { command: string; ok: boolean; log: string } | null`
  alongside the existing `ownTest` field.
- Extend `ownTest` to `{ command: string; ok: boolean; log: string; original: boolean } | null`.

Both fields are optional (`?`) in `lib/risen.ts` so existing callers and JSON
receipts without them continue to compile and behave correctly.

## T2. Run `npm test --silent` on the legacy tree — _R1_

In `scripts/resurrect-repo.ts`, immediately after `verifyTrees()` and before
the existing `ownTest` block, add:

```ts
let legacyOwnTest: RisenRecord["legacyOwnTest"] = null;
if (verify.before.install.ok && pkg.scripts?.test &&
    !/no test specified/.test(pkg.scripts.test)) {
  const r = spawnSync("npm", ["test", "--silent"], {
    cwd: beforeDir,
    encoding: "utf8",
    timeout: 300_000,
    env: { ...process.env, CI: "1", NODE_ENV: "test" },
  });
  const log = ((r.stdout ?? "") + (r.stderr ?? "")).replace(/\x1b\[[0-9;]*m/g, "");
  legacyOwnTest = {
    command: `npm test → ${pkg.scripts.test}`,
    ok: r.status === 0,
    log: log.length > 4000 ? "…" + log.slice(-4000) : log,
  };
}
```

Include `legacyOwnTest` in the `record` object written to disk.

## T3. Record `ownTest.original` — _R2_

In the existing `ownTest` block of `resurrect-repo.ts`, compute:

```ts
const original = typeof afterPkg.scripts?.test === "string" &&
  typeof pkg.scripts?.test === "string" &&
  afterPkg.scripts.test.startsWith(pkg.scripts.test);
```

Add `original` to the `ownTest` object. Update the console log line so it
prints `"own npm test (original)"` or `"own npm test (generated)"` instead of
just `"own npm test"` to make CI output legible.

## T4. Update `isRisen()` and `attemptVerdict()` in `lib/risen.ts` — _R3_

Replace the body of `isRisen`:

```ts
export function isRisen(r: RisenRecord): boolean {
  const b = r.verify.before;
  const a = r.verify.after;
  const improved = !b.install.ok || b.tests.pass < a.tests.pass;
  const ownSuiteRose =
    r.legacyOwnTest?.ok === false &&
    r.ownTest?.ok === true &&
    (r.ownTest as any)?.original === true;
  return r.green && (improved || ownSuiteRose);
}
```

In `attemptVerdict`, extract the same `ownSuiteRose` computation and change
the `"already alive"` branch to trigger only when
`r.green && !improved && !ownSuiteRose`.

## T5. Add `lib/risen.test.ts` with synthetic cases — _R5_

Create `lib/risen.test.ts`. Add it to the `test` script in `package.json`.

The file must contain four synthetic `RisenRecord` stubs (only the fields
`isRisen` and `attemptVerdict` inspect need to be populated) and assert:

1. `legacyOwnTest.ok === false`, `ownTest.ok === true`, `ownTest.original ===
   true` → `isRisen` returns `true`; `attemptVerdict` returns `"risen"`.
2. `legacyOwnTest.ok === false`, `ownTest.ok === true`, `ownTest.original ===
   false` → `isRisen` returns `false`; `attemptVerdict` returns
   `"already alive — green before and after"`.
3. `b.tests.pass < a.tests.pass`, no `legacyOwnTest` → `isRisen` returns
   `true`.
4. `b.tests.pass === a.tests.pass`, legacy install ok, no own-suite data →
   `isRisen` returns `false`; `attemptVerdict` returns
   `"already alive — green before and after"`.

Each stub must also set `green: true` and `verify.after.install.ok: true` with
at least one test passing so the other verdict branches are not triggered.

## T6. Update UI: risen card and receipt page — _R4_

Identify the risen card component and the `/risen/[id]` receipt page. Apply
the two display rules:

- When `ownSuiteRose` (derived from `r.legacyOwnTest?.ok === false &&
  r.ownTest?.ok === true && r.ownTest?.original === true`), render a prominent
  line `"own test suite: red → green (author's tests)"` with `ciRunUrl` as the
  href when it is non-null. Use the existing "ok" / green colour token.
- When `ownTest` exists but `ownTest.original === false`, render
  `"own test suite: not run (replaced by generated tests)"` and suppress the
  ✓ / ✗ that would otherwise come from `ownTest.ok`.
- In all other cases the existing rendering is unchanged.

Both the card and the receipt page must handle `ownTest.original` being
`undefined` (older receipts) the same as `false`.

## T7. Verify unchanged behaviour — _R3, R5_

Run `npm test` and confirm it stays at the existing passing count (288 passing
after adding the new tests from T5; the net count rises by the number of new
assertions). Run `npm run check:claims` and `npm run check:mutants`. The two
risen receipts (learnboost--websocket.io, danielbaulig--chat.io) must still be
identified as risen by `isRisen()` (they satisfy `improved`, independently of
`ownSuiteRose`).

## Commit

```
fix: receipts prove the author's own test suite went red to green; never call our tests "own" (Kiro)
```
