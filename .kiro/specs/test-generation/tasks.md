# Tasks — Test generation

- [x] 1. `@example` parser (multi-line blocks, `// =>`, `// throws`) — _Req 1.1, 1.2, 1.5_
- [x] 2. Runtime export resolution via `pick()` and lazy `require` per test — _Req 1.3, 1.4_
- [x] 3. Module-load suite with entry/browser exclusions — _Req 2_
- [x] 4. Express route discovery + probe paths + ephemeral server — _Req 3_
- [x] 5. Server and CLI boot tests — _Req 4_
- [x] 6. package.json `scripts.test` wiring — _Req 5.1_
- [x] 7. JSON reporter + verification script recording both trees — _Req 5.2_
- [x] 8. Golden-master HTTP snapshots recorded from the legacy tree (stretch)
- [x] 9. Real-repo verification (`scripts/resurrect-repo.ts`, `.github/workflows/resurrect.yml`): clone at a pinned commit, same suite on both trees, receipt with CI run URL
