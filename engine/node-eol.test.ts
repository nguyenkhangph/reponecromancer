import test from "node:test";
import assert from "node:assert/strict";
import { eolOf, majorsFromRange, stateOf, suggestMajor, NODE_EOL_TABLE } from "./node-eol";

const D = (s: string) => new Date(s);
const TODAY = D("2026-11-29");

// ── eolOf ────────────────────────────────────────────────────────────────────

test("eolOf(20) returns '2026-04-30'", () => {
  assert.equal(eolOf(20), "2026-04-30");
});

test("eolOf(22) returns '2027-04-30'", () => {
  assert.equal(eolOf(22), "2027-04-30");
});

// ── majorsFromRange ───────────────────────────────────────────────────────────

test("majorsFromRange('>=18') includes 18, 20, 22; does not include anything beyond the table ceiling", () => {
  const result = majorsFromRange(">=18");
  assert.ok(result.includes(18), "must include 18");
  assert.ok(result.includes(20), "must include 20");
  assert.ok(result.includes(22), "must include 22");
  const ceiling = Math.max(...Object.keys(NODE_EOL_TABLE).map(Number));
  for (const m of result) assert.ok(m <= ceiling, `${m} is beyond table ceiling ${ceiling}`);
});

test("majorsFromRange('18.x') returns [18]", () => {
  assert.deepEqual(majorsFromRange("18.x"), [18]);
});

test("majorsFromRange('^20') returns [20]", () => {
  assert.deepEqual(majorsFromRange("^20"), [20]);
});

test("majorsFromRange('20') returns [20]", () => {
  assert.deepEqual(majorsFromRange("20"), [20]);
});

test("majorsFromRange('>=22') includes 22 and 24", () => {
  const result = majorsFromRange(">=22");
  assert.ok(result.includes(22), "must include 22");
  assert.ok(result.includes(24), "must include 24");
});

// ── stateOf ──────────────────────────────────────────────────────────────────

test("stateOf('18.x', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("18.x", TODAY), "all-eol");
});

test("stateOf('^20', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^20", TODAY), "all-eol");
});

test("stateOf('>=0.10.0 <1', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf(">=0.10.0 <1", TODAY), "all-eol");
});

test("stateOf('0.10', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("0.10", TODAY), "all-eol");
});

test("stateOf('>=20', 2026-11-29) returns 'floor-eol'", () => {
  assert.equal(stateOf(">=20", TODAY), "floor-eol");
});

test("stateOf('>=18', 2026-11-29) returns 'floor-eol'", () => {
  assert.equal(stateOf(">=18", TODAY), "floor-eol");
});

test("stateOf('>=22', 2026-11-29) returns 'supported'", () => {
  assert.equal(stateOf(">=22", TODAY), "supported");
});

test("stateOf('>=22', 2028-05-01) returns 'all-eol' — once 22 and 24 are both past EOL", () => {
  assert.equal(stateOf(">=22", D("2028-05-01")), "all-eol");
});

// ── suggestMajor ─────────────────────────────────────────────────────────────

test("suggestMajor(2026-11-29) returns 22", () => {
  assert.equal(suggestMajor(TODAY), 22);
});

test("suggestMajor(2028-05-01) returns 26 (next even after 24 when both 22 and 24 are EOL)", () => {
  assert.equal(suggestMajor(D("2028-05-01")), 26);
});
