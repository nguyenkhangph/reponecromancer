# Kiro log

One dated line per Kiro session that changed files. Appended by the `Keep specs honest` Stop hook (`.kiro/hooks/spec-sync.json`) from 2026-11-28; earlier lines were reconstructed from the git history and the session screenshots.

- 2026-11-27 — hooks: migrated 5 legacy `.kiro.hook` files to the v1 JSON format in the Agent Hooks panel; the manual Devpost hook became `.kiro/steering/devpost-writeup.md` — `2bfcb82`
- 2026-11-27 — MCP: `fetch` read `registry.npmjs.org/left-pad/latest`; `github` (`get_file_contents`) read `bower/bower` package.json; Stop hook ran, no spec edits — no commit
- 2026-11-27 — migration-plan: added `request-promise` to the graveyard + unit test; PostFileSave hooks (engine tests, new-codemod checklist) and the Stop hook updated migration-plan req 4.1 and two tasks.md files — `3a87a40` (reviewed and corrected in `9a61cd0`)
- 2026-11-27 — test-generation task 8: golden-master HTTP snapshots — `bad1027` (bug found in review, fixed in `b1794bb`, see `.kiro/specs/golden-master-bugfix/`)
- 2026-11-27 — migration-plan task 11: callback → async suggestions, flag-only — `d74afe1`
- 2026-11-27 — resurrection-lab-ui task 9: shareable permalinks — `21400cb`
- 2026-11-29 (Kiro wrote 2026-07-14; date corrected by us) — no spec tasks: ran necro MCP tools (exhume_repo, plan_transplant, apply_suture_and_verify) against presets/crypt-keeper-cli; output written to out/crypt-keeper-cli; verify: before 0/10 → after 10/10, pulse 21% → 100%; no source files changed, no tasks ticked
- 2026-11-29 (Kiro wrote 2026-07-14; date corrected by us) — no spec tasks: added intentionally failing "gate probe" test to engine/engine.test.ts per user instruction; no checks run (user prohibited)
- 2026-11-29 (Kiro wrote 2026-07-14; date corrected by us) — no spec tasks: removed gate probe from engine/engine.test.ts (pre-push hook blocked `git push --dry-run`); checks: `npm test` 20/20 pass, `npm run typecheck` clean
- 2026-11-29 — node-eol-bugfix spec created: `.kiro/specs/node-eol-bugfix/bugfix.md`, `design.md`, `tasks.md` (9 tasks, all open); no code changed; no checks run
- 2026-11-29 — node-eol-bugfix task 1: created `engine/node-eol.ts` (NODE_EOL_TABLE, eolOf, majorsFromRange, stateOf, suggestMajor); checks: `npm test` 20/20 pass, `npm run typecheck` clean
- 2026-11-29 — node-eol-bugfix tasks 2–9: implemented all remaining tasks; files touched: `engine/configs.ts`, `engine/index.ts`, `engine/report.ts`, `engine/node-eol.ts` (bugfix for ^N ranges and >=0.x ranges), `engine/node-eol.test.ts`, `engine/configs.test.ts`, `engine/engine.test.ts`, `package.json`, `README.md`, `CLAIMS.md`, `.kiro/specs/node-eol-bugfix/design.md`; applied corrections (today param, test script); all 7 verification commands: `npm test` 44/44 ✅, `npm run test:property` 6/6 ✅, `npm run typecheck` ✅, `npm run check:mutants` 31/31 ✅, `npm run check:claims` ✅, `npm run build:power` ✅, `npm run necro:verify` all 3 specimens 100% ✅
