# Tasks — git-apply patch export (resurrection.patch)

## Task 1 — `lib/git-patch.ts`: pure patch generator

- [ ] Create `lib/git-patch.ts` exporting `gitPatch(patches: FilePatch[]): string`.
- [ ] Import `createTwoFilesPatch` from the `diff` package (already installed).
- [ ] For `modified` patches: call `createTwoFilesPatch("a/<path>", "b/<path>", before ?? "", after ?? "", "", "", { context: 3 })`.
- [ ] For `added` patches: call `createTwoFilesPatch("/dev/null", "b/<path>", "", after ?? "", "", "", { context: 3 })`, then inject `new file mode 100644` between the `diff --git` line and the `---` line.
- [ ] For `deleted` patches: call `createTwoFilesPatch("a/<path>", "/dev/null", before ?? "", "", "", "", { context: 3 })`, then inject `deleted file mode 100644` between the `diff --git` line and the `---` line.
- [ ] Append `\\ No newline at end of file\n` after the last hunk line when `before` (for modified/deleted) or `after` (for added) does not end with `\n`, and the content is non-empty.
- [ ] Concatenate all per-file sections in input order and return the result.
- [ ] Confirm `npm run typecheck` passes.

## Task 2 — `lib/git-patch.test.ts`: git round-trip tests

- [ ] Create `lib/git-patch.test.ts` using `node:test` and `node:assert`.
- [ ] Import preset JSON files for the three specimens and the `learnboost--websocket.io` risen receipt.
- [ ] Implement `writeTempRepo(files: FileMap): string` that: creates a temp dir, writes every file, runs `git init`, sets `user.email` and `user.name`, runs `git add .` and `git commit -m "corpse"`.
- [ ] For each of the four sources, write a test that:
  1. Calls `gitPatch(report.patches)` and writes the output to `resurrection.patch` in the temp repo.
  2. Runs `spawnSync("git", ["apply", "--check", "resurrection.patch"], { cwd })` and asserts exit code 0.
  3. Runs `spawnSync("git", ["apply", "resurrection.patch"], { cwd })` and asserts exit code 0.
  4. Reads every file in the working tree and asserts byte-for-byte equality with `applyPatches(files, report)`.
  5. Asserts that files with `kind === "deleted"` are absent from the working tree.
  6. Cleans up the temp dir in a `finally` block.
- [ ] Write a fifth test (`no-trailing-newline round-trip`) with a synthetic patch where `before` = `"hello"` and `after` = `"world"` (no trailing `\n`); assert `git apply` succeeds and the file content equals `"world"`.
- [ ] Confirm all five tests pass locally.

## Task 3 — `package.json`: register the new test file

- [ ] Add `lib/git-patch.test.ts` to the `test` script's file list (space-separated, after the last existing test file).
- [ ] Confirm `npm test` runs the new tests and the full suite stays green.

## Task 4 — `components/Lab.tsx`: download button and command line

- [ ] Import `gitPatch` from `@/lib/git-patch` at the top of the file.
- [ ] Add a `downloadPatch` function in `Compare` using `URL.createObjectURL` / `Blob` / `a.click()`, mirroring `downloadNecropsy`.
- [ ] Add `⬇ resurrection.patch` button (`className="btn btn-ghost btn-sm"`) in the toolbar for all three source branches (risen, specimen, github). Position it to the left of `⬇ NECROPSY.md` / `⬇ Download resurrected repo (.zip)`.
- [ ] Add `tree["resurrection.patch"] = gitPatch(report.patches)` to the existing `download()` function, before the `zipSync` call.
- [ ] Add a `CopyApplyCommand` component (or inline equivalent): renders the command string in a `<code>` element, a copy button that writes the string to the clipboard, and a `.copy-note` feedback span that shows "Copied — paste into your terminal" for 2 s. Use `useState` + `useRef<number | null>` following the same pattern as `CopyAgentBrief`.
- [ ] Render `<CopyApplyCommand />` (or equivalent) in `Compare` immediately below the `div.toolbar`, wrapping the row in a `<div style={{ overflowX: "auto", whiteSpace: "nowrap", maxWidth: "100%" }}>` guard so narrow viewports scroll the code rather than breaking the layout.
- [ ] Visually verify at 390 px: toolbar buttons wrap but do not overflow; command line scrolls horizontally within its container.
- [ ] Confirm `npm run typecheck` passes.

## Task 5 — `lib/handoff.ts`: extend "How to check"

- [ ] Locate the `## How to check` block in the template literal inside `agentBrief`.
- [ ] Extend it to read:
  ```
  ## How to check

  \`\`\`
  npm install && npm test   (and npm run lint / build if the repo has them)
  \`\`\`

  Alternatively, apply the patch to your own clone:
  \`\`\`
  git apply resurrection.patch && npm install && npm test
  \`\`\`
  ```
- [ ] Confirm the `forbiddenWhenRed` word-substitution loop still runs correctly (no new forbidden words introduced).
- [ ] Confirm `npm run typecheck` passes.

## Task 6 — Final verification and commit

- [ ] Run `npm test` — all tests (including the five new git-patch tests) must be green.
- [ ] Run `npm run typecheck` — zero errors.
- [ ] Run `npm run check:claims` — must pass without modification.
- [ ] Spot-check the zip download in the browser: open one specimen, complete the ritual, go to Before/After, click the zip — verify `resurrection.patch`, `NECROPSY.md`, and `AGENTS.md` are all present inside.
- [ ] Spot-check the patch download: click `⬇ resurrection.patch` — verify the file opens in a text editor and contains `diff --git` headers.
- [ ] Spot-check the copy button: click copy — command string appears in clipboard.
- [ ] Commit: `feat: git-apply patch export (resurrection.patch) in the Lab and the zip (Kiro)`.
