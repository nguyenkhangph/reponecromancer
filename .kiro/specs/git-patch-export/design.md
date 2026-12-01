# Design — git-apply patch export (resurrection.patch)

## 1. `lib/git-patch.ts` — pure patch generator

### Signature

```ts
import type { FilePatch } from "@/engine/types";
export function gitPatch(patches: FilePatch[]): string;
```

`FilePatch` already has everything required: `path`, `kind`, `before`, `after`.

### Algorithm

For each patch in input order:

1. **Compute the raw diff text** using the `diff` package:
   - For `modified`: `createTwoFilesPatch("a/<path>", "b/<path>", before, after, "", "", { context: 3 })`.
   - For `added`: `createTwoFilesPatch("/dev/null", "b/<path>", "", after ?? "", "", "", { context: 3 })`.
   - For `deleted`: `createTwoFilesPatch("a/<path>", "/dev/null", before ?? "", "", "", "", { context: 3 })`.
   
   `createTwoFilesPatch` already emits the `diff --git` header line and the `---`/`+++` lines, but it uses `a/` and `b/` path prefixes — which is exactly the git-format convention. No manual header construction needed.

2. **Inject `new file mode 100644` / `deleted file mode 100644`** between the `diff --git` line and the `---` line for `added` and `deleted` files respectively. A simple string replacement on the first newline is sufficient.

3. **Handle no-trailing-newline**: The `diff` package does *not* add `\ No newline at end of file` markers. After producing the hunk text, scan for lines that:
   - Are context or removed lines where the source (`before`) does not end with `\n`, or
   - Are added lines where `after` does not end with `\n`.
   
   Concretely: if `before` (or `after` for added) does not end with `\n`, append `\\ No newline at end of file\n` after the last hunk line for that file. This matches what git expects.

4. **Concatenate** all per-file sections. No separator between files; git patch format uses the `diff --git` line as the boundary.

### Why `createTwoFilesPatch` over `structuredPatch`

`createTwoFilesPatch` returns a ready-to-use string with the correct headers. `structuredPatch` returns a structured object that would require manual serialisation — more code, more surface for formatting bugs. The string approach is simpler and the output is directly verifiable against `git apply`.

### Edge cases

- **Empty `before` / `after`**: `null` is normalised to `""` before passing to the diff function. An added file with empty content produces a valid empty-hunk patch.
- **Identical `before` and `after`**: `createTwoFilesPatch` returns a header-only string with no hunks. `git apply` accepts it cleanly (no-op). No special handling needed.
- **Files with CRLF**: Not normalised; content passes through as-is to preserve byte-for-byte fidelity.

---

## 2. `lib/git-patch.test.ts` — integration tests via `spawnSync`

### Setup helper

```
writeTempRepo(id, files):
  1. mkdtemp under os.tmpdir()
  2. for each [path, content] in files: mkdirSync(dir(path), { recursive: true }), writeFileSync
  3. spawnSync("git", ["init"], { cwd })
  4. spawnSync("git", ["config", "user.email", "test@test.com"], { cwd })
  5. spawnSync("git", ["config", "user.name", "Test"], { cwd })
  6. spawnSync("git", ["add", "."], { cwd })
  7. spawnSync("git", ["commit", "-m", "corpse"], { cwd })
  return cwd
```

After `git apply`, read the working tree with `fs.readdirSync` (recursively) and compare each file against `applyPatches(files, report)`.

### Test matrix

| Test name | Source | Assertion |
|---|---|---|
| `ghost-todo-api round-trip` | `data/presets/ghost-todo-api.json` | git apply exits 0; files match; deleted absent |
| `crypt-keeper-cli round-trip` | `data/presets/crypt-keeper-cli.json` | same |
| `bower-zombie-widget round-trip` | `data/presets/bower-zombie-widget.json` | same |
| `learnboost--websocket.io round-trip` | `data/risen/learnboost--websocket.io.json` | same |
| `no-trailing-newline round-trip` | synthetic patch | git apply exits 0; file == after |

### Why `spawnSync` and not a pure string test

A pure string assertion can't catch malformed patches that git rejects silently. The `git apply --check` + `git apply` two-step gives a real rejection signal. The test only runs if `git` is on PATH; if not, it skips gracefully (the CI always has git).

### Temp dir cleanup

Each test calls `fs.rmSync(cwd, { recursive: true, force: true })` in a `finally` block. No global `afterAll` needed since node:test runs tests in the same process.

---

## 3. `components/Lab.tsx` — Before / After toolbar additions

### New helper: `CopyApplyCommand`

Modelled on the existing `CopyAgentBrief` component. Renders:
- A `<code>` element showing `git apply resurrection.patch && npm install && npm test`.
- A copy button inline with the code.
- A `.copy-note` feedback span (same pattern as `CopyAgentBrief`).

The whole thing sits in a `<div>` below the toolbar row (`div.toolbar`), so it never pushes toolbar buttons off screen on mobile.

```
┌─ toolbar ───────────────────────────────────────────────────────────┐
│  3 modified · 1 added · 0 deleted  [grow]  ⬇ resurrection.patch    │
│                                            ⬇ NECROPSY.md  ⬇ zip    │
│                                            Copy prompt              │
└─────────────────────────────────────────────────────────────────────┘
  git apply resurrection.patch && npm install && npm test  [copy]
  Copied — paste into your terminal  ← .copy-note, appears on click
```

The `⬇ resurrection.patch` button uses `className="btn btn-ghost btn-sm"` to match the existing download buttons in the risen branch. In the specimen/github branch it sits alongside `⬇ Download resurrected repo (.zip)` and `CopyAgentBrief`.

### Download handler

```ts
const downloadPatch = () => {
  const content = gitPatch(report.patches);
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "resurrection.patch";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
```

Identical shape to the existing `downloadNecropsy` handler.

### Zip addition (REQ-05)

In the existing `download()` function, add one line before `zipSync`:

```ts
tree["resurrection.patch"] = gitPatch(report.patches);
```

The key is a bare filename; the `zipSync` call already wraps every key in `${name}-resurrected/`.

### Mobile layout guard

The command-line row uses:
```css
overflow-x: auto;
white-space: nowrap;
max-width: 100%;
```
so the `<code>` element scrolls horizontally within its container rather than causing page-level overflow.

---

## 4. `lib/handoff.ts` — AGENTS.md "How to check" section

The existing `## How to check` block:

```md
## How to check

```
npm install && npm test   (and npm run lint / build if the repo has them)
```
```

Extended to:

```md
## How to check

```
npm install && npm test   (and npm run lint / build if the repo has them)
```

Alternatively, apply the patch to your own clone:
```
git apply resurrection.patch && npm install && npm test
```
```

The `forbiddenWhenRed` sanitisation loop does not need to change; none of the new words are in the forbidden set.

---

## 5. Test registration

Add `lib/git-patch.test.ts` to the `test` script in `package.json` by appending it to the existing space-separated list.

---

## 6. File inventory

| File | Action |
|---|---|
| `lib/git-patch.ts` | **new** — pure patch generator |
| `lib/git-patch.test.ts` | **new** — git round-trip tests |
| `components/Lab.tsx` | **edit** — download button, command line, zip inclusion |
| `lib/handoff.ts` | **edit** — "How to check" section |
| `package.json` | **edit** — add test file to `test` script |

No new npm dependencies. The `diff` package is already a production dependency (`^9.0.0`).
