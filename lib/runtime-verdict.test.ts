/**
 * Tests for lib/runtime-verdict.ts
 *
 * Covers:
 *   - 3 bundled specimens (ghost, crypt, bower)
 *   - websocket.io risen bundle (unfixed info → "needs you")
 *   - a synthetic github-source bundle ("not verified here")
 *   - an all-eol engines string
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { runtimeVerdict } from "./runtime-verdict";
import { getSpecimen } from "./specimens";
import type { LabBundle } from "./specimens";
import type { NecropsyReport, VerifyRecord } from "@/engine/types";

// Fixed date so stateOf() is deterministic.
const TODAY = new Date("2026-11-29");

// ---------------------------------------------------------------------------
// Helpers

function makeBundle(overrides: Partial<Omit<LabBundle, "report">> & { report?: Partial<NecropsyReport> }): LabBundle {
  const baseReport: NecropsyReport = {
    engineVersion: "0.0.0",
    generatedAt: "2026-11-29T00:00:00.000Z",
    vitals: { name: "test", description: null, declaredNode: null, jsFiles: 1, totalLines: 10, pulseBefore: 10, pulseAfter: 80, causeOfDeath: "none" },
    deps: [],
    configs: [],
    code: [],
    plan: [],
    patches: [],
    tests: [],
    warnings: [],
  };
  const { report: reportOverride, ...rest } = overrides;
  return {
    meta: { id: "test", title: "Test", era: "Node 0.x", dateOfDeath: "2015-01-01", epitaph: "", stack: [] },
    files: {},
    report: reportOverride ? { ...baseReport, ...reportOverride } : baseReport,
    verify: null,
    source: "specimen",
    ...rest,
  };
}

function makeVerify(pass: number, fail: number): VerifyRecord {
  return {
    node: "v22.0.0",
    npm: "10.0.0",
    verifiedAt: "2026-11-29T00:00:00.000Z",
    before: { install: { ok: false, durationMs: 0, log: "" }, tests: { pass: 0, fail: 1, cases: [], log: "", durationMs: 0 }, checks: [] },
    after: { install: { ok: true, durationMs: 0, log: "" }, tests: { pass, fail, cases: [], log: "", durationMs: 0 }, checks: [] },
  };
}

// ---------------------------------------------------------------------------
// Specimens

describe("runtimeVerdict – ghost-todo-api (specimen)", () => {
  const bundle = getSpecimen("ghost-todo-api")!;
  const v = runtimeVerdict(bundle, TODAY);

  it("declared is 0.10.x", () => assert.equal(v.declared, "0.10.x"));
  it("declaredState is all-eol", () => assert.equal(v.declaredState, "all-eol"));
  it("no unfixed blockers (all fatal findings fixed)", () => assert.equal(v.unfixedBlockers, 0));
  it("as-is is no: the legacy tree fails its tests on Node 22", () => { assert.equal(v.asIs, "no"); assert.match(v.asIsReason, /tests on Node 22|install fails/); });
  it("verdict is yes (generated tests)", () => assert.equal(v.verdict, "after patch: yes (generated tests)"));
  it("next is a non-empty string", () => assert.ok(v.next.length > 0));
  it("next does not say 'works' or 'alive'", () => {
    assert.ok(!v.next.match(/\bworks\b/i), "must not say 'works'");
    assert.ok(!v.next.match(/\balive\b/i), "must not say 'alive'");
  });
});

describe("runtimeVerdict – crypt-keeper-cli (specimen)", () => {
  const bundle = getSpecimen("crypt-keeper-cli")!;
  const v = runtimeVerdict(bundle, TODAY);

  it("declared is >=0.6", () => assert.equal(v.declared, ">=0.6"));
  // >=0.6 resolves to [0, 4, 5, … 24]; Node 22 and 24 are still supported → floor-eol.
  it("declaredState is floor-eol", () => assert.equal(v.declaredState, "floor-eol"));
  it("no unfixed blockers (all fatal findings auto-fixed)", () => assert.equal(v.unfixedBlockers, 0));
  it("as-is is no: 0/10 tests on Node 22", () => { assert.equal(v.asIs, "no"); assert.equal(v.asIsReason, "0/10 tests on Node 22"); });
  it("verdict is yes (generated tests)", () => assert.equal(v.verdict, "after patch: yes (generated tests)"));
});

describe("runtimeVerdict – bower-zombie-widget (specimen)", () => {
  const bundle = getSpecimen("bower-zombie-widget")!;
  const v = runtimeVerdict(bundle, TODAY);

  it("declared is null (no engines field)", () => assert.equal(v.declared, null));
  it("declaredState is unknown", () => assert.equal(v.declaredState, "unknown"));
  it("no unfixed blockers", () => assert.equal(v.unfixedBlockers, 0));
  it("as-is is no: install fails", () => { assert.equal(v.asIs, "no"); assert.match(v.asIsReason, /install fails/); });
  it("verdict is yes (generated tests)", () => assert.equal(v.verdict, "after patch: yes (generated tests)"));
});

// ---------------------------------------------------------------------------
// websocket.io risen bundle – has one unfixed info finding → "needs you"

describe("runtimeVerdict – websocket.io risen (needs you)", async () => {
  const { readFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const raw = JSON.parse(readFileSync(join(process.cwd(), "data/risen/learnboost--websocket.io.json"), "utf8"));
  // risenBundle() path would need a server import; build the LabBundle directly.
  const bundle: LabBundle = {
    meta: { id: raw.id, title: `${raw.owner}/${raw.repo}`, era: "", dateOfDeath: "", epitaph: "", stack: [] },
    files: {},
    report: raw.report,
    verify: raw.verify,
    source: "risen",
    repoUrl: raw.htmlUrl,
    ciRunUrl: raw.ciRunUrl,
  };
  const v = runtimeVerdict(bundle, TODAY);

  it("has ≥1 unfixed finding", () => {
    const unfixed = bundle.report.code.filter((c) => !c.fixed);
    assert.ok(unfixed.length >= 1);
  });
  it("verdict is needs you", () => assert.equal(v.verdict, "after patch: needs you"));
  it("next does not say 'works' or 'alive'", () => {
    assert.ok(!v.next.match(/\bworks\b/i));
    assert.ok(!v.next.match(/\balive\b/i));
  });
});

// ---------------------------------------------------------------------------
// GitHub source bundle – "not verified here"

describe("runtimeVerdict – github source", () => {
  const bundle = makeBundle({
    source: "github",
    verify: makeVerify(5, 0),
    report: {
      vitals: { name: "gh-repo", description: null, declaredNode: ">=18", jsFiles: 3, totalLines: 50, pulseBefore: 40, pulseAfter: 90, causeOfDeath: "none" },
      code: [{ rule: "util.puts", file: "index.js", line: 1, severity: "fatal", message: "util.puts removed", snippet: "util.puts('x')", fixed: true }],
    },
  });
  const v = runtimeVerdict(bundle, TODAY);

  it("verdict is not verified here", () => assert.equal(v.verdict, "after patch: not verified here"));
  it("next mentions Node 22", () => assert.ok(v.next.includes("22")));
});

// ---------------------------------------------------------------------------
// all-eol engines string

describe("runtimeVerdict – all-eol engines string", () => {
  const bundle = makeBundle({
    source: "specimen",
    verify: makeVerify(5, 0),
    report: {
      vitals: { name: "old-thing", description: null, declaredNode: "0.10.x", jsFiles: 2, totalLines: 30, pulseBefore: 10, pulseAfter: 85, causeOfDeath: "util removed" },
      code: [],
    },
  });
  const v = runtimeVerdict(bundle, TODAY);

  it("declared is 0.10.x", () => assert.equal(v.declared, "0.10.x"));
  it("declaredState is all-eol", () => assert.equal(v.declaredState, "all-eol"));
  // No unfixed findings and verify passes → still gets yes verdict.
  it("verdict is yes (generated tests) when all findings fixed and tests green", () =>
    assert.equal(v.verdict, "after patch: yes (generated tests)"));
});

// ---------------------------------------------------------------------------
// Unfixed fatal blocker → as-is: no, and after patch: needs you

describe("runtimeVerdict – unfixed fatal blocker", () => {
  const bundle = makeBundle({
    source: "specimen",
    verify: makeVerify(5, 0),
    report: {
      vitals: { name: "broken", description: null, declaredNode: ">=18", jsFiles: 1, totalLines: 20, pulseBefore: 20, pulseAfter: 50, causeOfDeath: "crash" },
      code: [
        { rule: "new-buffer", file: "index.js", line: 5, severity: "fatal", message: "new Buffer()", snippet: "new Buffer(x)", fixed: false },
      ],
    },
  });
  const v = runtimeVerdict(bundle, TODAY);

  it("one unfixed blocker", () => assert.equal(v.unfixedBlockers, 1));
  it("verdict is needs you", () => assert.equal(v.verdict, "after patch: needs you"));
});
