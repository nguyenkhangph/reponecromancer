# Design — golden-master body-once fix

**Decision:** every generated route test does exactly one body read,
`const text = await res.text()`, and hands `text` to a single shared helper
`goldenMaster(snapshot, key, res, text)` emitted once per suite. The helper
records (when `NECRO_RECORD=1`) or compares; it never touches `res.body`.

**Why not `res.clone()` first:** cloning before the first read would also work,
but it keeps two body reads per test and the next edit can reorder them again.
One read plus one helper makes the failure mode impossible to reintroduce
without a test noticing.

**Snapshot format:** unchanged — `{ status, contentType, shape }`, where
`shape` is the JSON structure (keys and value types; arrays reduced to the
shape of their first element), never raw values.

**Guard:** a unit test in `engine/engine.test.ts` asserts that the generated
suite contains one `await res.text()` per route test and no `res.clone(`.
A mutation check showed the guard turns red if the old pattern comes back.
