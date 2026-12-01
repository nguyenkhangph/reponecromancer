/**
 * git-patch round-trip tests.
 *
 * For each source (3 preset specimens + learnboost--websocket.io risen receipt):
 *   1. Build the "before" file map.
 *   2. Write those files to a temp dir, git-init, commit.
 *   3. Call gitPatch(), write resurrection.patch.
 *   4. Run `git apply --check` then `git apply` (via spawnSync).
 *   5. Assert exit code 0, every resulting file equals applyPatches(files, report)
 *      byte-for-byte, deleted files are absent.
 *
 * All git commands use:
 *   -c core.autocrlf=false -c core.safecrlf=false
 *   -c user.name=necro -c user.email=necro@example.invalid
 * so Windows core.autocrlf never corrupts the byte comparisons.
 *
 * Files are written with { flag: 'w' } and read back as Buffer so the
 * comparison is byte-for-byte on Windows and Linux alike.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  writeFileSync,
  readFileSync,
  mkdirSync,
  existsSync,
  rmSync,
  readdirSync,
  statSync,
} from "node:fs";
import { join, dirname, posix } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

import { gitPatch } from "./git-patch.js";
import { applyPatches } from "@/engine/apply.js";
import type { FileMap, NecropsyReport } from "@/engine/types.js";
import type { RisenRecord } from "./risen.js";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const req = createRequire(import.meta.url);

/** All git commands get these flags so Windows autocrlf never touches bytes. */
const GIT_FLAGS = [
  "-c", "core.autocrlf=false",
  "-c", "core.safecrlf=false",
  "-c", "user.name=necro",
  "-c", "user.email=necro@example.invalid",
];

function git(args: string[], cwd: string) {
  return spawnSync("git", [...GIT_FLAGS, ...args], {
    cwd,
    encoding: "buffer",   // keep stdout/stderr as raw bytes
  });
}

/**
 * Write every entry of `files` into `dir`, creating subdirectories as needed.
 * Content is written as UTF-8 without any EOL translation.
 */
function writeFiles(dir: string, files: FileMap) {
  for (const [relPath, content] of Object.entries(files)) {
    const full = join(dir, ...relPath.split("/")); // join() uses the OS separator; a hard-coded "\\" broke Linux CI
    mkdirSync(dirname(full), { recursive: true });
    // Write as Buffer to avoid any Node runtime EOL translation
    writeFileSync(full, Buffer.from(content, "utf8"));
  }
}

/**
 * Create a temp repo, populate it with `files`, and return the directory path.
 * Throws if any git command fails (non-zero exit).
 */
function initTempRepo(files: FileMap): string {
  const dir = mkdtempSync(join(tmpdir(), "necro-gp-"));

  writeFiles(dir, files);

  for (const [args, label] of [
    [["init"], "git init"],
    [["add", "."], "git add"],
    [["commit", "-m", "corpse"], "git commit"],
  ] as [string[], string][]) {
    const r = git(args, dir);
    if (r.status !== 0) {
      const msg = r.stderr.toString("utf8").trim() || r.stdout.toString("utf8").trim();
      throw new Error(`${label} failed (exit ${r.status}): ${msg}`);
    }
  }

  return dir;
}

/**
 * Recursively collect all files under `dir` as a FileMap (posix-style paths
 * relative to `dir`, content as utf-8 strings).  Skips the `.git/` directory.
 */
function readWorkingTree(dir: string): FileMap {
  const result: FileMap = {};

  function walk(current: string) {
    for (const entry of readdirSync(current)) {
      const full = join(current, entry);
      const rel = full.slice(dir.length + 1).replace(/\\/g, "/");
      if (rel === ".git" || rel.startsWith(".git/")) continue;
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else {
        result[rel] = readFileSync(full, "utf8");
      }
    }
  }

  walk(dir);
  return result;
}

/**
 * Build the "before" file map from report patches.
 * For preset specimens we have a real `files` object; for risen records we
 * reconstruct it from patch.before content (the engine always stores the
 * original content alongside the patch).
 */
function beforeFiles(
  base: FileMap,
  report: Pick<NecropsyReport, "patches">,
): FileMap {
  if (Object.keys(base).length > 0) return base;

  // Risen bundle has no base file map; rebuild from patch.before values.
  const files: FileMap = {};
  for (const p of report.patches) {
    if ((p.kind === "modified" || p.kind === "deleted") && p.before != null) {
      files[p.path] = p.before;
    }
    // added files don't exist before — skip them
  }
  return files;
}

// ---------------------------------------------------------------------------
// Round-trip helper — shared by all four sources
// ---------------------------------------------------------------------------

function roundTrip(
  label: string,
  baseFiles: FileMap,
  report: Pick<NecropsyReport, "patches">,
) {
  it(`${label}: git apply exits 0 and files match byte-for-byte`, () => {
    const files = beforeFiles(baseFiles, report);
    const dir = initTempRepo(files);

    try {
      // Generate the patch and write it
      const patchText = gitPatch(report.patches);
      const patchPath = join(dir, "resurrection.patch");
      writeFileSync(patchPath, Buffer.from(patchText, "utf8"));

      // git apply --check
      const check = git(["apply", "--check", "resurrection.patch"], dir);
      assert.equal(
        check.status,
        0,
        `git apply --check failed:\n${check.stderr.toString("utf8")}`,
      );

      // git apply
      const apply = git(["apply", "resurrection.patch"], dir);
      assert.equal(
        apply.status,
        0,
        `git apply failed:\n${apply.stderr.toString("utf8")}`,
      );

      // Build expected state
      const expected = applyPatches(files, report);

      // Read actual working tree (excluding .git/ and resurrection.patch)
      const actual = readWorkingTree(dir);
      delete actual["resurrection.patch"];

      // Every expected file must exist with the right content
      for (const [path, expectedContent] of Object.entries(expected)) {
        assert.ok(
          path in actual,
          `expected file missing after apply: ${path}`,
        );
        assert.equal(
          actual[path],
          expectedContent,
          `content mismatch for ${path}`,
        );
      }

      // Deleted files must be absent from the working tree
      for (const p of report.patches) {
        if (p.kind === "deleted") {
          assert.ok(
            !(p.path in actual),
            `deleted file still present after apply: ${p.path}`,
          );
        }
      }

      // No unexpected files (actual may have fewer than expected; shouldn't
      // have more than expected + initial non-patched files).
      // Any file in actual that is not in expected must be in the original `files`.
      for (const path of Object.keys(actual)) {
        const inExpected = path in expected;
        const inOriginal = path in files;
        assert.ok(
          inExpected || inOriginal,
          `unexpected file in working tree: ${path}`,
        );
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

// ---------------------------------------------------------------------------
// Preset specimens
// ---------------------------------------------------------------------------

describe("gitPatch() round-trip — preset specimens", () => {
  for (const id of ["ghost-todo-api", "crypt-keeper-cli", "bower-zombie-widget"] as const) {
    const data = req(`../data/presets/${id}.json`) as {
      files: FileMap;
      report: NecropsyReport;
    };
    roundTrip(id, data.files, data.report);
  }
});

// ---------------------------------------------------------------------------
// Risen receipt: learnboost--websocket.io
// ---------------------------------------------------------------------------

describe("gitPatch() round-trip — risen receipt (learnboost--websocket.io)", () => {
  const record = req("../data/risen/learnboost--websocket.io.json") as RisenRecord;
  roundTrip("learnboost--websocket.io", {}, record.report);
});

// ---------------------------------------------------------------------------
// No-trailing-newline round-trip
// ---------------------------------------------------------------------------

describe("gitPatch() — no trailing newline", () => {
  it("both sides without trailing newline: round-trips through git apply", () => {
    const before = "hello";   // no \n
    const after  = "world";   // no \n

    const files: FileMap = { "greeting.txt": before };
    const report = {
      patches: [
        { path: "greeting.txt", kind: "modified" as const, before, after, reasons: [] },
      ],
    };

    const dir = initTempRepo(files);

    try {
      const patchText = gitPatch(report.patches);

      // The patch must contain the no-newline marker (emitted by diff package)
      assert.ok(
        patchText.includes("\\ No newline at end of file"),
        "patch must contain no-newline marker",
      );

      const patchPath = join(dir, "resurrection.patch");
      writeFileSync(patchPath, Buffer.from(patchText, "utf8"));

      const check = git(["apply", "--check", "resurrection.patch"], dir);
      assert.equal(
        check.status,
        0,
        `git apply --check failed:\n${check.stderr.toString("utf8")}`,
      );

      const apply = git(["apply", "resurrection.patch"], dir);
      assert.equal(
        apply.status,
        0,
        `git apply failed:\n${apply.stderr.toString("utf8")}`,
      );

      const result = readFileSync(join(dir, "greeting.txt"), "utf8");
      assert.equal(result, after, "file content must equal `after` exactly");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

// ---------------------------------------------------------------------------
// Path with spaces
// ---------------------------------------------------------------------------

describe("gitPatch() — path with spaces", () => {
  it("file path containing spaces applies cleanly", () => {
    const path = "my file.js";
    const before = "a\n";
    const after  = "b\n";

    const files: FileMap = { [path]: before };
    const report = {
      patches: [
        { path, kind: "modified" as const, before, after, reasons: [] },
      ],
    };

    const dir = initTempRepo(files);

    try {
      const patchText = gitPatch(report.patches);
      const patchPath = join(dir, "resurrection.patch");
      writeFileSync(patchPath, Buffer.from(patchText, "utf8"));

      const check = git(["apply", "--check", "resurrection.patch"], dir);
      assert.equal(
        check.status,
        0,
        `git apply --check failed:\n${check.stderr.toString("utf8")}`,
      );

      const apply = git(["apply", "resurrection.patch"], dir);
      assert.equal(apply.status, 0, `git apply failed:\n${apply.stderr.toString("utf8")}`);

      const result = readFileSync(join(dir, "my file.js"), "utf8");
      assert.equal(result, after);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
