"use client";

import { useState } from "react";
import { applyCodemods, RULES } from "@/engine/codemods";
import { FIXTURES, fixtureProblems } from "@/engine/fixtures";

type Result = { runs: number; identical: number; ruleChecks: number; failures: string[]; ms: number };

/**
 * Runs the real engine in your browser: for N iterations, take a rule's legacy
 * fixture, apply the codemods twice, and require (1) the second pass to change
 * nothing and (2) the rule's own expectations to hold. Nothing is precomputed.
 */
export function JudgeClient({ defaultRuns = 1000 }: { defaultRuns?: number }) {
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const ids = Object.keys(RULES);

  const run = async (n: number) => {
    setBusy(true);
    setRes(null);
    const t0 = performance.now();
    const failures: string[] = [];
    let identical = 0;
    let ruleChecks = 0;
    for (let i = 0; i < n; i++) {
      const id = ids[i % ids.length];
      const f = FIXTURES[id];
      const once = applyCodemods(f.path, f.input, {});
      const twice = applyCodemods(f.path, once.code, {});
      if (twice.code === once.code) identical++;
      else if (failures.length < 5) failures.push(`${id}: second pass changed the code`);
      const p = fixtureProblems(id, f, once);
      if (!p.length) ruleChecks++;
      else if (failures.length < 5) failures.push(`${id}: ${p[0]}`);
      if (i % 50 === 49) {
        setProgress(i + 1);
        await new Promise((r) => setTimeout(r, 0));
      }
    }
    setProgress(n);
    setRes({ runs: n, identical, ruleChecks, failures, ms: Math.round(performance.now() - t0) });
    setBusy(false);
  };

  return (
    <div className="panel">
      <header>
        <h3>Live idempotency check — runs in your browser</h3>
        <span className="meta">{ids.length} rules · real engine code, no precomputed numbers</span>
      </header>
      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-ecto" disabled={busy} onClick={() => run(defaultRuns)}>
            {busy ? `Running… ${progress}/${defaultRuns}` : `⚡ Run idempotency ×${defaultRuns.toLocaleString("en")}`}
          </button>
          <button className="btn btn-ghost" disabled={busy} onClick={() => run(100)}>
            Quick ×100
          </button>
        </div>
        {res ? (
          <div className="rows mono" style={{ fontSize: 14, display: "grid", gap: 6 }}>
            <div>
              <span className={res.identical === res.runs ? "yes" : "no"}>
                {res.identical.toLocaleString("en")} / {res.runs.toLocaleString("en")} identical
              </span>{" "}
              <span className="note">— applying the codemods a second time changed nothing</span>
            </div>
            <div>
              <span className={res.ruleChecks === res.runs ? "yes" : "no"}>
                {res.ruleChecks.toLocaleString("en")} / {res.runs.toLocaleString("en")} rule expectations held
              </span>{" "}
              <span className="note">— each rule rewrote (or flagged) its legacy fixture as specified</span>
            </div>
            <div className="note">
              {res.ms} ms in this tab · the CI runs the fuller fast-check suite (<code>npm run test:property</code>, 1,000 runs per property)
            </div>
            {res.failures.length ? <pre className="logbox">{res.failures.join("\n")}</pre> : null}
          </div>
        ) : (
          <div className="note">Nothing runs until you press the button.</div>
        )}
      </div>
    </div>
  );
}
