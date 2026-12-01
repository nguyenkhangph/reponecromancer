/**
 * lib/sabotage.test.ts
 *
 * Five assertions that the sabotage module behaves correctly and stays
 * in sync with the engine's RULES table.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { RULES } from "../engine/codemods.js";
import { sabotageRule, sabotageAll } from "./sabotage.js";

describe("sabotage", () => {
  // Share one sabotageAll() call for T1 + T2 — it's deterministic and fast.
  const all = sabotageAll();

  it("T1: sabotageAll().total equals Object.keys(RULES).length", () => {
    assert.strictEqual(all.total, Object.keys(RULES).length);
  });

  it("T2: every rule is caught — no survivors", () => {
    assert.strictEqual(all.caught, all.total);
    assert.deepStrictEqual(all.survivors, []);
  });

  it("T3: util-print (editing rule) — mutantCode differs and outputOnlyProblems is non-empty", () => {
    const r = sabotageRule("util-print");
    assert.notStrictEqual(r.mutantCode, r.healthyCode,
      "sabotaged code should differ from healthy code");
    assert.ok(r.outputOnlyProblems.length > 0,
      "output-only checks should catch the sabotaged util-print rule");
  });

  it("T4: url-parse (flag-only rule) — flagOnly is true and it is caught", () => {
    const r = sabotageRule("url-parse");
    assert.strictEqual(r.flagOnly, true);
    assert.strictEqual(r.caught, true);
  });

  it("T5: healthy run produces no problems for every rule in RULES", () => {
    const broken: string[] = [];
    for (const id of Object.keys(RULES)) {
      const r = sabotageRule(id);
      if (r.healthyProblems.length > 0) {
        broken.push(`${id}: ${r.healthyProblems.join("; ")}`);
      }
    }
    assert.deepStrictEqual(broken, [],
      `These rules fail their own fixture without sabotage:\n${broken.join("\n")}`);
  });
});
