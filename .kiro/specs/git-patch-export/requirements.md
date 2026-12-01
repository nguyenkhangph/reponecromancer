# Requirements — git-apply patch export (resurrection.patch)

## Background

Developers who already have a clone of the original repo want to apply our
changes directly, without unpacking a full zip tree. A standard git-format
unified diff (`git apply resurrection.patch`) is the right primitive: it is
tool-agnostic, human-readable, and round-trips through any git workflow.

---

## REQ-01 — Pure library: `lib/git-patch.ts`

WHEN `gitPatch(patches)` is called with an array of `FilePatch` objects
THEN it SHALL return a single string that is a valid git-format unified diff
  covering all files in the array, in the same order they appear in the input.

### REQ-01a — Modified-file format

WHEN a `FilePatch` has `kind === "modified"`
THEN the output SHALL contain, in order:
  1. `diff --git a/<path> b/<path>`
  2. `--- a/<path>`
  3. `+++ b/<path>`
  4. One or more unified-diff hunks produced with 3 lines of context.

### REQ-01b — Added-file format

WHEN a `FilePatch` has `kind === "added"`
THEN the output SHALL contain, in order:
  1. `diff --git a/<path> b/<path>`
  2. `new file mode 100644`
  3. `--- /dev/null`
  4. `+++ b/<path>`
  5. One unified-diff hunk covering the entire file content.

### REQ-01c — Deleted-file format

WHEN a `FilePatch` has `kind === "deleted"`
THEN the output SHALL contain, in order:
  1. `diff --git a/<path> b/<path>`
  2. `deleted file mode 100644`
  3. `--- a/<path>`
  4. `+++ /dev/null`
  5. One unified-diff hunk removing all original lines.

### REQ-01d — No trailing newline marker

WHEN a file's content does not end with `\n`
THEN the last hunk line for that file SHALL be followed by `\ No newline at end of file`
  on its own line, so `git apply` handles it correctly.

### REQ-01e — Implementation constraint

`gitPatch` SHALL use the `diff` package (already a production dependency) —
specifically `structuredPatch` or `createTwoFilesPatch` — with a context of
3 lines. It SHALL NOT implement a custom diff algorithm.

### REQ-01f — Stable order

The files in the output SHALL appear in the same order as `report.patches`,
which is the order the engine applied them. `gitPatch` SHALL NOT sort or
reorder its input.

---

## REQ-02 — Tests: `lib/git-patch.test.ts`

### REQ-02a — Round-trip via `git apply` for each preset specimen

FOR EACH of the three preset specimens (`bower-zombie-widget`,
`crypt-keeper-cli`, `ghost-todo-api`) AND for the `learnboost--websocket.io`
risen receipt:

WHEN the test writes the original files to a temp directory, runs `git init`,
  commits them, calls `gitPatch(report.patches)`, writes the result to
  `resurrection.patch`, and runs `git apply --check` followed by `git apply`
  (via `spawnSync`)
THEN `git apply` SHALL exit with code 0,
AND each resulting file SHALL equal `applyPatches(files, report)[file]`
  byte-for-byte,
AND any file whose patch has `kind === "deleted"` SHALL be absent from the
  working tree after apply.

### REQ-02b — No-trailing-newline round-trip

WHEN `gitPatch` is called with a single `modified` patch where both `before`
  and `after` do not end with `\n`
THEN `git apply` on the output SHALL succeed (exit code 0),
AND the resulting file content SHALL equal `after` exactly.

### REQ-02c — Test registration

The test file `lib/git-patch.test.ts` SHALL be added to the `test` script in
`package.json` so it runs as part of `npm test`.

---

## REQ-03 — UI: patch download button in the Before / After toolbar

WHEN the user is in the **Before / After** stage of the Lab (stage `"compare"`)
  for ANY source (specimen, GitHub-exhumed, or risen receipt)
THEN a button labelled **"⬇ resurrection.patch"** SHALL appear in the toolbar
  alongside the existing download/copy controls.

WHEN the user clicks "⬇ resurrection.patch"
THEN the browser SHALL download a file named `resurrection.patch` whose
  content is `gitPatch(report.patches)`.

---

## REQ-04 — UI: copyable command line under the toolbar

WHEN the Before / After toolbar is visible
THEN a small copyable command line SHALL appear immediately below it, reading:
  `git apply resurrection.patch && npm install && npm test`

WHEN the user clicks the copy button next to that command
THEN the full command string SHALL be copied to the clipboard
AND the button SHALL show feedback (e.g. "Copied ✓") for ≈ 2 s, using the
  same feedback pattern as `CopyAgentBrief`.

The layout SHALL use the existing `.copy-note` CSS class so the feedback label
never causes horizontal scroll at 390 px viewport width.

---

## REQ-05 — Zip: `resurrection.patch` included alongside `NECROPSY.md`

WHEN the user clicks "⬇ Download resurrected repo (.zip)"
THEN the zip archive SHALL contain `resurrection.patch` at the top level of
  the `<name>-resurrected/` directory, alongside `NECROPSY.md` and `AGENTS.md`.

---

## REQ-06 — AGENTS.md: mention `resurrection.patch` in "How to check"

WHEN `agentBrief()` renders the "How to check" section
THEN it SHALL mention `resurrection.patch` as an alternative way to apply the
  diff to an existing clone:

```
npm install && npm test   (and npm run lint / build if the repo has them)

Alternatively, apply the patch to your own clone:
git apply resurrection.patch && npm install && npm test
```

---

## REQ-07 — Must-not-break constraints

The implementation SHALL NOT break any of the following:

- **Zip download** (REQ-05 extends it; existing files must still be present).
- **Copy-prompt button** (`CopyAgentBrief`) must still work and lay out
  correctly at 390 px.
- **Mobile layout** at 390 px viewport width: no horizontal scroll introduced
  by the new toolbar row or command line.
- **All existing tests** (`npm test` must stay green).
- **Typecheck** (`npm run typecheck` must stay clean).
- **`check:claims`** (`npm run check:claims` must pass without modification).
