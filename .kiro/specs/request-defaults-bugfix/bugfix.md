# Bugfix: `request.defaults()` is missing from the `request` compat shim
## R1. `request.defaults(defs)` throws "request.defaults is not a function"
- **Current behaviour (defect):** WHEN legacy code calls `request.defaults({...})`
  and the `request` compat shim (`REQUEST_SHIM` in `engine/shims.ts`) has
  replaced the `request` package, THE SYSTEM throws
  `TypeError: request.defaults is not a function` at load time. The shim only
  exposes `request` and `get`, `post`, `put`, `patch`, `head`, `delete`, `del`.
  Real repo `rgrove/node-elastical` calls `request.defaults()` at module load.
  It loads before our patch and fails after it (Resurrect run 46828132731,
  recorded in `EVIDENCE.md`). A working `require` became a failing one because
  of a change we made.
- **Expected behaviour:** WHEN code calls `request.defaults(defs)`, THE SYSTEM
  SHALL return a function with the same call signatures as `request`
  (`uri|opts`, `options`, `callback`) and the same methods: `get`, `post`,
  `put`, `patch`, `head`, `delete`, `del`, and `defaults`.
## R2. Defaults are merged into each call
- **Expected behaviour:** WHEN a call is made through the function returned by
  `request.defaults(defs)`, THE SYSTEM SHALL use the defaults merged with the
  per-call options, and per-call values SHALL win. `headers` and `qs` SHALL be
  merged key by key, not replaced. Header names are compared case-insensitively
  so a per-call `Accept` replaces a default `accept` instead of sending both.
  A method set by the call (`.get`, `.post`, ...) wins over a default `method`.
  A per-call `uri` or `url` wins over a default one.
## R3. Defaults stack
- **Expected behaviour:** WHEN `defaults()` is called on an already defaulted
  function, THE SYSTEM SHALL stack the defaults: the outer call's values
  override the inner call's, and `headers` and `qs` are merged key by key. The
  object passed to `defaults()` is copied, so later changes to it do not affect
  the returned function.
## R4. The original `request` is unchanged
- **Unchanged behaviour:** `request(url, cb)`, `request(opts, cb)`,
  `request.get/post/put/patch/head/delete/del` and `request.defaults` called
  without defaults behave exactly as before this fix. With no defaults the
  options object reaches `send()` untouched, not copied or reordered.
## R5. `request-promise` shim
- **Current behaviour (defect):** `REQUEST_PROMISE_SHIM` has the same gap. It
  exposes no `defaults()`, so `rp.defaults({...})` throws the same `TypeError`.
- **Expected behaviour:** THE SYSTEM SHALL add `rp.defaults(defs)` with the
  same merge rules as R2 and R3. The merge happens in the promise shim itself,
  because `simple` and `resolveWithFullResponse` are read there, not in
  `request.js`. Calls without defaults are unchanged.
## R6. Constraints
- The shims stay plain ES5-style `'use strict'` JavaScript inside a template
  string: no backticks and no `${}` interpolation inside the shim text.
- No codemod rule, `RULES`, `FIXTURES`, `data/presets` or `data/risen` changes.
- The bundled Power (`npm run build:power`) is rebuilt separately, on Linux,
  because it embeds the engine. Until then CI reports the Power as stale.
## Tests
All in `engine/engine.test.ts`, next to the compat-shim test, against a local
`http` server (no external network):
1. `defaults({ headers: { a: '1' } }).get(url, cb)` sends header `a=1`.
2. Per-call `headers: { b: '2' }` are added to `a=1`; per-call `a: '9'` wins.
3. `defaults({ json: true })` parses the JSON body in the callback.
4. `defaults(...).defaults({ qs: { x: '1' } })` keeps the first defaults and adds `qs`.
5. Plain `request(url, cb)` and `request.post` still work as before.
6. `request-promise` `defaults()` merges headers and `json`, and plain `rp()` is unchanged.
## Vocabulary
| Term | Meaning in this bug |
|---|---|
| defaulted function | the function returned by `request.defaults(defs)` |
| stacking | calling `defaults()` on a defaulted function |
| shim | the generated `necro-compat/request.js` / `request-promise.js` files |
