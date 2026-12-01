import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { byFile } from "./by-file.js";
import type { CodeFinding } from "@/engine/types";

function finding(file: string, fixed: boolean, severity: CodeFinding["severity"] = "fatal"): CodeFinding {
  return { rule: "test-rule", file, line: 1, severity, message: "msg", snippet: "snip", fixed };
}

describe("byFile", () => {
  it("empty input returns empty array", () => {
    assert.deepEqual(byFile([]), []);
  });

  it("single finding produces one row with correct fixed/total", () => {
    const result = byFile([finding("src/app.js", true)]);
    assert.deepEqual(result, [{ file: "src/app.js", fixed: 1, total: 1 }]);
  });

  it("unfixed finding sets fixed = 0", () => {
    const result = byFile([finding("lib/index.js", false)]);
    assert.deepEqual(result, [{ file: "lib/index.js", fixed: 0, total: 1 }]);
  });

  it("mixed fixed/unfixed in same file", () => {
    const code = [
      finding("a.js", true),
      finding("a.js", false),
      finding("a.js", true),
    ];
    const result = byFile(code);
    assert.deepEqual(result, [{ file: "a.js", fixed: 2, total: 3 }]);
  });

  it("sorts by total descending", () => {
    const code = [
      finding("small.js", false),
      finding("big.js", false),
      finding("big.js", false),
      finding("medium.js", false),
      finding("medium.js", false),
      finding("medium.js", false),
    ];
    const result = byFile(code);
    assert.deepEqual(result.map((r) => r.file), ["medium.js", "big.js", "small.js"]);
  });

  it("ties keep first-seen insertion order", () => {
    const code = [
      finding("first.js", false),
      finding("second.js", false),
      finding("third.js", false),
    ];
    // All have total=1; first-seen order must be preserved.
    const result = byFile(code);
    assert.deepEqual(result.map((r) => r.file), ["first.js", "second.js", "third.js"]);
  });

  it("fixed/unfixed split is correct across multiple files", () => {
    const code = [
      finding("a.js", true),
      finding("b.js", false),
      finding("a.js", false),
      finding("b.js", true),
      finding("b.js", true),
    ];
    const result = byFile(code);
    // b.js: total=3, a.js: total=2
    assert.equal(result[0].file, "b.js");
    assert.equal(result[0].fixed, 2);
    assert.equal(result[0].total, 3);
    assert.equal(result[1].file, "a.js");
    assert.equal(result[1].fixed, 1);
    assert.equal(result[1].total, 2);
  });
});
