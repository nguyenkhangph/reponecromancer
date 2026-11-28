#!/usr/bin/env node
// Kiro Stop hook (.kiro/hooks/stop-gate.json).
// If a check fails, print { decision: "block", reason } and exit 2 so the
// agent cannot stop on red tests.
import { npmRun, scripts, writeAll } from "./gate-lib.mjs";

const available = scripts();
const checks = ["test", "test:property"].filter((s) => available[s]);

for (const script of checks) {
  const r = npmRun(script, 160_000);
  if (r.status !== 0) {
    const output = ((r.stdout ?? "") + (r.stderr ?? "")).slice(-4000);
    const reason = `stop-gate: \`npm run ${script}\` failed (exit ${r.status}). Fix the failure. Do not weaken, skip or delete tests.\n${output}`;
    writeAll(JSON.stringify({ decision: "block", reason }));
    process.exit(2);
  }
}
console.log(`stop-gate: ${checks.map((s) => "npm run " + s).join(", ")} passed.`);
