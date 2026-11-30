import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { summarize, evidenceLevels } from "./summary.js";
import type { NecropsyReport } from "@/engine/types";

// ---------------------------------------------------------------------------
// Minimal report factory
// ---------------------------------------------------------------------------

function makeReport(
  overrides: Partial<{ code: NecropsyReport["code"]; deps: NecropsyReport["deps"] }>,
): NecropsyReport {
  return {
    engineVersion: "0.0.0",
    generatedAt: "2024-01-01T00:00:00.000Z",
    vitals: {
      name: "test",
      description: null,
      declaredNode: "0.10",
      jsFiles: 1,
      totalLines: 10,
      causeOfDeath: "test",
      pulseBefore: 10,
      pulseAfter: 90,
    },
    code: overrides.code ?? [],
    deps: overrides.deps ?? [],
    configs: [],
    patches: [],
    tests: [],
    plan: [],
    warnings: [],
  } as unknown as NecropsyReport;
}

function makeCodeFinding(
  severity: "fatal" | "critical" | "warning" | "info",
  rule: string,
  fixed: boolean,
) {
  return { severity, rule, fixed, message: "msg", snippet: "snip", file: "f.js", line: 1 };
}

function makeDep(
  status: "dead" | "deprecated" | "healthy" | "outdated",
  actionType: "remove" | "replace" | "upgrade" | "keep",
) {
  return {
    name: "pkg",
    declared: "1.0.0",
    latest: "2.0.0",
    status,
    section: "dependencies" as const,
    cause: "gone",
    deprecatedMessage: null,
    lastPublish: null,
    majorsBehind: null,
    severity: "fatal" as const,
    action:
      actionType === "replace"
        ? { type: "replace" as const, to: "new-pkg", range: "^1.0.0", reason: "r" }
        : actionType === "remove"
          ? { type: "remove" as const, reason: "r" }
          : actionType === "upgrade"
            ? { type: "upgrade" as const, range: "^2.0.0", reason: "r" }
            : { type: "keep" as const, reason: "r" },
  };
}

// ---------------------------------------------------------------------------
// summarize — field-level tests
// ---------------------------------------------------------------------------

describe("summarize", () => {
  it("broken: counts fatal code findings", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "node-global", false)] });
    assert.equal(summarize(r).broken, 1);
  });

  it("broken: counts critical code findings", () => {
    const r = makeReport({ code: [makeCodeFinding("critical", "express-removed", false)] });
    assert.equal(summarize(r).broken, 1);
  });

  it("broken: does NOT count fixed warning/info findings", () => {
    const r = makeReport({ code: [makeCodeFinding("warning", "some-rule", true), makeCodeFinding("info", "some-rule", true)] });
    assert.equal(summarize(r).broken, 0);
  });

  it("broken: counts an unfixed info finding (it is flagged in the Lab list)", () => {
    const r = makeReport({ code: [makeCodeFinding("info", "some-rule", false)] });
    assert.deepEqual(summarize(r), { broken: 1, fixed: 0, needYou: 1 });
  });

  it("broken: does NOT count callback-to-promise even if fatal", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "callback-to-promise", false)] });
    assert.equal(summarize(r).broken, 0);
  });

  it("broken: does NOT count callback-to-promise even if critical", () => {
    const r = makeReport({ code: [makeCodeFinding("critical", "callback-to-promise", false)] });
    assert.equal(summarize(r).broken, 0);
  });

  it("broken: counts dead deps", () => {
    const r = makeReport({ deps: [makeDep("dead", "keep")] });
    assert.equal(summarize(r).broken, 1);
  });

  it("broken: counts deprecated deps", () => {
    const r = makeReport({ deps: [makeDep("deprecated", "keep")] });
    assert.equal(summarize(r).broken, 1);
  });

  it("broken: does NOT count healthy deps", () => {
    const r = makeReport({ deps: [makeDep("healthy", "keep")] });
    assert.equal(summarize(r).broken, 0);
  });

  it("broken: sums code + deps", () => {
    const r = makeReport({
      code: [
        makeCodeFinding("fatal", "node-global", false),
        makeCodeFinding("critical", "express-v4", false),
      ],
      deps: [makeDep("dead", "remove"), makeDep("deprecated", "replace")],
    });
    assert.equal(summarize(r).broken, 4);
  });

  it("fixed: counts fixed fatal/critical non-callback code findings", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "node-global", true)] });
    assert.equal(summarize(r).fixed, 1);
  });

  it("fixed: does NOT count warning code findings even if fixed", () => {
    const r = makeReport({ code: [makeCodeFinding("warning", "some-rule", true)] });
    assert.equal(summarize(r).fixed, 0);
  });

  it("fixed: does NOT count callback-to-promise even if fixed fatal", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "callback-to-promise", true)] });
    assert.equal(summarize(r).fixed, 0);
  });

  it("fixed: does NOT count unfixed code findings", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "node-global", false)] });
    assert.equal(summarize(r).fixed, 0);
  });

  it("fixed: counts removed dead/deprecated deps", () => {
    const r = makeReport({ deps: [makeDep("dead", "remove")] });
    assert.equal(summarize(r).fixed, 1);
  });

  it("fixed: counts replaced dead/deprecated deps", () => {
    const r = makeReport({ deps: [makeDep("deprecated", "replace")] });
    assert.equal(summarize(r).fixed, 1);
  });

  it("fixed: does NOT count removed healthy deps (not in broken)", () => {
    const r = makeReport({ deps: [makeDep("healthy", "remove")] });
    assert.equal(summarize(r).fixed, 0);
  });

  it("fixed: does NOT count upgraded deps", () => {
    const r = makeReport({ deps: [makeDep("outdated", "upgrade")] });
    assert.equal(summarize(r).fixed, 0);
  });

  it("needYou: counts unfixed fatal non-callback findings", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "node-global", false)] });
    assert.equal(summarize(r).needYou, 1);
  });

  it("needYou: does NOT count fixed fatal findings", () => {
    const r = makeReport({ code: [makeCodeFinding("fatal", "node-global", true)] });
    assert.equal(summarize(r).needYou, 0);
  });

  it("needYou: counts an unfixed warning finding", () => {
    const r = makeReport({ code: [makeCodeFinding("warning", "some-rule", false)] });
    assert.equal(summarize(r).needYou, 1);
  });

  it("needYou: does NOT count callback-to-promise even if unfixed critical", () => {
    const r = makeReport({ code: [makeCodeFinding("critical", "callback-to-promise", false)] });
    assert.equal(summarize(r).needYou, 0);
  });

  it("needYou: counts dead dep with no remove/replace action", () => {
    const r = makeReport({ deps: [makeDep("dead", "keep")] });
    assert.equal(summarize(r).needYou, 1);
  });

  it("needYou: counts deprecated dep with no remove/replace action", () => {
    const r = makeReport({ deps: [makeDep("deprecated", "upgrade")] });
    assert.equal(summarize(r).needYou, 1);
  });

  it("needYou: does NOT count dead dep that is removed", () => {
    const r = makeReport({ deps: [makeDep("dead", "remove")] });
    assert.equal(summarize(r).needYou, 0);
  });

  it("invariant: fixed + needYou === broken", () => {
    const r = makeReport({
      code: [
        makeCodeFinding("fatal", "node-global", true),
        makeCodeFinding("critical", "express-v4", false),
        makeCodeFinding("warning", "some-rule", true),
        makeCodeFinding("fatal", "callback-to-promise", false),
      ],
      deps: [
        makeDep("dead", "remove"),
        makeDep("deprecated", "keep"),
        makeDep("healthy", "upgrade"),
      ],
    });
    const s = summarize(r);
    assert.equal(s.fixed + s.needYou, s.broken, "fixed + needYou must equal broken");
  });

  it("empty report → all zeros", () => {
    const r = makeReport({});
    assert.deepEqual(summarize(r), { broken: 0, fixed: 0, needYou: 0 });
  });
});

// ---------------------------------------------------------------------------
// summarize — preset counts + invariant on presets and risen receipts
// ---------------------------------------------------------------------------

describe("summarize preset counts", () => {
  const req = createRequire(import.meta.url);
  const cryptData = req("../data/presets/crypt-keeper-cli.json") as { report: NecropsyReport };
  const ghostData = req("../data/presets/ghost-todo-api.json") as { report: NecropsyReport };
  const zombieData = req("../data/presets/bower-zombie-widget.json") as { report: NecropsyReport };

  it("crypt-keeper-cli: code portion of broken = 12", () => {
    const r = cryptData.report;
    const codePortion = r.code.filter(
      (c) =>
        (c.severity === "fatal" || c.severity === "critical") &&
        c.rule !== "callback-to-promise",
    ).length;
    assert.equal(codePortion, 12, "code portion must match Lab.tsx vital card");
    const s = summarize(r);
    const depPortion = r.deps.filter(
      (d) => d.status === "dead" || d.status === "deprecated",
    ).length;
    assert.equal(s.broken, codePortion + depPortion);
  });

  it("crypt-keeper-cli: fixed = 14 (12 code + 2 dep)", () => {
    const s = summarize(cryptData.report);
    assert.equal(s.fixed, 14);
  });

  it("crypt-keeper-cli: needYou = 0", () => {
    const s = summarize(cryptData.report);
    assert.equal(s.needYou, 0);
  });

  it("crypt-keeper-cli: invariant fixed + needYou === broken", () => {
    const s = summarize(cryptData.report);
    assert.equal(s.fixed + s.needYou, s.broken);
  });

  it("ghost-todo-api: code portion of broken = 18", () => {
    const r = ghostData.report;
    const codePortion = r.code.filter(
      (c) =>
        (c.severity === "fatal" || c.severity === "critical") &&
        c.rule !== "callback-to-promise",
    ).length;
    assert.equal(codePortion, 18, "code portion must match Lab.tsx vital card");
    const s = summarize(r);
    const depPortion = r.deps.filter(
      (d) => d.status === "dead" || d.status === "deprecated",
    ).length;
    assert.equal(s.broken, codePortion + depPortion);
  });

  it("ghost-todo-api: invariant fixed + needYou === broken", () => {
    const s = summarize(ghostData.report);
    assert.equal(s.fixed + s.needYou, s.broken);
  });

  it("bower-zombie-widget: code portion of broken = 6", () => {
    const r = zombieData.report;
    const codePortion = r.code.filter(
      (c) =>
        (c.severity === "fatal" || c.severity === "critical") &&
        c.rule !== "callback-to-promise",
    ).length;
    assert.equal(codePortion, 6, "code portion must match Lab.tsx vital card");
    const s = summarize(r);
    const depPortion = r.deps.filter(
      (d) => d.status === "dead" || d.status === "deprecated",
    ).length;
    assert.equal(s.broken, codePortion + depPortion);
  });

  it("bower-zombie-widget: invariant fixed + needYou === broken", () => {
    const s = summarize(zombieData.report);
    assert.equal(s.fixed + s.needYou, s.broken);
  });
});

describe("summarize risen receipt invariants", () => {
  const req = createRequire(import.meta.url);
  const wsData = req("../data/risen/learnboost--websocket.io.json") as { report: NecropsyReport };
  const chatData = req("../data/risen/danielbaulig--chat.io.json") as { report: NecropsyReport };

  it("learnboost--websocket.io: invariant fixed + needYou === broken", () => {
    const s = summarize(wsData.report);
    assert.equal(s.fixed + s.needYou, s.broken);
  });

  it("danielbaulig--chat.io: invariant fixed + needYou === broken", () => {
    const s = summarize(chatData.report);
    assert.equal(s.fixed + s.needYou, s.broken);
  });
});

// ---------------------------------------------------------------------------
// evidenceLevels
// ---------------------------------------------------------------------------

describe("evidenceLevels", () => {
  function bundle(
    source: "github" | "specimen" | "risen",
    ownTest?: { ok: boolean } | null,
    ciRunUrl?: string,
  ) {
    return { source, ciRunUrl: ciRunUrl ?? null, ownTest };
  }

  // Row 0 — always green "ran live"
  it("row 0 is always green 'ran live' — github", () => {
    const [row0] = evidenceLevels(bundle("github"));
    assert.equal(row0.status, "ran live");
    assert.equal(row0.colour, "green");
  });

  it("row 0 is always green 'ran live' — specimen", () => {
    const [row0] = evidenceLevels(bundle("specimen"));
    assert.equal(row0.status, "ran live");
    assert.equal(row0.colour, "green");
  });

  it("row 0 is always green 'ran live' — risen+ok", () => {
    const [row0] = evidenceLevels(bundle("risen", { ok: true }));
    assert.equal(row0.status, "ran live");
    assert.equal(row0.colour, "green");
  });

  it("row 0 is always green 'ran live' — risen+not-ok", () => {
    const [row0] = evidenceLevels(bundle("risen", { ok: false }));
    assert.equal(row0.status, "ran live");
    assert.equal(row0.colour, "green");
  });

  // Row 1 — generated tests
  it("source=github: gen-tests row is amber and says 'not run here'", () => {
    const [, row1] = evidenceLevels(bundle("github"));
    assert.equal(row1.colour, "amber");
    assert.match(row1.status, /not run here/);
  });

  it("source=specimen: gen-tests row is green with SYNTHETIC tag", () => {
    const [, row1] = evidenceLevels(bundle("specimen"));
    assert.equal(row1.colour, "green");
    assert.equal(row1.tag, "SYNTHETIC");
  });

  it("SYNTHETIC tag only appears for source=specimen", () => {
    const [, githubRow1] = evidenceLevels(bundle("github"));
    const [, risenRow1] = evidenceLevels(bundle("risen", { ok: true }));
    assert.equal(githubRow1.tag, undefined);
    assert.equal(risenRow1.tag, undefined);
  });

  it("source=risen: gen-tests row is green with ciRunUrl as href", () => {
    const url = "https://github.com/org/repo/actions/runs/123";
    const [, row1] = evidenceLevels(bundle("risen", { ok: true }, url));
    assert.equal(row1.colour, "green");
    assert.equal(row1.href, url);
  });

  // Row 2 — own tests
  it("source=risen + ownTest.ok=true: own-tests row is green 'pass'", () => {
    const [, , row2] = evidenceLevels(bundle("risen", { ok: true }));
    assert.equal(row2.colour, "green");
    assert.equal(row2.status, "pass");
  });

  it("source=risen + ownTest.ok=false: own-tests row is red 'still red'", () => {
    const [, , row2] = evidenceLevels(bundle("risen", { ok: false }));
    assert.equal(row2.colour, "red");
    assert.equal(row2.status, "still red");
  });

  it("'still red' only appears for risen+ownTest.ok=false", () => {
    const [, , github2] = evidenceLevels(bundle("github"));
    const [, , specimen2] = evidenceLevels(bundle("specimen"));
    const [, , risenOk] = evidenceLevels(bundle("risen", { ok: true }));
    assert.notEqual(github2.status, "still red");
    assert.notEqual(specimen2.status, "still red");
    assert.notEqual(risenOk.status, "still red");
  });

  it("source=github: own-tests row is grey 'not run'", () => {
    const [, , row2] = evidenceLevels(bundle("github"));
    assert.equal(row2.colour, "grey");
    assert.equal(row2.status, "not run");
  });

  it("source=specimen: own-tests row is grey 'not run'", () => {
    const [, , row2] = evidenceLevels(bundle("specimen"));
    assert.equal(row2.colour, "grey");
    assert.equal(row2.status, "not run");
  });

  it("risen + ownTest=null: own-tests is green pass (null.ok is undefined, not false)", () => {
    const [, , row2] = evidenceLevels(bundle("risen", null));
    assert.equal(row2.colour, "green");
    assert.equal(row2.status, "pass");
  });

  // A risen bundle with ownTest.ok=false must never produce "resurrected", "alive", or "lives"
  it("risen+ownTest.ok=false: evidenceLevels produces no 'resurrected'/'alive'/'lives' text", () => {
    const levels = evidenceLevels(bundle("risen", { ok: false }));
    for (const row of levels) {
      assert.doesNotMatch(row.status, /resurrected|alive|lives/i);
      if (row.tag) assert.doesNotMatch(row.tag, /resurrected|alive|lives/i);
    }
  });
});
