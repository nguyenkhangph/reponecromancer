import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ringDash } from "./ring.js";

const TWO_PI = 2 * Math.PI;

describe("ringDash", () => {
  it("value 0 → dashoffset equals full circumference (empty arc)", () => {
    const r = 40;
    const c = TWO_PI * r;
    const { dashoffset } = ringDash(0, r);
    assert.ok(
      Math.abs(dashoffset - c) < 1e-6,
      `expected dashoffset ≈ ${c}, got ${dashoffset}`,
    );
  });

  it("value 100 → dashoffset is 0 (full arc)", () => {
    const { dashoffset } = ringDash(100, 40);
    assert.ok(
      Math.abs(dashoffset) < 1e-6,
      `expected dashoffset ≈ 0, got ${dashoffset}`,
    );
  });

  it("value 36 → dashoffset is 64% of circumference", () => {
    const r = 40;
    const c = TWO_PI * r;
    const { dashoffset } = ringDash(36, r);
    const expected = c * (1 - 36 / 100);
    assert.ok(
      Math.abs(dashoffset - expected) < 1e-6,
      `expected dashoffset ≈ ${expected}, got ${dashoffset}`,
    );
  });

  it("value -5 → clamped to 0 (same as value 0)", () => {
    const r = 40;
    const { dashoffset: atZero } = ringDash(0, r);
    const { dashoffset: atNeg } = ringDash(-5, r);
    assert.strictEqual(atNeg, atZero);
  });

  it("value 150 → clamped to 100 (same as value 100)", () => {
    const { dashoffset: atHundred } = ringDash(100, 40);
    const { dashoffset: atOver } = ringDash(150, 40);
    assert.strictEqual(atOver, atHundred);
  });

  it("value null → dashoffset equals full circumference (empty arc)", () => {
    const r = 40;
    const c = TWO_PI * r;
    const { dashoffset } = ringDash(null, r);
    assert.ok(
      Math.abs(dashoffset - c) < 1e-6,
      `expected dashoffset ≈ ${c}, got ${dashoffset}`,
    );
  });

  it("dasharray contains circumference twice", () => {
    const r = 40;
    const c = TWO_PI * r;
    const { dasharray } = ringDash(50, r);
    const parts = dasharray.split(" ").map(Number);
    assert.strictEqual(parts.length, 2);
    assert.ok(Math.abs(parts[0] - c) < 1e-3);
    assert.ok(Math.abs(parts[1] - c) < 1e-3);
  });
});
