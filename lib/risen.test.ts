/**
 * Synthetic unit tests for isRisen() and attemptVerdict().
 * Uses minimal RisenRecord stubs — only the fields those functions inspect.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isRisen, attemptVerdict } from "./risen.js";
import type { RisenRecord } from "./risen.js";

/** Minimal stub shared by all cases: green, after-install ok, 1 test passing. */
function makeRecord(overrides: Partial<RisenRecord> = {}): RisenRecord {
  return {
    id: "test--repo",
    owner: "test",
    repo: "repo",
    ref: "HEAD",
    sha: "abc1234",
    htmlUrl: "https://github.com/test/repo",
    description: null,
    license: null,
    engineVersion: "0.1.0",
    node: "v22.0.0",
    verifiedAt: "2024-01-01T00:00:00Z",
    ciRunUrl: null,
    report: {} as any,
    verify: {
      node: "v22.0.0",
      npm: "10.0.0",
      verifiedAt: "2024-01-01T00:00:00Z",
      before: {
        install: { ok: true, durationMs: 1000, log: "" },
        tests: { pass: 1, fail: 0, cases: [], log: "", durationMs: 500 },
        checks: [],
      },
      after: {
        install: { ok: true, durationMs: 1000, log: "" },
        tests: { pass: 1, fail: 0, cases: [], log: "", durationMs: 500 },
        checks: [],
      },
    },
    legacyOwnTest: null,
    ownTest: null,
    green: true,
    notes: [],
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Case 1: own suite red → green with original command → risen
// ---------------------------------------------------------------------------
describe("isRisen: own suite red → green, original: true", () => {
  const r = makeRecord({
    legacyOwnTest: { command: "npm test → mocha", ok: false, log: "1 failing" },
    ownTest: { command: "npm test → mocha && node --test test/necro/modules.test.cjs", ok: true, log: "all passing", original: true },
  });

  it("isRisen returns true", () => {
    assert.equal(isRisen(r), true);
  });

  it("attemptVerdict returns 'risen'", () => {
    assert.equal(attemptVerdict(r), "risen");
  });
});

// ---------------------------------------------------------------------------
// Case 2: own suite red → green but original: false (command was replaced) → not risen
// ---------------------------------------------------------------------------
describe("isRisen: own suite red → green, original: false", () => {
  const r = makeRecord({
    legacyOwnTest: { command: "npm test → nodeunit test/", ok: false, log: "1 failing" },
    ownTest: { command: "npm test → node --test test/necro/modules.test.cjs", ok: true, log: "all passing", original: false },
  });

  it("isRisen returns false", () => {
    assert.equal(isRisen(r), false);
  });

  it("attemptVerdict returns 'already alive — green before and after'", () => {
    assert.equal(attemptVerdict(r), "already alive — green before and after");
  });
});

// ---------------------------------------------------------------------------
// Case 3: generated-suite pass count improved (existing behaviour), no own-suite data → risen
// ---------------------------------------------------------------------------
describe("isRisen: generated-suite improved, no legacyOwnTest", () => {
  const r = makeRecord({
    verify: {
      node: "v22.0.0",
      npm: "10.0.0",
      verifiedAt: "2024-01-01T00:00:00Z",
      before: {
        install: { ok: true, durationMs: 1000, log: "" },
        tests: { pass: 2, fail: 1, cases: [], log: "", durationMs: 500 },
        checks: [],
      },
      after: {
        install: { ok: true, durationMs: 1000, log: "" },
        tests: { pass: 5, fail: 0, cases: [], log: "", durationMs: 500 },
        checks: [],
      },
    },
    legacyOwnTest: null,
    ownTest: null,
  });

  it("isRisen returns true", () => {
    assert.equal(isRisen(r), true);
  });

  it("attemptVerdict returns 'risen'", () => {
    assert.equal(attemptVerdict(r), "risen");
  });
});

// ---------------------------------------------------------------------------
// Case 4: green before and after, no own-suite change → already alive
// ---------------------------------------------------------------------------
describe("isRisen: green before and after, no own-suite change", () => {
  // before.tests.pass === after.tests.pass, legacy install ok → not improved
  // no legacyOwnTest → ownSuiteRose is false
  const r = makeRecord({
    verify: {
      node: "v22.0.0",
      npm: "10.0.0",
      verifiedAt: "2024-01-01T00:00:00Z",
      before: {
        install: { ok: true, durationMs: 1000, log: "" },
        tests: { pass: 3, fail: 0, cases: [], log: "", durationMs: 500 },
        checks: [],
      },
      after: {
        install: { ok: true, durationMs: 1000, log: "" },
        tests: { pass: 3, fail: 0, cases: [], log: "", durationMs: 500 },
        checks: [],
      },
    },
    legacyOwnTest: null,
    ownTest: null,
  });

  it("isRisen returns false", () => {
    assert.equal(isRisen(r), false);
  });

  it("attemptVerdict returns 'already alive — green before and after'", () => {
    assert.equal(attemptVerdict(r), "already alive — green before and after");
  });
});

// ---------------------------------------------------------------------------
// Backwards compat: older receipt without new fields → not risen by ownSuiteRose alone
// ---------------------------------------------------------------------------
describe("isRisen: older receipt without legacyOwnTest or ownTest.original", () => {
  const r = makeRecord({
    // legacyOwnTest absent (old receipt), ownTest has no original field (old shape)
    legacyOwnTest: undefined,
    ownTest: { command: "npm test → mocha", ok: true, log: "passing" } as any,
  });

  it("isRisen does not throw", () => {
    assert.doesNotThrow(() => isRisen(r));
  });

  it("isRisen returns false when only ownTest (no original flag) and not improved", () => {
    // before.pass === after.pass, install ok → not improved; no legacyOwnTest → ownSuiteRose false
    assert.equal(isRisen(r), false);
  });
});
