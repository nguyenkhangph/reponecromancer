import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { galvanizeState, cycleMs } from "./galvanize.js";

// Helpers
const nodes5 = Array.from({ length: 5 }, (_, i) => ({ healed: i % 2 === 0 }));
const nodes0: { healed: boolean }[] = [];
const nodes10 = Array.from({ length: 10 }, () => ({ healed: true }));

describe("galvanizeState", () => {
  it("dark at t=0", () => {
    const s = galvanizeState(0, nodes5);
    assert.strictEqual(s.phase, "dark");
    assert.strictEqual(s.active, null);
    assert.strictEqual(s.arc, 0);
    assert.ok(s.lit.every((v) => v === false));
  });

  it("still dark at t=799", () => {
    const s = galvanizeState(799, nodes5);
    assert.strictEqual(s.phase, "dark");
  });

  it("node 0 active at t=800ms (first strike starts)", () => {
    const s = galvanizeState(800, nodes5);
    assert.strictEqual(s.phase, "strikes");
    assert.strictEqual(s.active, 0);
  });

  it("node 0 lit at t=1250ms (800 + 450), node 1 not yet", () => {
    // 800 dark + 450 land = 1250
    const s = galvanizeState(1250, nodes5);
    assert.strictEqual(s.phase, "strikes");
    assert.strictEqual(s.active, 0);
    assert.strictEqual(s.lit[0], true);
    assert.strictEqual(s.lit[1], false);
  });

  it("node 1 active at t=1700ms (800 + 900)", () => {
    const s = galvanizeState(1700, nodes5);
    assert.strictEqual(s.phase, "strikes");
    assert.strictEqual(s.active, 1);
    assert.strictEqual(s.lit[0], true);
    assert.strictEqual(s.lit[1], false); // arc hasn't landed yet
  });

  it("all nodes lit during hold phase", () => {
    // hold starts at: 800 + 5*900 = 5300
    const s = galvanizeState(5300, nodes5);
    assert.strictEqual(s.phase, "hold");
    assert.strictEqual(s.active, null);
    assert.ok(s.lit.every((v) => v === true));
  });

  it("nothing active in hold phase", () => {
    const s = galvanizeState(5500, nodes5);
    assert.strictEqual(s.active, null);
  });

  it("wraps around at cycleMs(n)", () => {
    const cycle = cycleMs(nodes5.length);
    const atStart = galvanizeState(0, nodes5);
    const atWrap = galvanizeState(cycle, nodes5);
    assert.strictEqual(atWrap.phase, atStart.phase);
    assert.strictEqual(atWrap.active, atStart.active);
    assert.strictEqual(atWrap.arc, atStart.arc);
  });

  it("works for 0 nodes — immediately in hold (no strikes)", () => {
    // cycle = 800 + 0 + 2500 + 900 = 4200; at t=800 we're in hold
    const s = galvanizeState(800, nodes0);
    assert.strictEqual(s.phase, "hold");
    assert.deepStrictEqual(s.lit, []);
  });

  it("works for 10 nodes — node 9 lit after all strikes", () => {
    // last strike lands at: 800 + 9*900 + 450 = 9350
    const s = galvanizeState(9350, nodes10);
    assert.strictEqual(s.phase, "strikes");
    assert.strictEqual(s.lit[9], true);
    assert.ok(s.lit.every((v) => v === true));
  });

  it("arc is 0→1 during a strike and clamped at 1", () => {
    // Inside first strike, before land: t = 800 + 100
    const s1 = galvanizeState(900, nodes5);
    assert.ok(s1.arc > 0 && s1.arc < 1, `arc should be between 0 and 1, got ${s1.arc}`);

    // After land: t = 800 + 450 + 100
    const s2 = galvanizeState(1350, nodes5);
    assert.strictEqual(s2.arc, 1);
  });
});
