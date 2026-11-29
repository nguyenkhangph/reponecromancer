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

// ── Review-fix cases (node-eol-bugfix spec) ───────────────────────────────────

// caret/tilde with dotted minor.patch — must resolve to their major only
test("stateOf('~0.10', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("~0.10", TODAY), "all-eol");
});

test("stateOf('~0.10.0', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("~0.10.0", TODAY), "all-eol");
});

test("stateOf('^0.10', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^0.10", TODAY), "all-eol");
});

test("stateOf('^0.8.0', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^0.8.0", TODAY), "all-eol");
});

test("stateOf('^4.0.0', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^4.0.0", TODAY), "all-eol");
});

test("stateOf('~16.14.0', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("~16.14.0", TODAY), "all-eol");
});

test("stateOf('^18.0.0', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^18.0.0", TODAY), "all-eol");
});

test("stateOf('^20.0.0', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^20.0.0", TODAY), "all-eol");
});

test("stateOf('^22.0.0', 2026-11-29) returns 'supported'", () => {
  assert.equal(stateOf("^22.0.0", TODAY), "supported");
});

// leading "v" stripped
test("stateOf('v0.10', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("v0.10", TODAY), "all-eol");
});

// odd majors in NODE_EOL_TABLE
test("stateOf('19', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("19", TODAY), "all-eol");
});

test("NODE_EOL_TABLE contains odd majors 5, 7, 9, 11, 13, 15, 17, 19, 21, 23", () => {
  for (const m of [5, 7, 9, 11, 13, 15, 17, 19, 21, 23]) {
    assert.ok(NODE_EOL_TABLE[m] !== undefined, `missing odd major ${m}`);
  }
});

// open lower bound on 0.x — allows modern Node, so floor-eol not all-eol
test("stateOf('>=0.8', 2026-11-29) returns 'floor-eol'", () => {
  assert.equal(stateOf(">=0.8", TODAY), "floor-eol");
});

test("stateOf('>= 0.10.0', 2026-11-29) returns 'floor-eol'", () => {
  assert.equal(stateOf(">= 0.10.0", TODAY), "floor-eol");
});

test("stateOf('>=0.10.0', 2026-11-29) returns 'floor-eol'", () => {
  assert.equal(stateOf(">=0.10.0", TODAY), "floor-eol");
});

// ranges and exact majors that should stay all-eol
test("stateOf('>=0.10.0 <1', 2026-11-29) returns 'all-eol' (bounded upper)", () => {
  assert.equal(stateOf(">=0.10.0 <1", TODAY), "all-eol");
});

test("stateOf('>=12 <15', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf(">=12 <15", TODAY), "all-eol");
});

test("stateOf('4.x', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("4.x", TODAY), "all-eol");
});

test("stateOf('0.10.x', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("0.10.x", TODAY), "all-eol");
});

// wildcard / empty — no finding
test("stateOf('*', 2026-11-29) returns 'unknown'", () => {
  assert.equal(stateOf("*", TODAY), "unknown");
});

test("stateOf('', 2026-11-29) returns 'unknown'", () => {
  assert.equal(stateOf("", TODAY), "unknown");
});

// || alternatives
test("stateOf('^0.10 || ^4', 2026-11-29) returns 'all-eol'", () => {
  assert.equal(stateOf("^0.10 || ^4", TODAY), "all-eol");
});

test("stateOf('>=4 || ^22', 2026-11-29) returns 'floor-eol'", () => {
  assert.equal(stateOf(">=4 || ^22", TODAY), "floor-eol");
});
