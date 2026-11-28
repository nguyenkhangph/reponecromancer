# Tasks — golden-master-bugfix

- [x] 1. Reproduce: `npm run necro:verify -- ghost-todo-api` on `bad1027` — 3 legacy route tests fail with "Body has already been consumed"; `routes.json` is `{}` — _R1_
- [x] 2. Generated tests read the body once and call the shared `goldenMaster()` helper (`engine/testgen.ts`, commit `b1794bb`) — _R1 expected_
- [x] 3. Re-verify all specimens; ghost-todo-api legacy back to 16/17 (only `util.puts` fails), resurrected 17/17 with real snapshots — _R1 unchanged_
- [x] 4. Mutation check: change `/health` uptime to a number in the resurrected tree → `GET /health drifted from the legacy golden master` — _R1 expected_
- [x] 5. Unit test locking body-once in `engine/engine.test.ts` — _R1_
