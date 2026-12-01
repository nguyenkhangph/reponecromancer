/**
 * gitPatch — convert an array of FilePatch objects into a single git-format
 * unified diff that `git apply` can consume directly.
 *
 * Rules derived from probing createTwoFilesPatch (diff@9) output:
 *
 *   createTwoFilesPatch emits:
 *     "===...===\n--- <old>\n+++ <new>\n[hunks]"
 *
 *   git apply expects:
 *     "diff --git a/<p> b/<p>\n[mode line\n]--- <old>\n+++ <new>\n[hunks]"
 *
 *   So we:
 *   1. Strip the leading "===...===\n" line (the `=` separator).
 *   2. Prepend "diff --git a/<p> b/<p>\n".
 *   3. For added files, insert "new file mode 100644\n" before "--- /dev/null".
 *   4. For deleted files, insert "deleted file mode 100644\n" before "--- a/<p>".
 *   5. Do NOT touch "\ No newline at end of file" — the diff package adds it
 *      correctly already.
 *   6. Skip a modified entry when before === after (createTwoFilesPatch emits
 *      only the === + --- + +++ lines with no hunks; git apply rejects that
 *      form).  In practice the engine never emits a no-change FilePatch, but
 *      we guard anyway.
 *   7. For empty added / deleted files the diff package correctly emits headers
 *      with no hunk body — git apply accepts that.
 *   8. Paths with spaces: git apply handles unquoted space-containing paths
 *      in the "diff --git" line without quoting; do NOT add shell-style quotes.
 */

import { createTwoFilesPatch } from "diff";
import type { FilePatch } from "@/engine/types";

/** Sentinel line emitted by createTwoFilesPatch that git does not understand. */
const EQ_LINE = /^={10,}\n/;

export function gitPatch(patches: FilePatch[]): string {
  const parts: string[] = [];

  for (const p of patches) {
    const path = p.path;
    const before = p.before ?? "";
    const after = p.after ?? "";

    if (p.kind === "modified") {
      // Skip no-change entries (before === after) — git apply rejects a patch
      // that has the diff --git header but no hunks and no mode change.
      if (before === after) continue;

      const raw = createTwoFilesPatch(
        `a/${path}`, `b/${path}`,
        before, after,
        "", "",
        { context: 3 },
      );
      // Strip "===...===\n", prepend git header.
      const body = raw.replace(EQ_LINE, "");
      parts.push(`diff --git a/${path} b/${path}\n${body}`);

    } else if (p.kind === "added") {
      const raw = createTwoFilesPatch(
        "/dev/null", `b/${path}`,
        "", after,
        "", "",
        { context: 3 },
      );
      // Strip "===...===\n" → "--- /dev/null\n+++ b/<p>\n[hunks]"
      const body = raw.replace(EQ_LINE, "");
      // Insert mode line between git header and "---".
      parts.push(
        `diff --git a/${path} b/${path}\nnew file mode 100644\n${body}`,
      );

    } else {
      // deleted
      const raw = createTwoFilesPatch(
        `a/${path}`, "/dev/null",
        before, "",
        "", "",
        { context: 3 },
      );
      const body = raw.replace(EQ_LINE, "");
      parts.push(
        `diff --git a/${path} b/${path}\ndeleted file mode 100644\n${body}`,
      );
    }
  }

  return parts.join("");
}
