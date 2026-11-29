#!/usr/bin/env node
// Kiro PreToolUse hook (.kiro/hooks/pre-push-gate.json).
// Reads the hook event JSON from STDIN (event.tool_input.command). Only
// `git push` and `gh pr create` are gated; a non-zero exit blocks the call.
import { describeSource, logGate, npmRun, scripts } from "./gate-lib.mjs";

let raw = "";
for await (const chunk of process.stdin) raw += chunk;

export function commandFromEvent(text) {
  let event;
  try {
    event = JSON.parse(text || "{}");
  } catch {
    return null;
  }
  if (typeof event !== "object" || event === null || Array.isArray(event)) return null;
  const input = event.tool_input ?? {};
  return typeof input.command === "string" ? input.command : "";
}

const GIT_PUSH = /(^|[^\w.-])["']?(?:\S*\/)?git["']?[\s\S]*?\bpush\b/;
const GH_PR_CREATE = /(^|[^\w.-])(?:\S*\/)?gh[\s\S]*?\bpr\s+create\b/;

const parsed = commandFromEvent(raw);
// Fail closed only when the event cannot be parsed at all.
if (parsed !== null && !GIT_PUSH.test(parsed) && !GH_PR_CREATE.test(parsed)) {
  // Non-push commands pass silently. Skips were logged once (2026-11-29) to prove the
  // hook fires on every shell command; logging them forever just dirties the tree.
  process.exit(0);
}

const available = scripts();
const checks = ["test", "test:property", "typecheck", "check:claims", "necro:verify"].filter((s) => available[s]);
const first = String(parsed ?? "(unparseable hook event)").split("\n")[0];
const source = describeSource(raw);

for (const script of checks) {
  const r = npmRun(script, 10 * 60 * 1000);
  if (r.status !== 0) {
    const tail = ((r.stdout ?? "") + (r.stderr ?? "")).slice(-3000);
    logGate("pre-push-gate", source, "BLOCK", `${first} -- npm run ${script} exit ${r.status}`);
    process.stderr.write(`pre-push-gate: \`npm run ${script}\` failed (exit ${r.status}); blocking \`${first}\`.\n${tail}`);
    process.exit(2);
  }
}
logGate("pre-push-gate", source, "pass", first);
console.log(`pre-push-gate: ${checks.map((s) => "npm run " + s).join(", ")} passed.`);
