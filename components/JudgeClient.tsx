"use client";
import { useState } from "react";
import { applyCodemods, RULES } from "@/engine/codemods";
import { FIXTURES, fixtureProblems } from "@/engine/fixtures";
import { sabotageRule, sabotageAll } from "@/lib/sabotage";
import type { SabotageResult, SabotageAllResult } from "@/lib/sabotage";

type IdempotencyResult = {
  runs: number;
  identical: number;
  ruleChecks: number;
  failures: string[];
  ms: number;
};

const MUTATION_LOG_URL =
  "https://github.com/nguyenkhangph/reponecromancer/tree/main/docs/mutation-runs";

// ─── Idempotency panel (unchanged) ────────────────────────────────────────────

/**
 * Runs the real engine in your browser: for N iterations, take a rule's legacy
 * fixture, apply the codemods twice, and require (1) the second pass to change
 * nothing and (2) the rule's own expectations to hold. Nothing is precomputed.
 */
function IdempotencyPanel({ defaultRuns = 1000 }: { defaultRuns?: number }) {
  const [res, setRes] = useState<IdempotencyResult | null>(null);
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

// ─── Sabotage panel ────────────────────────────────────────────────────────────

function SabotagePanel() {
  const ruleIds = Object.keys(RULES);
  const [selectedId, setSelectedId] = useState("util-print");
  const [singleRes, setSingleRes] = useState<SabotageResult | null>(null);
  const [allRes, setAllRes] = useState<SabotageAllResult | null>(null);
  const [busy, setBusy] = useState(false);

  const runSingle = () => {
    setBusy(true);
    setAllRes(null);
    // sabotageRule is synchronous; yield once so the button re-renders as busy
    setTimeout(() => {
      setSingleRes(sabotageRule(selectedId));
      setBusy(false);
    }, 0);
  };

  const runAll = () => {
    setBusy(true);
    setSingleRes(null);
    setTimeout(() => {
      setAllRes(sabotageAll());
      setBusy(false);
    }, 0);
  };

  return (
    <div className="panel">
      <header>
        <h3>Break a codemod — watch the checks catch it</h3>
        <span className="meta">{ruleIds.length} rules · no server calls</span>
      </header>
      <div style={{ padding: 18, display: "flex", flexDirection: "column", gap: 16 }}>
        <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
          We switch one rule off, run it on that rule&apos;s fixture, and re-run the
          same checks. If nothing turns red, the checks would be worthless.
        </p>

        {/* Controls */}
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <select
            value={selectedId}
            onChange={(e) => { setSelectedId(e.target.value); setSingleRes(null); setAllRes(null); }}
            disabled={busy}
            style={{
              fontFamily: "var(--mono)",
              fontSize: 13,
              background: "var(--panel)",
              color: "var(--text)",
              border: "1px solid var(--line-2)",
              borderRadius: 6,
              padding: "6px 10px",
              cursor: "pointer",
            }}
          >
            {ruleIds.map((id) => (
              <option key={id} value={id}>{id}</option>
            ))}
          </select>
          <button className="btn btn-ghost" disabled={busy} onClick={runSingle}>
            {busy ? "Running…" : "Break this rule"}
          </button>
          <button className="btn btn-ecto" disabled={busy} onClick={runAll}>
            {busy ? "Running…" : `Break all ${ruleIds.length}`}
          </button>
        </div>

        {/* Single-rule result */}
        {singleRes && <SingleResult r={singleRes} />}

        {/* Break-all result */}
        {allRes && <AllResult r={allRes} />}
      </div>
    </div>
  );
}

// ─── Single-rule result sub-component ─────────────────────────────────────────

function SingleResult({ r }: { r: SabotageResult }) {
  const verdictOk = r.caught;
  const nRed = r.mutantProblems.length;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {/* Two-column grid; collapses to one column on narrow viewports */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 12,
        }}
      >
        {/* Healthy column */}
        <div>
          <div
            className="yes"
            style={{ fontFamily: "var(--mono)", fontSize: 13, marginBottom: 6 }}
          >
            ✓ Healthy — checks pass
          </div>
          <pre className="logbox" style={{ maxHeight: 200 }}>
            {r.healthyCode}
          </pre>
        </div>

        {/* Sabotaged column */}
        <div>
          <div
            className="no"
            style={{ fontFamily: "var(--mono)", fontSize: 13, marginBottom: 6 }}
          >
            ✗ Sabotaged
          </div>
          {/* Problem lines — always shown */}
          {r.mutantProblems.length > 0 && (
            <pre className="logbox" style={{ maxHeight: 120, marginBottom: 8 }}>
              {r.mutantProblems.join("\n")}
            </pre>
          )}
          {/* Flag-only: code is unchanged — explain that instead of showing identical blocks */}
          {r.flagOnly ? (
            <p
              style={{
                margin: 0,
                fontFamily: "var(--mono)",
                fontSize: 12,
                color: "var(--muted)",
              }}
            >
              rule switched off: the finding disappeared
            </p>
          ) : (
            <pre className="logbox" style={{ maxHeight: 200 }}>
              {r.mutantCode}
            </pre>
          )}
        </div>
      </div>

      {/* Verdict */}
      <div
        style={{
          fontFamily: "var(--mono)",
          fontSize: 13,
          color: verdictOk ? "var(--ecto)" : "var(--blood)",
        }}
      >
        {verdictOk
          ? `Caught ✓ — ${nRed} check${nRed === 1 ? "" : "s"} went red`
          : "Survived ✗"}
      </div>
    </div>
  );
}

// ─── Break-all result sub-component ───────────────────────────────────────────

function AllResult({ r }: { r: SabotageAllResult }) {
  const allCaught = r.caught === r.total;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div
        style={{
          fontFamily: "var(--mono)",
          fontSize: 14,
          color: allCaught ? "var(--ecto)" : "var(--blood)",
        }}
      >
        {r.caught} / {r.total} caught
      </div>
      {r.survivors.length > 0 && (
        <pre className="logbox">
          {"Surviving mutants:\n" + r.survivors.join("\n")}
        </pre>
      )}
      <div className="note">
        Same check runs in CI:{" "}
        <code>npm run check:mutants</code>{" "}
        —{" "}
        <a href={MUTATION_LOG_URL} target="_blank" rel="noreferrer">
          docs/mutation-runs/
        </a>
      </div>
    </div>
  );
}

// ─── Public export ─────────────────────────────────────────────────────────────

export function JudgeClient({ defaultRuns = 1000 }: { defaultRuns?: number }) {
  return (
    <>
      <IdempotencyPanel defaultRuns={defaultRuns} />
      <SabotagePanel />
    </>
  );
}
