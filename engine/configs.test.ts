import test from "node:test";
import assert from "node:assert/strict";
import { analyzeConfigs } from "./configs";

const TODAY = new Date("2026-11-29");

function enginesResult(range: string) {
  const pkg = { name: "x", engines: { node: range } };
  const result = analyzeConfigs({ "package.json": JSON.stringify(pkg) }, pkg, TODAY);
  return result.findings.find((f) => f.id === "engines") ?? null;
}

test("analyzeConfigs: '18.x' triggers engines finding with severity critical", () => {
  const f = enginesResult("18.x");
  assert.ok(f, "engines finding expected");
  assert.equal(f!.severity, "critical");
});

test("analyzeConfigs: '^20' triggers engines finding with severity critical", () => {
  const f = enginesResult("^20");
  assert.ok(f, "engines finding expected");
  assert.equal(f!.severity, "critical");
});

test("analyzeConfigs: '>=0.10.0' triggers engines finding with severity warning (open lower bound allows modern Node)", () => {
  const f = enginesResult(">=0.10.0");
  assert.ok(f, "engines finding expected");
  assert.equal(f!.severity, "warning");
});

test("analyzeConfigs: '0.10' triggers engines finding with severity critical", () => {
  const f = enginesResult("0.10");
  assert.ok(f, "engines finding expected");
  assert.equal(f!.severity, "critical");
});

test("analyzeConfigs: '>=18' triggers engines finding with severity warning", () => {
  const f = enginesResult(">=18");
  assert.ok(f, "engines finding expected");
  assert.equal(f!.severity, "warning");
});

test("analyzeConfigs: '>=20' triggers engines finding with severity warning", () => {
  const f = enginesResult(">=20");
  assert.ok(f, "engines finding expected");
  assert.equal(f!.severity, "warning");
});

test("analyzeConfigs: '>=22' does NOT trigger an engines finding on 2026-11-29", () => {
  const f = enginesResult(">=22");
  assert.equal(f, null, "no engines finding expected for >=22");
});
