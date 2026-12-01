import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { reanimationNodes } from "./reanimation.js";
import type { NecropsyReport, DepFinding } from "@/engine/types.js";

function makeReport(deps: DepFinding[]): NecropsyReport {
  return {
    engineVersion: "0.0.0",
    generatedAt: "2026-01-01T00:00:00.000Z",
    vitals: {
      name: "test",
      description: null,
      declaredNode: null,
      jsFiles: 0,
      totalLines: 0,
      pulseBefore: 0,
      pulseAfter: 100,
      causeOfDeath: "",
    },
    deps,
    configs: [],
    code: [],
    plan: [],
    patches: [],
    tests: [],
    warnings: [],
  };
}

function dep(overrides: Partial<DepFinding>): DepFinding {
  return {
    name: "pkg",
    declared: "1.0.0",
    section: "dependencies",
    latest: "2.0.0",
    majorsBehind: 1,
    status: "dead",
    severity: "fatal",
    cause: "dead",
    deprecatedMessage: null,
    lastPublish: null,
    action: { type: "remove", reason: "gone" },
    ...overrides,
  };
}

describe("reanimationNodes", () => {
  it("dead dep with replace action → healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "dead", action: { type: "replace", to: "new-pkg", range: "^1.0.0", reason: "swap" } })]),
    );
    assert.strictEqual(nodes[0].healed, true);
  });

  it("dead dep with remove action → healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "dead", action: { type: "remove", reason: "native" } })]),
    );
    assert.strictEqual(nodes[0].healed, true);
  });

  it("deprecated dep with remove action → healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "deprecated", action: { type: "remove", reason: "native" } })]),
    );
    assert.strictEqual(nodes[0].healed, true);
  });

  it("unfixed dead dep (keep action) → NOT healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "dead", action: { type: "keep", reason: "unknown call sites" } })]),
    );
    assert.strictEqual(nodes[0].healed, false);
  });

  it("unfixed deprecated dep (upgrade action) → NOT healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "deprecated", action: { type: "upgrade", range: "^2.0.0", reason: "bump" } })]),
    );
    assert.strictEqual(nodes[0].healed, false);
  });

  it("healthy dep → always healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "healthy", action: { type: "keep", reason: "fine" } })]),
    );
    assert.strictEqual(nodes[0].healed, true);
  });

  it("fossil dep with remove action → healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "fossil", action: { type: "remove", reason: "native" } })]),
    );
    assert.strictEqual(nodes[0].healed, true);
  });

  it("fossil dep with keep action → NOT healed", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ status: "fossil", action: { type: "keep", reason: "pinned" } })]),
    );
    assert.strictEqual(nodes[0].healed, false);
  });

  it("preserves input order", () => {
    const deps = [
      dep({ name: "alpha", status: "dead", action: { type: "remove", reason: "" } }),
      dep({ name: "beta", status: "deprecated", action: { type: "keep", reason: "" } }),
      dep({ name: "gamma", status: "healthy", action: { type: "keep", reason: "" } }),
    ];
    const nodes = reanimationNodes(makeReport(deps));
    assert.deepStrictEqual(
      nodes.map((n) => n.name),
      ["alpha", "beta", "gamma"],
    );
  });

  it("name and status are passed through unchanged", () => {
    const nodes = reanimationNodes(
      makeReport([dep({ name: "left-pad", status: "deprecated" })]),
    );
    assert.strictEqual(nodes[0].name, "left-pad");
    assert.strictEqual(nodes[0].status, "deprecated");
  });
});
