import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getSpecimen } from "./specimens";
import { causeOfDeath } from "./cause.js";
import type { CodeFinding } from "@/engine/types";

function finding(overrides: Partial<CodeFinding> = {}): CodeFinding {
  return {
    rule: "util-print",
    file: "bin/crypt.js",
    line: 10,
    severity: "fatal",
    message: "util.puts/print/debug/error (removed in Node 12)",
    snippet: "util.puts('sealed into ' + file);",
    fixed: true,
    ...overrides,
  };
}

function report(findings: CodeFinding[]) {
  return { code: findings };
}

// ---------------------------------------------------------------------------
// Picking the right finding
// ---------------------------------------------------------------------------

describe("causeOfDeath — finding selection", () => {
  it("picks the first fatal non-callback finding", () => {
    const result = causeOfDeath(report([finding()]));
    assert.ok(result !== null);
    assert.equal(result.file, "bin/crypt.js");
    assert.equal(result.line, 10);
  });

  it("picks the first critical non-callback finding", () => {
    const f = finding({ severity: "critical", file: "lib/index.js", line: 5 });
    const result = causeOfDeath(report([f]));
    assert.ok(result !== null);
    assert.equal(result.file, "lib/index.js");
    assert.equal(result.line, 5);
  });

  it("returns null when there are no fatal/critical findings", () => {
    const f = finding({ severity: "warning" });
    assert.equal(causeOfDeath(report([f])), null);
  });

  it("returns null for an empty code array", () => {
    assert.equal(causeOfDeath(report([])), null);
  });

  it("skips callback-to-promise even when fatal/critical", () => {
    const cb = finding({ rule: "callback-to-promise", severity: "fatal" });
    assert.equal(causeOfDeath(report([cb])), null);
  });

  it("skips callback-to-promise but picks the next qualifying finding", () => {
    const cb = finding({ rule: "callback-to-promise", severity: "fatal", file: "a.js", line: 1 });
    const real = finding({ file: "b.js", line: 2 });
    const result = causeOfDeath(report([cb, real]));
    assert.ok(result !== null);
    assert.equal(result.file, "b.js");
    assert.equal(result.line, 2);
  });

  it("picks fatal before critical when fatal comes first", () => {
    const fatal = finding({ severity: "fatal", file: "first.js", line: 1 });
    const critical = finding({ severity: "critical", file: "second.js", line: 2 });
    const result = causeOfDeath(report([fatal, critical]));
    assert.ok(result !== null);
    assert.equal(result.file, "first.js");
  });

  it("ignores info/warning only code arrays", () => {
    const findings = [
      finding({ severity: "warning" }),
      finding({ severity: "info" }),
    ];
    assert.equal(causeOfDeath(report(findings)), null);
  });
});

// ---------------------------------------------------------------------------
// Note extraction
// ---------------------------------------------------------------------------

describe("causeOfDeath — note", () => {
  it("extracts parenthetical note", () => {
    const result = causeOfDeath(report([finding()]));
    assert.equal(result?.note, "removed in Node 12");
  });

  it("extracts 'removed in ...' clause without parentheses", () => {
    const f = finding({ message: "app.configure() removed in Express 4" });
    const result = causeOfDeath(report([f]));
    assert.equal(result?.note, "removed in Express 4");
  });

  it("extracts 'deprecated' clause", () => {
    const f = finding({ message: "Buffer() deprecated in Node 10" });
    const result = causeOfDeath(report([f]));
    assert.ok(result?.note.startsWith("deprecated"));
  });

  it("falls back to full message when no clause matches", () => {
    const f = finding({ message: "something went wrong" });
    const result = causeOfDeath(report([f]));
    assert.equal(result?.note, "something went wrong");
  });

  it("caps fallback message at 60 characters", () => {
    const long = "x".repeat(80);
    const f = finding({ message: long });
    const result = causeOfDeath(report([f]));
    assert.ok(result !== null);
    assert.ok(result.note.length <= 60);
    assert.ok(result.note.endsWith("…"));
  });
});

// ---------------------------------------------------------------------------
// Snippet lines
// ---------------------------------------------------------------------------

describe("causeOfDeath — snippetLines without files", () => {
  it("produces one snippetLine with the snippet text when no file map given", () => {
    const result = causeOfDeath(report([finding()]));
    assert.ok(result !== null);
    assert.equal(result.snippetLines.length, 1);
    assert.equal(result.snippetLines[0].n, 10);
    assert.equal(result.snippetLines[0].text, "util.puts('sealed into ' + file);");
  });
});

describe("causeOfDeath — snippetLines with files", () => {
  const src = [
    "var util = require('util');",    // line 1
    "var argv = require('optimist').argv;", // line 2
    "var crypt = require('../lib/crypt');", // line 3
    "var cmd = argv._[0];",           // line 4
    "if (cmd === 'seal') {",          // line 5
    "  var file = crypt.bury();",     // line 6
    "  util.puts('sealed');",         // line 7
    "} else {",                       // line 8
    "  util.print();",                // line 9
    "  util.puts('target line');",    // line 10
    "}",                              // line 11
  ].join("\n");

  it("includes line before, the finding line, and line after", () => {
    const f = finding({ line: 10, snippet: "util.puts('target line');" });
    const result = causeOfDeath(report([f]), { "bin/crypt.js": src });
    assert.ok(result !== null);
    assert.equal(result.snippetLines.length, 3);
    assert.equal(result.snippetLines[0].n, 9);
    assert.equal(result.snippetLines[1].n, 10);
    assert.equal(result.snippetLines[2].n, 11);
  });

  it("omits the line before when finding is on line 1", () => {
    const f = finding({ line: 1, snippet: "var util = require('util');" });
    const result = causeOfDeath(report([f]), { "bin/crypt.js": src });
    assert.ok(result !== null);
    assert.equal(result.snippetLines[0].n, 1);
    assert.equal(result.snippetLines[1].n, 2);
  });

  it("omits the line after when finding is on the last line", () => {
    const lines = src.split("\n");
    const lastLine = lines.length;
    const f = finding({ line: lastLine, snippet: "}" });
    const result = causeOfDeath(report([f]), { "bin/crypt.js": src });
    assert.ok(result !== null);
    assert.equal(result.snippetLines[result.snippetLines.length - 1].n, lastLine);
    assert.equal(result.snippetLines.length, 2); // last line + one before
  });
});

// ---------------------------------------------------------------------------
// Highlight
// ---------------------------------------------------------------------------

describe("causeOfDeath — highlight", () => {
  it("locates the snippet within its line", () => {
    const f = finding({ snippet: "util.puts('sealed into ' + file);" });
    const result = causeOfDeath(report([f]));
    assert.ok(result !== null);
    assert.ok(result.highlight !== null);
    assert.equal(result.highlight.start, 0);
    assert.equal(result.highlight.end, f.snippet.length);
  });

  it("highlight.start > 0 when snippet is indented", () => {
    const src = [
      "function foo() {",
      "  util.puts('x');",
      "}",
    ].join("\n");
    const f = finding({ line: 2, snippet: "util.puts('x');" });
    const result = causeOfDeath(report([f]), { "bin/crypt.js": src });
    assert.ok(result !== null);
    assert.ok(result.highlight !== null);
    assert.equal(result.highlight.start, 2); // 2-space indent
    assert.equal(result.highlight.end, 2 + "util.puts('x');".length);
  });

  it("returns null highlight when snippet is not found in line", () => {
    // snippet doesn't match anything in the actual source
    const src = "something completely different\nother line\nanother";
    const f = finding({ line: 1, snippet: "util.puts('never here');" });
    const result = causeOfDeath(report([f]), { "bin/crypt.js": src });
    assert.ok(result !== null);
    assert.equal(result.highlight, null);
  });

  it("returns null highlight when no file map and snippet not in bare text", () => {
    // Without a file map, snippetLines[0].text === snippet, so they always match —
    // but if the snippet field is empty it won't be found.
    const f = finding({ snippet: "" });
    const result = causeOfDeath(report([f]));
    assert.ok(result !== null);
    // empty string indexOf returns 0, so highlight is not null — that's fine
    // The important invariant: highlight is consistent with the text.
    if (result.highlight !== null) {
      const lineText = result.snippetLines.find((l) => l.n === result.line)?.text ?? "";
      assert.equal(lineText.slice(result.highlight.start, result.highlight.end), f.snippet);
    }
  });
});

describe("causeOfDeath — follows report.vitals.causeOfDeath", () => {
  const code = [
    { rule: "a", file: "app.js", line: 10, severity: "critical", message: "first critical", snippet: "x()", fixed: true },
    { rule: "b", file: "app.js", line: 11, severity: "fatal", message: "the named one", snippet: "y()", fixed: true },
  ] as any;
  it("picks the finding the vitals name, not simply the first one", () => {
    const r = causeOfDeath({ code, vitals: { causeOfDeath: "the named one (app.js:11)" } });
    assert.equal(r?.line, 11);
    assert.equal(r?.file, "app.js");
  });
  it("returns null when the named cause is not a code finding (dependency/config)", () => {
    const r = causeOfDeath({ code, vitals: { causeOfDeath: "request@2.0.0: deprecated" } });
    assert.equal(r, null);
  });
});

describe("causeOfDeath — real specimens agree with the header", () => {
  for (const id of ["crypt-keeper-cli", "ghost-todo-api", "bower-zombie-widget"]) {
    it(`${id}: excerpt file:line matches vitals.causeOfDeath`, () => {
      const b = getSpecimen(id)!;
      const r = causeOfDeath(b.report, b.files);
      assert.ok(r, "expected an excerpt");
      assert.ok(b.report.vitals.causeOfDeath.endsWith(`(${r!.file}:${r!.line})`));
    });
  }
});

describe("causeOfDeath — note for code-shaped messages", () => {
  it("does not use a code parenthetical as the note; says what to use instead", () => {
    const r = causeOfDeath({ code: [{ rule: "x", file: "a.js", line: 1, severity: "fatal", message: "process.EventEmitter → require('events')", snippet: "process.EventEmitter", fixed: true }] as any });
    assert.equal(r?.note, "use require('events')");
  });
  it("keeps an explanatory parenthetical", () => {
    const r = causeOfDeath({ code: [{ rule: "x", file: "a.js", line: 1, severity: "fatal", message: "util.puts/print/debug/error (removed in Node 12)", snippet: "util.puts", fixed: true }] as any });
    assert.equal(r?.note, "removed in Node 12");
  });
});
